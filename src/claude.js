// Talks to Claude Code in its non-interactive mode. The model behind it can be Claude or an open model, see providers.js.
// Other agent programs are in agents.js.
import os from 'node:os';
import path from 'node:path';
import { toolHomes } from './connections.js';
import { onThisComputer } from './crew.js';
import { claudeNeeds, withoutSecrets } from './env.js';
import { run } from './exec.js';
import { homeFile } from './projects.js';
import { callLimit, connection, providerProblem, realCost, replacement } from './providers.js';
import { AGENT_DIRS, personalFolders, SECRET_DIRS, SECRET_FILES } from './room.js';
import { BUILDERS, PANEL, TESTERS } from './teams.js';

const HOSTS = ['registry.npmjs.org', '*.npmjs.org', 'pypi.org', 'files.pythonhosted.org'];
const bin = () => process.env.PROOFCREW_CLAUDE_BIN || 'claude';

export const canWrite = (role) => role === 'medic' || BUILDERS.includes(role) || TESTERS.includes(role) || PANEL.includes(role) || role === 'evaluator' || role === 'analyst';

// Folders with sign-ins of other programs. Claude Code needs its own folder, so that one is not in the list.
const privateDirs = (dir, project) => [...new Set([...SECRET_DIRS, ...AGENT_DIRS, ...toolHomes(), ...personalFolders([dir, project])])].filter((d) => d !== '.claude' && !d.startsWith('.claude/'));

export function buildArgs({ dir, role, rolePrompt, schema, maxUsd, config, project = dir, tool = 'claude', model = '', extra = {} }) {
  const PRIVATE = privateDirs(dir, project);
  const deny = ['Bash(git push *)', 'Bash(git commit *)', 'Edit(.git/**)', 'Edit(.proofcrew/**)', 'Read(.proofcrew/**)', ...PRIVATE.map((d) => `Read(~/${d}/**)`), ...SECRET_FILES.map((f) => `Read(~/${f})`), `Read(/${homeFile('')}/**)`, `Read(/${path.join(project, '.proofcrew')}/**)`];
  if (!TESTERS.includes(role)) deny.push('Edit(proofcrew-tests/**)');
  const settings = {
    ...extra,
    permissions: { deny },
    sandbox: {
      enabled: config.sandbox,
      autoAllowBashIfSandboxed: true,
      allowUnsandboxedCommands: false,
      failIfUnavailable: true,
      filesystem: { denyWrite: [path.join(dir, '.git'), path.join(dir, '.proofcrew')], denyRead: [path.join(project, '.proofcrew'), homeFile(''), ...[...PRIVATE, ...SECRET_FILES].map((d) => path.join(os.homedir(), d))] },
      network: { allowedDomains: [...HOSTS, ...config.hosts], allowLocalBinding: true },
    },
  };
  const args = [
    '-p', '--output-format', 'json',
    '--json-schema', JSON.stringify(schema),
    '--append-system-prompt', rolePrompt,
    '--permission-mode', !canWrite(role) ? 'dontAsk' : 'acceptEdits',
    '--permission-prompts', 'none',
    '--settings', JSON.stringify(settings),
    '--strict-mcp-config',
  ];
  if (maxUsd != null) args.push('--max-budget-usd', maxUsd.toFixed(2));
  if (model) args.push('--model', model);
  if (!canWrite(role)) args.push('--disallowedTools', 'Bash,Edit,Write,NotebookEdit');
  const allow = [];
  // The web search belongs to Claude. Other models can still open web pages.
  if (role === 'scout') allow.push(...(tool === 'claude' ? ['WebSearch'] : []), 'WebFetch');
  if (!config.sandbox && args.includes('acceptEdits')) allow.push('Bash');
  if (allow.length) args.push('--allowedTools', allow.join(','));
  return args;
}

export function classify(text) {
  if (/not logged in|\/login|authentication|invalid api key|oauth|credits?\b|billing|\b40[123]\b|user not found|issue with the selected model|answered 404|\bmodel\b.{0,80}(not found|does not exist)|insufficient.(quota|balance|funds)/i.test(text)) return 'auth';
  if (/usage limit|session limit|weekly limit|hit your .*limit|rate.?limit|overloaded|\b429\b|\b529\b/i.test(text)) return 'limit';
  return 'error';
}

// Returns { ok, data, cost, kind, message, ai, note }
export async function askClaude(opts) {
  const r = await ask(opts);
  return { ai: `${opts.tool}:${opts.model}`, ...r };
}

async function ask(opts) {
  const provider = opts.tool;
  let model = opts.model, problem, note = '';
  try {
    const other = await replacement(provider, model);
    if (other) { note = `${model} is not free anymore, so ${other} does the work`; model = other; }
    problem = await providerProblem(provider, model);
  } catch (e) { return { ok: false, cost: 0, kind: 'error', message: e.message }; }
  if (problem) return { ok: false, cost: 0, kind: 'auth', message: problem };
  const env = withoutSecrets(process.env, claudeNeeds(process.env));
  for (const k of Object.keys(env)) if (k === 'CLAUDECODE' || k === 'CLAUDE_CODE_ENTRYPOINT') delete env[k];
  const link = await connection(provider, model, env, opts.maxUsd);
  try { return await talk(opts, { provider, model, note, link }); } finally { await link.close?.(); }
}

async function talk(opts, { provider, model, note, link }) {
  const maxUsd = await callLimit(provider, model, opts.maxUsd);
  const costOf = async (out) => (link.spent ? link.spent() : realCost(provider, model, out));
  // Project settings are never read: an agent could write a hook there that runs outside the sandbox.
  const r = await run(bin(), [...buildArgs({ ...opts, model, maxUsd, extra: link.settings }), ...link.args], {
    cwd: opts.dir, env: link.env, input: opts.prompt, timeoutMs: opts.config.callMinutes * 60_000 * (onThisComputer(provider) ? 3 : 1), shouldStop: opts.shouldStop, onStart: opts.onStart, onEnd: opts.onEnd,
  });
  if (r.ended) return { ok: false, cost: provider === 'openrouter' || link.spent ? await costOf() : 0, kind: r.ended, message: r.ended };
  let out;
  try { out = JSON.parse(r.stdout.trim()); } catch {
    const message = (r.stderr || r.stdout || `exit code ${r.code}`).trim().slice(-600);
    return { ok: false, cost: link.spent ? link.spent() : 0, kind: r.code === 127 ? 'auth' : classify(message), message };
  }
  const cost = await costOf(out);
  if (link.overLimit?.() || String(out.subtype).includes('budget')) return { ok: false, cost, kind: 'budget', message: 'The spending limit was reached.' };
  if (/structured_output/.test(out.subtype)) return { ok: false, cost, kind: 'error', report: true, message: `The report did not have the asked form. ${String(out.errors ?? '').slice(0, 300)}` };
  if (out.is_error) {
    const message = String(link.problem?.() || (out.result ?? out.errors ?? out.subtype)).slice(0, 600);
    return { ok: false, cost, kind: classify(message), message };
  }
  if (!out.structured_output) return { ok: false, cost, kind: 'error', report: true, message: 'The agent did not return a valid report.' };
  return { ok: true, cost, data: out.structured_output, ai: `${provider}:${model}`, note };
}
