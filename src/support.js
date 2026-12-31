// @ts-check
// A file for support. It says what happened, but not what the project is about: no code, no goal, no chat, no keys.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { redact } from './logger.js';

/** @param {string} text */
const noNames = (text) => { const t = redact(text).replaceAll(os.homedir(), '~'), name = userName(); return name.length > 2 ? t.replaceAll(name, '[user]') : t; };
// In some containers, the user has a number but no name.
function userName() { try { return os.userInfo().username; } catch { return ''; } }

/** @param {string} file @param {number} lines */
function lastLines(file, lines) {
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').trim().split('\n').slice(-lines).map(noNames);
}

/**
 * @param {string} dir
 * @param {{ version: string, doctor: string[], tools: string[], state: null | { status: string, code?: string | null, phase: number, calls: number, spent: number, bugs: { status: string }[], plan?: { phases: unknown[] } | null, models?: Record<string, unknown>, config: Record<string, unknown> } }} facts
 */
export function writeSupportFile(dir, { version, doctor, tools, state }) {
  const base = path.join(dir, '.proofcrew');
  const data = {
    made: new Date().toISOString(), version, node: process.version, system: `${process.platform} ${os.release()} ${process.arch}`, wsl: /microsoft/i.test(os.release()), codespaces: process.env['CODESPACES'] === 'true',
    tools, doctor: doctor.map(noNames),
    project: state && {
      status: state.status, code: state.code ?? null, phase: `${state.phase + 1} of ${state.plan?.phases.length ?? 0}`, jobs: state.calls, cost: state.spent, models: state.models ?? {},
      bugs: { all: state.bugs.length, fixed: state.bugs.filter((b) => b.status === 'fixed').length },
      settings: Object.fromEntries(Object.entries(state.config).filter(([key]) => !['hosts', 'webhook'].includes(key))),
    },
    events: lastLines(path.join(base, 'events.jsonl'), 200),
  };
  const file = path.join(state ? base : os.tmpdir(), `proofcrew-support-${data.made.replace(/[:.]/g, '-')}.json`);
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600 });
  return file;
}
