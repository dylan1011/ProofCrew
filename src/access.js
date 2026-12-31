// @ts-check
// What only the user can give: answers, and access to other systems. Answers go to the crew. Keys and passwords do not:
// they are typed in the terminal, saved outside of the project, and used only when the user starts the finished product.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fail } from './errors.js';
import { alone, writeWhole } from './files.js';
import { homeFile } from './projects.js';
import { looksLikeSecret } from './safety.js';

/** @typedef {{ id: string, kind: 'question' | 'secret', name: string, why: string, where: string, env: string, until: string }} Need */
/** @typedef {Need & { done: boolean, answer: string }} NeedState */

/** Cleans what the planner wrote. A wrong entry is left out, so it cannot stop the work. @param {unknown} list @returns {Need[]} */
export function cleanNeeds(list) {
  /** @param {unknown} v @param {number} max */
  const text = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
  return (Array.isArray(list) ? list : []).flatMap((/** @type {unknown} */ x) => {
    if (typeof x !== 'object' || x === null) return [];
    const v = /** @type {Record<string, unknown>} */ (x), name = text(v['name'], 200), env = text(v['env'], 60), kind = v['kind'] === 'secret' ? 'secret' : 'question';
    // Names such as PATH or NODE_OPTIONS would change how programs start.
    if (!name || (kind === 'secret' && (!/^[A-Z][A-Z0-9_]{2,}$/.test(env) || /^(?:PATH|HOME|SHELL|USER|LANG|TERM|TMPDIR|NODE_\w+|LD_\w+|DYLD_\w+|PYTHON\w*|BASH_\w+|PROOFCREW_\w+)$/.test(env)))) return [];
    return [{ kind: /** @type {'question' | 'secret'} */ (kind), name, why: text(v['why'], 300), where: text(v['where'], 300), env: kind === 'secret' ? env : '', until: text(v['until'], 300) }];
  }).slice(0, 20).map((n, i) => ({ id: `N${i + 1}`, ...n }));
}

// ---- answers: kept with the project, because the crew reads them
/** @param {string} dir */
const answerFile = (dir) => path.join(dir, '.proofcrew', 'answers.json');
/** @param {string} file @returns {Record<string, string>} */
export function readMap(file) {
  let raw;
  try { raw = fs.readFileSync(file, 'utf8'); } catch (e) { if (/** @type {NodeJS.ErrnoException} */ (e).code === 'ENOENT') return {}; throw e; }
  /** @type {unknown} */
  let data;
  try { data = JSON.parse(raw); } catch (e) { throw fail('PC109', `${file} is damaged. Repair or delete it.`, e); }
  return typeof data === 'object' && data !== null ? Object.fromEntries(Object.entries(data).filter((x) => typeof x[1] === 'string')) : {};
}
/** @param {string} file @param {Record<string, string>} map */
export function writeMap(file, map) {
  writeWhole(file, `${JSON.stringify(map, null, 2)}\n`);
}
/** Answers by the words of the question, so they stay right when the plan is made again. @param {string} dir */
export const answers = (dir) => readMap(answerFile(dir));

/** @param {string} dir @param {readonly Need[]} needs @param {string} id @param {string} text */
export function saveAnswer(dir, needs, id, text) {
  const need = needs.find((n) => n.id === id), answer = text.replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, 2000);
  if (!need) throw fail('PC109', 'This question does not exist anymore.');
  if (need.kind === 'secret') throw fail('PC109', 'Keys and passwords are typed only in the terminal: proofcrew access');
  if (!answer) throw fail('PC109', 'Write your answer.');
  if (looksLikeSecret(answer)) throw fail('PC109', 'This looks like a key or a password. The crew would read it, so it was not saved. Describe the system without the secret.');
  alone(answerFile(dir), () => writeMap(answerFile(dir), { ...answers(dir), [need.name]: answer }));
  return need;
}

// ---- secrets: outside of the project, one file for each project, only for the user
/** @param {string} dir */
const secretFile = (dir) => homeFile(`access/${crypto.createHash('sha256').update(fs.realpathSync(dir)).digest('hex').slice(0, 24)}.json`);
/** @param {string} dir */
export const secretValues = (dir) => readMap(secretFile(dir));
/** @param {string} dir @param {Need} need @param {string} value */
export function saveSecret(dir, need, value) {
  if (!value || value.length > 20_000 || /[\u0000]/.test(value)) throw fail('PC109', 'That is not a key or a password. Nothing was saved.');
  alone(secretFile(dir), () => writeMap(secretFile(dir), { ...secretValues(dir), [need.env]: value }));
}
/** @param {string} dir */
export const forgetSecrets = (dir) => { fs.rmSync(secretFile(dir), { force: true }); };

/** Every need with its state. A secret itself is never part of it. @param {string} dir @param {readonly Need[]} needs @returns {NeedState[]} */
export function needStates(dir, needs) {
  if (!needs.length) return [];
  const said = answers(dir), saved = secretValues(dir);
  return needs.map((n) => (n.kind === 'secret' ? { ...n, done: Object.hasOwn(saved, n.env), answer: '' } : { ...n, done: Object.hasOwn(said, n.name), answer: said[n.name] ?? '' }));
}

/** For the crew: what the user answered, and which access is prepared. Never a value of a secret. @param {string} dir @param {readonly Need[]} needs */
export function needsForCrew(dir, needs) {
  const list = needStates(dir, needs);
  return list.map((n) => (n.kind === 'secret' ? `- ${n.name}: read it from the variable ${n.env}. You never get the value. Until the user starts the product, use: ${n.until}` : `- ${n.name} ${n.done ? `The user answered: ${n.answer}` : `Not answered yet. Until then: ${n.until}`}`)).join('\n');
}
