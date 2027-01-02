// Better products for less: the judge that can stop a release, the extra features, the models for the steps, tips and lessons.
import './clean-env.js';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeEach, test } from 'node:test';
import { brainOf, checkMode, checkSteps, MODES, moneyOf, stepOf, STEP_NAMES } from '../src/brains.js';
import { sandboxProblem } from '../src/exec.js';
import { addOpinion, dislikes, dropLesson, learn, lessonList, lessonRules, readLessons } from '../src/lessons.js';
import { findBrowser } from '../src/pictures.js';
import { JUDGE, ROLES } from '../src/prompts.js';
import { applySettings, checkSettings } from '../src/settings.js';
import { tips } from '../src/tips.js';

const root = path.resolve(import.meta.dirname, '..'), cli = path.join(root, 'bin/proofcrew.js'), box = sandboxProblem() ? ['--no-sandbox'] : [];
const folder = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'pc-good-')));
beforeEach(() => { process.env.PROOFCREW_HOME = path.join(folder(), 'home'); });
const code = (c) => (e) => e.code === c;
function crew(mode, more = {}) {
  const dir = folder(), memory = `${process.env.PROOFCREW_HOME}-memory`, env = { ...process.env, PROOFCREW_CLAUDE_BIN: path.join(root, 'test/fake-claude.mjs'), PROOFCREW_WAIT_MS: '50', FAKE_MODE: mode, FAKE_MEMORY: memory, FAKE_ENV: `${memory}.env`, ...more };
  const cmd = (...a) => { const r = spawnSync(process.execPath, [cli, ...a], { cwd: dir, env, encoding: 'utf8' }); return { code: r.status, out: r.stdout + r.stderr }; };
  const state = () => JSON.parse(fs.readFileSync(path.join(dir, '.proofcrew/state.json'), 'utf8'));
  const log = () => fs.readFileSync(path.join(dir, '.proofcrew/log.txt'), 'utf8');
  const finish = async () => { for (let i = 0; i < 1500; i++) { if (['done', 'blocked', 'paused', 'stopped'].includes(state().status) && !fs.existsSync(path.join(dir, '.proofcrew/lock'))) return state(); await new Promise((r) => setTimeout(r, 100)); } return assert.fail(log()); };
  const calls = () => fs.readFileSync(`${memory}.env`, 'utf8').trim().split('\n').map((l) => JSON.parse(l).args).map((a) => ({ model: a.includes('--model') ? a[a.indexOf('--model') + 1] : '', who: /You are (?:the )?([\w ]+?) of ProofCrew/.exec(a[a.indexOf('--append-system-prompt') + 1])?.[1] }));
  return { dir, cmd, state, finish, log, calls, memory };
}
const noPictures = { skip: !findBrowser() && 'there is no browser' };

test('the UI judge: a bad screen goes back, and the release opens after the repair', noPictures, async () => {
  const p = crew('web');
  addOpinion(false, 'Too many colors on one page');
  const plan = p.cmd('plan', 'an adder page', '--ai', 'claude', '--level', 'basic', ...box);
  assert.equal(plan.code, 0, plan.out);
  assert.match(plan.out, /Added for you, because people expect it:\n {2}- Extra 1/);
  assert.match(plan.out, /style "Clear"/);
  p.cmd('start');
  const s = await p.finish();
  assert.equal(s.status, 'done', p.log());
  assert.deepEqual([s.looks.round, s.looks.checked, s.looks.bad, s.ready], [2, true, false, true], p.log());
  assert.equal(s.looks.answers.find((a) => a.id === 'Q10').result, 'unsure', 'an answer with an invented picture does not count');
  assert.match(fs.readFileSync(`${p.memory}.judge`, 'utf8'), /^\d+ 2 true\n\d+ 2 true\n$/, 'it got the example and the opinion of the user');
  assert.ok(fs.existsSync(path.join(p.dir, 'design/kit.css')) && !fs.existsSync(path.join(p.dir, 'proofcrew-check.mjs')));
  const { out } = p.cmd('report');
  assert.match(out, /## UI judge[\s\S]*\*\*PASS\*\* Is it clear[\s\S]*## Features added for you\n- Extra 1[\s\S]*Good on the first try: 2 of 2/);
});

test('the UI judge: after two repairs the third look keeps the release closed', noPictures, async () => {
  const p = crew('ugly');
  fs.writeFileSync(path.join(p.dir, 'site.mjs'), "import h from 'node:http';h.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end('<h1>x</h1>')}).listen(process.env.PORT||3000)");
  for (const a of [['init', '-q'], ['add', '-A'], ['-c', 'user.name=a', '-c', 'user.email=a@a', 'commit', '-qm', 'x']]) spawnSync('git', a, { cwd: p.dir });
  p.cmd('plan', 'an adder page', '--ai', 'claude', '--level', 'basic', ...box);
  const file = path.join(p.dir, '.proofcrew/state.json'), plan = p.state();
  plan.plan.run_command = 'node site.mjs';
  fs.writeFileSync(file, JSON.stringify(plan));
  p.cmd('start');
  const s = await p.finish();
  assert.deepEqual([s.status, s.ready, s.looks.round, s.looks.bad], ['done', false, 3, true], p.log());
  assert.match(s.reason, /NOT ready for release: screen: Nobody knows where to start/);
  assert.equal(s.calls, 1 + s.plan.phases.flatMap((x) => x.tasks).length + 3 + 2, 'three looks and two repairs, and then it stops');
});

test('without pictures nobody says that the screens are good', async () => {
  const p = crew('web', { PROOFCREW_BROWSER: 'none' });
  p.cmd('plan', 'an adder page', '--ai', 'claude', '--level', 'basic', ...box); p.cmd('start');
  const s = await p.finish();
  assert.deepEqual([s.looks.checked, fs.existsSync(`${p.memory}.judge`)], [false, false]);
  assert.match(s.reason, /Nobody judged the screens/);
});

test('extra features: too few go back one time, --no-extras leaves them out', () => {
  const p = crew('fewextras');
  p.cmd('plan', 'an adder', '--ai', 'claude', '--level', 'standard', ...box);
  assert.deepEqual([p.state().plan.features.length, p.state().plan.features.every((f) => f.extra && f.phase >= 1)], [9, true]);
  assert.match(p.log(), /The plan is not complete: 3 point[\s\S]*The plan is not complete: 2 point/);
  const q = crew('happy');
  q.cmd('plan', 'an adder', '--ai', 'claude', '--level', 'basic', '--no-extras', ...box);
  assert.deepEqual(q.state().plan.features, []);
});

test('models: each step has its own, a choice of the user wins, and a wrong name is refused', () => {
  for (const r of Object.keys(ROLES)) assert.ok(STEP_NAMES.includes(stepOf(r)), r);
  for (const [k, m] of Object.entries(MODES)) if (k !== 'own') assert.deepEqual(Object.keys(m.models).sort(), [...STEP_NAMES].sort());
  assert.deepEqual([stepOf('backend'), stepOf('backend', true), stepOf('writer'), stepOf('chaos'), stepOf('look')], ['code', 'hard', 'small', 'test', 'judge']);
  const c = { mode: 'balanced' };
  assert.deepEqual([brainOf(c, 'plan', 'claude:'), brainOf(c, 'code', 'claude:'), brainOf(c, 'code', 'claude:opus'), brainOf(c, 'code', 'codex:'), brainOf({ mode: 'own' }, 'code', 'claude:')], ['claude:opus', 'claude:sonnet', 'claude:opus', 'codex:', 'claude:']);
  assert.equal(brainOf({ ...c, steps: { code: 'ollama:x' } }, 'code', 'claude:opus'), 'ollama:x');
  assert.equal(brainOf({ ...c, noModel: ['opus'] }, 'plan', 'claude:'), 'claude:');
  assert.throws(() => checkMode('constructor'), code('PC106'));
  assert.throws(() => checkSteps({ toString: 'claude:' }), code('PC106'));
  assert.throws(() => checkSteps({ code: 'nothing:x' }), code('PC105'));
  assert.deepEqual(checkSteps({ code: '', exam: 'claude:opus' }), { exam: 'claude:opus' });
  const s = { config: { ...c } };
  assert.match(applySettings(s, checkSettings({ steps: { exam: 'claude:opus' } })), /Final exam by opus/);
});

test('models: the plan goes to the strong one, code to the middle one, and a missing model is replaced', async () => {
  const p = crew('happy');
  p.cmd('plan', 'an adder', '--ai', 'claude', '--level', 'basic', '--step-ai', 'test=claude:haiku', ...box); p.cmd('start');
  await p.finish();
  assert.deepEqual([...new Set(p.calls().map((c) => `${c.who} ${c.model}`))], ['Commander opus', 'Backend developer sonnet', 'SRE sonnet']);
  process.env.PROOFCREW_HOME = path.join(folder(), 'home');
  const q = crew('noopus');
  const r = q.cmd('plan', 'an adder', '--ai', 'claude', '--level', 'basic', ...box);
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(q.calls().map((c) => c.model), ['opus', '']);
  assert.deepEqual(q.state().config.noModel, ['opus']);
  assert.match(q.log(), /opus \(Claude Code\) cannot be used with your account/);
});

test('cost: an estimate for a subscription, real money for a key', () => {
  const crewOf = (ai) => ({ plan: ai, build: ai, test: ai, review: ai });
  assert.deepEqual([moneyOf({}, crewOf('claude:'), {}).kind, moneyOf({}, crewOf('claude:'), { ANTHROPIC_API_KEY: 'x' }).kind, moneyOf({}, crewOf('openrouter:a/b:free'), {}).kind, moneyOf({}, crewOf('openrouter:a/b'), {}).kind, moneyOf({ steps: { exam: 'openrouter:a/b' } }, crewOf('claude:'), {}).kind], ['plan', 'real', 'free', 'real', 'mixed']);
});

test('tips: from the goal, the computer and the last projects', () => {
  const f = { goal: '', level: 'basic', cost: 8, parallel: 3, mode: 'balanced', memoryGb: 16, browser: true, free: false, past: [] };
  const ids = (x) => tips({ ...f, ...x }).map((t) => t.id);
  assert.deepEqual(ids({}), []);
  assert.deepEqual(ids({ goal: 'expense list' }), ['goal']);
  const shop = tips({ ...f, goal: 'A page where customers of my salon can book and pay for an appointment' });
  assert.deepEqual(shop.map((t) => [t.id, t.set]), [['level', { level: 'standard' }], ['cost', { cost: 20 }]]);
  assert.deepEqual(ids({ goal: 'A small page that counts the words in a text that I paste', level: 'enterprise', cost: 150 }), ['level', 'cost']);
  const past = [2, 3, 2.5].map((spent) => ({ name: 'x', level: 'basic', spent, budget: 5, status: 'done' }));
  assert.deepEqual(tips({ ...f, cost: 20, past }).map((t) => t.set), [{ cost: 5 }]);
  assert.deepEqual(ids({ memoryGb: 4, browser: false }), ['parallel', 'browser']);
});

test('lessons: three projects make a rule, a rule that does not help goes away, and a removed one stays away', () => {
  assert.deepEqual([learn('a', ['dead button']), learn('b', ['dead button', 'unfinished work', 'evil']), learn('b', ['dead button'])], [[], [], []], 'the same project counts one time');
  assert.equal(learn('c', ['dead button']).length, 1);
  assert.deepEqual([lessonRules(true).length, lessonRules(false).length], [1, 0], 'a developer without screens does not get a rule about buttons');
  for (const id of ['d', 'e', 'f', 'g', 'h']) learn(id, ['dead button']);
  assert.deepEqual([lessonList(), readLessons().gone], [[], ['dead button']]);
  for (const id of ['i', 'j', 'k']) learn(id, ['unfinished work']);
  dropLesson('unfinished work');
  for (const id of ['l', 'm', 'n']) assert.deepEqual(learn(id, ['unfinished work']), []);
  assert.throws(() => dropLesson('constructor'), code('PC106'));
  assert.throws(() => addOpinion(false, ' '), code('PC103'));
  addOpinion(false, 'Buttons are  too small'); addOpinion(true, 'Nice table');
  assert.deepEqual(dislikes(), ['Buttons are too small']);
  assert.equal(Object.keys(JUDGE).length, 10);
});
