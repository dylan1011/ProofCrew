// @ts-check
// Brings a new version with one command. It asks the website for the newest number, and nothing about the user is sent.
// The old version is kept until the new one has started, so a broken download cannot leave the computer without ProofCrew.
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fail, ProofCrewError } from './errors.js';
import { privateFolder, readJson, writeWhole } from './files.js';
import { callJson } from './http.js';
import { homeFile, listProjects } from './projects.js';
import { runnerPid } from './state.js';

/** @typedef {{ version: string, file: string, sha256: string, size: number, notes: string[] }} Latest */
/** @typedef {{ on: boolean, at: number, version: string }} Saved */

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DAY = 24 * 3600_000;
const MAX_SIZE = 100_000_000;
const NUMBER = /^(\d{1,5})\.(\d{1,5})\.(\d{1,5})$/;

/** @param {string} root @returns {Record<string, unknown>} */
const packageOf = (root) => { const p = /** @type {unknown} */ (JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))); return typeof p === 'object' && p !== null ? /** @type {Record<string, unknown>} */ (p) : {}; };
/** The address of the website, without a slash at the end, or ''. @param {Readonly<Record<string, string | undefined>>} [env] */
export const siteOf = (env = process.env) => String(env['PROOFCREW_SITE'] || packageOf(ROOT)['homepage'] || '').replace(/\/+$/, '');

/** @param {string} a @param {string} b Is a newer than b? */
export function isNewer(a, b) {
  const x = NUMBER.exec(a), y = NUMBER.exec(b);
  if (!x || !y) return false;
  for (let i = 1; i <= 3; i++) { const d = Number(x[i]) - Number(y[i]); if (d) return d > 0; }
  return false;
}

/** Nothing in the answer of a website is trusted before this. @param {unknown} data @returns {Latest} */
export function checkLatest(data) {
  const d = /** @type {Record<string, unknown>} */ (typeof data === 'object' && data !== null ? data : {}), { version, file, sha256, size, notes } = d;
  if (typeof version !== 'string' || !NUMBER.test(version) || file !== `proofcrew-${version}.tgz` || typeof sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(sha256) || typeof size !== 'number' || !Number.isInteger(size) || size < 1 || size > MAX_SIZE) throw fail('PC206', 'The website did not give a correct description of the newest version.');
  // Control signs could change what the terminal shows.
  return { version, file: String(file), sha256, size, notes: (Array.isArray(notes) ? notes : []).filter((n) => typeof n === 'string').slice(0, 12).map((n) => n.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').slice(0, 200)) };
}

/** @param {string} site @returns {Promise<Latest>} */
export async function newest(site) {
  if (!site) throw fail('PC205', 'This version does not know a website for updates yet. Install the new file as you did the first time.');
  try { return checkLatest(await callJson(`${site}/download/latest.json`, { timeoutMs: 8000, tries: 2 })); } catch (e) { throw e instanceof ProofCrewError ? e : fail('PC205', `The website could not be asked. ${e instanceof Error ? e.message : String(e)}`, e); }
}

/** @returns {Saved} */
const saved = () => { const s = /** @type {Partial<Saved> | null} */ (readJson(homeFile('update.json'), null)); return { on: s?.on !== false, at: typeof s?.at === 'number' ? s.at : 0, version: typeof s?.version === 'string' ? s.version : '' }; };
/** @param {Saved} s */
const save = (s) => { privateFolder(homeFile('')); writeWhole(homeFile('update.json'), JSON.stringify(s)); };
/** @param {boolean} on The daily look by the office. */
export const switchLook = (on) => save({ ...saved(), on });

/** For the office: the newer version that is known, or ''. It asks at most one time a day, and never makes the office wait. @param {string} version @param {string} [site] @param {() => number} [now] */
export function newerKnown(version, site = siteOf(), now = Date.now) {
  const s = saved();
  if (!site || !s.on) return '';
  if (Math.abs(now() - s.at) > DAY) {
    save({ ...s, at: now() }); // also when it fails, so a dead website is not asked every second
    newest(site).then((l) => save({ ...saved(), version: l.version }), () => { /* no internet is normal, the next day asks again */ });
  }
  return isNewer(s.version, version) ? s.version : '';
}

/** @param {string} program @param {string[]} args */
const run = (program, args) => spawnSync(program, args, { encoding: 'utf8', timeout: 300_000, cwd: os.tmpdir() });
/** @param {ReturnType<typeof run>} r */
const words = (r) => (r.stderr || r.error?.message || r.stdout || `code ${r.status}`).trim().slice(-400);

/** How this copy was installed. Only the way with npm can be updated by itself. @param {string} [root] @returns {'npm' | 'package' | 'source'} */
export function installedBy(root = ROOT) {
  const here = fs.realpathSync(root);
  if (path.basename(path.dirname(here)) !== 'node_modules') return here.startsWith('/usr/lib/') || here.includes('/Application Support/ProofCrew/') ? 'package' : 'source';
  const r = run('npm', ['root', '-g']);
  return r.status === 0 && r.stdout.trim() && fs.existsSync(r.stdout.trim()) && fs.realpathSync(r.stdout.trim()) === path.dirname(here) ? 'npm' : 'source';
}

/** Projects where a crew works now. An update would change the program under its feet. @returns {string[]} */
export const working = () => listProjects('').filter((p) => runnerPid(p.dir)).map((p) => p.name);

/** @param {string} site @param {Latest} l @param {string} target */
async function download(site, l, target) {
  let data;
  try {
    const r = await fetch(`${site}/download/${l.file}`, { redirect: 'error', signal: AbortSignal.timeout(180_000) });
    if (!r.ok || !r.body) throw fail('PC205', `The new version could not be downloaded. The website answered ${r.status}.`);
    const parts = [];
    let size = 0;
    for await (const part of r.body) { size += part.length; if (size > l.size) throw fail('PC206', 'The file is larger than the website said.'); parts.push(part); }
    data = Buffer.concat(parts);
  } catch (e) { throw e instanceof ProofCrewError ? e : fail('PC205', `The new version could not be downloaded. ${e instanceof Error ? e.message : String(e)}`, e); }
  if (data.length !== l.size || crypto.createHash('sha256').update(data).digest('hex') !== l.sha256) throw fail('PC206', 'The downloaded file is damaged or was changed on the way.');
  fs.writeFileSync(target, data, { mode: 0o600 });
  const inside = run('tar', ['-xOzf', target, 'package/package.json']);
  let name, version;
  try { ({ name, version } = JSON.parse(inside.stdout)); } catch { /* said in the next line */ }
  if (name !== 'proofcrew' || version !== l.version) throw fail('PC206', 'The downloaded file is not the version that the website named.');
}

/** Installs the new version. When it does not start, the old one is put back. @param {string} site @param {Latest} l @param {string} [root] */
export async function install(site, l, root = ROOT) {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'proofcrew-update-'))), file = path.join(tmp, l.file);
  const npm = (/** @type {string} */ f) => run('npm', ['install', '-g', '--ignore-scripts', '--no-audit', '--no-fund', f]);
  const starts = () => { const r = run(process.execPath, [path.join(root, 'bin/proofcrew.js'), '--version']); return r.status === 0 ? r.stdout.trim() : ''; };
  try {
    await download(site, l, file);
    try { fs.accessSync(path.dirname(root), fs.constants.W_OK); } catch (e) { throw fail('PC207', `Your user may not write in ${path.dirname(root)}.`, e); }
    const old = run('npm', ['pack', '--ignore-scripts', '--silent', '--pack-destination', tmp, root]), kept = old.status === 0 ? path.join(tmp, old.stdout.trim().split('\n').at(-1) ?? '') : '';
    if (!kept || !fs.existsSync(kept) || kept === file) throw fail('PC207', `The old version could not be saved first, so nothing was changed. ${words(old)}`);
    const r = npm(file);
    if (r.status === 0 && starts() === l.version) return;
    const back = npm(kept);
    throw fail('PC207', `The new version could not be installed. ${words(r)} ${back.status === 0 && starts() ? 'The old version is back.' : `The old version could not be put back: ${words(back)}`}`);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
