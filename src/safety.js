// @ts-check
// Two checks that need no AI: keys and passwords in the code, and packages with known security holes.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run } from './exec.js';

/** @typedef {{ file: string, line: number, kind: string }} Secret */
/** @typedef {{ name: string, severity: string, title: string, fix: string }} Hole */

/** @type {readonly { kind: string, pattern: RegExp }[]} */
const KEYS = [
  { kind: 'private key', pattern: /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/ },
  { kind: 'AWS key', pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { kind: 'GitHub token', pattern: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,})\b/ },
  { kind: 'AI service key', pattern: /\bsk-(?:ant-|or-v1-|proj-)?[A-Za-z0-9_-]{32,}\b/ },
  { kind: 'Slack token', pattern: /\bxox[abprs]-[A-Za-z0-9-]{20,}\b/ },
  { kind: 'Stripe key', pattern: /\b[rs]k_live_[A-Za-z0-9]{20,}\b/ },
  { kind: 'Google key', pattern: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { kind: 'password in an address', pattern: /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|amqp):\/\/[^\s:/@"'$<{]+:(?!(?:postgres|password|pass|secret|example|test|root|changeme)@)[^\s@"'$<{]{6,}@(?!localhost|127\.0\.0\.1|db[:/]|postgres[:/])[\w.-]+/i },
];
/** Also finds passwords in an address, for example of a database. @param {string} text */
export const looksLikeSecret = (text) => KEYS.some((k) => k.pattern.test(text)) || /\b(?:password|passwd|pwd|secret|token|api[_ -]?key)\s*(?:[:=]|is)\s*\S{6,}/i.test(text);
const MAX_FILE = 1_000_000;

/** @param {string} dir @param {readonly string[]} files @returns {Secret[]} */
export function findSecrets(dir, files) {
  return files.flatMap((file) => {
    if (/(?:^|\/)node_modules\//.test(file)) return [];
    const full = path.join(dir, file);
    const stat = fs.lstatSync(full, { throwIfNoEntry: false });
    if (!stat?.isFile() || stat.size > MAX_FILE) return [];
    const text = fs.readFileSync(full, 'utf8');
    if (text.includes('\0')) return [];
    return text.split('\n').flatMap((line, i) => { const k = KEYS.find((x) => x.pattern.test(line)); return k ? [{ file, line: i + 1, kind: k.kind }] : []; });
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

/**
 * Asks npm for known holes. It only reads the lock file and runs nothing of the project.
 * @param {string} dir @returns {Promise<{ holes: Hole[], problem: string }>}
 */
export async function auditPackages(dir) {
  if (!fs.existsSync(path.join(dir, 'package-lock.json'))) return { holes: [], problem: fs.existsSync(path.join(dir, 'package.json')) ? 'There is no package-lock.json, so the packages could not be checked.' : '' };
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
