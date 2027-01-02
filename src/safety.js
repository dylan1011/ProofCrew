// @ts-check
// Two checks that need no AI: keys and passwords in the code, and packages with known security holes.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run } from './exec.js';

/** @typedef {{ file: string, line: number, kind: string, step?: string }} Secret "step" is set when the key is only in an earlier step of git. */
/** @typedef {{ name: string, severity: string, title: string, fix: string }} Hole */

/** @type {readonly { kind: string, pattern: RegExp }[]} */
const KEYS = [
  { kind: 'private key', pattern: /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY(?: BLOCK)?-----/ },
  { kind: 'AWS key', pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { kind: 'GitHub token', pattern: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,})\b/ },
  { kind: 'AI service key', pattern: /\bsk-(?:ant-|or-v1-|proj-)?[A-Za-z0-9_-]{32,}\b/ },
  { kind: 'Slack token', pattern: /\bxox[abprs]-[A-Za-z0-9-]{20,}\b/ },
  { kind: 'Stripe key', pattern: /\b[rs]k_live_[A-Za-z0-9]{20,}\b/ },
  { kind: 'Google key', pattern: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { kind: 'GitLab token', pattern: /\bglpat-[A-Za-z0-9_-]{20,}/ },
  { kind: 'npm token', pattern: /\bnpm_[A-Za-z0-9]{36}\b/ },
  { kind: 'PyPI token', pattern: /\bpypi-[A-Za-z0-9_-]{50,}/ },
  { kind: 'SendGrid key', pattern: /\bSG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}/ },
  { kind: 'Hugging Face token', pattern: /\bhf_[A-Za-z0-9]{34,}\b/ },
  { kind: 'Stripe key', pattern: /\bwhsec_[A-Za-z0-9+/=]{32,}/ },
  { kind: 'Telegram token', pattern: /\b\d{8,10}:AA[A-Za-z0-9_-]{33}(?![A-Za-z0-9_-])/ },
  { kind: 'AWS key', pattern: /aws_?secret_?access_?key["']?\s*[:=]\s*["']?[A-Za-z0-9/+]{40}(?![A-Za-z0-9/+])/i },
  { kind: 'password in an address', pattern: /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|amqp):\/\/[^\s:/@"'$<{]+:(?!(?:postgres|password|pass|secret|example|test|root|changeme)@)[^\s@"'$<{]{6,}@(?!localhost|127\.0\.0\.1|db[:/]|postgres[:/])[\w.-]+/i },
];
/** Also finds passwords in an address, for example of a database. @param {string} text */
export const looksLikeSecret = (text) => KEYS.some((k) => k.pattern.test(text)) || /\b(?:password|passwd|pwd|secret|token|api[_ -]?key)\s*(?:[:=]|is)\s*\S{6,}/i.test(text);
const MAX_FILE = 20_000_000;

// A name such as "apiKey" with a value that looks random. This is only a hint, so tests, examples and lock files are left out.
const NAMED = /(?:api[_-]?key|secret|token|passw(?:or)?d|pwd|private[_-]?key|access[_-]?key)[\w-]*["']?\s*(?:[:=]|=>)\s*(?:["'`]([^"'`\s]{12,200})["'`]|([^\s"'`;,(){}<>]{12,200})\s*$)/i;
const NO_REAL_CODE = /(?:^|\/)(?:tests?|__tests__|specs?|fixtures?|examples?|proofcrew-tests)\/|\.(?:test|spec|example|sample|template|lock|md|svg|map)(?:\.|$)|(?:^|\/)(?:package-lock\.json|pnpm-lock\.yaml|yarn\.lock)$|\.min\.(?:js|css)$/i;
const NOT_A_VALUE = /example|sample|your|change|placeholder|dummy|fake|test|todo|x{4,}|\*{3,}|\.\.\.|process\.env|environ|getenv|\$\{|\$\(|^[a-z]+(?:[-_. ][a-z]+)*$|^[\w$]+(?:\.[\w$]+)+$|^\/|^https?:/i;

/** How mixed the signs of a text are, in bits for each sign. Words have about 3 or less, random keys more. @param {string} text */
function mixed(text) {
  /** @type {Map<string, number>} */
  const count = new Map();
  for (const c of text) count.set(c, (count.get(c) ?? 0) + 1);
  return [...count.values()].reduce((sum, n) => sum - (n / text.length) * Math.log2(n / text.length), 0);
}
/** @param {string} file @param {string} line @returns {string} The kind of key, or ''. */
function keyIn(file, line) {
  if (line.length > 20_000) line = line.slice(0, 20_000);
  const known = KEYS.find((x) => x.pattern.test(line));
  if (known) return known.kind;
  if (NO_REAL_CODE.test(file)) return '';
  const m = NAMED.exec(line), value = m?.[1] ?? m?.[2] ?? '';
  return value && /\d/.test(value) && /[a-z]/i.test(value) && !NOT_A_VALUE.test(value) && mixed(value) >= 3.2 ? 'password or key in the text' : '';
}

/** @param {string} dir @param {readonly string[]} files @returns {Secret[]} */
export function findSecrets(dir, files) {
  return files.flatMap((file) => {
    if (/(?:^|\/)node_modules\//.test(file)) return [];
    const full = path.join(dir, file);
    const stat = fs.lstatSync(full, { throwIfNoEntry: false });
    if (!stat?.isFile() || stat.size > MAX_FILE) return [];
    const text = fs.readFileSync(full, 'utf8');
    if (text.includes('\0')) return [];
    return text.split('\n').flatMap((line, i) => { const kind = keyIn(file, line); return kind ? [{ file, line: i + 1, kind }] : []; });
  });
}

/**
 * Keys that a later step took out again. They are still in the history, and a push would show them to everybody.
 * @param {readonly { id: string, file: string, text: string }[]} added @param {readonly Secret[]} now @returns {Secret[]}
 */
export function keysInHistory(added, now) {
  const seen = new Set(now.map((s) => `${s.kind} ${s.file}`));
  return added.flatMap(({ id, file, text }) => {
    if (/(?:^|\/)node_modules\//.test(file)) return [];
    const kind = keyIn(file, text), key = `${kind} ${file}`;
    if (!kind || seen.has(key)) return [];
    seen.add(key);
    return [{ file, line: 0, kind, step: id.slice(0, 10) }];
  });
}

/** @param {unknown} v @returns {v is Record<string, unknown>} */
const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Reads the answer of "npm audit". Only serious holes count. @param {unknown} data @returns {Hole[]} */
export function readAudit(data) {
  if (!isObject(data) || !isObject(data['vulnerabilities'])) return [];
  return Object.values(data['vulnerabilities']).filter(isObject).filter((v) => v['severity'] === 'high' || v['severity'] === 'critical').map((v) => {
    const via = Array.isArray(v['via']) ? v['via'].find(isObject) : undefined;
    const fix = v['fixAvailable'];
    return { name: String(v['name']), severity: String(v['severity']), title: String(via?.['title'] ?? 'through another package'), fix: isObject(fix) ? `use ${String(fix['name'])} ${String(fix['version'])}` : fix ? 'a newer version repairs it' : 'no repair exists yet, use another package' };
  });
}

/** @param {string} dir */
function usesPackages(dir) {
  const file = path.join(dir, 'package.json');
  if (!fs.lstatSync(file, { throwIfNoEntry: false })?.isFile()) return false;
  try { const p = /** @type {unknown} */ (JSON.parse(fs.readFileSync(file, 'utf8'))); return isObject(p) && ['dependencies', 'devDependencies', 'optionalDependencies'].some((k) => isObject(p[k]) && Object.keys(p[k]).length > 0); } catch { return true; } // it cannot be read, so nobody knows
}

/**
 * Asks npm for known holes. It only reads the lock file and runs nothing of the project.
 * @param {string} dir @returns {Promise<{ holes: Hole[], problem: string, none?: boolean }>} "none": the product uses no npm packages.
 */
export async function auditPackages(dir) {
  const plain = (/** @type {string} */ f) => fs.lstatSync(path.join(dir, f), { throwIfNoEntry: false })?.isFile() === true;
  if (!plain('package-lock.json') || !plain('package.json')) return usesPackages(dir) ? { holes: [], problem: 'There is no package-lock.json, so the packages could not be checked.' } : { holes: [], problem: '', none: true };
  const room = fs.mkdtempSync(path.join(os.tmpdir(), 'proofcrew-a-'));
  try {
    // Only these two files are needed. A settings file of the project could send the question to another server.
    for (const f of ['package.json', 'package-lock.json']) fs.copyFileSync(path.join(dir, f), path.join(room, f));
    /** @type {Record<string, string>} */
    const env = { npm_config_cache: path.join(room, 'c'), npm_config_userconfig: path.join(room, 'none') };
    for (const k of ['PATH', 'HOME', 'HTTPS_PROXY', 'https_proxy', 'NO_PROXY', 'no_proxy', 'NODE_EXTRA_CA_CERTS']) { const v = process.env[k]; if (v) env[k] = v; }
    const r = await run('npm', ['audit', '--json', '--omit=dev', '--ignore-scripts', '--registry=https://registry.npmjs.org/'], { cwd: room, env, timeoutMs: 90_000 });
    /** @type {unknown} */
    let data;
    try { data = JSON.parse(r.stdout); } catch { return { holes: [], problem: `npm could not check the packages. ${r.stderr.trim().slice(-200)}` }; }
    if (!isObject(data) || !isObject(data['vulnerabilities'])) return { holes: [], problem: 'npm could not check the packages. Is there internet?' };
    return { holes: readAudit(data), problem: '' };
  } finally { fs.rmSync(room, { recursive: true, force: true }); }
}
