// Two small file formats that need no other program: a ZIP that keeps the "may run" marks for a Mac,
// and the resource part of a Windows program (icon, version, manifest).
import zlib from 'node:zlib';

export interface Entry { readonly name: string; readonly data: Buffer; readonly run?: boolean }

const DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;

/** All entries get the same date, so the same input always makes the same file. */
export function zip(entries: readonly Entry[]): Buffer {
  const parts: Buffer[] = [], list: Buffer[] = [];
  let at = 0;
  for (const { name, data, run } of entries) {
    if (name.startsWith('/') || name.split('/').includes('..')) throw new Error(`"${name}" is not a safe name`);
    const packed = zlib.deflateRawSync(data, { level: 9 }), path = Buffer.from(name), crc = zlib.crc32(data);
    const head = Buffer.alloc(26);
    head.writeUInt16LE(20, 0); head.writeUInt16LE(0x800, 2); head.writeUInt16LE(8, 4); head.writeUInt16LE(DOS_DATE, 8);
    head.writeUInt32LE(crc, 10); head.writeUInt32LE(packed.length, 14); head.writeUInt32LE(data.length, 18); head.writeUInt16LE(path.length, 22);
    parts.push(Buffer.from('PK\x03\x04', 'latin1'), head, path, packed);
    const central = Buffer.alloc(16);
    central.writeUInt32LE((((0o100000 | (run ? 0o755 : 0o644)) << 16) >>> 0), 6); central.writeUInt32LE(at, 10);
    // 0x031E: made on Unix, so the marks above are read.
    list.push(Buffer.from('PK\x01\x02\x1e\x03', 'latin1'), head, central.subarray(0, 14), path);
    at += 30 + path.length + packed.length;
  }
  const names = Buffer.concat(list), end = Buffer.alloc(18);
  end.writeUInt16LE(entries.length, 4); end.writeUInt16LE(entries.length, 6); end.writeUInt32LE(names.length, 8); end.writeUInt32LE(at, 12);
  return Buffer.concat([...parts, names, Buffer.from('PK\x05\x06', 'latin1'), end]);
}

const wide = (text: string): Buffer => Buffer.from(`${text}\0`, 'utf16le');
const fill = (b: Buffer, to = 4): Buffer => Buffer.concat([b, Buffer.alloc((to - (b.length % to)) % to)]);

/** One block of the version information: length, length of the value, kind, name, value, children. */
function block(name: string, kind: 0 | 1, value: Buffer, valueLength: number, children: readonly Buffer[] = []): Buffer {
  const body = fill(Buffer.concat([Buffer.alloc(6), wide(name)]));
  const all = Buffer.concat([fill(Buffer.concat([body, value])), ...children.map((c) => fill(c))]);
  all.writeUInt16LE(all.length, 0); all.writeUInt16LE(valueLength, 2); all.writeUInt16LE(kind, 4);
  return all;
}

function versionInfo(version: string, words: Readonly<Record<string, string>>): Buffer {
  const [a = 0, b = 0, c = 0] = version.split('.').map(Number);
  const fixed = Buffer.alloc(52);
  [0xFEEF04BD, 0x10000, (a << 16) | b, c << 16, (a << 16) | b, c << 16, 0x3F, 0, 0x40004, 1].forEach((n, i) => fixed.writeUInt32LE(n >>> 0, i * 4));
  const strings = Object.entries(words).map(([k, v]) => block(k, 1, wide(v), v.length + 1));
  const translation = Buffer.alloc(4); translation.writeUInt16LE(0x409, 0); translation.writeUInt16LE(1200, 2);
  return block('VS_VERSION_INFO', 0, fixed, 52, [
    block('StringFileInfo', 1, Buffer.alloc(0), 0, [block('040904B0', 1, Buffer.alloc(0), 0, strings)]),
    block('VarFileInfo', 1, Buffer.alloc(0), 0, [block('Translation', 0, translation, 4)]),
  ]);
}

/** An object file for the Go linker, with one section ".rsrc". */
export function windowsResources(ico: Buffer, manifest: string, version: string, words: Readonly<Record<string, string>>): Buffer {
  const count = ico.readUInt16LE(4);
  const icons = Array.from({ length: count }, (_, i) => { const e = 6 + i * 16; return { head: ico.subarray(e, e + 12), data: ico.subarray(ico.readUInt32LE(e + 12), ico.readUInt32LE(e + 12) + ico.readUInt32LE(e + 8)) }; });
  const group = Buffer.concat([ico.subarray(0, 6), ...icons.map(({ head }, i) => { const id = Buffer.alloc(2); id.writeUInt16LE(i + 1); return Buffer.concat([head, id]); })]);
  const tree: readonly (readonly [number, readonly (readonly [number, Buffer])[]])[] = [
    [3, icons.map((x, i) => [i + 1, x.data] as const)], [14, [[1, group]]], [16, [[1, versionInfo(version, words)]]], [24, [[1, Buffer.from(manifest)]]],
  ];
  const leaves = tree.flatMap(([, items]) => items.map(([, data]) => data));
  const dirs = 16 + tree.length * 8 + tree.reduce((n, [, items]) => n + 16 + items.length * 8, 0) + leaves.length * 24;
  const table = Buffer.alloc(dirs + leaves.length * 16);
  const directory = (at: number, items: readonly (readonly [number, number, boolean])[]): void => {
    table.writeUInt16LE(items.length, at + 14);
    items.forEach(([id, to, deeper], i) => { table.writeUInt32LE(id, at + 16 + i * 8); table.writeUInt32LE((to | (deeper ? 0x80000000 : 0)) >>> 0, at + 20 + i * 8); });
  };
  let level2 = 16 + tree.length * 8, level3 = level2 + tree.reduce((n, [, items]) => n + 16 + items.length * 8, 0), leaf = dirs, data = table.length;
  const moves: number[] = [];
  directory(0, tree.map(([type], i) => [type, level2 + tree.slice(0, i).reduce((n, [, items]) => n + 16 + items.length * 8, 0), true]));
  for (const [, items] of tree) {
    directory(level2, items.map(([id], i) => [id, level3 + i * 24, true]));
    level2 += 16 + items.length * 8;
    for (const [, bytes] of items) {
      directory(level3, [[0x409, leaf, false]]);
      table.writeUInt32LE(data, leaf); table.writeUInt32LE(bytes.length, leaf + 4);
      moves.push(leaf);
      level3 += 24; leaf += 16; data += Math.ceil(bytes.length / 8) * 8;
    }
  }
  const section = Buffer.concat([table, ...leaves.map((l) => fill(l, 8))]);
  // Head of the file, one section, the data, the places that the linker must move, and one name.
  const head = Buffer.alloc(60), relocations = Buffer.alloc(moves.length * 10), symbol = Buffer.alloc(18);
  head.writeUInt16LE(0x8664, 0); head.writeUInt16LE(1, 2); head.writeUInt32LE(60 + section.length + relocations.length, 8); head.writeUInt32LE(1, 12);
  head.write('.rsrc', 20, 'latin1'); head.writeUInt32LE(section.length, 36); head.writeUInt32LE(60, 40); head.writeUInt32LE(60 + section.length, 44); head.writeUInt16LE(moves.length, 52); head.writeUInt32LE(0x40000040, 56);
  moves.forEach((m, i) => { relocations.writeUInt32LE(m, i * 10); relocations.writeUInt16LE(3, i * 10 + 8); });
  symbol.write('.rsrc', 0, 'latin1'); symbol.writeInt16LE(1, 12); symbol.writeUInt8(3, 16);
  const names = Buffer.alloc(4); names.writeUInt32LE(4);
  return Buffer.concat([head, section, relocations, symbol, names]);
}
