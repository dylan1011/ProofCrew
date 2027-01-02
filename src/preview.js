// @ts-check
// Starts the finished product so that a person or a browser can use it. It runs in a throwaway copy and without internet,
// like every other program that an agent wrote.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fail } from './errors.js';
import { locked } from './exec.js';

const START_MS = 60_000;
const KEEP = 20_000;

/** @typedef {{ url: string, port: number, output: () => string, stop: () => Promise<void>, ended: Promise<void> }} Product */

/** @param {string} url @returns {Promise<boolean>} */
async function answers(url) {
  try { const r = await fetch(url, { signal: AbortSignal.timeout(3000), redirect: 'manual' }); await r.body?.cancel(); return true; } catch { return false; } // not ready yet
}

/** A port that nobody uses now. On a Mac the room shares the ports of the computer, so a fixed number would stop the second product. @returns {Promise<number>} */
const freePort = () => new Promise((done, no) => {
  const s = net.createServer();
  s.once('error', no);
  s.listen(0, '127.0.0.1', () => { const a = s.address(); s.close(() => done(typeof a === 'object' && a ? a.port : 4300)); });
});

/**
 * @param {string} dir @param {{ command: string, sandbox: boolean, startMs?: number, online?: boolean, values?: Record<string, string> }} options "values" are secrets of the user, only for "proofcrew live".
 * @returns {Promise<Product>}
 */
export async function openProduct(dir, { command, sandbox, startMs = START_MS, online = false, values = {} }) {
  // Short names, because the path of a file socket has a limit of about 100 characters.
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'proofcrew-p-')));
  const room = path.join(base, 'app'), tmp = path.join(base, 't'), socket = path.join(tmp, 's');
  let text = '';
  /** @type {import('node:child_process').ChildProcess | null} */
  let child = null;
  /** @type {net.Server | null} */
  let door = null;
  /** @type {Set<net.Socket>} */
  const guests = new Set();
  let gone = false;
  /** @type {Promise<void>} */
  let ended = Promise.resolve();
  const clean = () => { if (gone) return; gone = true; for (const g of guests) g.destroy(); door?.close(); fs.rmSync(base, { recursive: true, force: true }); };
  try {
    fs.mkdirSync(tmp);
    await fs.promises.cp(dir, room, { recursive: true, verbatimSymlinks: true, mode: fs.constants.COPYFILE_FICLONE, filter: (src) => src !== path.join(dir, '.proofcrew') });
    fs.copyFileSync(new URL('./room.mjs', import.meta.url), path.join(tmp, 'room.mjs'));
    const args = [process.execPath, path.join(tmp, 'room.mjs'), socket, command];
    /** @type {[string, string[]]} */
    const [cmd, all] = sandbox ? locked(room, tmp, args, { online }) : [process.execPath, args.slice(1)];
    /** @type {Record<string, string>} */
    const env = { ...values, PORT: String(await freePort()), TMPDIR: tmp, ...(sandbox && !online && process.platform === 'linux' ? { ROOM_OWN_NETWORK: '1' } : {}) };
    for (const k of ['PATH', 'HOME', 'LANG', 'LC_ALL', 'TERM', 'USER', 'SHELL']) { const v = process.env[k]; if (v) env[k] = v; }
    const program = spawn(cmd, all, { cwd: room, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    child = program;
    ended = new Promise((/** @type {(value: void) => void} */ done) => { program.once('exit', () => done()); program.once('error', (e) => { text += `\n${e.message}`; done(); }); });
    for (const s of [program.stdout, program.stderr]) s?.on('data', (d) => { text = (text + d).slice(-KEEP); });
    void ended.then(clean);

    const entry = net.createServer((from) => {
      // The product can write in this folder. A link in place of the socket would lead out of the room, for example to Docker.
      if (!fs.lstatSync(socket, { throwIfNoEntry: false })?.isSocket()) { from.on('error', () => from.destroy()); from.destroy(); return; }
      guests.add(from);
      const to = net.connect(socket);
      const close = () => { from.destroy(); to.destroy(); guests.delete(from); };
      for (const s of [from, to]) { s.on('error', close); s.on('close', close); }
      from.pipe(to).pipe(from);
    });
    door = entry;
    await new Promise((done, no) => { entry.once('error', no); entry.listen(0, '127.0.0.1', () => done(undefined)); });
    const address = entry.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    const url = `http://127.0.0.1:${port}/`;
    const until = Date.now() + startMs;
    while (!(await answers(url))) {
      if (gone) throw fail('PC504', `The product ended before it could be used. Its last words:\n${text.trim().slice(-1500)}`);
      if (Date.now() > until) throw fail('PC504', `The product did not open a page in ${Math.round(startMs / 1000)} seconds. Its last words:\n${text.trim().slice(-1500)}`);
      await new Promise((r) => { setTimeout(r, 300); });
    }
    const over = ended;
    return { url, port, output: () => text, ended: over, stop: async () => { end(program); await over; clean(); } };
  } catch (error) { if (child) { end(child); await ended; } clean(); throw error; }
}

/** Stops the program and everything it started. @param {import('node:child_process').ChildProcess} child */
function end(child) {
  const { pid } = child;
  if (!pid) return;
  const kill = (/** @type {NodeJS.Signals} */ signal) => { try { process.kill(-pid, signal); } catch (e) { if (/** @type {NodeJS.ErrnoException} */ (e).code !== 'ESRCH') throw e; } };
  kill('SIGTERM');
  setTimeout(() => { if (child.exitCode === null && child.signalCode === null) kill('SIGKILL'); }, 2500).unref();
}
