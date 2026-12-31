// Where the AI model runs: open models through OpenRouter, models on this computer through Ollama, or Claude itself.
// Claude Code stays the program that reads files and runs commands. Only the model behind it changes.
import fs from 'node:fs';
import { connections, isLocal, placeOf, readKeyOf } from './connections.js';
import { TOOLS } from './crew.js';
import { keyHeaders, openGateway } from './gateway.js';
import { callJson } from './http.js';
import { homeFile } from './projects.js';

const LOCAL_CONTEXT = '65536'; // Ollama must be set to the same size, see README
const trim = (u) => u.replace(/\/+$/, '');
const router = () => trim(process.env.PROOFCREW_OPENROUTER_URL || 'https://openrouter.ai/api');
const ollama = () => {
  const h = process.env.OLLAMA_HOST || '127.0.0.1:11434';
  const u = new URL(/^https?:/.test(h) ? h : `http://${h}`);
  if (u.hostname === '0.0.0.0') u.hostname = '127.0.0.1';
  if (!u.port && !/^https?:\/\/[^/]+:\d+/.test(h) && u.protocol === 'http:') u.port = '11434';
  return trim(u.href);
};
export const ollamaCloud = (model) => /[:-]cloud$/.test(model);

// The secret key lives in its own file, never in a project, a log or the office screen.
const keyFile = () => homeFile('openrouter.key');
export function readKey() { try { return fs.readFileSync(keyFile(), 'utf8').trim(); } catch (e) { if (e.code === 'ENOENT') return ''; throw e; } }
export function saveKey(key) { fs.mkdirSync(homeFile(''), { recursive: true }); fs.rmSync(keyFile(), { force: true }); fs.writeFileSync(keyFile(), key, { mode: 0o600 }); }

export const keyInfo = async (key) => (await callJson(`${router()}/v1/key`, { headers: { authorization: `Bearer ${key}` } })).data ?? {};

// Problems that only a person can solve. The team stops at once and says what to do.
class Setup extends Error {}
let models = null; // the public list of OpenRouter
let seen = null; // what the key had spent when we last looked
const ready = new Set();

async function price(model) {
  if (!models) {
    models = new Map();
    let url = `${router()}/v1/models`;
    for (let i = 0; url && i < 10; i++) { const b = await callJson(url).catch((e) => { models = null; throw e; }); for (const m of b.data ?? []) models.set(m.id, m); url = b.links?.next ? new URL(b.links.next, `${router()}/`).href : ''; }
  }
  return models.get(model) ?? models.get(model.replace(/:(floor|nitro|online|exacto)$/, ''));
}

// The models that a connected service offers, or null when it does not tell. Throws when the key is wrong or nobody answers.
export async function listModels(c, key) {
  const headers = { ...keyHeaders(c, key), ...(c.speaks === 'anthropic' && { 'anthropic-version': '2023-06-01' }) };
  try {
    const b = await callJson(`${c.url}${c.speaks === 'anthropic' ? '/v1/models?limit=1000' : '/models'}`, { headers, tries: 2 });
    const all = Array.isArray(b) ? b : Array.isArray(b?.data) ? b.data : Array.isArray(b?.models) ? b.models : null;
    const ids = all?.map((m) => String(m?.id ?? m?.name ?? '').replace(/^models\//, '')).filter(Boolean);
    return ids?.length ? ids.sort() : null;
  } catch (e) {
    if ([401, 403].includes(e.status)) throw e;
    if (e.status >= 400 && e.status < 500) return null; // the service works, but has no list
    throw e;
  }
}

async function check(provider, model) {
  const c = connections()[provider];
  if (c) {
    const key = readKeyOf(provider);
    if (c.needsKey && !key) throw new Setup(`There is no key for ${c.name} yet. Save it with: proofcrew key ${provider}`);
    await listModels(c, key).catch((e) => {
      if ([401, 403].includes(e.status)) throw new Setup(`${c.name} does not accept the key. Save a new one with: proofcrew key ${provider}`);
      throw isLocal(c) ? new Setup(`${c.name} does not answer at ${placeOf(c)}. Start it and try again.`) : e;
    });
    return;
  }
  if (provider === 'openrouter') {
    const key = readKey();
    if (!key) throw new Setup('There is no OpenRouter key yet. Make one at https://openrouter.ai/keys, give it a credit limit, then run: proofcrew key');
    const info = await keyInfo(key).catch((e) => { throw [401, 403].includes(e.status) ? new Setup('OpenRouter does not accept the key. Save a new one with: proofcrew key') : e; });
    if (info.limit_remaining != null && info.limit_remaining <= 0 && !model.endsWith(':free')) throw new Setup('The OpenRouter key has no credit left. Raise its limit at https://openrouter.ai/keys');
    seen ??= Number(info.usage) || 0;
    const m = await price(model);
    if (!m) throw new Setup(`OpenRouter has no model "${model}". Names look like: ${TOOLS.openrouter.model}`);
    if (m.supported_parameters && !m.supported_parameters.includes('tools')) throw new Setup(`"${model}" cannot use tools, so it cannot build software. Choose another model.`);
    return;
  }
  const show = (path, body) => callJson(`${ollama()}${path}`, body && { method: 'POST', body: JSON.stringify(body) });
  await show('/api/version').catch(() => { throw new Setup(`Ollama does not answer at ${ollama()}. Start Ollama and try again.`); });
  const m = await show('/api/show', { model }).catch((e) => { throw e.status === 404 ? new Setup(`Ollama does not have "${model}" yet. Get it with: ollama pull ${model}`) : e; });
  if (m.capabilities && !m.capabilities.includes('tools')) throw new Setup(`"${model}" cannot use tools, so it cannot build software. Choose another model.`);
}

// Free models come and go. When one is gone, another free one that can use tools takes the job. Returns its name, or ''.
const FREE = ['z-ai/glm-5.3:free', 'prime-intellect/intellect-4:free', 'google/gemma-4-31b-it:free', 'nvidia/nemotron-3.5-super-vl:free', 'google/gemma-4-26b-a4b-it:free', 'nvidia/nemotron-3-ultra-550b-a55b:free'];
export async function replacement(provider, model) {
  if (provider !== 'openrouter' || !model.endsWith(':free') || !readKey() || (await price(model))) return '';
  const usable = [...models.values()].filter((m) => m.id.endsWith(':free') && m.supported_parameters?.includes('tools'));
  return FREE.find((id) => usable.some((m) => m.id === id)) ?? usable.sort((a, b) => (b.context_length ?? 0) - (a.context_length ?? 0))[0]?.id ?? '';
}

// Returns a message when the model cannot be used, or ''. Each model is checked one time.
export async function providerProblem(provider, model) {
  if (provider === 'claude') return '';
  if (!['openrouter', 'ollama'].includes(provider) && !connections()[provider]) return `"${provider}" is not connected anymore. Connect it again with "proofcrew connect ${provider}", or choose another AI.`;
  if (provider === 'ollama' && ollamaCloud(model)) return `"${model}" runs on the servers of Ollama and costs money that ProofCrew cannot count. Choose a model without "cloud" in the name.`;
  const id = `${provider} ${model}`;
  if (ready.has(id)) return '';
  try { await check(provider, model); ready.add(id); return ''; } catch (e) { if (e instanceof Setup) return e.message; throw e; }
}

// The connection for one call. Agents run commands, and commands can read the environment. So the key is not there:
// Claude Code reads it from its file, and the locked room of the agents cannot open that file.
// For a connected service, a gateway holds the key, see gateway.js. Its "close" must be called after the job.
export async function connection(provider, model, env, maxUsd = Infinity) {
  if (provider === 'claude') return { env, args: ['--setting-sources', 'user'], settings: {} };
  const out = Object.fromEntries(Object.entries(env).filter(([k]) => !/^(ANTHROPIC_|CLAUDE_CODE_(USE_|OAUTH))|TOKEN|SECRET|PASSWORD|API_?KEY/i.test(k)));
  const c = connections()[provider], gate = c && await openGateway({ connection: c, key: readKeyOf(provider), model, maxUsd, quietMs: isLocal(c) ? 1_800_000 : 600_000 });
  Object.assign(out, {
    ANTHROPIC_BASE_URL: gate ? gate.url : provider === 'openrouter' ? router() : ollama(), ...(provider === 'ollama' && { ANTHROPIC_AUTH_TOKEN: 'ollama' }), ...(gate && { ANTHROPIC_AUTH_TOKEN: gate.password }),
    CLAUDE_CODE_SUBAGENT_MODEL: model, CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1', CLAUDE_CODE_MAX_RETRIES: '4',
  });
  for (const k of ['FABLE', 'OPUS', 'SONNET', 'HAIKU']) out[`ANTHROPIC_DEFAULT_${k}_MODEL`] = model;
  if (provider === 'ollama' && !ollamaCloud(model)) out.CLAUDE_CODE_MAX_CONTEXT_TOKENS = process.env.OLLAMA_CONTEXT_LENGTH || LOCAL_CONTEXT;
  if (c) { out.CLAUDE_CODE_MAX_CONTEXT_TOKENS = String(c.context); out.NO_PROXY = out.no_proxy = [env.NO_PROXY ?? env.no_proxy, '127.0.0.1'].filter(Boolean).join(','); }
  // User settings are skipped: they may hold another address, and the key must never go there.
  return { ...gate, env: out, args: ['--setting-sources', ''], settings: provider === 'openrouter' ? { apiKeyHelper: `cat '${keyFile().replaceAll("'", `'\\''`)}'` } : {} };
}

// Claude Code does not know the prices of other models. It counts them with its own numbers, in dollars for one token:
const COUNTED = { prompt: 4e-6, completion: 20e-6, input_cache_read: 0.2e-6 };
// So its limit for one call is changed to match the real price. Half is kept back, because sellers of the same model ask different prices.
export async function callLimit(provider, model, maxUsd) {
  if (provider === 'ollama' || connections()[provider]) return null; // Ollama has no price, and the gateway watches the limit itself
  if (provider === 'claude') return maxUsd;
  const p = (await price(model).catch(() => null))?.pricing;
  if (!p) return maxUsd / 2;
  const times = Math.max(...Object.entries(COUNTED).map(([k, v]) => (Number(p[k]) || 0) / v), 0.01);
  return maxUsd / (2 * times);
}

// The real cost. OpenRouter tells what the key has spent, so nothing is counted twice when people work at the same time.
export async function realCost(provider, model, out) {
  if (provider === 'claude') return Number(out?.total_cost_usd) || 0;
  if (provider === 'ollama') return 0;
  try {
    const usage = Number((await keyInfo(readKey())).usage);
    if (Number.isFinite(usage)) { const cost = Math.max(0, usage - (seen ?? usage)); seen = Math.max(seen ?? 0, usage); return cost; }
  } catch { /* use the price list */ }
  const p = (await price(model).catch(() => null))?.pricing;
  let sum = 0;
  for (const u of Object.values(out?.modelUsage ?? {})) sum += p ? (u.inputTokens + u.cacheCreationInputTokens) * p.prompt + u.outputTokens * p.completion + u.cacheReadInputTokens * (p.input_cache_read ?? p.prompt) : u.costUSD;
  return sum || 0;
}
