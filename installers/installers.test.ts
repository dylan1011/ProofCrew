import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { pack } from '../docs/build/pack.ts';
import { buildInstallers } from './build.ts';
import { zip } from './formats.ts';

const one = pack(), files = buildInstallers(one), room = fs.mkdtempSync(path.join(os.tmpdir(), 'proofcrew-try-'));
after(() => fs.rmSync(room, { recursive: true, force: true }));
const save = (end: string): string => { const found = [...files].find(([n]) => n.endsWith(end)); assert.ok(found, end); const file = path.join(room, found[0]); fs.writeFileSync(file, found[1]); return file; };

test('the same source makes the same files', () => {
  const again = buildInstallers(one);
  for (const [name, data] of files) assert.ok(again.get(name)?.equals(data), name);
});

test('Linux: the package holds a program that starts, belongs to root, and names what it needs', () => {
  const deb = save('.deb'), root = path.join(room, 'linux');
  execFileSync('dpkg-deb', ['-x', deb, root]);
  assert.equal(execFileSync(path.join(root, 'usr/bin/proofcrew'), ['--version'], { encoding: 'utf8' }).trim(), one.version);
  assert.match(execFileSync('dpkg-deb', ['-f', deb, 'Depends'], { encoding: 'utf8' }), /nodejs \(>= 18\), npm, git, bubblewrap, socat/);
  for (const line of execFileSync('dpkg-deb', ['-c', deb], { encoding: 'utf8' }).trim().split('\n')) assert.match(line, /^[-dl]rw[x-]r-[x-]r-[x-] root\/root|^lrwxrwxrwx root\/root/, line);
});

test('Mac: the app asks for Node.js, then for the setup, then opens the office', () => {
  const home = path.join(room, 'home'), bin = path.join(room, 'bin'), said = path.join(room, 'said');
  fs.mkdirSync(home); fs.mkdirSync(bin);
  execFileSync('python3', ['-I', '-c', 'import sys,zipfile,os\nz=zipfile.ZipFile(sys.argv[1])\nfor i in z.infolist():\n  p=z.extract(i,sys.argv[2]); os.chmod(p,i.external_attr>>16&0o777)', save('.zip'), room]);
  const app = path.join(room, 'ProofCrew.app/Contents'), launch = path.join(app, 'MacOS/ProofCrew');
  assert.ok((fs.statSync(launch).mode & 0o111) !== 0, 'the program may run');
  // The two programs of the Mac are replaced by stand-ins that write down what they were asked.
  const script = path.join(app, 'MacOS/try');
  fs.writeFileSync(script, fs.readFileSync(launch, 'utf8').replaceAll('/usr/bin/open', `${bin}/open`).replaceAll('/usr/bin/osascript', `${bin}/osascript`));
  for (const name of ['open', 'osascript']) { fs.writeFileSync(path.join(bin, name), `#!/bin/sh\nprintf '%s|' ${name} "$@" >> '${said}'\n`); fs.chmodSync(path.join(bin, name), 0o755); }
  const node = path.dirname(process.execPath);
  for (const shell of ['bash', 'dash']) {
    fs.rmSync(home, { recursive: true, force: true }); fs.mkdirSync(home);
    const start = (more: Record<string, string>) => { fs.rmSync(said, { force: true }); const r = spawnSync(shell, [script], { env: { HOME: home, PATH: '/usr/bin:/bin', ...more }, encoding: 'utf8' }); return { code: r.status, text: r.stderr, said: fs.existsSync(said) ? fs.readFileSync(said, 'utf8') : '' }; };
    const only = path.join(room, `only-${shell}`);
    fs.mkdirSync(only);
    for (const t of ['dirname', 'mkdir', 'cat', 'cp', 'mv', 'ln', 'chmod', 'mktemp']) fs.symlinkSync(execFileSync('which', [t], { encoding: 'utf8' }).trim(), path.join(only, t));
    fs.writeFileSync(path.join(only, 'node'), '#!/bin/sh\nexit 1\n'); fs.chmodSync(path.join(only, 'node'), 0o755);
    if (!fs.existsSync('/usr/local/bin/node') && !fs.existsSync('/opt/homebrew/bin/node')) {
      const old = spawnSync(`/usr/bin/${shell}`, [script], { env: { HOME: home, PATH: only }, encoding: 'utf8' });
      assert.equal(old.status, 1, old.stderr);
      assert.match(fs.readFileSync(said, 'utf8'), /needs Node\.js 18[\s\S]*nodejs\.org/);
      assert.deepEqual(fs.readdirSync(home), [], 'nothing was written');
    }
    const first = start({ PATH: `${node}:/usr/bin:/bin` });
    assert.equal(first.code, 0, first.text);
    assert.match(first.said, /^open\|-a\|Terminal\|.*setup\.command\|$/);
    assert.equal(spawnSync('sh', ['-n', path.join(home, 'Library/Application Support/ProofCrew/setup.command')]).status, 0);
    assert.equal(execFileSync(path.join(home, '.local/bin/proofcrew'), ['--version'], { encoding: 'utf8', env: { PATH: `${node}:/usr/bin:/bin`, HOME: home } }).trim(), one.version);
    // A second start before the setup is finished changes nothing and asks again.
    assert.equal(start({ PATH: `${node}:/usr/bin:/bin` }).code, 0);
    fs.mkdirSync(path.join(home, '.proofcrew'), { recursive: true });
    fs.writeFileSync(path.join(home, '.proofcrew/settings.json'), '{}');
    fs.writeFileSync(path.join(home, `Library/Application Support/ProofCrew/${one.version}/bin/proofcrew.js`), 'console.error(process.argv.slice(2).join()); process.exitCode = 3');
    const broken = start({ PATH: `${node}:/usr/bin:/bin` });
    assert.equal(broken.code, 1);
    assert.match(broken.said, /The office did not open\. office/);
  }
});

test('Windows: a 64 bit program with icon, version and the Linux package inside', () => {
  const [, exe] = [...files].find(([n]) => n.endsWith('.exe')) ?? [], [, deb] = [...files].find(([n]) => n.endsWith('.deb')) ?? [];
  assert.ok(exe && deb);
  const pe = exe.readUInt32LE(60);
  assert.equal(exe.toString('latin1', pe, pe + 4), 'PE\0\0');
  assert.equal(exe.readUInt16LE(pe + 4), 0x8664);
  assert.ok(exe.readUInt32LE(pe + 24 + 112 + 16) > 0, 'it has resources');
  assert.ok(exe.includes(deb), 'the package is inside');
  assert.ok(exe.includes(Buffer.from(`ProductVersion\0`, 'utf16le')) && exe.includes(Buffer.from(one.version, 'utf16le')));
});

test('a ZIP never gets a name that leaves its folder', () => {
  for (const name of ['/a', '../a', 'a/../../b']) assert.throws(() => zip([{ name, data: Buffer.alloc(0) }]), /safe name/);
});
