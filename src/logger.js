// @ts-check
// Structured log: one JSON object in each line of .proofcrew/events.jsonl, for support and for log tools of a company.
// It never holds prompts, answers, code or keys. The text for people stays in log.txt.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/** @typedef {'debug' | 'info' | 'warn' | 'error'} Level */
/** @typedef {Record<string, string | number | boolean | null | undefined>} Fields */

const MAX_BYTES = 5 * 1024 * 1024;
const SECRET = new RegExp([
  String.raw`\bsk-[a-z0-9_-]{12,}`, String.raw`\bgh[pousr]_[a-z0-9]{20,}`, String.raw`\bgithub_pat_\w{20,}`, String.raw`\b(?:AKIA|ASIA)[0-9A-Z]{16}`, String.raw`\bAIza[\w-]{30,}`, String.raw`\bxox[abprs]-[\w-]{10,}`, String.raw`\b[rs]k_live_\w{16,}`,
  String.raw`eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]+`, String.raw`-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)`,
  String.raw`(?<=://[^\s:/@]*:)[^\s@/]+(?=@)`, // a password in an address
  String.raw`(?<=hooks\.slack\.com/services/|discord(?:app)?\.com/api/webhooks/|ntfy\.sh/)[^\s"']+`, // who has the address can write there
  String.raw`(?<=(?:token|secret|password|passwd|api[_-]?key|authorization|bearer)["']?\s*[:=]\s*["']?(?:bearer\s+)?)(?!bearer\b)[^\s"',;&]{6,}`, String.raw`(?<=bearer\s)[\w.~+/-]{8,}`,
].join('|'), 'gi');

/** Removes keys and passwords from a text. @param {string} text */
export const redact = (text) => text.replace(SECRET, '[removed]');

/** One entry for the text log: no keys, and no signs that can change what a terminal shows. @param {string} text */
export const cleanLine = (text) => redact(text.replace(/\x1b(?:\[[0-9;?]*[ -\/]*[@-~]|\][^\x07\x1b]*(?:\x07|\x1b\\)?|.)?/g, '').replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ''));
const OWN = ['time', 'level', 'event', 'runId'];

export class Logger {
  /** @param {string} dir Project folder. @param {{ runId?: string, now?: () => Date }} [options] */
  constructor(dir, { runId = crypto.randomUUID(), now = () => new Date() } = {}) {
    this.file = path.join(dir, '.proofcrew', 'events.jsonl');
    this.runId = runId;
    this.now = now;
    this.failed = false;
  }

  /** @param {Level} level @param {string} event Stable name, for example "agent.finished". @param {Fields} [fields] */
  write(level, event, fields = {}) {
    const clean = Object.fromEntries(Object.entries(fields).filter(([k, v]) => v !== undefined && !OWN.includes(k)).map(([k, v]) => [k, typeof v === 'string' ? redact(v).slice(0, 500) : v]));
    const line = JSON.stringify({ time: this.now().toISOString(), level, event, runId: this.runId, ...clean });
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true, mode: 0o700 });
      this.rotate();
      fs.appendFileSync(this.file, `${line}\n`, { mode: 0o600 });
    } catch (error) {
      // A full disk must not stop the crew. It is said one time, and not hidden.
      if (!this.failed) process.stderr.write(`The event log cannot be written: ${error instanceof Error ? error.message : String(error)}\n`);
      this.failed = true;
    }
  }

  // Two files of 5 MB at most, so a long project cannot fill the disk.
  rotate() {
    const stat = fs.statSync(this.file, { throwIfNoEntry: false });
    if (stat && stat.size > MAX_BYTES) fs.renameSync(this.file, `${this.file}.1`);
  }

  /** @param {string} event @param {Fields} [fields] */
  info(event, fields) { this.write('info', event, fields); }
  /** @param {string} event @param {Fields} [fields] */
  warn(event, fields) { this.write('warn', event, fields); }
  /** @param {string} event @param {Fields} [fields] */
  error(event, fields) { this.write('error', event, fields); }
}
