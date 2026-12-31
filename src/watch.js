// The Watcher checks a live app. It is plain code, so watching costs nothing.
// Only a real incident calls the Support agent, once.
import fs from 'node:fs';
import { callAgent } from './agents.js';
import { notify } from './exec.js';
import { ROLES, SCHEMAS } from './prompts.js';
import { full } from './teams.js';
import { readJson, writeWhole } from './files.js';
import { loadState, log, paths, takeLock } from './state.js';

const EVERY = Number(process.env.PROOFCREW_WATCH_MS) || 30_000;
const FAILS = 3;       // failed checks in a row before an incident opens
const NOISY = 5;       // error lines between two checks that count as a failed check
const TRIAGE_USD = 1;

export function readWatch(dir) {
  return readJson(paths(dir).watch, null);
}

function newLines(w) {
  if (!w.logFile || !fs.existsSync(w.logFile)) return [];
  const { size } = fs.statSync(w.logFile);
  if (size < w.logAt) w.logAt = 0; // the file was rotated
  const from = Math.max(w.logAt, size - 200_000);
  const fd = fs.openSync(w.logFile, 'r');
  const buf = Buffer.alloc(size - from);
  fs.readSync(fd, buf, 0, buf.length, from);
  fs.closeSync(fd);
  w.logAt = size;
  return buf.toString().split('\n').filter((l) => /\b(error|exception|fatal|panic|traceback)\b/i.test(l)).map((l) => l.slice(0, 500));
}

async function ping(url) {
  const began = Date.now();
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(10_000), redirect: 'follow' });
    await r.body?.cancel();
    return { ok: r.ok, ms: Date.now() - began, why: r.ok ? '' : `It answered with status ${r.status}` };
  } catch (e) {
    return { ok: false, ms: Date.now() - began, why: e.name === 'TimeoutError' ? 'No answer in 10 seconds' : `Cannot connect (${e.cause?.code ?? e.message})` };
  }
}

export async function watch(dir) {
  const p = paths(dir);
  const release = takeLock(dir, p.watchLock);
  fs.rmSync(p.watchStop, { force: true });
  const w = readWatch(dir);
  const save = () => writeWhole(p.watch, JSON.stringify(w, null, 2));
  const note = (text) => { log(dir, `[${full('watcher')}] ${text}`); w.events = [...w.events, { at: new Date().toISOString(), who: 'watcher', text }].slice(-100); save(); };
  note(`Watching ${w.url}`);
  let failed = 0;
  let noisy = [];
  try {
    while (!fs.existsSync(p.watchStop)) {
      const r = await ping(w.url);
      const errors = newLines(w);
      if (errors.length >= NOISY && r.ok) Object.assign(r, { ok: false, why: `${errors.length} new error lines in the log` });
      noisy = [...noisy, ...errors].slice(-40);
      w.checks += 1;
      w.good += r.ok ? 1 : 0;
      w.recent = [...w.recent, { at: Date.now(), ms: r.ms, ok: r.ok }].slice(-60);
      failed = r.ok ? 0 : failed + 1;
      const open = w.incidents.find((i) => !i.until);
      if (open && r.ok) {
        open.until = new Date().toISOString();
        note(`${open.id} is over. The app answers again`);
        notify(`${open.id} is over. The app answers again.`);
      } else if (!open && failed >= FAILS) {
        const i = { id: `INCIDENT-${w.incidents.length + 1}`, from: new Date().toISOString(), why: r.why };
        w.incidents.push(i);
        note(`${i.id}: ${r.why}`);
        notify(`${i.id}: ${r.why}`);
        const s = loadState(dir);
        w.busy = true;
        save();
        const a = await callAgent({
          dir, role: 'support', rolePrompt: ROLES.support, schema: SCHEMAS.support, maxUsd: TRIAGE_USD, config: { ...s.config, callMinutes: 15 },
          prompt: `# Project\n${s.plan.name}: ${s.plan.summary}\n\n# Incident\nThe live app at ${w.url} failed ${failed} checks in a row. ${r.why}\n\n# Latest error lines\n${noisy.join('\n') || 'No log file is watched'}`,
          shouldStop: () => fs.existsSync(p.watchStop),
        });
        w.busy = false;
        w.spent += a.cost;
        if (a.ok) Object.assign(i, { message: a.data.message, cause: a.data.cause, sure: a.data.sure, task: a.data.task });
        else i.message = `Support could not look at this: ${a.message}`;
        w.events.push({ at: new Date().toISOString(), who: 'support', text: `${i.id}: ${i.message}` });
      }
      save();
      const until = Date.now() + EVERY;
      while (Date.now() < until && !fs.existsSync(p.watchStop)) await new Promise((r2) => setTimeout(r2, Math.min(500, EVERY)));
    }
  } finally {
    w.busy = false;
    note('Stopped watching');
    fs.rmSync(p.watchStop, { force: true });
    release();
  }
}
