// @ts-check
// Safe work with files: whole files or nothing, one writer at a time, and locks that know which program holds them.
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fail } from './errors.js';

/** @param {unknown} e */
const codeOf = (e) => (e instanceof Error && 'code' in e ? String(e.code) : '');
/** @param {number} ms Waits without giving other work a turn, so it is only for moments. */
const pause = (ms) => { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); };

/** A folder that only the user can open. Folders from older versions are closed too. @param {string} dir */
export function privateFolder(dir) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  if ((fs.statSync(dir).mode & 0o077) === 0) return;
  // Some disks, for example a Windows disk in WSL2, have no such rights. The work goes on there.
  try { fs.chmodSync(dir, 0o700); } catch (e) { if (!['EPERM', 'ENOTSUP', 'EINVAL', 'EROFS'].includes(codeOf(e))) throw e; }
}

/** A crash or a power cut leaves the old file or the new one, never a half. @param {string} file @param {string} text @param {number} [mode] */
export function writeWhole(file, text, mode = 0o600) {
  const temp = `${file}.${process.pid}-${crypto.randomBytes(4).toString('hex')}.tmp`;
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    const fd = fs.openSync(temp, 'wx', mode);
    try { fs.writeFileSync(fd, text); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    fs.renameSync(temp, file);
  } catch (e) {
    fs.rmSync(temp, { force: true });
    if (['ENOSPC', 'EDQUOT', 'EROFS', 'EACCES', 'EPERM', 'EIO'].includes(codeOf(e))) throw fail('PC318', `${file} cannot be saved (${codeOf(e)}).`, e);
    throw e;
  }
}

/** Removes half files of programs that crashed. @param {string} file */
export function removeOldTemps(file) {
  const folder = path.dirname(file), name = path.basename(file);
  if (!fs.existsSync(folder)) return;
  for (const f of fs.readdirSync(folder)) {
    if (!f.startsWith(`${name}.`) || !f.endsWith('.tmp')) continue;
    const full = path.join(folder, f), stat = fs.lstatSync(full, { throwIfNoEntry: false });
    if (stat?.isFile() && Date.now() - stat.mtimeMs > 3600_000) fs.rmSync(full, { force: true });
  }
}

/** @type {Set<string>} */
const said = new Set();
/**
 * Reads a small JSON file. A missing file is normal. A damaged one is kept under another name before anything can
 * replace it, because the user may want to repair it.
 * @template T @param {string} file @param {T} fallback @returns {any}
 */
export function readJson(file, fallback) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch (e) { if (codeOf(e) === 'ENOENT') return fallback; throw e; }
  try { return JSON.parse(text); } catch (e) {
    const copy = `${file}.damaged`;
    if (!said.has(file + text)) {
      said.add(file + text);
      fs.copyFileSync(file, copy);
      process.stderr.write(`${file} is damaged and is not used: ${e instanceof Error ? e.message : String(e)}. A copy is in ${copy}\n`);
    }
    return fallback;
  }
}

// ---- which program is it?
/** @type {string | undefined} */
let boot;
/**
 * A number of a program is used again later. The number together with the time of its start is not.
 * Returns null when the program is gone, and an empty text when this computer does not tell the time of the start.
 * @param {number} pid @returns {string | null}
 */
export function programId(pid) {
  if (!Number.isInteger(pid) || pid < 1) return null;
  if (process.platform === 'linux') {
    let stat;
    try { stat = fs.readFileSync(`/proc/${pid}/stat`, 'utf8'); } catch (e) { if (['ENOENT', 'ESRCH'].includes(codeOf(e)) && fs.existsSync('/proc/self/stat')) return null; }
    if (stat) {
      // The name of a program can have spaces and brackets, so the fields begin after the last bracket.
      const rest = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
      if (['Z', 'X'].includes(rest[0] ?? '')) return null; // finished, but nobody has collected it
      boot ??= fs.existsSync('/proc/sys/kernel/random/boot_id') ? fs.readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim() : '';
      return `${boot}:${rest[19]}`;
    }
  }
  try { process.kill(pid, 0); } catch (e) { if (codeOf(e) !== 'EPERM') return null; }
  const r = spawnSync('ps', ['-o', 'stat=,lstart=', '-p', String(pid)], { encoding: 'utf8', env: { ...process.env, LC_ALL: 'C' } });
  if (r.error || typeof r.stdout !== 'string' || !r.stdout.trim()) return '';
  const [, state = '', started = ''] = /^(\S+)\s+(.*)$/.exec(r.stdout.trim()) ?? [];
  return state.startsWith('Z') ? null : started.trim();
}

/** @param {number} pid */
export const programLine = (pid) => `${pid} ${programId(pid) ?? ''}`.trim();
/** "123 identity" from a file. Returns the number only when it is still the same program. @param {string} line @returns {{ pid: number, sure: boolean } | null} */
export function programOf(line) {
  const [, number = '', id = ''] = /^(\d+)(?: (.+))?$/.exec(line.trim()) ?? [], pid = Number(number), now = programId(pid);
  if (now === null || (id && now && id !== now)) return null;
  return { pid, sure: Boolean(id && now) };
}

// ---- locks
/** @param {string} lock @returns {{ text: string, pid: number | null } | null} Null when there is no lock. */
function look(lock) {
  let text, stat;
  try { text = fs.readFileSync(lock, 'utf8'); stat = fs.statSync(lock); } catch (e) { if (codeOf(e) === 'ENOENT') return null; throw e; }
  const p = programOf(text);
  // A lock without the time of the start, from an older version, is dead when the computer was started after it.
  const old = p !== null && !p.sure && stat.mtimeMs < Date.now() - os.uptime() * 1000 - 5000;
  return { text, pid: p && !old ? p.pid : null };
}
/** The number of the living program that holds this lock, or null. @param {string} lock */
export const lockPid = (lock) => look(lock)?.pid ?? null;

/**
 * Takes a lock or returns null when a living program has it. Two programs can never both get it.
 * @param {string} lock @returns {(() => void) | null}
 */
export function tryLock(lock) {
  const mine = `${programLine(process.pid)}\n`, temp = `${lock}.${process.pid}-${crypto.randomBytes(4).toString('hex')}`;
  const release = () => { if (look(lock)?.text === mine) fs.rmSync(lock, { force: true }); };
  fs.mkdirSync(path.dirname(lock), { recursive: true, mode: 0o700 });
  fs.writeFileSync(temp, mine, { flag: 'wx', mode: 0o600 });
  try {
    for (let i = 0; i < 20; i++) {
      // A link appears complete and only when the name is free. That is why it is not simply written.
      try { fs.linkSync(temp, lock); return release; } catch (e) {
        if (['EPERM', 'ENOTSUP', 'EOPNOTSUPP', 'ENOSYS', 'EMLINK'].includes(codeOf(e))) {
          // A disk without links: the second best way.
          try { fs.writeFileSync(lock, mine, { flag: 'wx', mode: 0o600 }); return release; } catch (e2) { if (codeOf(e2) !== 'EEXIST') throw e2; }
        } else if (codeOf(e) !== 'EEXIST') throw e;
      }
      const held = look(lock);
      if (held?.pid) return null;
      if (held) {
        // Take the dead lock away. Another program may have done this a moment ago and put a new one there, so look at what was moved.
        const away = `${temp}-dead`;
        try { fs.renameSync(lock, away); } catch (e) { if (codeOf(e) === 'ENOENT') continue; throw e; }
        if (fs.readFileSync(away, 'utf8') !== held.text) { try { fs.linkSync(away, lock); } catch (e) { if (codeOf(e) !== 'EEXIST') throw e; } }
        fs.rmSync(away, { force: true });
      }
      pause(5 + Math.random() * 20);
    }
    return null;
  } finally { fs.rmSync(temp, { force: true }); }
}

/** Reads and changes a file while no other program can do the same. @template T @param {string} file @param {() => T} change @returns {T} */
export function alone(file, change) {
  const end = Date.now() + 5000;
  for (;;) {
    const release = tryLock(`${file}.lock`);
    if (release) { try { return change(); } finally { release(); } }
    if (Date.now() > end) throw fail('PC318', `${file} is used by another program (number ${lockPid(`${file}.lock`) ?? 'unknown'}).`);
    pause(20);
  }
}

/**
 * Reads a file that an agent wrote. A link could lead to a private file of the user, and ProofCrew itself is not locked in. So only a
 * real file inside the folder is read. @param {string} folder @param {string} name @param {number} [max]
 */
export function readOwn(folder, name, max = 5_000_000) {
  const full = path.join(folder, name), stat = fs.lstatSync(full);
  if (!stat.isFile() || stat.size > max || fs.realpathSync(path.dirname(full)) !== path.join(fs.realpathSync(folder), path.dirname(name)).replace(/\/\.?$/, '')) throw fail('PC320', `"${name}" is not a normal file of the project.`);
  return fs.readFileSync(full, 'utf8');
}
