// @ts-check
// Which model does which step. Three ready choices spread the work over strong, middle and small models. The user can
// also choose one for every single step. This file decides only; agents.js does the call.
import { BUILDERS, PANEL, TESTERS } from './teams.js';
import { checkAi, onThisComputer, split } from './crew.js';
import { fail } from './errors.js';

/** @typedef {Record<string, any>} Config */

/** @type {Readonly<Record<string, { name: string, why: string }>>} */
export const STEPS = Object.freeze({
  plan: { name: 'Plan, research and dangers', why: 'A wrong plan makes every later step expensive' },
  design: { name: 'Design', why: 'You see the quality here' },
  hard: { name: 'Difficult code', why: 'Mistakes here are hard to find later' },
  code: { name: 'Normal code', why: 'Clear tasks with a clear result' },
  repair: { name: 'Repairs', why: 'The test already shows what is wrong' },
  test: { name: 'Test lab', why: 'Each bug is proved by a program, so a middle model is enough' },
  judge: { name: 'UI judge and User lab', why: 'It must be able to see pictures' },
  review: { name: 'Code review and comparison', why: 'Another model sees what the first one missed' },
  exam: { name: 'Final exam', why: 'It decides about the release' },
  small: { name: 'Instructions, chat and small jobs', why: 'Short jobs without difficult decisions' },
});
export const STEP_NAMES = Object.freeze(Object.keys(STEPS));

const all = (/** @type {string} */ model, /** @type {Record<string, string>} */ more = {}) => ({ ...Object.fromEntries(STEP_NAMES.map((s) => [s, model])), ...more });
/** The names are the short names of Claude Code, which always mean the newest model of that size. @type {Readonly<Record<string, { name: string, text: string, models: Readonly<Record<string, string>> }>>} */
export const MODES = Object.freeze({
  fast: { name: 'Fast', text: 'Middle and small models. Quick and light on your limits', models: all('sonnet', { test: 'haiku', small: 'haiku' }) },
  balanced: { name: 'Balanced', text: 'Strong models decide and judge, middle ones build', models: all('opus', { code: 'sonnet', repair: 'sonnet', test: 'sonnet', small: 'haiku' }) },
  best: { name: 'Best quality', text: 'The strong model for almost every step. Uses your limits fastest', models: all('opus', { small: 'sonnet' }) },
  own: { name: 'One model', text: 'Every step uses the model that you chose for its group', models: {} },
});

/** @type {Readonly<Record<string, string>>} */
const STEP_OF = { designer: 'design', editor: 'design', medic: 'repair', support: 'repair', lead: 'repair', adviser: 'repair', judge: 'judge', codereviewer: 'review', analyst: 'review', referee: 'review', examiner: 'exam', evaluator: 'exam', chair: 'small', writer: 'small' };
/** @param {string} role @param {boolean} [hard] */
export const stepOf = (role, hard = false) => STEP_OF[role] ?? (BUILDERS.includes(role) ? (hard ? 'hard' : 'code') : TESTERS.includes(role) ? 'test' : PANEL.includes(role) ? 'judge' : 'plan');

/** The model of one step. A choice for the step wins, then a model that the user wrote for the group, then the ready choice. @param {Config} config @param {string} step @param {string} group The AI of the group. */
export function brainOf(config, step, group) {
  const own = config['steps']?.[step];
  if (own) return String(own);
  const { tool, model } = split(group);
  if (tool !== 'claude' || model) return group;
  const wish = MODES[config['mode'] ?? 'balanced']?.models[step] ?? '';
  // A plan of the user may not have every model. What could not be used once is not tried again.
  return !wish || (config['noModel'] ?? []).includes(wish) ? group : `claude:${wish}`;
}

/** @param {unknown} v */
export function checkMode(v) {
  if (typeof v !== 'string' || !Object.hasOwn(MODES, v)) throw fail('PC106', `"${String(v).slice(0, 40)}" is not a choice. Choose ${Object.keys(MODES).join(', ')}.`);
  return v;
}
/** @param {unknown} v @returns {Record<string, string>} An empty value means: as the ready choice says. */
export function checkSteps(v) {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw fail('PC106', 'The models of the steps are not in the right form.');
  return Object.fromEntries(Object.entries(v).flatMap(([step, ai]) => {
    if (!Object.hasOwn(STEPS, step)) throw fail('PC106', `"${step.slice(0, 40)}" is not a step. The steps are ${STEP_NAMES.join(', ')}.`);
    return String(ai ?? '').trim() ? [[step, checkAi(ai, STEPS[step]?.name ?? step)]] : [];
  }));
}

/** Every AI that a project can use. @param {Config} config @param {Record<string, string>} crew */
export const everyAi = (config, crew) => [...new Set([...Object.values(crew), ...Object.values(config['steps'] ?? {}).map(String)])];

/**
 * Is the cost real money? "plan": part of a subscription, so the number is only an estimate of the use.
 * @param {Config} config @param {Record<string, string>} crew @param {Readonly<Record<string, string | undefined>>} [env]
 * @returns {{ kind: 'plan' | 'real' | 'free' | 'mixed', text: string }}
 */
export function moneyOf(config, crew, env = process.env) {
  const paidClaude = ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'CLAUDE_CODE_USE_BEDROCK', 'CLAUDE_CODE_USE_VERTEX', 'CLAUDE_CODE_USE_FOUNDRY'].some((k) => env[k]);
  const kinds = new Set(everyAi(config, crew).map((ai) => {
    const { tool, model } = split(ai);
    if (onThisComputer(tool) || (tool === 'openrouter' && model.endsWith(':free'))) return 'free';
    if (tool === 'claude') return paidClaude ? 'real' : 'plan';
    return ['antigravity', 'cortex', 'codex', 'cursor'].includes(tool) ? 'plan' : 'real';
  }));
  if (kinds.size > 1 && kinds.has('real')) return { kind: 'mixed', text: 'A part of this is real money, because one of your models is paid for each use. The rest is an estimate.' };
  if (kinds.has('real')) return { kind: 'real', text: 'This is real money. The service of your model sends you the bill.' };
  if (kinds.has('plan')) return { kind: 'plan', text: 'An estimate, not a bill, when you are signed in with a subscription. It uses up the limits of your plan.' };
  return { kind: 'free', text: 'Your models are free.' };
}
