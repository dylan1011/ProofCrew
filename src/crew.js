// Who thinks for whom. The user chooses a tool and a model for each group, written as "tool:model",
// for example "openrouter:z-ai/glm-5.3:free", "ollama:qwen3.8:27b", "antigravity:" or "claude:".
import { connections, isLocal, modelNameProblem } from './connections.js';
import { fail } from './errors.js';
import { PEOPLE } from './teams.js';

export const GROUPS = {
  plan: 'Managers', // product, architecture, plan, design, meetings
  build: 'Developers', // code, fixes, security, operations, business systems, guides
  test: 'Test lab',
  review: 'User lab and Edith',
};
const GROUP_OF = { managers: 'plan', product: 'plan', architecture: 'plan', design: 'plan', security: 'build', developers: 'build', operations: 'build', systems: 'build', testers: 'test', panel: 'review', release: 'review' };
const ALONE = { writer: 'build', privacy: 'plan' };
export const groupOf = (who) => ALONE[who] ?? GROUP_OF[PEOPLE[who]?.team] ?? 'plan';

// "code": who sees the project. "model": a suggestion. Every tool here can take one job and give back one report.
export const TOOLS = {
  openrouter: { name: 'OpenRouter', bin: 'claude', model: 'z-ai/glm-5.3:free', code: 'Open models online. Models that end in ":free" cost nothing, but have a daily limit.' },
  ollama: { name: 'Ollama', bin: 'claude', model: 'qwen3.8:27b', code: 'Models on your own computer. Free and private, but slower.' },
  claude: { name: 'Claude Code', bin: 'claude', model: '', code: 'Uses your Claude account.' },
  antigravity: { name: 'Google Antigravity', bin: 'agy', model: '', code: 'Uses your Google account.', signIn: 'agy' },
  cortex: { name: 'Snowflake Cortex Code', bin: 'cortex', model: '', code: 'Uses your Snowflake account.', signIn: 'cortex' },
  codex: { name: 'OpenAI Codex', bin: 'codex', model: '', code: 'Uses your ChatGPT account.', signIn: 'codex login' },
  cursor: { name: 'Cursor', bin: 'cursor-agent', also: 'agent', model: '', code: 'Uses your Cursor account.', signIn: 'cursor-agent login' },
};
// Built in, or connected by the user. A connection that was removed keeps its short name, so old projects can still be read.
const linked = (tool) => { try { const l = connections(); return Object.hasOwn(l, tool) ? l[tool] : null; } catch { return null; } };
export const toolName = (tool) => (Object.hasOwn(TOOLS, tool) ? TOOLS[tool].name : linked(tool)?.name ?? tool);
// These run through Claude Code: Claude itself, and every model that is only a service. The others are programs of their own.
export const insideClaude = (tool) => ['openrouter', 'ollama', 'claude'].includes(tool) || linked(tool)?.kind === 'model';
// Runs on this computer, so it is slower, does one job at a time and gets shorter texts.
export const onThisComputer = (tool) => tool === 'ollama' || isLocal(linked(tool) ?? undefined);

// Free, and from three different companies, so one can see what another missed.
export const FREE_CREW = {
  plan: 'openrouter:z-ai/glm-5.3:free', build: 'openrouter:z-ai/glm-5.3:free',
  test: 'openrouter:prime-intellect/intellect-4:free', review: 'openrouter:google/gemma-4-31b-it:free',
};

export const split = (ai) => { const i = ai.indexOf(':'); return { tool: ai.slice(0, i), model: ai.slice(i + 1) }; };
export const aiName = (ai) => { const { tool, model } = split(ai); return model ? `${model} (${toolName(tool)})` : toolName(tool); };

export function checkAi(value, name) {
  const s = String(value).trim();
  const { tool, model } = split(s.includes(':') ? s : `${s}:`);
  const bad = (why) => { throw fail('PC105', `${name}: ${why}`); };
  const mine = connections();
  if (Object.hasOwn(mine, tool)) {
    const wrong = model && modelNameProblem(model);
    if (wrong) bad(wrong);
    if (!model && !mine[tool].model && mine[tool].kind === 'model') bad(`write the model too, for example ${tool}:MODEL`);
    return `${tool}:${model || mine[tool].model}`;
  }
  if (!Object.hasOwn(TOOLS, tool)) bad(`"${tool}" is not connected. You can use ${[...Object.keys(TOOLS), ...Object.keys(mine)].join(', ')}. Connect any other model or agent tool with: proofcrew connect ${/^[a-z][a-z0-9-]*$/.test(tool) ? tool : ''}`.trim());
  if (model && (!/^[a-z0-9][\w.:[\]-]*(\/[a-z0-9][\w.:[\]-]*)?$/i.test(model) || model.length > 120)) bad(`"${model}" is not a model name.`);
  if (tool === 'openrouter' && !model.includes('/')) bad(`OpenRouter names look like ${TOOLS.openrouter.model}`);
  if (tool === 'ollama' && !model) bad(`choose a model for Ollama, for example ollama:${TOOLS.ollama.model}`);
  if (tool === 'claude' && model.includes('/')) bad(`"${model}" is not a Claude model. Use openrouter:${model}`);
  return `${tool}:${model}`;
}

// Projects made before version 0.11 had one place for everybody and one model for Edith.
export function crewOf(config) {
  const old = `${config.provider ?? 'claude'}:${config.model ?? ''}`;
  return Object.fromEntries(Object.keys(GROUPS).map((g) => [g, config[`${g}Ai`] ?? (g === 'review' && config.judge ? `${config.provider ?? 'claude'}:${config.judge}` : old)]));
}
export const sameBrain = (crew) => split(crew.build).model.replace(/:free$/, '') === split(crew.test).model.replace(/:free$/, '') && split(crew.build).tool === split(crew.test).tool;
