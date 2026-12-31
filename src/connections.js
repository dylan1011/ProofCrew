// @ts-check
// Everything that the user connected: model services with an address, and agent tools with a command.
// Keys are never in this file. Each key has a file of its own that only the user can read.
import fs from 'node:fs';
import path from 'node:path';
import { AGENT_TOOLS, SERVICES } from './catalog.js';
import { fail } from './errors.js';
import { writeWhole } from './files.js';
import { homeFile } from './projects.js';

/** @typedef {{ kind: 'model', name: string, url: string, speaks: 'openai' | 'anthropic', header: 'bearer' | 'x-api-key' | 'api-key', needsKey: boolean, model: string, context: number, price: null | { input: number, output: number } }} ModelConnection */
/** @typedef {{ kind: 'tool', name: string, command: string, stdin: boolean, home: string[], keys: string[], env: Record<string, string>, signIn: string, model: string }} ToolConnection */
/** @typedef {ModelConnection | ToolConnection} Connection */

const BUILT_IN = ['openrouter', 'ollama', 'claude', 'antigravity', 'cortex', 'codex', 'cursor'];
const LOCAL = ['127.0.0.1', 'localhost', '[::1]'];
const file = () => homeFile('connections.json');
/** @param {string} why @returns {never} */
const bad = (why) => { throw fail('PC108', why); };
/** @param {unknown} v @param {number} max */
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** @param {string} id */
export function checkId(id) {
  if (!/^[a-z][a-z0-9-]{1,29}$/.test(id)) bad(`"${id}" is not a good short name. Use 2 to 30 small letters, numbers and "-", for example: my-model`);
  if (BUILT_IN.includes(id)) bad(`"${id}" is already built in. Choose another short name.`);
  return id;
}

/** Model names of all services: letters, numbers and . _ : @ / [ ] - but never something that a program could read as an option or a path upwards. @param {string} model */
export const modelNameProblem = (model) => (!/^[\w@][\w.:@/[\]+-]*$/.test(model) || model.length > 160 || model.split('/').includes('..') ? `"${model}" is not a model name.` : '');

/** @param {string} value */
export function checkUrl(value) {
  /** @type {URL} */
  let url;
  try { url = new URL(value); } catch { return bad(`"${value}" is not an address. It looks like: https://api.example.com/v1`); }
  if (url.username || url.password || url.search || url.hash) bad('The address must not hold a password, a "?" or a "#".');
  const near = LOCAL.includes(url.hostname) || /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(url.hostname);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && near)) bad('The address must begin with https://, because your key and your code are sent there. Only this computer and your own network may use http://');
  return url.href.replace(/\/+$/, '');
}

/** Splits a command into its arguments. Quotes work, but nothing else of a shell: no "|", no "$", no ";". @param {string} command */
export function parseCommand(command) {
  /** @type {{ text: string, optional: boolean }[]} */
  const out = [];
  let word = '', quote = '', any = false, optional = false;
  const push = () => { if (any) out.push({ text: word, optional }); word = ''; any = false; };
  for (const c of command) {
    if (quote) { if (c === quote) quote = ''; else word += c; } else if (c === '"' || c === "'") { quote = c; any = true; } else if (/\s/.test(c)) push();
    else if (c === '[' && !any) { if (optional) bad('A part in [ ] cannot be inside another one.'); optional = true; } else if (c === ']' && optional) { push(); optional = false; } else { word += c; any = true; }
  }
  if (quote) bad('A quotation mark in the command has no end.');
  if (optional) bad('A "[" in the command has no "]".');
  push();
  return out;
}

/** @param {string} command @param {boolean} stdin */
function checkCommand(command, stdin) {
  const words = parseCommand(command), first = words[0];
  if (first === undefined || first.optional || first.text.includes('{') || !/^[\w./@+-]+$/.test(first.text)) bad('The command must begin with the name of a program.');
  else if (['sh', 'bash', 'zsh', 'dash', 'fish', 'env', 'sudo', 'eval'].includes(path.basename(first.text))) bad(`Write the program of the AI tool itself, not "${first.text}".`);
  const holes = words.filter((w) => w.text.includes('{prompt}')).length;
  if (stdin ? holes > 0 : holes !== 1) bad(stdin ? 'The job comes through the standard input, so the command must not have {prompt}.' : 'The command needs {prompt} one time. ProofCrew puts the job there.');
  const wrong = words.flatMap((w) => w.text.match(/\{\w+\}/g) ?? []).find((h) => !['{prompt}', '{model}', '{dir}', '{tmp}'].includes(h));
  if (wrong) bad(`${wrong} is not known. You can use {prompt}, {model}, {dir} and {tmp}.`);
  return command;
}

/** Folders are relative to the home folder. Folders with other secrets are refused. @param {unknown} v */
function checkHome(v) {
  const list = Array.isArray(v) ? v.map((x) => text(x, 120).replace(/^~\//, '').replace(/\/+$/, '')).filter(Boolean) : [];
  for (const d of list) if (d.startsWith('/') || d === '.' || d.split('/').includes('..') || /^\.(ssh|aws|azure|gnupg|kube|docker|proofcrew)(\/|$)/.test(d) || ['.config', '.local', '.local/share', '.cache'].includes(d)) bad(`"${d}" cannot be opened for an agent. Give only the folder of the tool itself, for example .config/my-tool`);
  return list.slice(0, 8);
}

/** Checks everything that a person or a file gives. @param {Record<string, unknown>} v @returns {Connection} */
export function checkConnection(v) {
  const model = text(v['model'], 160), name = text(v['name'], 40).replace(/[\u0000-\u001f]/g, '') || bad('The connection needs a name.');
  if (model) { const p = modelNameProblem(model); if (p) bad(p); }
  if (v['kind'] === 'tool') {
    const stdin = v['stdin'] === true, env = typeof v['env'] === 'object' && v['env'] !== null ? Object.fromEntries(Object.entries(v['env']).filter(([k, x]) => /^[A-Z][A-Z0-9_]*$/.test(k) && typeof x === 'string')) : {};
    const keys = Array.isArray(v['keys']) ? v['keys'].map((k) => text(k, 60)).filter(Boolean) : [];
    for (const k of keys) if (!/^[A-Z][A-Z0-9_]{2,}$/.test(k)) bad(`"${k}" is not the name of a variable, for example MYTOOL_API_KEY`);
    return { kind: 'tool', name, command: checkCommand(text(v['command'], 1000), stdin), stdin, home: checkHome(v['home']), keys, env, signIn: text(v['signIn'], 200), model };
  }
  if (v['kind'] !== 'model') bad('A connection is a "model" or a "tool".');
  const speaks = v['speaks'] === 'anthropic' ? 'anthropic' : 'openai', header = v['header'] === 'x-api-key' || v['header'] === 'api-key' ? v['header'] : 'bearer';
  const context = Number(v['context'] ?? 128_000);
  if (!Number.isInteger(context) || context < 8000 || context > 10_000_000) bad('The context length must be a whole number from 8000 to 10000000.');
  /** @type {ModelConnection['price']} */
  let price = null;
  if (typeof v['price'] === 'object' && v['price'] !== null) {
    const p = /** @type {Record<string, unknown>} */ (v['price']), input = Number(p['input']), output = Number(p['output']);
    if (![input, output].every((n) => Number.isFinite(n) && n >= 0 && n <= 10_000)) bad('A price is a number of dollars for one million tokens.');
    price = { input, output };
  }
  const url = checkUrl(text(v['url'], 500)).replace(speaks === 'anthropic' ? /\/v1(\/messages)?$/ : /\/chat\/completions$/, '');
  return { kind: 'model', name, url, speaks, header, needsKey: v['needsKey'] !== false, model, context, price };
}

/** @type {{ text: string, list: Readonly<Record<string, Connection>> }} */
let cache = { text: '', list: {} };
/** @returns {Readonly<Record<string, Connection>>} */
export function connections() {
  let raw = '';
  try { raw = fs.readFileSync(file(), 'utf8'); } catch (e) { if (/** @type {NodeJS.ErrnoException} */ (e).code !== 'ENOENT') throw e; }
  if (raw === cache.text) return cache.list;
  /** @type {Record<string, Connection>} */
  const list = {};
  try {
    const data = /** @type {unknown} */ (JSON.parse(raw.trim() || '{}'));
    if (typeof data === 'object' && data !== null) for (const [id, v] of Object.entries(data)) { list[checkId(id)] = checkConnection(/** @type {Record<string, unknown>} */ (v)); }
  } catch (e) { throw fail('PC108', `The file ${file()} has a mistake. ${e instanceof Error ? e.message : String(e)}`, e); }
  cache = { text: raw, list };
  return list;
}

/** @param {Record<string, Connection>} list */
function save(list) {
  writeWhole(file(), `${JSON.stringify(list, null, 2)}\n`);
}

/** @param {string} id @param {Record<string, unknown>} value */
export function saveConnection(id, value) {
  const list = { ...connections() }, next = checkConnection(value), old = list[checkId(id)];
  if (!old && Object.keys(list).length >= 50) bad('At most 50 connections are possible.');
  // A saved key belongs to one address. It must never go to another one.
  if (old?.kind === 'model' && (next.kind !== 'model' || new URL(next.url).origin !== new URL(old.url).origin)) removeKey(id);
  list[id] = next;
  save(list);
  return next;
}
/** @param {string} id */
export function removeConnection(id) {
  const { [id]: old, ...rest } = connections();
  if (!old) bad(`There is no connection "${id}".`);
  removeKey(id);
  save(rest);
}

/** A model program on this computer. It has one memory, so it gets one job at a time and more time for it. @param {Connection | undefined} c */
export const isLocal = (c) => c?.kind === 'model' && c.speaks === 'openai' && LOCAL.includes(new URL(c.url).hostname);
/** Where the prompts and the code go, in words. @param {ModelConnection} c */
export const placeOf = (c) => new URL(c.url).host;

// ---- keys
/** @param {string} id */
export const keyFileOf = (id) => homeFile(`keys/${checkId(id)}.key`);
/** @param {string} id */
export function readKeyOf(id) { try { return fs.readFileSync(keyFileOf(id), 'utf8').trim(); } catch (e) { if (/** @type {NodeJS.ErrnoException} */ (e).code === 'ENOENT') return ''; throw e; } }
/** @param {string} id @param {string} key */
export function saveKeyOf(id, key) { const f = keyFileOf(id); fs.mkdirSync(path.dirname(f), { recursive: true, mode: 0o700 }); fs.rmSync(f, { force: true }); fs.writeFileSync(f, key, { mode: 0o600 }); }
/** @param {string} id */
export function removeKey(id) { fs.rmSync(keyFileOf(id), { force: true }); }

// ---- shortcuts
/** A ready connection from the list of well-known ones, or null. @param {string} id @returns {Record<string, unknown> | null} */
export function shortcut(id) {
  const s = Object.hasOwn(SERVICES, id) ? SERVICES[id] : undefined, t = Object.hasOwn(AGENT_TOOLS, id) ? AGENT_TOOLS[id] : undefined;
  if (s) return { kind: 'model', name: s.name, url: s.url, speaks: s.speaks, header: s.header ?? 'bearer', needsKey: s.key !== '', model: '' };
  if (t) return { kind: 'tool', name: t.name, command: t.command, stdin: t.stdin === true, home: t.home, keys: [], env: t.env ?? {}, signIn: t.signIn, model: '' };
  return null;
}
/** Which variables of the environment a tool may see: the ones that the user named, and for a known tool its own. @param {string} id @param {ToolConnection} c @param {string} name */
export function mayPass(id, c, name) {
  const known = Object.hasOwn(AGENT_TOOLS, id) ? AGENT_TOOLS[id]?.keys ?? [] : [];
  return c.keys.includes(name) || known.some((k) => (k.endsWith('_') ? name.startsWith(k) : name === k));
}
/** Sign-in folders of all known and connected tools. Other agents and project code must not see them. */
export const toolHomes = () => [...new Set([...Object.values(AGENT_TOOLS).flatMap((t) => t.home), ...Object.values(connections()).flatMap((c) => (c.kind === 'tool' ? c.home : []))])];

/** The program and its arguments for one job. @param {ToolConnection} c @param {{ prompt: string, model: string, dir: string, tmp: string }} values @returns {string[]} */
export function fillCommand(c, values) {
  const fill = (/** @type {string} */ w) => w.replace(/\{(prompt|model|dir|tmp)\}/g, (_, /** @type {'prompt' | 'model' | 'dir' | 'tmp'} */ k) => values[k]);
  return parseCommand(c.command).filter((w) => values.model || (!w.optional && !w.text.includes('{model}'))).map((w) => fill(w.text));
}
