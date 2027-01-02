// @ts-check
// From a wish to its proof. Every requirement, danger and privacy rule has a number, for example REQ-3. A task takes the
// number, a test has it in its name, and plain code looks for it. So nobody has to believe that something was done.
// This file has no imports, because the office page and the engine both use it.

/** @typedef {Record<string, any>} State The state of the runner has no strict types yet. */
/** @typedef {{ id: string, kind: 'requirement' | 'danger' | 'privacy', text: string, more: string, check: string, must: boolean, by: 'test' | 'person', harm: 'critical' | 'high' | 'medium' | 'low' }} Wish */
/** @typedef {'proved' | 'seen' | 'unproved' | 'open' | 'left'} Proof */
/** @typedef {Wish & { phase: number, task: string, tests: string[], state: Proof }} Line */
/** @typedef {{ team: string, who: string, name: string, result: 'pass' | 'fail' | 'wait' | 'note', proof: string, early: boolean }} Exit */
/** @typedef {{ id: string, text: string, harm: string, plan: string, who: string, closed: string }} Risk */
/** @typedef {{ id: string, topic: string, chosen: string, why: string, instead: string, who: string }} Record_ */

/** Everything that has a number, the serious ones of each kind first. @param {State} s @returns {Wish[]} */
export function wishes(s) {
  return [
    ...(s['brief']?.requirements ?? []).map((/** @type {State} */ r) => ({ id: r['id'], kind: 'requirement', text: r['feature'], more: r['why'], check: r['check'], must: r['must'] === true, by: r['by'] === 'person' ? 'person' : 'test', harm: r['must'] ? 'high' : 'low' })),
    ...(s['threats'] ?? []).map((/** @type {State} */ t) => ({ id: t['id'], kind: 'danger', text: t['threat'], more: t['defence'], check: t['proof'], must: ['critical', 'high'].includes(t['harm']), by: 'test', harm: t['harm'] })),
    ...(s['privacy'] ?? []).map((/** @type {State} */ d) => ({ id: d['id'], kind: 'privacy', text: `${d['data']}: ${d['rule']}`, more: d['rule'], check: d['proof'], must: true, by: 'test', harm: 'high' })),
  ];
}

/** Important points that no task of the plan takes. @param {State} plan @param {readonly Wish[]} list */
export function uncovered(plan, list) {
  const taken = new Set((plan['phases'] ?? []).flatMap((/** @type {State} */ p) => p['tasks'].flatMap((/** @type {State} */ t) => t['covers'] ?? [])));
  return list.filter((w) => w.must && !taken.has(w.id));
}

const TEST = /(?:^|[/._-])(?:tests?|specs?|__tests__|e2e|unit|integration)(?:[/._-]|$)/i;
const CLASS_TEST = /[a-z0-9]Tests?\.(?:java|kt|cs|php|swift)$/; // AppTest.java, but not latest.js
const CODE = /\.(?:[cm]?[jt]sx?|py|go|rb|php|java|kt|cs|rs|swift|sh)$/;
/**
 * The tests of the project that have the number of a point in them. Attack tests show bugs, so they do not count.
 * @param {readonly string[]} files @param {(file: string) => string} read @returns {Record<string, string[]>}
 */
export function findProofs(files, read) {
  /** @type {Record<string, string[]>} */
  const found = {};
  for (const file of files) {
    if (!(TEST.test(file) || CLASS_TEST.test(file)) || !CODE.test(file) || /(?:^|\/)(?:node_modules|vendor|dist|proofcrew-tests)\//.test(file)) continue;
    for (const id of new Set(read(file).match(/\b(?:REQ|SEC|PRIV)-\d+\b/g) ?? [])) (found[id] ??= []).push(file);
  }
  return found;
}

/** One line for every point: where it is built, which test shows it, and what is true now. @param {State} s @returns {Line[]} */
export function traceOf(s) {
  const phases = s['plan']?.phases ?? [], proofs = s['proofs'] ?? {}, seen = (s['reviews'] ?? []).some((/** @type {State} */ r) => r['finished']);
  return wishes(s).map((w) => {
    let phase = 0, task = '';
    phases.forEach((/** @type {State} */ p, /** @type {number} */ i) => p['tasks'].forEach((/** @type {State} */ t) => { if (!phase && (t['covers'] ?? []).includes(w.id)) { phase = i + 1; task = t['title']; } }));
    const tests = proofs[w.id] ?? [], built = phase > 0 && phase <= s['phase'], all = phases.length > 0 && s['phase'] >= phases.length;
    /** @type {Proof} */
    const state = built || (all && tests.length) ? (tests.length ? 'proved' : w.by === 'person' && seen ? 'seen' : 'unproved') : phase ? 'open' : w.must && phases.length ? 'unproved' : 'left';
    return { ...w, phase, task, tests, state };
  });
}

/** Decisions with their reasons: from the plan, from the work, from meetings, and by the user. @param {State} s @returns {Record_[]} */
export function recordsOf(s) {
  const list = [
    ...(s['plan']?.choices ?? []).map((/** @type {State} */ c) => ({ topic: c['topic'], chosen: c['chosen'], why: c['why'], instead: c['instead'] ?? '', who: c['who'] ?? 'commander' })),
    ...(s['decisions'] ?? []).map((/** @type {State} */ d) => ({ topic: 'A rule for everybody', chosen: d['text'], why: d['about'] ? `Agreed while building "${d['about']}"` : 'Agreed while building', instead: '', who: d['who'] })),
    ...(s['meetings'] ?? []).filter((/** @type {State} */ m) => m['decision']).map((/** @type {State} */ m) => ({ topic: m['topic'], chosen: m['decision'], why: 'The first repair did not work', instead: '', who: 'commander' })),
    ...(s['guidance'] ?? []).map((/** @type {string} */ g) => ({ topic: 'Your rule', chosen: g, why: 'You said it in the chat', instead: '', who: 'you' })),
  ];
  return list.map((r, i) => ({ id: `D${i + 1}`, ...r }));
}

/** What can still go wrong. A line disappears when its proof exists. The others stay until the user closes them.
 * @param {State} s @param {Readonly<Record<string, string>>} [closed] The reason of the user, by the words of the risk. @returns {Risk[]} */
export function risksOf(s, closed = {}) {
  const started = (s['phase'] ?? 0) > 0 || s['status'] === 'done';
  /** @type {Omit<Risk, 'closed'>[]} */
  const list = [
    ...traceOf(s).filter((l) => l.must && l.state === 'unproved' && (started || !l.phase)).map((l) => ({ id: l.id, text: `No test shows this: ${l.text}`, harm: l.harm, plan: l.phase ? `Built in phase ${l.phase}. ${l.check}` : `No task takes it. ${l.check}`, who: l.kind === 'requirement' ? 'product' : l.kind === 'danger' ? 'protection' : 'privacy' })),
    ...(s['bugs'] ?? []).filter((/** @type {State} */ b) => b['status'] === 'known issue').map((/** @type {State} */ b) => ({ id: b['id'], text: `This bug could not be fixed: ${b['title']}`, harm: b['severity'], plan: 'Report it again as a ticket with your idea for the repair', who: 'medic' })),
    ...(s['accepted'] ?? []).map((/** @type {string} */ c, /** @type {number} */ i) => ({ id: `CHECK-${i + 1}`, text: `You told the crew to ignore a check: ${c}`, harm: 'high', plan: 'Repair the check with a ticket', who: 'you' })),
    ...(s['risks'] ?? []).map((/** @type {State} */ r, /** @type {number} */ i) => ({ id: `RISK-${i + 1}`, text: r['text'], harm: r['harm'], plan: r['plan'], who: r['who'] })),
  ];
  const order = ['critical', 'high', 'medium', 'low'];
  return list.map((r) => ({ ...r, closed: Object.hasOwn(closed, r.text) ? closed[r.text] ?? '' : '' })).sort((a, b) => Number(Boolean(a.closed)) - Number(Boolean(b.closed)) || order.indexOf(a.harm) - order.indexOf(b.harm));
}

/** Dangers of the worst kind without a test. They keep the release closed until a test exists or the user accepts them. @param {State} s @param {Readonly<Record<string, string>>} [closed] */
export const unprovedDangers = (s, closed) => risksOf(s, closed).filter((r) => r.id.startsWith('SEC-') && r.harm === 'critical' && !r.closed);

/**
 * What each department must have finished before its work goes on. Plain code decides.
 * @param {State} s @param {Readonly<Record<string, boolean>>} on The stages that are switched on. @returns {Exit[]}
 */
export function exitsOf(s, on) {
  const plan = s['plan'], n = plan?.phases?.length ?? 0, built = n > 0 && s['phase'] >= n, lines = traceOf(s), brief = s['brief'], arch = s['architecture'], design = s['design'], open = plan ? new Set(uncovered(plan, wishes(s)).map((w) => w.id)) : new Set();
  /** @param {string} team @param {string} who @param {string} name @param {boolean} early @param {boolean} used @param {boolean} ready @param {boolean} good @param {string} proof @returns {Exit} */
  const row = (team, who, name, early, used, ready, good, proof) => ({ team, who, name, early, result: !used ? 'note' : !ready ? 'wait' : good ? 'pass' : 'fail', proof: !used ? (built ? 'Switched off, so nobody checked this' : 'Not part of this project') : !ready ? 'Not finished yet' : proof });
  const missing = (/** @type {string} */ kind) => lines.filter((l) => l.kind === kind && open.has(l.id)).length;
  const must = lines.filter((l) => l.kind === 'requirement' && l.must).length, serious = lines.filter((l) => l.kind !== 'requirement' && l.must).length;
  const areas = (plan?.blueprint ?? []).filter((/** @type {State} */ a) => a['decision']?.trim() && a['proof']?.trim()).length, reasons = (arch?.decisions ?? []).filter((/** @type {State} */ d) => d['why']?.trim()).length;
  const lost = missing('danger') + missing('privacy'), screens = design?.screens ?? [], states = screens.filter((/** @type {State} */ x) => x['states']?.trim()).length, bugs = (s['bugs'] ?? []).filter((/** @type {State} */ b) => ['open', 'known issue'].includes(b['status'])).length;
  const looked = (s['reviews'] ?? []).length, bad = (s['grade']?.results ?? []).filter((/** @type {State} */ r) => r['must'] && r['result'] === 'fail').length, tools = [...(s['kit'] ?? []), ...(s['noGuides'] ?? [])].length;
  return [
    row('product', 'product', 'Every important requirement has a check and a task', true, Boolean(brief) || (on['product'] === true && !plan), Boolean(brief && plan), missing('requirement') === 0, `${must - missing('requirement')} of ${must} important requirements are in the plan`),
    row('architecture', 'architect', 'Every big decision has a reason, and all eight areas are answered', true, Boolean(arch) || (on['architecture'] === true && !plan), Boolean(arch && plan), areas >= 8 && reasons === arch?.decisions?.length, `${reasons} decisions with a reason, ${Math.min(areas, 8)} of 8 areas answered`),
    row('security', 'protection', 'The dangers are listed before the first line of code', true, Boolean(s['threats']) || (on['threats'] === true && !plan), Boolean(s['threats'] && plan), lost === 0, `${(s['threats'] ?? []).length} dangers and ${(s['privacy'] ?? []).length} privacy rules, ${serious - lost} of ${serious} important ones are in the plan`),
    row('design', 'designer', 'Every screen has an empty, a loading and an error state', true, on['design'] === true && plan?.has_ui !== false, Boolean(design), states === screens.length && states > 0, `${states} of ${screens.length} screens are complete`),
    row('developers', 'commander', 'Every phase is built, and the project tests pass', false, true, built || s['status'] === 'blocked', built && !(s['accepted'] ?? []).length, built ? `${n} of ${n} phases${(s['accepted'] ?? []).length ? `, but ${s['accepted'].length} check(s) are ignored` : ''}` : 'The project tests fail'),
    row('testers', 'integration', 'No bug is open', false, on['attack'] === true, built, bugs === 0, `${bugs} open or not fixed, ${(s['bugs'] ?? []).filter((/** @type {State} */ b) => b['status'] === 'fixed').length} fixed`),
    row('panel', 'flow', 'Somebody used the product like a real person', false, on['panel'] === true, built, looked > 0, `${looked} reviews, ${(s['reviews'] ?? []).filter((/** @type {State} */ r) => r['finished']).length} finished the main job`),
    row('operations', 'sre', 'The files for other tools and the instructions are complete', false, on['kit'] === true || on['guides'] === true, built && (on['guides'] === true ? Array.isArray(s['noGuides']) : Array.isArray(s['kit'])), tools === 0, tools ? `${tools} point(s) are missing` : 'Nothing is missing'),
    row('release', 'evaluator', 'The secret exam is passed', false, on['exam'] === true, Boolean(s['grade']), bad === 0, s['grade'] ? `${s['grade'].results.filter((/** @type {State} */ r) => r['result'] === 'pass').length} of ${s['grade'].results.length} passed` : ''),
  ];
}

const MARK = '<!-- Written by ProofCrew. It is made again after every run. -->';
/** The decision file of the product, for the next developer. @param {State} s */
export const decisionFile = (s, /** @type {(id: string) => string} */ name) => `${MARK}\n# Decisions\n\nWhy this product is built the way it is, the oldest decision first.\n\n${recordsOf(s).map((r) => `## ${r.id}. ${r.topic}\n\n- **Decision:** ${r.chosen}\n- **Reason:** ${r.why}${r.instead ? `\n- **Not chosen:** ${r.instead}` : ''}\n- **By:** ${name(r.who)}`).join('\n\n')}\n`;
/** Only our own file is written again, never one by the user. @param {string | null} old */
export const mayWrite = (old) => old === null || old.startsWith(MARK);
