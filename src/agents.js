// Gives one job to one agent, with the tool that the user chose for the group. Every tool gets the same text
// and must give back the same kind of report, so they can work in one team.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { askClaude, canWrite, classify } from './claude.js';
import { connections, fillCommand, mayPass, parseCommand } from './connections.js';
import { crewOf, groupOf, insideClaude, onThisComputer, split, toolName, TOOLS } from './crew.js';
import { withoutSecrets } from './env.js';
import { has, locked, run } from './exec.js';
import { readOwn } from './files.js';

export { canWrite };

// One local model fills the memory of a normal computer, so jobs for it wait in a line.
let line = Promise.resolve();
const inLine = (job) => { const mine = line.then(job); line = mine.catch(() => {}); return mine; };

const last = (text) => String(text).trim().split('\n').flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });

// How to start each program, where it keeps its sign-in, and where its answer is.
const PROGRAMS = {
  antigravity: {
    home: ['.gemini', '.antigravity'], keys: /^(GEMINI|GOOGLE|ANTIGRAVITY)_/,
    args: ({ prompt, model, schema }) => ['--output-format', 'json', '--json-schema', JSON.stringify(schema), '--disable-slash-commands', '--dangerously-skip-permissions', ...(model ? ['--model', model] : []), '-p', prompt],
    read: (r) => { const o = last(r.stdout).at(-1) ?? {}; return { answer: o.structured_output ?? o.response, error: o.status && o.status !== 'SUCCESS' ? o.error || o.status : '' }; },
  },
  cortex: {
    home: ['.snowflake', '.cortex'], keys: /^(SNOWFLAKE|CORTEX)_/,
    args: ({ prompt, model, dir }) => ['--output-format', 'stream-json', '-w', dir, '--private', '--bypass', ...(model ? ['-m', model] : []), '-p', prompt],
    read: (r) => {
      const events = last(r.stdout), end = events.findLast((e) => e.type === 'result');
      const said = events.filter((e) => e.type === 'assistant').flatMap((e) => e.message?.content ?? []).filter((c) => c.type === 'text').map((c) => c.text).at(-1);
      return { answer: end?.structured_output ?? end?.result ?? said, error: end?.is_error ? String(end.result ?? end.subtype) : '' };
    },
  },
  codex: {
    home: ['.codex'], keys: /^(CODEX|OPENAI)_/, stdin: true,
    // ProofCrew locks the whole program itself, see locked() in exec.js, so its own lock is not needed a second time.
    args: ({ model, dir, tmp, schemaFile, sandbox }) => ['exec', '--skip-git-repo-check', '--ephemeral', '--color', 'never', '-C', dir, ...(sandbox ? ['--dangerously-bypass-approvals-and-sandbox'] : ['--sandbox', 'workspace-write']), '--output-schema', schemaFile, '-o', path.join(tmp, 'answer.txt'), ...(model ? ['-m', model] : []), '-'],
    read: (r, tmp) => { try { return { answer: readOwn(tmp, 'answer.txt') }; } catch { return { answer: '' }; } },
  },
  cursor: {
    home: ['.cursor', '.config/cursor', '.local/share/cursor-agent'], keys: /^CURSOR_/,
    args: ({ prompt, model }) => ['-p', '--output-format', 'json', '--force', '--trust', ...(model ? ['--model', model] : []), prompt],
    read: (r) => { const o = last(r.stdout).findLast((e) => e.type === 'result') ?? {}; return { answer: o.result, error: o.is_error ? String(o.result ?? 'error') : '' }; },
  },
};

// A tool that the user connected. Nobody knows the form of its output, so the report also goes into a file.
function connected(tool) {
  const c = connections()[tool];
  return {
    home: c.home, stdin: c.stdin, keys: { test: (k) => mayPass(tool, c, k) }, env: c.env, file: true,
    args: (v) => fillCommand(c, v).slice(1),
    read: (r, tmp, schema) => { let text = ''; try { text = readOwn(tmp, 'report.json'); } catch { /* it answered with words */ } return { answer: findReport(text) ?? searchReport(r.stdout, schema), error: '' }; },
  };
}
const programOf = (tool) => (Object.hasOwn(PROGRAMS, tool) ? PROGRAMS[tool] : connected(tool));

// Looks through everything that a program has printed for the last object that has the asked form.
export function searchReport(output, schema, depth = 0) {
  const text = String(output).replace(/\u001b\[[0-9;?]*[ -/]*[@-~]/g, '').slice(-200_000);
  // From the end, because the last report counts. The number of steps is limited, so a strange output cannot stop the work.
  let steps = 4_000_000;
  for (let start = text.lastIndexOf('{'); start >= 0 && steps > 0; start = start ? text.lastIndexOf('{', start - 1) : -1) {
    let level = 0, quoted = false, end = -1;
    for (let i = start; i < text.length && steps > 0; i++, steps--) {
      const c = text[i];
      if (quoted) { if (c === '\\') i += 1; else if (c === '"') quoted = false; } else if (c === '"') quoted = true;
      else if (c === '{') level += 1;
      else if (c === '}' && --level === 0) { end = i; break; }
    }
    if (end < 0) continue;
    let value;
    try { value = JSON.parse(text.slice(start, end + 1)); } catch { continue; }
    if (!reportProblem(schema, value)) return value;
    // Many tools put their answer as a text into an object of their own.
    if (depth < 2) for (const v of Object.values(value)) if (typeof v === 'string' && v.includes('{')) { const inside = searchReport(v, schema, depth + 1); if (inside) return inside; }
  }
  return null;
}

// Finds the report in the answer, also when the model wrote words around it.
export function findReport(answer) {
  if (answer && typeof answer === 'object') return answer;
  const text = String(answer ?? '');
  const tries = [text, ...[...text.matchAll(/```(?:json)?\s*([\s\S]*?)```/g)].map((m) => m[1]).reverse(), text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)];
  for (const t of tries) { try { const o = JSON.parse(t); if (o && typeof o === 'object') return o; } catch { /* next */ } }
  return null;
}

// Says what is wrong with a report, or ''. Only the kinds of rules that prompts.js uses.
export function reportProblem(schema, v, at = 'report') {
  if (schema.enum) return schema.enum.includes(v) ? '' : `${at} must be one of: ${schema.enum.join(', ')}`;
  if (schema.type === 'object') {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return `${at} must be an object`;
    for (const k of schema.required ?? []) if (!(k in v)) return `${at}.${k} is missing`;
    for (const [k, s] of Object.entries(schema.properties ?? {})) if (k in v) { const p = reportProblem(s, v[k], `${at}.${k}`); if (p) return p; }
    return '';
  }
  if (schema.type === 'array') {
    if (!Array.isArray(v)) return `${at} must be a list`;
    if (v.length < (schema.minItems ?? 0)) return `${at} must not be empty`;
    for (const [i, x] of v.entries()) { const p = reportProblem(schema.items, x, `${at}[${i}]`); if (p) return p; }
    return '';
  }
  const ok = schema.type === 'integer' ? Number.isInteger(v) : typeof v === schema.type;
  return ok ? '' : `${at} must be ${schema.type === 'boolean' ? 'true or false' : `a ${schema.type}`}`;
}

// Cursor changed the name of its program, so both names are tried.
export const binOf = (tool) => {
  if (Object.hasOwn(TOOLS, tool)) return builtInBin(tool);
  const c = connections()[tool];
  return c?.kind === 'model' ? builtInBin('claude') : parseCommand(c?.command ?? '')[0]?.text ?? tool;
};
const builtInBin = (tool) => process.env[`PROOFCREW_${tool.toUpperCase()}_BIN`] || (TOOLS[tool].also && !has(TOOLS[tool].bin) && has(TOOLS[tool].also) ? TOOLS[tool].also : TOOLS[tool].bin);

export function toolProblem(tool) {
  if (insideClaude(tool)) return '';
  const t = TOOLS[tool] ?? connections()[tool];
  if (!t) return `"${tool}" is not connected anymore. Connect it again with "proofcrew connect ${tool}", or choose another AI.`;
  return has(binOf(tool)) ? '' : `${toolName(tool)} is not on this computer: the program "${binOf(tool)}" was not found. Install it${t.signIn ? `, sign in one time with "${t.signIn}",` : ''} and try again.`;
}

async function askProgram(tool, model, opts) {
  const problem = toolProblem(tool);
  if (problem) return { ok: false, cost: 0, kind: 'auth', message: problem };
  const p = programOf(tool), { dir, schema, config, role } = opts;
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'proofcrew-agent-')));
  try {
    const schemaFile = path.join(tmp, 'schema.json');
    fs.writeFileSync(schemaFile, JSON.stringify(schema));
    let prompt = `# Who you are\n${opts.rolePrompt}\n\n${opts.prompt}\n\n# Your report\nWhen the work is done, your last message must be only one JSON object, with no words around it. It must follow this JSON schema:\n${JSON.stringify(schema)}${p.file ? `\nAlso write the same JSON object into the file ${path.join(tmp, 'report.json')}` : ''}`;
    // A very long text does not fit in the arguments of a program.
    if (!p.stdin && Buffer.byteLength(prompt) > 100_000) { const f = path.join(tmp, 'job.md'); fs.writeFileSync(f, prompt); prompt = `Read the file ${f} completely and do the job in it. Your last message must be only the JSON object that it asks for.`; }
    // Secrets of other services are not passed on. The tool keeps its own.
    const env = withoutSecrets(Object.fromEntries(Object.entries(process.env).filter(([k]) => p.keys.test(k) || !/^(?:ANTHROPIC_|CLAUDE)/.test(k))), (k) => p.keys.test(k));
    Object.assign(env, { TMPDIR: tmp, npm_config_cache: path.join(tmp, 'npm') }, p.env);
    const bin = binOf(tool);
    const args = p.args({ prompt, model, schema, schemaFile, dir, tmp, sandbox: config.sandbox });
    const [cmd, all] = config.sandbox ? locked(dir, tmp, [bin, ...args], { home: p.home, write: canWrite(role), project: opts.project }) : [bin, args];
    const r = await run(cmd, all, { cwd: dir, env, input: p.stdin ? prompt : '', timeoutMs: config.callMinutes * 60_000, shouldStop: opts.shouldStop, onStart: opts.onStart, onEnd: opts.onEnd });
    if (r.ended) return { ok: false, cost: 0, kind: r.ended, message: r.ended };
    const { answer, error } = p.read(r, tmp, schema);
    if (error || (r.code !== 0 && !answer)) {
      const message = String(error || r.stderr || r.stdout || `exit code ${r.code}`).trim().slice(-600);
      return { ok: false, cost: 0, kind: classify(message), message };
    }
    const data = findReport(answer);
    const wrong = data ? reportProblem(schema, data) : 'The last message was not a JSON object';
    if (wrong) return { ok: false, cost: 0, kind: 'error', report: true, message: `The report did not have the asked form. ${wrong}` };
    return { ok: true, cost: 0, data };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

// Returns { ok, data, cost, kind, message, ai, note }. "ai" is what really did the job.
export async function callAgent(opts) {
  const wanted = opts.ai ?? crewOf(opts.config)[groupOf(opts.as ?? opts.role)];
  const { tool, model } = split(wanted);
  if (!insideClaude(tool)) return { ...(await askProgram(tool, model, opts)), ai: wanted };
  const go = () => askClaude({ ...opts, tool, model });
  if (!onThisComputer(tool)) return go();
  return inLine(() => (opts.shouldStop?.() ? { ok: false, cost: 0, kind: 'stopped', message: 'stopped', ai: wanted } : go()));
}
