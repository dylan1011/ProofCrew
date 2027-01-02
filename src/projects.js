// @ts-check
// The list of projects on this computer. It holds folder names only; everything else is read from each project.
import { levelOf } from './stages.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { alone, privateFolder, readJson, writeWhole } from './files.js';
import { loadState, paths, runnerPid } from './state.js';

/** @param {string} name */
export const homeFile = (name) => path.join(process.env['PROOFCREW_HOME'] || path.join(os.homedir(), '.proofcrew'), name);
const file = () => homeFile('projects.json');
/** @returns {string[]} */
const folders = () => { const list = readJson(file(), []); return Array.isArray(list) ? list.filter((d) => typeof d === 'string') : []; };

/** @param {string} dir */
export function rememberProject(dir) {
  if (folders().includes(dir)) return;
  privateFolder(homeFile(''));
  alone(file(), () => { const all = folders(); if (!all.includes(dir)) writeWhole(file(), JSON.stringify([...all, dir], null, 2)); });
}

export const isProject = (/** @type {string} */ dir) => folders().includes(dir);

/** "running" in the file but no program that runs it: the computer or the program was stopped. @param {string} dir @param {{ status: string, updated?: string }} s */
export function realStatus(dir, s) {
  if (!['running', 'starting', 'planning'].includes(s.status) || runnerPid(dir)) return s.status;
  // A new program needs a moment. A time that is missing or in the future says nothing, so it does not count as new.
  const age = Date.now() - Date.parse(s.updated ?? '');
  return age >= 0 && age <= 5000 ? s.status : 'interrupted';
}

/** @typedef {{ level?: string, name: string, status: string, updated: string, ready: boolean | null, phase: number, phases: number, open: number, fixed: number, spent: number, budget: number, last: string }} Row */
/** The office asks every second, and a state can be large. It is read again only after a change. @type {Map<string, { mark: string, row: Row }>} */
const known = new Map();

/** @param {string} dir @returns {Row | null} */
function rowOf(dir) {
  const stat = fs.statSync(paths(dir).state, { throwIfNoEntry: false });
  if (!stat) { known.delete(dir); return null; } // a deleted project is left out
  const mark = `${stat.ino}-${stat.mtimeMs}-${stat.size}`, old = known.get(dir);
  if (old?.mark === mark) return old.row;
  /** @type {Row} */
  let row;
  try {
    const s = /** @type {Record<string, any>} */ (loadState(dir)), n = (/** @type {string} */ x) => s['bugs'].filter((/** @type {{ status: string }} */ b) => b.status === x).length;
    row = { level: levelOf(s['config']), name: s['plan']?.name ?? 'New project', status: s['status'], updated: s['updated'] ?? '', ready: s['ready'] ?? null, phase: s['phase'], phases: s['plan']?.phases.length ?? 0, open: n('open') + n('known issue'), fixed: n('fixed'), spent: s['spent'], budget: s['config'].budget ?? 0, last: s['status'] === 'running' ? s['now'] : s['reason'] || s['now'] };
  } catch (e) {
    // It is shown, because a project that disappears without a word looks like lost work.
    row = { name: path.basename(dir), status: 'damaged', updated: '', ready: null, phase: 0, phases: 0, open: 0, fixed: 0, spent: 0, budget: 0, last: e instanceof Error ? e.message : String(e) };
  }
  known.set(dir, { mark, row });
  return row;
}

/** @param {string} here */
export function listProjects(here) {
  return folders().flatMap((dir) => { const row = rowOf(dir); return row ? [{ dir, here: dir === here, ...row, status: realStatus(dir, row) }] : []; }).sort((a, b) => b.updated.localeCompare(a.updated));
}
