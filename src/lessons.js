// @ts-check
// What the crew learns from one project to the next. Models forget everything after a job, so plain code remembers.
// A mistake that comes back in three projects becomes a short rule. The words of the rules are fixed in selfcheck.js,
// so nothing that an agent writes can become a rule.
import { homeFile } from './projects.js';
import { privateFolder, readJson, writeWhole } from './files.js';
import { fail } from './errors.js';
import { KINDS } from './selfcheck.js';

/** @typedef {{ id: string, at: string, kinds: string[] }} Project */
/** @typedef {{ kind: string, since: string, after: boolean[] }} Rule "after": did the mistake come back in later projects? */
/** @typedef {{ at: string, good: boolean, text: string }} Opinion */
/** @typedef {{ projects: Project[], rules: Rule[], off: string[], gone: string[], opinions: Opinion[] }} Lessons */

const NEED = 3;
const TRIES = 5;
const MAX_RULES = 6;
const file = () => homeFile('lessons.json');
const table = /** @type {Readonly<Record<string, { rule: string, who: string }>>} */ (KINDS);

/** @returns {Lessons} */
export function readLessons() {
  const saved = /** @type {Partial<Lessons> | null} */ (readJson(file(), null)), list = (/** @type {unknown} */ v) => (Array.isArray(v) ? v : []);
  const known = (/** @type {{ kind: string }} */ r) => Object.hasOwn(table, r?.kind);
  return { projects: list(saved?.projects), rules: list(saved?.rules).filter(known), off: list(saved?.off), gone: list(saved?.gone), opinions: list(saved?.opinions) };
}
/** @param {Lessons} l */
const write = (l) => { privateFolder(homeFile('')); writeWhole(file(), JSON.stringify(l, null, 2)); };

/** Called one time when a project is finished. "kinds": the mistakes that were there on the first try. @param {string} id @param {readonly string[]} kinds @returns {string[]} New rules, in words. */
export function learn(id, kinds) {
  const l = readLessons(), seen = [...new Set(kinds)].filter((k) => Object.hasOwn(table, k));
  if (l.projects.some((p) => p.id === id)) return [];
  for (const r of l.rules) r.after.push(seen.includes(r.kind));
  // A rule that changes nothing only costs tokens in every job.
  for (const r of l.rules.filter((x) => x.after.length >= TRIES && x.after.slice(-TRIES).filter(Boolean).length >= TRIES - 1)) { l.rules = l.rules.filter((x) => x !== r); l.gone.push(r.kind); }
  l.projects = [...l.projects, { id, at: new Date().toISOString(), kinds: seen }].slice(-12);
  /** @type {string[]} */
  const fresh = [];
  for (const kind of seen) {
    if (l.rules.length >= MAX_RULES || l.rules.some((r) => r.kind === kind) || l.off.includes(kind) || l.gone.includes(kind)) continue;
    if (l.projects.filter((p) => p.kinds.includes(kind)).length < NEED) continue;
    l.rules.push({ kind, since: new Date().toISOString(), after: [] });
    fresh.push(table[kind]?.rule ?? kind);
  }
  write(l);
  return fresh;
}

/** The rules for one developer. People without screens get only the general ones. @param {boolean} screens */
export const lessonRules = (screens) => readLessons().rules.filter((r) => screens || table[r.kind]?.who === 'all').map((r) => table[r.kind]?.rule ?? '');

/** For the office and the terminal. */
export const lessonList = () => readLessons().rules.map((r) => ({ kind: r.kind, rule: table[r.kind]?.rule ?? '', projects: r.after.length, again: r.after.filter(Boolean).length }));

/** The user does not want this rule. It never comes back. @param {string} kind */
export function dropLesson(kind) {
  const l = readLessons();
  if (!l.rules.some((r) => r.kind === kind)) throw fail('PC106', `There is no learned rule "${kind.slice(0, 40)}".`);
  write({ ...l, rules: l.rules.filter((r) => r.kind !== kind), off: [...new Set([...l.off, kind])] });
}

/** What the user says about a finished product. The reasons become questions for the next ones. @param {boolean} good @param {string} text */
export function addOpinion(good, text) {
  const words = text.replace(/\s+/g, ' ').trim().slice(0, 300);
  if (!good && words.length < 5) throw fail('PC103', 'Say in a few words what is not good.');
  const l = readLessons();
  write({ ...l, opinions: [...l.opinions.filter((o) => o.text !== words), { at: new Date().toISOString(), good, text: words }].slice(-20) });
}
/** What this user did not like before, newest first. @returns {string[]} */
export const dislikes = () => readLessons().opinions.filter((o) => !o.good && o.text).map((o) => o.text).reverse().slice(0, 6);
