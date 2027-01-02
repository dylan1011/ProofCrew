// @ts-check
// The stages of a project. Planning, building and the project's own tests always happen. Everything else is a choice of
// the user, because every stage costs AI jobs. One list for the engine, the terminal, the office and the docs.
import { fail } from './errors.js';
import { PANEL, TESTERS } from './teams.js';

/** @typedef {Record<string, unknown>} Config */
/** @typedef {{ name: string, who: string, text: string, without: string }} Stage */

/** In the order of the work. @type {Readonly<Record<string, Stage>>} */
export const STAGES = Object.freeze({
  research: { name: 'Research', who: 'Amara', text: 'Looks at other products and technology before the plan', without: 'The plan is made only from your words' },
  product: { name: 'Product brief', who: 'Sofia', text: 'Writes what "finished" means, as a numbered list that is checked at the end', without: 'Nobody checks each wish one by one' },
  architecture: { name: 'Architecture', who: 'Anton', text: 'Decides the structure, the data and the limits, each with a reason', without: 'Marcus decides it beside the plan' },
  threats: { name: 'Security plan', who: 'Yara and Paul', text: 'Lists the dangers and the rules for personal data before the first line of code', without: 'Nobody writes down the dangers and the rules for personal data before the work begins' },
  design: { name: 'Design', who: 'Elena', text: 'Decides colors, screens and messages before the build', without: 'The developers choose a simple look' },
  attack: { name: 'Test lab', who: '9 testers', text: 'Attacks the product and proves bugs', without: 'Only the tests of the project itself are run' },
  panel: { name: 'User lab', who: '5 reviewers', text: 'Uses the product like real people and improves it', without: 'Nobody tries the screens' },
  compare: { name: 'Comparison', who: 'Amara', text: 'Compares with professional products and builds the important gaps', without: 'No comparison' },
  screens: { name: 'UI judge', who: 'Henrik', text: 'Looks at pictures of the real screens, next to a finished example. Serious problems keep the release closed', without: 'Nobody judges how the screens look' },
  code: { name: 'Code review', who: 'Walter', text: 'Reads the code and removes careless work', without: 'Nobody reads the code' },
  safety: { name: 'Safety check', who: 'Ingrid', text: 'Looks for keys in the code and packages with known holes. Costs nothing when it finds nothing', without: 'Keys and dangerous packages are not looked for' },
  kit: { name: 'Tool files', who: 'Nadia and Mateo', text: 'Checks the files for other tools, such as Prometheus, Grafana, Docker and CI. Costs nothing when they are right', without: 'The files for other tools are not checked' },
  guides: { name: 'Instructions', who: 'Tessa', text: 'Writes the user guide and four more documents', without: 'No guides are written' },
  exam: { name: 'Final exam', who: 'Edith', text: 'A secret exam from your goal, taken at the end', without: 'Nobody grades the finished product' },
});
export const STAGE_NAMES = Object.freeze(Object.keys(STAGES));
/** What departments decide before the plan. */
export const FIRST_STEPS = Object.freeze(['product', 'architecture', 'threats']);
/** The steps after the last phase, in order. */
export const LAST_STEPS = Object.freeze(['compare', 'code', 'screens', 'safety', 'kit', 'guides']);

/** "simple" is the size of the plan: a small one. @type {Readonly<Record<string, { name: string, text: string, simple: boolean, enterprise?: boolean, on: readonly string[] }>>} */
export const LEVELS = Object.freeze({
  basic: { name: 'Basic', text: 'Your wish and a few features that people expect, in 1 or 2 phases. For small tools and first ideas', simple: true, on: ['screens', 'safety'] },
  standard: { name: 'Standard', text: 'A complete small product: more features, a security plan, a design, testers, a code review and an exam', simple: true, on: ['threats', 'design', 'attack', 'screens', 'code', 'safety', 'exam'] },
  complete: { name: 'Complete', text: 'A finished product with everything people expect from a professional one', simple: false, on: STAGE_NAMES },
  enterprise: { name: 'Enterprise', text: 'Complete, plus company sign-in, teams, audit log, admin area, API, dashboards, alerts and more', simple: false, enterprise: true, on: STAGE_NAMES },
});

/** Projects from older versions have only "simple". There, it also switched off the last steps, and the first steps did not exist. @param {Config} config @param {string} stage */
export const stageOn = (config, stage) => (typeof config[stage] === 'boolean' ? config[stage] === true : !(config['simple'] === true && [...FIRST_STEPS, ...LAST_STEPS].includes(stage)));
/** @param {Config} config */
export const stagesOf = (config) => Object.fromEntries(STAGE_NAMES.map((s) => [s, stageOn(config, s)]));

/** @param {string} name @returns {Record<string, boolean>} */
export function levelSettings(name) {
  const level = Object.hasOwn(LEVELS, name) ? LEVELS[name] : undefined;
  if (!level) throw fail('PC106', `"${name}" is not a level. Choose ${Object.keys(LEVELS).join(', ')}.`);
  return { simple: level.simple, enterprise: level.enterprise === true, ...Object.fromEntries(STAGE_NAMES.map((s) => [s, level.on.includes(s)])) };
}
/** The name of the level, or "custom". @param {Config} config */
export const levelOf = (config) => Object.keys(LEVELS).find((l) => Object.entries(levelSettings(l)).every(([k, v]) => (k === 'simple' || k === 'enterprise' ? config[k] === true : stageOn(config, k)) === v)) ?? 'custom';

/** "panel,exam" from the terminal. @param {string} text @param {string} option */
export function stageList(text, option) {
  const list = text.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
  const wrong = list.find((x) => !STAGE_NAMES.includes(x));
  if (wrong !== undefined || !list.length) throw fail('PC106', `${wrong === undefined ? `${option} needs the name of a stage.` : `"${wrong}" is not a stage.`} The stages are ${STAGE_NAMES.join(', ')}.`);
  return list;
}

/** @typedef {{ has_ui: boolean, phases: readonly { tasks: readonly { owner: string }[], testers: readonly string[] }[] }} PlanSize */

/** Who tests a phase. @param {Config} config @param {PlanSize} plan @param {number} n @returns {string[]} */
export function testersFor(config, plan, n) {
  if (!stageOn(config, 'attack')) return [];
  const lab = TESTERS.filter((t) => plan.has_ui || !['ui', 'accessibility'].includes(t)), last = n === plan.phases.length - 1;
  if (config['brutal'] === true || (last && config['simple'] !== true)) return lab; // a finished product meets the complete lab
  // The last phase is tested by everybody who was chosen for any phase, and always by Security.
  return last ? [...new Set([...plan.phases.flatMap((p) => p.testers), 'integration', 'security'])] : [...(plan.phases[n]?.testers ?? [])];
}
/** The User lab reviews phases that change screens, and always the finished product. @param {Config} config @param {PlanSize} plan @param {number} n @returns {string[]} */
export function panelFor(config, plan, n) {
  const looks = n === plan.phases.length - 1 || (plan.has_ui && plan.phases[n]?.tasks.some((t) => t.owner === 'frontend'));
  return stageOn(config, 'panel') && looks ? PANEL.filter((p) => plan.has_ui || !['look', 'mobile'].includes(p)) : [];
}

/** The fewest AI jobs that each stage needs when nothing goes wrong. Repairs come on top. @param {Config} config @param {PlanSize} plan @returns {Record<string, number>} */
export function jobsOf(config, plan) {
  const every = plan.phases.map((_, i) => i);
  /** @param {(n: number) => number} count */
  const sum = (count) => every.reduce((a, n) => a + count(n), 0);
  /** @type {Record<string, number>} */
  const all = {
    research: 1, product: 1, architecture: 1, threats: 2, design: plan.has_ui ? 1 : 0, attack: sum((n) => testersFor(config, plan, n).length), panel: sum((n) => { const p = panelFor(config, plan, n).length; return p ? p + 1 : 0; }),
    compare: 1, screens: plan.has_ui ? 1 : 0, code: 1, safety: 0, kit: 0, guides: 1, exam: 2,
  };
  return { build: 1 + sum((n) => plan.phases[n]?.tasks.length ?? 0), ...Object.fromEntries(STAGE_NAMES.map((s) => [s, stageOn(config, s) ? all[s] ?? 0 : 0])) };
}
/** @param {Record<string, number>} jobs */
export const total = (jobs) => Object.values(jobs).reduce((a, n) => a + n, 0);

/** A plan of a usual size with screens, to compare the levels before a real plan exists. @param {number} phases @param {number} tasks @returns {PlanSize} */
const usual = (phases, tasks) => ({ has_ui: true, phases: Array.from({ length: phases }, () => ({ tasks: Array.from({ length: tasks }, () => ({ owner: 'frontend' })), testers: ['unit', 'api', 'ui'] })) });
/** Jobs of every stage when it is on, for a small and for a complete plan. The office adds them up while the user chooses. */
export function usualJobs() {
  const on = Object.fromEntries(STAGE_NAMES.map((s) => [s, true]));
  return { small: jobsOf({ ...on, simple: true }, usual(2, 2)), full: jobsOf({ ...on, simple: false }, usual(6, 3)), enterprise: jobsOf({ ...on, simple: false }, usual(10, 4)) };
}
/** Everything that a screen needs to offer the choice. */
export const stageInfo = () => ({ stages: STAGES, levels: Object.fromEntries(Object.entries(LEVELS).map(([k, l]) => [k, { name: l.name, text: l.text, set: levelSettings(k) }])), usual: usualJobs() });
