// @ts-check
// Points to go back to. After every phase, ticket and finishing step, the code and the complete progress are kept together.
// Going back never throws work away: the newer code stays on its own branch.
import fs from 'node:fs';
import path from 'node:path';
import { fail } from './errors.js';
import { writeWhole } from './files.js';
import * as git from './git.js';
import { completeState, saveState } from './state.js';

/** @typedef {{ n: number, at: string, label: string, commit: string }} Checkpoint */
/** @typedef {Record<string, any>} State The state of the runner has no strict types yet. */

const folder = (/** @type {string} */ dir) => path.join(dir, '.proofcrew', 'checkpoints');
const KEEP = 60;

/** The numbers of all saved points, also of damaged ones. @param {string} dir */
const numbers = (dir) => (fs.existsSync(folder(dir)) ? fs.readdirSync(folder(dir)).filter((f) => /^\d+\.json$/.test(f)).map((f) => parseInt(f, 10)).sort((a, b) => a - b) : []);
const fileOf = (/** @type {string} */ dir, /** @type {number} */ n) => path.join(folder(dir), `${n}.json`);

/** A damaged point is left out. It must not stop the work or hide the good ones. @param {string} dir @returns {(Checkpoint & { state: State })[]} */
function read(dir) {
  return numbers(dir).flatMap((n) => {
    try {
      const c = JSON.parse(fs.readFileSync(fileOf(dir, n), 'utf8'));
      return typeof c.commit === 'string' && typeof c.label === 'string' ? [{ ...c, n, state: completeState(c.state) }] : [];
    } catch (e) { if (e instanceof SyntaxError || e instanceof TypeError || (e instanceof Error && 'code' in e && ['PC319', 'ENOENT'].includes(String(e.code)))) return []; throw e; }
  });
}

/** @param {string} dir @returns {Checkpoint[]} */
export const checkpoints = (dir) => read(dir).map(({ n, at, label, commit }) => ({ n, at, label, commit }));

/** @param {string} dir @param {State} state @param {string} label */
export function saveCheckpoint(dir, state, label) {
  const all = numbers(dir), n = (all.at(-1) ?? 0) + 1;
  writeWhole(fileOf(dir, n), JSON.stringify({ n, at: new Date().toISOString(), label, commit: git.head(dir), state }));
  for (const old of all.slice(0, Math.max(0, all.length + 1 - KEEP))) fs.rmSync(fileOf(dir, old), { force: true });
  return n;
}

/**
 * Puts code and progress back and saves both. Returns the branch that holds the newer work.
 * @param {string} dir @param {State | null} now Null when the present state is damaged. @param {number} n
 */
export function goBack(dir, now, n) {
  const point = read(dir).find((c) => c.n === n);
  if (!point) throw fail('PC315', `There is no checkpoint ${n}. See: proofcrew checkpoints`);
  if (!git.isClean(dir)) throw fail('PC307', 'There are changes that are not committed. Commit them first, so nothing gets lost.');
  if (git.branch(dir) !== git.BRANCH) throw fail('PC309', `Switch back to the build branch first: git checkout ${git.BRANCH}`);
  const kept = git.keepBranch(dir, `proofcrew/before-${new Date().toISOString().replace(/\D/g, '').slice(0, 17)}`);
  git.moveTo(dir, point.commit);
  // Money that was spent stays spent, and settings that the user changed stay changed.
  const keep = now ? Object.fromEntries(['config', 'spent', 'calls', 'costs', 'worked', 'models', 'chat', 'guidance', 'handled'].map((k) => [k, now[k]])) : {};
  const state = { ...point.state, ...keep, status: 'stopped', code: 'PC407', active: {}, huddle: null, together: [], reason: `You went back to: ${point.label}. The newer work is on the branch ${kept}.` };
  // First the progress, then the newer points. A crash in between leaves too much and never too little.
  saveState(dir, state);
  for (const later of numbers(dir)) if (later > n) fs.rmSync(fileOf(dir, later), { force: true });
  return { kept, label: point.label };
}
