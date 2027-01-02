// @ts-check
// Advice before the start, made by plain code from the goal, the computer and the last projects. It costs nothing.
// This file has no imports, because the office page uses it too.

/** @typedef {{ name: string, level?: string, spent: number, budget: number, status: string }} Past */
/** @typedef {{ goal: string, level: string, cost: number, parallel: number, mode: string, memoryGb: number, browser: boolean, free: boolean, past: readonly Past[] }} Facts */
/** @typedef {{ id: string, text: string, why: string, button: string, set: Record<string, string | number> }} Tip "set" is empty when the user must do something. */

const SERIOUS = /\b(?:log ?in|sign ?in|accounts?|users?|customers?|clients?|patients?|payments?|pay|invoices?|bookings?|orders?|passwords?|teams?|employees?|database|shops?|store)\b/i;
const LARGE = /\b(?:enterprise|audit|multi-?tenant|single sign|sso|roles? and|compliance|thousands of)\b/i;
/** The first limit for a level when there is no project to compare with. An estimate. @type {Readonly<Record<string, number>>} */
export const START_COST = { basic: 8, standard: 20, complete: 60, enterprise: 150 };
const ORDER = ['basic', 'standard', 'complete', 'enterprise'];

/** @param {Facts} f @returns {Tip[]} */
export function tips(f) {
  /** @type {Tip[]} */
  const list = [];
  const goal = f.goal.trim(), words = goal.split(/\s+/).filter(Boolean).length, at = ORDER.indexOf(f.level);
  const add = (/** @type {string} */ id, /** @type {string} */ text, /** @type {string} */ why, button = '', set = {}) => list.push({ id, text, why, button, set });
  if (goal && words < 8) add('goal', 'Say a little more about what you want', 'Who uses it, what do they do with it, and what must be saved? Two sentences give a much better plan than three words.');
  const want = LARGE.test(goal) ? 'complete' : SERIOUS.test(goal) ? 'standard' : '';
  if (want && at >= 0 && at < ORDER.indexOf(want)) add('level', `Use ${want === 'complete' ? 'Complete' : 'Standard'} for this`, want === 'complete' ? 'Your goal names parts of a large system. They need a security plan, an architecture and a comparison.' : 'Your goal has people, orders or saved data. Standard adds a security plan, testers and the final exam.', `Use ${want === 'complete' ? 'Complete' : 'Standard'}`, { level: want });
  if (goal && !want && words < 40 && at > 1) add('level', 'Standard is probably enough', 'This looks like a small tool. Complete and Enterprise use many more jobs.', 'Use Standard', { level: 'standard' });
  const level = list.find((t) => t.id === 'level')?.set['level'] ?? f.level;
  const same = f.past.filter((p) => p.level === level && p.status === 'done' && p.spent > 0.2).slice(0, 5).map((p) => p.spent).sort((a, b) => a - b);
  const middle = same[Math.floor(same.length / 2)], fit = middle ? Math.max(5, Math.ceil((middle * 1.6) / 5) * 5) : START_COST[level] ?? 0;
  if (fit && (f.cost < fit * 0.7 || f.cost > fit * 3)) add('cost', `A limit of $${fit} fits better`, middle ? `Your finished projects of this level used about $${middle.toFixed(2)}.` : 'This is our estimate for this level. After your first project, the tip uses your own numbers.', `Set $${fit}`, { cost: fit });
  if (f.memoryGb > 0 && f.memoryGb < 7 && f.parallel > 1) add('parallel', 'Let one person work at a time', `This computer has ${Math.round(f.memoryGb)} GB of memory. More people at the same time make it slow.`, 'Use 1', { parallel: 1 });
  if (!f.browser) add('browser', 'Install Chrome or Edge', 'Without a browser there are no pictures, so nobody can judge how the screens look.');
  if (f.free && at > 0) add('free', 'Free models need patience', 'They have a daily limit, so a project of this level can take more than one day. For better screens, use a stronger model for Design and Difficult code.');
  if (!f.free && f.mode === 'best' && at <= 0) add('mode', 'Balanced is enough for a small project', 'The strong model still makes the plan and judges the screens.', 'Use Balanced', { mode: 'balanced' });
  return list;
}
