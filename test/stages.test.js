// The user decides how much is done: levels, single stages, enterprise parts, files for other tools, and access to outside systems.
import './clean-env.js';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeEach, test } from 'node:test';
import { answers, cleanNeeds, needsForCrew, needStates, saveAnswer, saveSecret, secretValues } from '../src/access.js';
import { asked, CAPABILITIES, capabilityProblems, kitProblems, metricsIn } from '../src/capabilities.js';
import { sandboxProblem } from '../src/exec.js';
import { openProduct } from '../src/preview.js';
import { jobsOf, levelOf, LEVELS, levelSettings, stageOn, STAGE_NAMES, testersFor, total, usualJobs } from '../src/stages.js';
import { BUILDERS, PEOPLE } from '../src/teams.js';

const root = path.resolve(import.meta.dirname, '..'), cli = path.join(root, 'bin/proofcrew.js'), box = sandboxProblem() ? ['--no-sandbox'] : [];
const folder = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'pc-stage-')));
beforeEach(() => { process.env.PROOFCREW_HOME = path.join(folder(), 'home'); });
const code = (c) => (e) => e.code === c;
function crew(mode = 'happy') {
  const dir = folder(), env = { ...process.env, PROOFCREW_CLAUDE_BIN: path.join(root, 'test/fake-claude.mjs'), PROOFCREW_WAIT_MS: '50', FAKE_MODE: mode, FAKE_MEMORY: path.join(process.env.PROOFCREW_HOME + '-memory') };
  const cmd = (...a) => { const r = spawnSync(process.execPath, [cli, ...a], { cwd: dir, env, encoding: 'utf8' }); return { code: r.status, out: r.stdout + r.stderr }; };
  const state = () => JSON.parse(fs.readFileSync(path.join(dir, '.proofcrew/state.json'), 'utf8'));
  const finish = async () => { for (let i = 0; i < 600; i++) { if (['done', 'blocked', 'paused', 'stopped'].includes(state().status) && !fs.existsSync(path.join(dir, '.proofcrew/lock'))) return state(); await new Promise((r) => setTimeout(r, 100)); } return assert.fail(fs.readFileSync(path.join(dir, '.proofcrew/log.txt'), 'utf8')); };
  return { dir, cmd, state, finish, log: () => fs.readFileSync(path.join(dir, '.proofcrew/log.txt'), 'utf8') };
}

test('levels: more level means more jobs, and old projects keep their meaning', () => {
  for (const l of Object.keys(LEVELS)) assert.equal(levelOf(levelSettings(l)), l);
  assert.throws(() => levelSettings('huge'), code('PC106'));
  assert.throws(() => levelSettings('constructor'), code('PC106'));
  assert.deepEqual([stageOn({}, 'compare'), stageOn({ simple: true }, 'compare'), stageOn({ simple: true }, 'exam'), stageOn({ simple: true, compare: true }, 'compare')], [true, false, true, true]);
  const plan = { has_ui: true, phases: [{ tasks: [{ owner: 'frontend' }], testers: ['unit'] }, { tasks: [{ owner: 'backend' }], testers: ['api'] }] };
  const jobs = ['basic', 'standard', 'complete'].map((l) => total(jobsOf(levelSettings(l), plan)));
  assert.ok(jobs[0] === 4 && jobs[0] < jobs[1] && jobs[1] < jobs[2], String(jobs));
  assert.deepEqual(testersFor(levelSettings('basic'), plan, 1), []);
  assert.deepEqual(testersFor({ ...levelSettings('basic'), brutal: true }, plan, 1), [], 'brutal cannot switch on what is off');
  assert.ok(total(usualJobs().enterprise) > total(usualJobs().full));
});

test('basic: planned, built and checked, but no other AI job is paid, and the result says so', async () => {
  const p = crew();
  const plan = p.cmd('plan', 'an adder', '--ai', 'claude', '--level', 'basic', ...box);
  assert.equal(plan.code, 0, plan.out);
  assert.match(plan.out, /level: Basic\)/);
  assert.match(plan.out, /off +Test lab/);
  assert.doesNotMatch(p.log(), /Researching the options|Designing the screens/);
  p.cmd('start');
  const s = await p.finish();
  assert.equal(s.status, 'done', p.log());
  assert.equal(s.calls, 1 + s.plan.phases.flatMap((x) => x.tasks).length, 'one job for the plan and one for each task');
  assert.deepEqual([s.bugs, s.exam, s.reviews, s.finish.step], [[], null, [], 'done']);
  assert.match(s.reason, /tests of the project pass.*Not done, as you chose: Security plan, Test lab, User lab, Code review, Final exam/s);
  const { out } = p.cmd('report');
  assert.match(out, /Test lab, as you chose\. Only the tests of the project itself are run/);
});

test('single stages: --with and --skip, and wrong names are refused', async () => {
  const p = crew();
  for (const bad of [['--skip', 'tests'], ['--with', ''], ['--level', 'max'], ['--skip', 'exam', '--with', 'exam'], ['--tools', 'x;rm -rf']]) assert.match(p.cmd('plan', 'an adder', '--ai', 'claude', ...bad).out, /PC106/, String(bad));
  const r = p.cmd('plan', 'an adder', '--ai', 'claude', '--level', 'basic', '--with', 'exam,attack', '--skip', 'safety,screens', '--tools', 'Grafana, Jira', ...box);
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(STAGE_NAMES.filter((x) => stageOn(p.state().config, x)), ['attack', 'exam']);
  assert.deepEqual(p.state().config.tools, ['Grafana', 'Jira']);
  p.cmd('start');
  const s = await p.finish();
  assert.equal(s.status, 'done', p.log());
  assert.ok(s.bugs.length === 1 && s.grade && !s.finish, 'attacked and graded, but nothing after the last phase');
});

test('enterprise: every part has a person and an answer, and nothing can be left out silently', () => {
  for (const [id, c] of Object.entries(CAPABILITIES)) assert.ok(BUILDERS.includes(c.owner) && PEOPLE[c.owner], id);
  const all = asked(levelSettings('enterprise')), base = asked(levelSettings('complete'));
  assert.ok(all.length === Object.keys(CAPABILITIES).length && base.length < all.length && base.length > 15);
  assert.deepEqual(asked(levelSettings('basic')), []);
  const plan = { phases: [{}, {}], capabilities: [{ id: 'roles', build: true, phase: 3, how: 'a good long sentence' }, { id: 'sso', build: false, phase: 0, how: 'no' }] };
  assert.equal(capabilityProblems(plan, ['roles', 'sso', 'audit']).length, 3);
  assert.deepEqual(capabilityProblems({ phases: [{}], capabilities: [{ id: 'sso', build: false, phase: 0, how: 'Only one person uses this tool' }] }, ['sso']), []);
});

test('files for other tools: missing, broken and invented parts are found by plain code', () => {
  const dir = folder(), put = (f, t) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), t); };
  const plan = { capabilities: ['metrics', 'dashboards', 'alerts', 'containers', 'ci'].map((id) => ({ id, build: true, phase: 1, how: 'x' })) };
  assert.equal(kitProblems(dir, [], plan).length, 6);
  put('ops/prometheus/prometheus.yml', 'scrape_configs:\n  - job_name: app\n');
  put('ops/grafana/dashboards/app.json', JSON.stringify({ panels: [{ targets: [{ expr: 'sum by (route) (rate(http_requests_total{job="my_app"}[5m]))' }] }, { targets: [{ expr: 'invented_number' }] }] }));
  put('ops/prometheus/alerts.yml', 'groups:\n  - rules:\n      - alert: Slow\n        expr: histogram_quantile(0.95, rate(request_seconds_bucket[5m])) > 1\n');
  put('Dockerfile', 'FROM node:22-alpine\nCMD ["node", "server.mjs"]\n');
  put('compose.yml', 'services:\n  app:\n    build: .\n');
  put('.github/workflows/ci.yml', 'on: push\njobs: {}\n# checks');
  put('server.mjs', 'counter("http_requests_total"); histogram("request_seconds");');
  assert.deepEqual(kitProblems(dir, ['server.mjs'], plan).sort(), ['Dockerfile runs as root. Add a USER', 'ops/grafana/dashboards/app.json asks for "invented_number", but the code never makes this number']);
  put('ops/grafana/dashboards/app.json', '{ broken');
  assert.match(kitProblems(dir, ['server.mjs'], plan).join(), /not correct JSON/);
  assert.deepEqual(metricsIn('sum(rate(a_total{x_y="b_c"}[5m])) by (le_x) / on(job_x) process_cpu_seconds'), ['a']);
  assert.deepEqual(kitProblems(dir, [], { capabilities: [] }), []);
});

test('the user gives answers and access: the crew reads answers, but never a secret', async () => {
  const p = crew('needs');
  const plan = p.cmd('plan', 'an adder', '--ai', 'claude', '--level', 'basic', ...box);
  assert.match(plan.out, /Needed from you[\s\S]*OPEN +Which database\?[\s\S]*OPEN +Mail key/);
  const { needs } = p.state().plan;
  assert.deepEqual(needs.map((n) => [n.id, n.kind, n.env]), [['N1', 'question', ''], ['N2', 'secret', 'MAIL_API_KEY']], 'a variable that changes how programs start is refused');
  assert.match(p.cmd('access').out, /Mail key \(MAIL_API_KEY, a secret\)/);
  assert.throws(() => saveAnswer(p.dir, needs, 'N2', 'abc'), code('PC109'));
  assert.throws(() => saveAnswer(p.dir, needs, 'N9', 'abc'), code('PC109'));
  for (const bad of ['postgres://me:hunter22x@db.example.com/app', 'password: hunter22', 'sk-proj-' + 'a'.repeat(40)]) assert.throws(() => saveAnswer(p.dir, needs, 'N1', bad), code('PC109'), bad);
  saveAnswer(p.dir, needs, 'N1', 'PostgreSQL 16');
  saveSecret(p.dir, needs[1], 'top-secret-value');
  assert.deepEqual([answers(p.dir), secretValues(p.dir)], [{ 'Which database?': 'PostgreSQL 16' }, { MAIL_API_KEY: 'top-secret-value' }]);
  const said = needsForCrew(p.dir, needs);
  assert.match(said, /The user answered: PostgreSQL 16/);
  assert.ok(!said.includes('top-secret') && !JSON.stringify(needStates(p.dir, needs)).includes('top-secret'));
  const inside = spawnSync('grep', ['-r', 'top-secret-value', p.dir], { encoding: 'utf8' });
  assert.equal(inside.stdout, '', 'nothing of the secret is in the project');
  assert.equal(p.cmd('live').code, 2, 'without a terminal there is nobody who can say yes');
  p.cmd('start');
  const s = await p.finish();
  assert.match(p.cmd('report').out, /tested only with stand-ins/);
  assert.equal(s.status, 'done');
  p.cmd('access', '--remove');
  assert.deepEqual(secretValues(p.dir), {});
  assert.deepEqual(cleanNeeds('nonsense'), []);
});

test('the office shows what is needed and takes an answer, but no key', async () => {
  const p = crew('needs');
  p.cmd('plan', 'an adder', '--ai', 'claude', '--level', 'basic', ...box);
  const url = new URL(/http:\S+/.exec(p.cmd('office').out)[0]);
  const call = async (route, body) => { const r = await fetch(url.origin + route, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), headers: { 'x-proofcrew-key': url.hash.slice(1) } }); return { status: r.status, data: await r.json() }; };
  try {
    assert.equal((await call('/api/send', { type: 'answer', id: 'N1', text: 'MySQL 8' })).status, 200);
    assert.equal((await call('/api/send', { type: 'answer', id: 'N2', text: 'my key' })).status, 422);
    assert.equal((await call('/api/send', { type: 'answer', id: '../x', text: 'x' })).status, 422);
    const v = (await call('/api/state')).data;
    assert.deepEqual(v.needs.map((n) => [n.done, n.answer]), [[true, 'MySQL 8'], [false, '']]);
    assert.deepEqual([v.level, v.on.attack, v.choice.levels.basic.set.exam], ['basic', false, false]);
    assert.match(p.log(), /You answered: Which database\?/);
  } finally { process.kill(JSON.parse(fs.readFileSync(path.join(p.dir, '.proofcrew/office.json'), 'utf8')).pid); }
});

test('only "live" gives the real access to the product, the preview does not', { skip: !!sandboxProblem() }, async () => {
  const dir = folder();
  fs.writeFileSync(path.join(dir, 'app.mjs'), 'import http from "node:http"; http.createServer((q, r) => r.end(String(process.env.MAIL_API_KEY))).listen(process.env.PORT || 3000);');
  for (const [more, want] of [[{}, 'undefined'], [{ online: true, values: { MAIL_API_KEY: 'v1' } }, 'v1']]) {
    const product = await openProduct(dir, { command: 'node app.mjs', sandbox: true, ...more });
    try { assert.equal(await (await fetch(product.url)).text(), want); } finally { await product.stop(); }
  }
});

test('no code without a list of dangers, and a critical danger without a test keeps the release closed until the user accepts it', async () => {
  const none = crew('nodanger'), plan = none.cmd('plan', 'an adder', '--ai', 'claude', '--level', 'basic', '--with', 'threats', ...box);
  assert.match(plan.out, /PC408/);
  assert.ok(!fs.existsSync(path.join(none.dir, 'add.mjs')));

  const p = crew('unproved');
  assert.equal(p.cmd('plan', 'an adder', '--ai', 'claude', '--level', 'basic', '--with', 'threats', ...box).code, 0);
  p.cmd('start');
  const s = await p.finish();
  assert.deepEqual([s.status, s.ready, s.job], ['done', false, null], p.log());
  assert.match(s.reason, /NOT ready for release: SEC-1 is a critical danger without a test/);
  const url = new URL(/http:\S+/.exec(p.cmd('office').out)[0]);
  const call = async (route, body) => { const r = await fetch(url.origin + route, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), headers: { 'x-proofcrew-key': url.hash.slice(1) } }); return { status: r.status, data: await r.json() }; };
  const v = (await call('/api/state')).data;
  assert.deepEqual([v.risks[0].id, v.trace.find((l) => l.id === 'SEC-1').state, v.exits.length], ['SEC-1', 'unproved', 9]);
  assert.ok(v.away.includes('payments') && !v.away.includes('backend'));
  assert.equal((await call('/api/send', { type: 'risk', id: 'SEC-1', text: 'no' })).status, 422);
  assert.equal((await call('/api/send', { type: 'risk', id: 'SEC-1', text: 'Only I use this tool' })).status, 200);
  assert.equal((await call('/api/state')).data.risks.at(-1).closed, 'Only I use this tool');
  p.cmd('start');
  let again = p.state();
  for (let i = 0; i < 300 && !(again.ready && again.status === 'done'); i++) { await new Promise((r) => setTimeout(r, 100)); again = p.state(); }
  assert.deepEqual([again.status, again.ready], ['done', true], again.reason);
  assert.match(p.cmd('report').out, /Your reason: Only I use this tool/);
});
