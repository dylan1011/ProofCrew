// Makes the installers for every system: npm run installers
// It needs Go (for the Windows program) and dpkg-deb (for the Linux package). Everything goes to installers/dist.
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pack, type Package } from '../docs/build/pack.ts';
import { windowsResources, zip, type Entry } from './formats.ts';

const HERE = fileURLToPath(new URL('./', import.meta.url));
const read = (...parts: string[]): Buffer => fs.readFileSync(path.join(HERE, ...parts));
const MAIL = 'dylan1011@users.noreply.github.com';
// One fixed time, so the same source makes the same files.
const EPOCH = '1798416000';

function filesIn(dir: string, base = dir): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).flatMap((e) => (e.isDirectory() ? filesIn(path.join(dir, e.name), base) : [path.relative(base, path.join(dir, e.name))]));
}

export function linuxPackage(tool: string, version: string, room: string): Buffer {
  const root = path.join(room, 'deb');
  const put = (to: string, data: Buffer | string, mode = 0o644): void => { const file = path.join(root, to); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, data); fs.chmodSync(file, mode); };
  for (const f of filesIn(tool)) put(`usr/lib/proofcrew/${f}`, fs.readFileSync(path.join(tool, f)), f.startsWith('bin/') ? 0o755 : 0o644);
  fs.mkdirSync(path.join(root, 'usr/bin'), { recursive: true });
  fs.symlinkSync('../lib/proofcrew/bin/proofcrew.js', path.join(root, 'usr/bin/proofcrew'));
  put('usr/bin/proofcrew-open', read('linux/proofcrew-open'), 0o755);
  put('usr/share/applications/proofcrew.desktop', read('linux/proofcrew.desktop'));
  put('usr/share/icons/hicolor/scalable/apps/proofcrew.svg', fs.readFileSync(path.join(tool, 'src/logo.svg')));
  put('usr/share/doc/proofcrew/copyright', fs.readFileSync(path.join(tool, 'LICENSE')));
  const size = filesIn(root).reduce((n, f) => n + Math.ceil(fs.lstatSync(path.join(root, f)).size / 1024), 0);
  put('DEBIAN/control', read('linux/control').toString().replace('@VERSION@', version).replace('@SIZE@', String(size)).replace('@MAIL@', MAIL));
  for (const d of [root, ...fs.readdirSync(root, { recursive: true, encoding: 'utf8' }).map((f) => path.join(root, f))]) if (fs.lstatSync(d).isDirectory()) fs.chmodSync(d, 0o755);
  const out = path.join(room, 'out.deb');
  // gzip can be read by every Debian and Ubuntu, also by old ones.
  execFileSync('dpkg-deb', ['--root-owner-group', '-Zgzip', '-z9', '--build', root, out], { env: { ...process.env, SOURCE_DATE_EPOCH: EPOCH }, stdio: ['ignore', 'ignore', 'inherit'] });
  return fs.readFileSync(out);
}

export function macApp(tool: string, version: string): Buffer {
  const at = 'ProofCrew.app/Contents/', fit = (b: Buffer): Buffer => Buffer.from(b.toString().replaceAll('@VERSION@', version));
  const entries: Entry[] = [
    { name: `${at}Info.plist`, data: fit(read('mac/Info.plist')) }, { name: `${at}PkgInfo`, data: Buffer.from('APPL????') },
    { name: `${at}MacOS/ProofCrew`, data: fit(read('mac/launch.sh')), run: true }, { name: `${at}Resources/proofcrew.icns`, data: read('icons/proofcrew.icns') },
    ...filesIn(tool).map((f): Entry => ({ name: `${at}Resources/proofcrew/${f}`, data: fs.readFileSync(path.join(tool, f)), run: f.startsWith('bin/') })),
  ];
  return zip(entries);
}

const MANIFEST = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<assembly xmlns="urn:schemas-microsoft-com:asm.v1" manifestVersion="1.0"><trustInfo xmlns="urn:schemas-microsoft-com:asm.v3"><security><requestedPrivileges><requestedExecutionLevel level="asInvoker" uiAccess="false"/></requestedPrivileges></security></trustInfo><compatibility xmlns="urn:schemas-microsoft-com:compatibility.v1"><application><supportedOS Id="{8e0f7a12-bfb3-4fe8-b9a5-48fd50a15a9a}"/></application></compatibility></assembly>`;

export function windowsProgram(deb: Buffer, version: string, room: string): Buffer {
  const source = path.join(HERE, 'windows'), work = path.join(room, 'windows');
  fs.mkdirSync(path.join(work, 'payload'), { recursive: true });
  for (const f of ['go.mod', 'app.go', 'main_windows.go']) fs.copyFileSync(path.join(source, f), path.join(work, f));
  fs.writeFileSync(path.join(work, 'payload/proofcrew.deb'), deb);
  fs.writeFileSync(path.join(work, 'payload/version.txt'), version);
  fs.writeFileSync(path.join(work, 'icon_windows_amd64.syso'), windowsResources(read('icons/proofcrew.ico'), MANIFEST, version, { CompanyName: 'ProofCrew', FileDescription: 'ProofCrew', FileVersion: version, InternalName: 'ProofCrew', LegalCopyright: 'Copyright (c) 2026 Dylan Butelho. MIT license.', OriginalFilename: 'ProofCrew.exe', ProductName: 'ProofCrew', ProductVersion: version }));
  const env = { ...process.env, GOOS: 'windows', GOARCH: 'amd64', CGO_ENABLED: '0', GOFLAGS: '-mod=mod', GOPROXY: 'off' };
  execFileSync('go', ['vet', '.'], { cwd: work, env, stdio: ['ignore', 'ignore', 'inherit'] });
  execFileSync('go', ['build', '-trimpath', '-buildvcs=false', '-ldflags', '-s -w -buildid=', '-o', 'out.exe', '.'], { cwd: work, env, stdio: ['ignore', 'ignore', 'inherit'] });
  return fs.readFileSync(path.join(work, 'out.exe'));
}

export function buildInstallers(one: Package = pack()): Map<string, Buffer> {
  const room = fs.mkdtempSync(path.join(os.tmpdir(), 'proofcrew-installers-'));
  try {
    const tgz = path.join(room, 'tool.tgz');
    fs.writeFileSync(tgz, one.data);
    execFileSync('tar', ['-xzf', tgz, '-C', room]);
    const tool = path.join(room, 'package');
    const deb = linuxPackage(tool, one.version, room);
    return new Map([
      [`ProofCrew-Setup-${one.version}.exe`, windowsProgram(deb, one.version, room)],
      [`ProofCrew-${one.version}-mac.zip`, macApp(tool, one.version)],
      [`proofcrew_${one.version}_all.deb`, deb],
      [one.file, one.data],
    ]);
  } finally { fs.rmSync(room, { recursive: true, force: true }); }
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = buildInstallers(), out = path.join(HERE, 'dist');
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out);
  for (const [name, data] of files) { fs.writeFileSync(path.join(out, name), data); process.stdout.write(`${name}  ${Math.round(data.length / 1024)} KB  ${crypto.createHash('sha256').update(data).digest('hex')}\n`); }
}
