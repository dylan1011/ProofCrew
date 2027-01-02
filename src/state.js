// @ts-check
// Everything ProofCrew knows about a project is saved in <project>/.proofcrew.
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fail } from './errors.js';
import { lockPid, privateFolder, programLine, programOf, removeOldTemps, tryLock, writeWhole } from './files.js';
import { cleanLine } from './logger.js';

/** @typedef {Record<string, any>} State The parts of the state have no strict types yet. */
export { lockPid };

export const paths = (/** @type {string} */ dir) => {
  const base = path.join(dir, '.proofcrew');
  return {
    base,
    state: path.join(base, 'state.json'),
    log: path.join(base, 'log.txt'),
    lock: path.join(base, 'lock'),
    children: path.join(base, 'children'),
    inbox: path.join(base, 'inbox'),
    worklog: path.join(base, 'worklog.md'),
    office: path.join(base, 'office.json'),
    watch: path.join(base, 'watch.json'),
    watchLock: path.join(base, 'watch-lock'),
    pictures: path.join(base, 'pictures'),
    checkpoints: path.join(base, 'checkpoints'),
    watchStop: path.join(base, 'watch-stop'),
    stop: path.join(base, 'STOP'),
    report: path.join(base, 'report.md'),
  };
};

const LISTS = ['firstTry', 'bugs', 'accepted', 'tickets', 'meetings', 'guidance', 'reviews', 'ideas', 'journal', 'notes', 'talks', 'together', 'chat', 'decisions', 'handover', 'handled'];
const MAPS = ['active', 'since', 'costs', 'models'];
export const STATE_VERSION = 2;

/**
 * Says what is wrong with a state that was read from a file, and adds the parts that older versions did not have.
 * @param {unknown} data @returns {State}
 */
export function completeState(data) {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) throw new TypeError('It holds no project');
  const s = /** @type {State} */ (data);
  if (typeof s['version'] === 'number' && s['version'] > STATE_VERSION) throw fail('PC319', 'This project was made by a newer version of ProofCrew. Install the newest version to open it.');
  if (typeof s['status'] !== 'string' || !s['status']) throw new TypeError('The status is missing');
  if (typeof s['config'] !== 'object' || s['config'] === null) throw new TypeError('The settings of the project are missing');
  for (const k of LISTS) if (s[k] === undefined || s[k] === null) s[k] = []; else if (!Array.isArray(s[k])) throw new TypeError(`"${k}" is not a list`);
  for (const k of MAPS) if (s[k] === undefined || s[k] === null) s[k] = {}; else if (typeof s[k] !== 'object') throw new TypeError(`"${k}" is wrong`);
  for (const k of ['spent', 'calls', 'phase']) if (s[k] === undefined || s[k] === null) s[k] = 0; else if (!Number.isFinite(s[k]) || s[k] < 0) throw new TypeError(`"${k}" is not a number`);
  if (s['plan'] && !Array.isArray(s['plan'].phases)) throw new TypeError('The plan has no phases');
  for (const k of ['huddle', 'exam', 'grade']) s[k] ??= null;
  s['idea'] ??= '';
  return s;
}

/** Null when there is no project here. @param {string} dir @returns {State | null} */
export function loadState(dir) {
  const file = paths(dir).state;
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch (e) { if (e instanceof Error && 'code' in e && ['ENOENT', 'ENOTDIR'].includes(String(e.code))) return null; throw e; }
  try { return completeState(JSON.parse(text)); } catch (e) {
    if (e instanceof Error && 'code' in e && e.code === 'PC319') throw e;
    throw fail('PC314', `The saved progress in ${file} cannot be read. ${e instanceof Error ? e.message : String(e)}`, e);
  }
}

/** @param {string} dir @param {State} state */
export function saveState(dir, state) {
  const p = paths(dir);
  privateFolder(p.base);
  // The time is always written, because it shows if a crew has disappeared.
  state['updated'] = new Date().toISOString();
  writeWhole(p.state, JSON.stringify(state, null, 2));
}

const MAX_LOG = 10 * 1024 * 1024;
let logFailed = false;
/** The log for people. Keys and control signs are taken out, because the texts come from many places. @param {string} dir @param {string} message */
export function log(dir, message) {
  const p = paths(dir);
  try {
    privateFolder(p.base);
    const stat = fs.statSync(p.log, { throwIfNoEntry: false });
    if (stat && stat.size > MAX_LOG) fs.renameSync(p.log, `${p.log}.1`);
    fs.appendFileSync(p.log, `${new Date().toISOString()}  ${cleanLine(message)}\n`, { mode: 0o600 });
  } catch (e) {
    // A full disk must not stop the crew at a log line. It is said one time, and not hidden.
    if (!logFailed) process.stderr.write(`The log cannot be written: ${e instanceof Error ? e.message : String(e)}\n`);
    logFailed = true;
  }
}

export const runnerPid = (/** @type {string} */ dir) => lockPid(paths(dir).lock);

/** @param {string} dir @param {string} [lock] @returns {() => void} */
export function takeLock(dir, lock = paths(dir).lock) {
  privateFolder(paths(dir).base);
  const release = tryLock(lock);
  if (!release) throw fail('PC305', 'ProofCrew is already running in this folder.');
  removeOldTemps(paths(dir).state);
  return release;
}

/** If the runner was killed, its agents may still be working. The next start stops them. @param {string} dir @param {Iterable<number>} pids */
export function rememberChildren(dir, pids) { writeWhole(paths(dir).children, [...pids].map(programLine).join('\n')); }

/** @param {string} dir */
export function stopLeftovers(dir) {
  const { children } = paths(dir);
  if (!fs.existsSync(children)) return;
  const lines = fs.readFileSync(children, 'utf8').split('\n').filter((l) => l.trim());
  fs.rmSync(children, { force: true });
  for (const line of lines) {
    const p = programOf(line);
    if (!p || p.pid < 2) continue;
    // Without the time of the start, the number may belong to another program now. Then its command must be ours.
    if (!p.sure && !/proofcrew/i.test(String(spawnSync('ps', ['-ww', '-o', 'command=', '-p', String(p.pid)]).stdout))) continue;
    try { process.kill(-p.pid, 'SIGKILL'); } catch { /* it ended a moment ago */ }
  }
}

/** The office and the terminal talk to the runner by leaving small files. @param {string} dir @param {Record<string, unknown>} item */
export function post(dir, item) {
  privateFolder(paths(dir).base);
  const name = `${String(Date.now()).padStart(15, '0')}-${String(process.hrtime.bigint()).padStart(20, '0')}-${crypto.randomBytes(3).toString('hex')}.json`;
  writeWhole(path.join(paths(dir).inbox, name), JSON.stringify(item));
}

/**
 * The waiting messages, the oldest first. They stay until removeMessages, so a crash cannot lose one.
 * @param {string} dir @returns {{ name: string, item: Record<string, unknown> }[]}
 */
export function readMessages(dir) {
  const { inbox } = paths(dir);
  if (!fs.existsSync(inbox)) return [];
  removeOldTemps(path.join(inbox, 'x'));
  return fs.readdirSync(inbox, { withFileTypes: true }).filter((f) => f.isFile() && f.name.endsWith('.json')).map((f) => f.name).sort().flatMap((name) => {
    /** @type {unknown} */
    let item;
    try { item = JSON.parse(fs.readFileSync(path.join(inbox, name), 'utf8')); } catch { item = null; }
    if (typeof item === 'object' && item !== null && !Array.isArray(item)) return [{ name, item: /** @type {Record<string, unknown>} */ (item) }];
    log(dir, `A message in the inbox could not be read and was removed: ${name}`);
    fs.rmSync(path.join(inbox, name), { force: true });
    return [];
  });
}
/** @param {string} dir @param {readonly string[]} names */
export function removeMessages(dir, names) { for (const n of names) fs.rmSync(path.join(paths(dir).inbox, path.basename(n)), { force: true }); }
export const hasMessages = (/** @type {string} */ dir) => fs.existsSync(paths(dir).inbox) && fs.readdirSync(paths(dir).inbox).some((f) => f.endsWith('.json'));

export const stopRequested = (/** @type {string} */ dir) => fs.existsSync(paths(dir).stop);
