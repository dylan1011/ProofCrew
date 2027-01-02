// @ts-check
// The settings that can be changed in the office. Every value is checked here, before anything is saved.
// The sandbox is missing on purpose: it can be switched off only in the terminal, by a person.
import fs from 'node:fs';
import { fail, ProofCrewError } from './errors.js';
import { homeFile } from './projects.js';
import { privateFolder, readJson, writeWhole } from './files.js';
import { webhookProblem } from './tell.js';
import { STAGES, stagesOf } from './stages.js';
import { aiName, checkAi, crewOf, FREE_CREW, GROUPS } from './crew.js';
import { checkMode, checkSteps, MODES, STEPS } from './brains.js';

/** @typedef {((v: unknown, name: string) => any) & { allowed?: string }} Check Returns the clean value or throws. */
/** @typedef {Record<string, any>} Config The settings of one project. */

/** @param {number} min @param {number} max @param {boolean} [whole] @returns {Check} */
const between = (min, max, whole = false) => Object.assign((/** @type {unknown} */ v, /** @type {string} */ name) => {
  const n = Number(v);
  if (!['number', 'string'].includes(typeof v) || String(v).trim() === '' || !Number.isFinite(n) || n < min || n > max || (whole && n % 1)) throw fail('PC106', `${name} must be a ${whole ? 'whole ' : ''}number from ${min} to ${max}.`);
  return n;
}, { allowed: `${min} to ${max}${whole ? ', whole number' : ''}` });
/** @type {Check} */
const yesNo = (v, name) => { if (typeof v !== 'boolean') throw fail('PC106', `${name} must be on or off.`); return v; };
/** @type {Check} */
const hosts = (v) => {
  if (!Array.isArray(v) || v.length > 20) throw fail('PC106', 'At most 20 extra websites are possible.');
  return [...new Set(v.map((h) => { const s = String(h).trim().toLowerCase(); if (!/^(\*\.)?([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(s)) throw fail('PC106', `"${s}" is not a website name, for example: api.example.com`); return s; }))];
};
/** @type {Check} */
const tools = (v) => {
  if (!Array.isArray(v) || v.length > 20) throw fail('PC106', 'At most 20 tools are possible.');
  return [...new Set(v.map((t) => { const s = String(t).trim(); if (!/^[\p{L}\p{N}][\p{L}\p{N} .+#/&-]{0,39}$/u.test(s)) throw fail('PC106', `"${s.slice(0, 40)}" is not the name of a tool.`); return s; }))];
};
/** key: [name for people, check, value when the project does not have it] @type {Record<string, [string, Check, any]>} */
const FIELDS = {
  budget: ['The cost limit', between(1, 1000), 20], hours: ['The time limit', between(0.5, 168), 12], every: ['Minutes between notes', between(5, 240), 30], parallel: ['People at the same time', between(1, 8, true), 3],
  simple: ['Small plan', yesNo, false], extras: ['Features that people expect', yesNo, true], designKit: ['Design kit', yesNo, true], mode: ['Models for the steps', Object.assign(checkMode, { allowed: Object.keys(MODES).join(', ') }), 'balanced'], steps: ['Model for a single step', Object.assign(checkSteps, { allowed: '`{ "step": "tool:model" }`' }), {}], enterprise: ['Enterprise features', yesNo, false], tools: ['Tools that you use', tools, []], ...Object.fromEntries(Object.entries(STAGES).map(([k, x]) => [k, /** @type {[string, Check, any]} */ ([x.name, yesNo, true])])), brutal: ['Brutal testing', yesNo, false], notify: ['Messages on this computer', yesNo, true],
  webhook: ['The address for news', (/** @type {unknown} */ v, /** @type {string} */ name) => { const s = String(v ?? '').trim(), p = webhookProblem(s); if (p) throw fail('PC106', `${name}: ${p}`); return s; }, ''],
  ...Object.fromEntries(Object.entries(GROUPS).map(([g, name]) => [`${g}Ai`, /** @type {[string, Check, any]} */ ([`AI of the ${name}`, checkAi, 'claude:'])])), hosts: ['Extra websites', hosts, []],
};

// For the docs: name, allowed values and the value of a new project.
export const settingsInfo = () => Object.entries(FIELDS).map(([key, [name, check, fallback]]) => ({ key, name, allowed: check.allowed ?? (check === yesNo ? 'on or off' : key === 'tools' ? 'at most 20 names' : key === 'hosts' ? 'at most 20 website names' : key === 'webhook' ? 'an `https://` address, or empty' : '`tool:model`'), fallback: key.endsWith('Ai') ? /** @type {Record<string, string>} */ (FREE_CREW)[key.slice(0, -2)] : fallback === true ? 'on' : fallback === false ? 'off' : typeof fallback === 'object' || fallback === '' ? 'none' : String(fallback) }));

// In a container or a cloud computer, the user can agree in the terminal to work without the locked room.
// The answer counts only there. On a normal computer the file has no effect.
const roomFile = () => homeFile('without-room');
export const isThrowaway = () => process.env['CODESPACES'] === 'true' || fs.existsSync('/.dockerenv') || fs.existsSync('/run/.containerenv');
export const roomIsOff = () => isThrowaway() && fs.existsSync(roomFile());
/** @param {boolean} off */
export function setRoomOff(off) {
  if (!off) { fs.rmSync(roomFile(), { force: true }); return; }
  privateFolder(homeFile(''));
  writeWhole(roomFile(), `The user agreed on ${new Date().toISOString()}\n`);
}

// Rules that the user wants in every project, one in each line.
const rulesFile = () => homeFile('rules.md');
const MAX_RULES = 6000; // each agent reads all of them in each job
const rulesText = () => (fs.existsSync(rulesFile()) ? fs.readFileSync(rulesFile(), 'utf8') : '');
/** Too many rules are cut at the end of a line, so nobody gets half a rule. */
export function houseRules() {
  const all = rulesText().trim();
  return all.length <= MAX_RULES ? all : all.slice(0, Math.max(0, all.lastIndexOf('\n', MAX_RULES))).trim();
}
/** @param {string} text */
export function addHouseRule(text) {
  const rule = String(text).replace(/\s+/g, ' ').trim(), old = rulesText();
  if (!rule) throw fail('PC103', 'Write the rule in quotes after the command.');
  if (old.trim().length + rule.length + 3 > MAX_RULES) throw fail('PC106', `All house rules together can have ${MAX_RULES} characters. Make them shorter in ${rulesFile()}`);
  privateFolder(homeFile(''));
  // A file that a person wrote may have no line break at its end.
  fs.appendFileSync(rulesFile(), `${old && !old.endsWith('\n') ? '\n' : ''}- ${rule}\n`);
  return rulesFile();
}

/** @param {Config} config @returns {Config} */
export const readSettings = (config) => ({ ...Object.fromEntries(Object.entries(FIELDS).map(([k, f]) => [k, config[k] ?? f[2]])), ...stagesOf(config), ...Object.fromEntries(Object.entries(crewOf(config)).map(([g, ai]) => [`${g}Ai`, ai])) });

/** @param {unknown} values @returns {Config} */
export function checkSettings(values) {
  /** @type {Config} */
  const out = {};
  for (const [k, v] of Object.entries(values ?? {})) {
    const field = Object.hasOwn(FIELDS, k) ? FIELDS[k] : undefined;
    if (!field) throw fail('PC106', `"${k}" cannot be changed here.`);
    out[k] = field[1](v, field[0]);
  }
  if (!Object.keys(out).length) throw fail('PC106', 'Nothing was changed.');
  return out;
}

// Changes the state of a project. Returns what changed, in words, for the log.
/** @param {{ config: Config, deadline?: number | null }} s @param {Config} values */
export function applySettings(s, values) {
  const old = readSettings(s.config);
  const changed = Object.keys(values).filter((k) => JSON.stringify(values[k]) !== JSON.stringify(old[k]));
  if ('hours' in values && s.deadline) s.deadline += (values['hours'] - old['hours']) * 3600_000;
  Object.assign(s.config, values);
  if ('brutal' in values) s.config['rounds'] = values['brutal'] ? 2 : 1;
  const show = (/** @type {any} */ v) => (typeof v === 'object' && v && !Array.isArray(v) ? Object.entries(v).map(([k, ai]) => `${STEPS[k]?.name ?? k} by ${aiName(ai)}`).join(', ') || 'as the choice says' : v === true ? 'on' : v === false ? 'off' : Array.isArray(v) ? v.join(', ') || 'none' : v === '' ? 'default' : v);
  // The address for news can be a secret, so it is not written into the log.
  return changed.map((k) => `${FIELDS[k]?.[0]}: ${k === 'webhook' ? (values[k] ? 'saved' : 'removed') : k.endsWith('Ai') ? aiName(values[k]) : show(values[k])}`).join('. ');
}

// Defaults for new projects. Extra websites are never copied to another project.
const file = () => homeFile('settings.json');
/** @type {Set<string>} */
const told = new Set();
/** @returns {Config} */
export function defaultSettings() {
  const saved = readJson(file(), null);
  if (typeof saved !== 'object' || saved === null || Array.isArray(saved)) return {};
  /** @type {Config} */
  const good = {};
  // One value that does not work any more, such as a connection that was removed, must not throw away the others.
  for (const [k, v] of Object.entries(saved)) {
    if (k === 'hosts') continue;
    try { Object.assign(good, checkSettings({ [k]: v })); } catch (e) {
      if (!(e instanceof ProofCrewError)) throw e;
      if (!told.has(e.message)) process.stderr.write(`One of your default settings is not used. ${e.message} See ${file()}\n`);
      told.add(e.message);
    }
  }
  return Object.keys(good).length ? { ...good, rounds: good['brutal'] ? 2 : 1 } : {};
}
/** @param {Config} values */
export function saveDefaults(values) { const { hosts: _, ...v } = values; privateFolder(homeFile('')); writeWhole(file(), JSON.stringify(v, null, 2)); }
