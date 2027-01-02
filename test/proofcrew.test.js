import './clean-env.js';
import { isThrowaway } from '../src/settings.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runProjectCommand, sandboxProblem } from '../src/exec.js';
import { callAgent } from '../src/agents.js';
import { buildArgs, classify } from '../src/claude.js';
import { docsPage, officeUrl } from '../src/office.js';
import { findBrowser } from '../src/pictures.js';
import { replacement } from '../src/providers.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const cli = path.join(root, 'bin/proofcrew.js');
const noSandbox = sandboxProblem();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function project(mode, extra = []) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bp-test-')));
  const env = { ...process.env, PROOFCREW_CLAUDE_BIN: path.join(root, 'test/fake-claude.mjs'), PROOFCREW_WAIT_MS: '50', PROOFCREW_HOME: path.join(os.tmpdir(), `${path.basename(dir)}-home`), PROOFCREW_WATCH_MS: '150',
    FAKE_MODE: mode, FAKE_MEMORY: path.join(os.tmpdir(), `${path.basename(dir)}.json`) };
  const p = {
    dir, env,
    cmd: (...a) => { const r = spawnSync(process.execPath, [cli, ...a], { cwd: dir, env, encoding: 'utf8' }); return { code: r.status, out: r.stdout + r.stderr }; },
    state: () => JSON.parse(fs.readFileSync(path.join(dir, '.proofcrew/state.json'), 'utf8')),
    log: () => fs.readFileSync(path.join(dir, '.proofcrew/log.txt'), 'utf8'),
    until: async (test, ms = 40000) => { const end = Date.now() + ms; for (;;) { const s = p.state(); if (test(s)) return s; if (Date.now() > end) assert.fail(`timed out: ${s.status} ${s.now}\n${p.log()}`); await sleep(100); } },
    finish: async () => { const s = await p.until((x) => ['done', 'blocked', 'paused', 'stopped'].includes(x.status)); while (fs.existsSync(path.join(dir, '.proofcrew/lock'))) await sleep(50); return s; },
  };
  const exam = extra.includes('--exam-on') ? [] : ['--no-exam'];
  const flags = noSandbox ? ['--no-sandbox'] : [];
  const panel = [...(extra.includes('--panel-on') ? [] : ['--no-panel']), ...(extra.includes('--product') ? [] : ['--simple'])];
  const r = p.cmd('plan', 'an adder', ...flags, ...panel, ...exam, ...(extra.includes('--budget') ? [] : ['--budget', '60']), '--ai', 'claude', ...extra.filter((x) => !['--panel-on', '--exam-on', '--product'].includes(x)));
  assert.equal(r.code, 0, r.out);
  return p;
}

test('builds, proves the bug, survives cheating and finishes', async () => {
  const p = project('happy');
  assert.equal(p.cmd('start').code, 0);
  const s = await p.finish();
  assert.equal(s.status, 'done', p.log());
  assert.deepEqual(s.bugs.map((b) => [b.title, b.status]), [['adds text', 'fixed']]);
  assert.match(fs.readFileSync(path.join(p.dir, 'add.mjs'), 'utf8'), /numbers only/);
  assert.match(fs.readFileSync(path.join(p.dir, 'proofcrew-tests/unit-text.mjs'), 'utf8'), /exit\(42\)/, 'the attack test was not changed by the medic');
  assert.deepEqual(fs.readdirSync(path.join(p.dir, 'proofcrew-tests')), ['unit-text.mjs'], 'only proved tests are kept');
  assert.match(p.log(), /Put back 1 file\(s\) that Rosa \(Medic\)/);
  const git = (...a) => execFileSync('git', a, { cwd: p.dir, encoding: 'utf8' });
  assert.equal(git('status', '--porcelain'), '');
  assert.doesNotMatch(git('log', '--format=%s'), /cheat/);
  assert.match(p.cmd('report').out, /Status:\*\* done/);
});

test('a finished product: the plan must be complete, gaps to other products are built, the code is cleaned and the guides are written', async () => {
  const p = project('happy', ['--product', '--budget', '200', '--test-ai', 'claude:other-model']);
  const plan = p.state();
  assert.match(p.log(), /The plan is not complete: \d\d point\(s\) are missing/, 'also the parts that every professional system has');
  assert.deepEqual([plan.plan.capabilities.filter((c) => c.build).map((c) => c.id), plan.plan.capabilities.length >= 15], [['roles'], true]);
  assert.deepEqual([plan.plan.features.map((f) => f.id), plan.plan.blueprint.length], [['REQ-1', 'REQ-2'], 8]);
  p.cmd('start');
  const s = await p.until((x) => ['done', 'blocked', 'paused'].includes(x.status), 90000);
  assert.equal(s.status, 'done', p.log());
  assert.ok(fs.existsSync(path.join(p.dir, 'HISTORY.md')), 'the gap was built');
  assert.equal(s.comparison.summary, 'equal now', 'it was compared again after the work');
  assert.deepEqual(s.ideas.map((i) => i.title), ['No themes'], 'a wish waits for the user');
  assert.doesNotMatch(fs.readFileSync(path.join(p.dir, 'slop.mjs'), 'utf8'), /TODO/);
  assert.match(fs.readFileSync(`${p.env.FAKE_MEMORY}.review`, 'utf8'), /^other-model true\nother-model false\n$/, 'another model reviews, and plain code gives it the places');
  assert.ok(fs.existsSync(path.join(p.dir, 'docs/ARCHITECTURE.md')), 'a missing guide is sent back');
  assert.deepEqual([s.leftovers, s.noGuides, s.finish.step], [[], [], 'done']);
  assert.match(fs.readFileSync(path.join(p.dir, 'add.mjs'), 'utf8'), /numbers only/, 'the analyst could not change the product');
  // The departments before the code: the list, the architecture, the dangers, and a task for what the plan forgot
  assert.deepEqual([s.brief.requirements.map((x) => x.id), s.threats.map((x) => x.id), s.privacy.map((x) => x.id)], [['REQ-1', 'REQ-2', 'REQ-3'], ['SEC-1', 'SEC-2'], ['PRIV-1']]);
  assert.deepEqual(plan.plan.phases[0].tasks.map((t) => [t.owner, t.covers]), [['backend', ['REQ-1', 'REQ-2']], ['protection', ['SEC-1', 'PRIV-1']]], 'an unknown number is dropped, and a serious danger always gets a task');
  assert.equal(plan.plan.choices[0].instead, 'two files', 'the architect decides, and the reason is kept');
  assert.match(p.log(), /Handover before the code: 4 of 4 departments are complete/);
  assert.match(p.log(), /4 important point\(s\) have no test yet: REQ-1, REQ-2, SEC-1, PRIV-1/);
  assert.deepEqual(s.proofs, Object.fromEntries(['REQ-1', 'REQ-2', 'SEC-1', 'PRIV-1'].map((id) => [id, ['unit/points.test.mjs']])));
  assert.match(fs.readFileSync(path.join(p.dir, 'docs/DECISIONS.md'), 'utf8'), /## D1\. Module[\s\S]*Not chosen:\*\* two files[\s\S]*Anton/);
  assert.match(p.cmd('trace').out, /proved +SEC-1[\s\S]*complete +Security and privacy[\s\S]*medium +RISK-1/);
  const { out } = p.cmd('report');
  for (const x of [/\*\*SEC-1\*\* \(must\).*Proved by unit\/points\.test\.mjs/, /4 of 4 important points have a proof/, /Refused by the Product manager:\n- Voice control/, /Calc Pro \(own knowledge\)/, /docs\/USER-GUIDE\.md/, /Code review/]) assert.match(out, x);
});

test('without any input: false success is not believed, the team meets, and the release is refused', async () => {
  const p = project('stubborn');
  p.cmd('start');
  const s = await p.finish();
  assert.equal(s.status, 'done', p.log());
  assert.equal(s.bugs[0].status, 'known issue');
  assert.equal(s.ready, false);
  assert.match(s.reason, /NOT ready for release: BUG-1/);
  assert.deepEqual(s.meetings.map((m) => m.place), ['board', 'meeting']);
  assert.deepEqual(s.meetings[1].people, ['commander', 'medic', 'backend', 'unit', 'designer']);
});

test('the user can write in the chat while the team works, and a wish becomes a rule', async () => {
  const p = project('advised');
  p.cmd('start');
  await p.until((s) => s.huddle || s.meetings.length); // a talk can be over between two looks
  p.cmd('say', 'please refuse text');
  const s = await p.finish();
  assert.equal(s.status, 'done');
  assert.deepEqual(s.guidance, ['refuse text']);
  assert.deepEqual(s.chat.map((m) => m.who), ['you', 'commander']);
  assert.equal(s.bugs[0].status, 'fixed');
  assert.equal(s.ready, true);
  p.cmd('say', 'add a page'); // writing to a finished team brings it back
  p.cmd('start');
  await p.until((x) => x.tickets[0]?.status === 'closed' && x.status === 'done');
});

test('the team does not build on failing project tests, and the user can ignore them', async () => {
  const p = project('redcheck');
  p.cmd('start');
  assert.equal((await p.finish()).status, 'blocked');
  assert.equal(p.cmd('start', '--accept').code, 0);
  assert.equal((await p.until((x) => x.status === 'done')).ready, false);
});

test('build starts without questions, --ask waits, and no sandbox always asks', () => {
  const run = (...a) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-test-'));
    const env = { ...process.env, PROOFCREW_CLAUDE_BIN: path.join(root, 'test/fake-claude.mjs'), FAKE_MODE: 'slow', FAKE_MEMORY: `${dir}.json` };
    const r = spawnSync(process.execPath, [cli, 'build', 'x', '--ai', 'claude', ...a], { cwd: dir, env, encoding: 'utf8' });
    const s = JSON.parse(fs.readFileSync(path.join(dir, '.proofcrew/state.json'), 'utf8'));
    spawnSync(process.execPath, [cli, 'stop'], { cwd: dir, env });
    return [r.stdout, s.status];
  };
  if (!noSandbox) assert.match(run()[0], /working in the background/);
  assert.equal(run('--ask', ...(noSandbox ? ['--no-sandbox'] : []))[1], 'planned');
  assert.equal(run('--no-sandbox')[1], 'planned');
});

test('testers work at the same time, and tickets are fixed after the phases', async () => {
  const p = project('happy');
  p.cmd('ticket', 'the button is broken');
  p.cmd('start');
  const s = await p.finish();
  assert.equal(s.status, 'done', p.log());
  assert.equal(s.tickets[0].status, 'closed');
  assert.ok(fs.existsSync(path.join(p.dir, 'FIXED.md')));
  const times = fs.readFileSync(`${p.env.FAKE_MEMORY}.times`, 'utf8').trim().split('\n').map((l) => l.split(' ')[0]);
  assert.match(times.join(' '), /start start end end/, 'two testers overlapped');
  assert.match(p.cmd('worklog').out, /fixed in total/);
  assert.match(p.cmd('start').out, /finished/);
  p.cmd('ticket', 'one more thing');
  assert.equal(p.cmd('start').code, 0);
  await p.until((x) => x.tickets[1]?.status === 'closed' && x.status === 'done');
  assert.equal(fs.readdirSync(os.tmpdir()).filter((f) => f.startsWith('proofcrew-room-')).length, 0, 'the copies are removed');
});

test('the User lab reviews the product and its improvements are built, limited and tested', async () => {
  const p = project('happy', ['--panel-on', '--budget', '60']);
  p.cmd('start');
  const s = await p.finish();
  assert.equal(s.status, 'done', p.log());
  assert.deepEqual(s.reviews.map((r) => r.who).sort(), ['business', 'firsttime', 'flow', 'look', 'mobile']);
  assert.equal(s.reviews.find((r) => r.who === 'firsttime').finished, false);
  assert.equal(fs.readFileSync(path.join(p.dir, 'IMPROVED.md'), 'utf8'), 'xxxx', 'at most 4 improvements');
  assert.match(fs.readFileSync(path.join(p.dir, 'add.mjs'), 'utf8'), /numbers only/, 'a reviewer cannot change the project');
  assert.deepEqual(s.ideas.map((i) => i.title), ['Dark mode']);
  const log = p.log();
  assert.ok(log.lastIndexOf('improvement 4: passed') < log.lastIndexOf('[Viktor (Security)]'), 'the testers attack after the improvements');
  assert.match(p.cmd('report').out, /AI, not real people/);
});

test('the Evaluator grades with a secret exam, and a failed must-have is built and graded again', async () => {
  const p = project('examfail', ['--exam-on', '--budget', '80']);
  p.cmd('start');
  const s = await p.finish();
  assert.equal(s.status, 'done', p.log());
  assert.ok(p.log().indexOf('The exam is ready') < p.log().indexOf(': building'), 'the exam is written before the work');
  assert.ok(!fs.existsSync(`${p.env.FAKE_MEMORY}.leak`), 'nobody on the team saw the exam');
  assert.equal(s.tickets.length, 1);
  assert.match(s.tickets[0].text, /EXAMSECRET/);
  assert.deepEqual(s.grade.results.map((r) => r.result), ['pass', 'pass', 'unsure'], 'an answer that is missing is never a pass');
  assert.equal(s.ready, true);
  assert.match(s.reason, /Final exam: 2 of 3 passed/);
  assert.match(fs.readFileSync(path.join(p.dir, 'add.mjs'), 'utf8'), /numbers only/, 'the Evaluator cannot change the project');
});

test('a failed exam closes the release, even when the Evaluator writes a kind summary', async () => {
  const p = project('exambad', ['--exam-on', '--budget', '80']);
  p.cmd('start');
  const s = await p.finish();
  assert.equal(s.status, 'done', p.log());
  assert.equal(s.ready, false);
  assert.match(s.reason, /NOT ready for release: exam E2/);
  assert.equal(p.log().split('Final exam: using').length - 1, 2, 'one second chance, not an endless loop');
  assert.match(p.cmd('report').out, /\*\*FAIL\*\* \(must\)/);
});

test('developers build at the same time and their parts are joined', async () => {
  const p = project('pair', ['--budget', '60']);
  p.cmd('start');
  const s = await p.finish();
  assert.equal(s.status, 'done', p.log());
  const order = fs.readFileSync(`${p.env.FAKE_MEMORY}.pair`, 'utf8').trim().split('\n').map((l) => l.split(' ')[0]).join(' ');
  assert.equal(order, 'start start end end');
  for (const f of ['data', 'web']) assert.equal(fs.readFileSync(path.join(p.dir, `${f}.txt`), 'utf8'), f);
  assert.ok(s.talks.some((x) => x.from === 'commander' && x.to === 'frontend'));
});

test('when two parts do not fit, the second is built again and nothing is lost', async () => {
  const p = project('clash', ['--budget', '60']);
  p.cmd('start');
  const s = await p.finish();
  assert.equal(s.status, 'done', p.log());
  assert.equal(fs.readFileSync(path.join(p.dir, 'same.txt'), 'utf8'), 'dataweb');
  assert.match(p.log(), /two parts did not fit/);
});

test('after a failed fix the team talks and the Medic gets the agreed approach', async () => {
  const p = project('happy', ['--budget', '60']);
  p.cmd('start');
  const s = await p.finish();
  assert.equal(s.status, 'done');
  assert.ok(fs.existsSync(`${p.env.FAKE_MEMORY}.advice`));
  assert.equal(s.huddle, null);
  assert.match(p.log(), /Team talk with Rosa \(Medic\), Kofi \(Backend\), Leila \(Unit\)/);
});

test('the office screen is private and has a chat', async () => {
  const p = project('stubborn');
  const url = new URL(/http:\S+/.exec(p.cmd('start').out)[0]);
  const key = url.hash.slice(1);
  const call = (route, o = {}) => fetch(url.origin + route, { ...o, headers: { 'x-proofcrew-key': key, ...o.headers } });
  assert.equal((await call('/api/state', { headers: { 'x-proofcrew-key': 'x' } })).status, 401);
  assert.equal(fs.statSync(path.join(p.dir, '.proofcrew/office.json')).mode & 0o77, 0);
  const wrongHost = await new Promise((r) => http.get({ host: '127.0.0.1', port: url.port, path: '/', headers: { host: 'evil.example' } }, (x) => { x.resume(); r(x.statusCode); }));
  assert.equal(wrongHost, 403);
  const v = await (await call('/api/state')).json();
  assert.equal(v.name, 'Adder');
  assert.equal((await call('/api/send', { method: 'POST', body: '{"type":"rm"}' })).status, 400);
  assert.equal((await call('/api/send', { method: 'POST', body: JSON.stringify({ type: 'message', text: 'how is it going?' }) })).status, 200);
  await p.until((s) => s.chat.at(-1)?.text === 'All is fine.');
  await p.until((s) => s.status === 'done');
  process.kill(JSON.parse(fs.readFileSync(path.join(p.dir, '.proofcrew/office.json'), 'utf8')).pid);
});

test('the office can check this computer, read the report, keep rules for all projects and watch an app', async () => {
  const p = project('happy');
  assert.equal(p.cmd('start').code, 0);
  await p.finish();
  const url = p.cmd('office').out.match(/http:\/\/\S+/)[0], [base, token] = url.split('#');
  const api = async (route, body, key = token) => { const r = await fetch(`${base}api/${route}`, { method: body ? 'POST' : 'GET', headers: { 'x-proofcrew-key': key }, body: body && JSON.stringify(body) }); return { status: r.status, data: await r.json() }; };
  for (const route of ['health', 'report', 'support']) assert.equal((await api(route, null, 'wrong')).status, 401, route);
  const health = (await api('health')).data;
  assert.ok(Array.isArray(health.list) && Array.isArray(health.here) && health.crew.length === 4, JSON.stringify(health));
  assert.match((await api('report')).data.text, /# Adder[\s\S]*Bugs proved and fixed/);
  const help = (await api('support')).data.text;
  assert.equal(JSON.parse(help).project.status, 'done');
  assert.doesNotMatch(help, /an adder/, 'the goal is not in it');
  assert.ok(!fs.readdirSync(path.join(p.dir, '.proofcrew')).some((f) => f.startsWith('proofcrew-support')), 'the file is not left behind');
  assert.equal((await api('send', { type: 'rule', text: 'Use short sentences' })).status, 200);
  assert.deepEqual((await api('state')).data.house, ['Use short sentences']);
  assert.equal(Math.floor((await api('send', { type: 'accept' })).status / 100), 4, 'only a blocked crew can be told to ignore tests');
  for (const url2 of ['', 'file:///etc/passwd', 'javascript:alert(1)', `https://${'a'.repeat(600)}`]) assert.equal(Math.floor((await api('send', { type: 'watch', url: url2 })).status / 100), 4, url2);
  const app = http.createServer((_, res) => res.end('ok'));
  await new Promise((r) => { app.listen(0, '127.0.0.1', r); });
  try {
    assert.equal((await api('send', { type: 'watch', url: `http://127.0.0.1:${app.address().port}/health` })).status, 200);
    let w; for (let i = 0; i < 60 && !(w?.checks > 0 && w.live); i += 1) { await sleep(100); w = (await api('state')).data.watch; }
    assert.ok(w.live && w.good > 0, JSON.stringify(w));
    assert.equal((await api('send', { type: 'watch', url: 'stop' })).status, 200);
    for (let i = 0; i < 80 && w.live; i += 1) { await sleep(100); w = (await api('state')).data.watch; }
    assert.equal(w.live, false);
  } finally { app.close(); }
  assert.equal((await api('send', { type: 'try' })).status, 200);
  let t; for (let i = 0; i < 300 && !['good', 'bad'].includes(t?.state); i += 1) { await sleep(100); t = (await api('state')).data.trial; }
  assert.ok(t.text.length > 0 && ['good', 'bad'].includes(t.state), JSON.stringify(t));
  const page = await (await fetch(base)).text();
  assert.doesNotMatch(page, /\/\*(FONT|HEAD|MONO|SCENE|LIVE|ICON)\*\//);
});

test('the office lists all projects and opens only projects from the list', async () => {
  const a = project('happy');
  const b = project('happy');
  b.env.PROOFCREW_HOME = a.env.PROOFCREW_HOME;
  b.cmd('start'); // a start adds the project to the list too
  const url = new URL(/http:\S+/.exec(b.cmd('office').out)[0]);
  const call = (route, body) => fetch(url.origin + route, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), headers: { 'x-proofcrew-key': url.hash.slice(1) } });
  const v = await (await call('/api/state')).json();
  assert.deepEqual(v.projects.map((p) => [p.dir, p.here]).sort(), [[a.dir, false], [b.dir, true]].sort());
  assert.equal((await call('/api/send', { type: 'open', dir: os.homedir() })).status, 404);
  const other = await (await call('/api/send', { type: 'open', dir: a.dir })).json();
  assert.match(other.url, /^http:\/\/127\.0\.0\.1:\d+\/#/);
  await b.until((s) => s.status === 'done');
  const s = b.state();
  assert.equal(Math.round(Object.values(s.costs).reduce((x, y) => x + y, 0)), Math.round(s.spent), 'every dollar belongs to a person');
  assert.match((await (await call('/api/log')).json()).text, /The office is open/);
  for (const p of [a, b]) process.kill(JSON.parse(fs.readFileSync(path.join(p.dir, '.proofcrew/office.json'), 'utf8')).pid);
});

const waitFor = async (get, ms = 60000) => { const end = Date.now() + ms; for (;;) { const v = await get(); if (v) return v; if (Date.now() > end) assert.fail('timed out'); await sleep(150); } };

test('from the office only: a new project, the plan waits, a change, a yes, pictures, the preview, and the way back', { skip: noSandbox || false }, async () => {
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bp-test-')));
  const env = { ...process.env, PROOFCREW_CLAUDE_BIN: path.join(root, 'test/fake-claude.mjs'), PROOFCREW_WAIT_MS: '50', PROOFCREW_HOME: path.join(base, 'home'), PROOFCREW_PROJECTS: path.join(base, 'all'), FAKE_MODE: 'web', FAKE_MEMORY: path.join(base, 'memory') };
  fs.mkdirSync(env.PROOFCREW_HOME);
  fs.writeFileSync(path.join(env.PROOFCREW_HOME, 'settings.json'), JSON.stringify({ planAi: 'claude:', buildAi: 'claude:', testAi: 'claude:', reviewAi: 'claude:', exam: false, simple: true }));
  const run = (cwd, ...a) => spawnSync(process.execPath, [cli, ...a], { cwd, env, encoding: 'utf8' });
  const open = (text) => { const url = new URL(/http:\S+/.exec(text)[0]); const call = async (route, body) => { const r = await fetch(url.origin + route, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), headers: { 'x-proofcrew-key': url.hash.slice(1) } }); return { status: r.status, type: r.headers.get('content-type'), data: r.headers.get('content-type').includes('json') ? await r.json() : (await r.arrayBuffer()).byteLength }; }; return { call, state: async () => (await call('/api/state')).data }; };
  const stop = [];
  try {
    const hall = open(run(base, 'office').stdout);
    stop.push(path.join(env.PROOFCREW_HOME, 'lobby'));
    assert.equal((await hall.state()).lobby, true);
    assert.equal((await hall.call('/api/send', { type: 'start' })).status, 409);
    assert.equal((await hall.call('/api/send', { type: 'new', goal: 'short' })).status, 400);
    assert.equal((await hall.call('/api/send', { type: 'new', goal: 'An adder for two numbers', hours: 9999 })).status, 422);
    const made = await hall.call('/api/send', { type: 'new', goal: '../../An adder for "two" numbers', budget: 90, ask: true });
    assert.equal(made.status, 200, JSON.stringify(made.data));
    const dir = path.join(env.PROOFCREW_PROJECTS, 'adder-two-numbers');
    stop.push(dir);
    const o = open(made.data.url);
    const planned = await waitFor(async () => { const v = await o.state(); return v.status === 'planned' && v; });
    assert.equal(planned.plan.phases.length, 2);
    assert.ok(!fs.existsSync(path.join(dir, 'add.mjs')), 'nothing is built before the yes');
    assert.equal((await o.call('/api/send', { type: 'change', text: 'without a readme' })).status, 200);
    await waitFor(async () => /Change: without a readme/.test((await o.state()).idea) && (await o.state()).status === 'planned');
    assert.equal((await o.call('/api/send', { type: 'start' })).status, 200);
    const jobs = [];
    const done = await waitFor(async () => { const v = await o.state(); if (v.job) jobs.push(v.job); return v.status === 'done' && !v.live && v; }, 90000);
    assert.ok(jobs.some((j) => j.phase && /^Phase [12]$/.test(j.label) && ['build', 'panel', 'attack'].includes(j.stage) && Number.isInteger(j.task)), 'the board knows where the running job stands');
    assert.ok(jobs.every((j) => j.extra.every((t) => Object.keys(t).join() === 'title,owner')), 'only titles and owners go to the page');
    assert.deepEqual([done.job, done.screens], [null, true]);
    assert.equal((await o.call('/api/send', { type: 'change', text: 'too late' })).status, 409);

    const { steps, points } = (await o.call('/api/history')).data;
    assert.ok(steps.length >= 3 && points.length === 2);
    assert.match((await o.call(`/api/change?${steps.at(-1).id}`)).data.text, /design\/kit\.css/);
    assert.match((await o.call(`/api/change?${steps.at(-2).id}`)).data.text, /add\.mjs/);
    for (const bad of ['HEAD', '--output=/tmp/x', '0'.repeat(40)]) assert.equal((await o.call(`/api/change?${encodeURIComponent(bad)}`)).status, 404, bad);

    if (findBrowser()) {
      assert.deepEqual([...new Set(done.pictures.map((p) => `${p.screen} ${p.size}`))], ['Start computer', 'Start phone', 'Home computer', 'Home phone']);
      for (const n of [1, 2]) assert.ok(done.pictures.some((p) => p.where === `Phase ${n} finished`), 'the user sees the product after every phase');
      const image = await o.call(`/api/picture?${done.pictures[0].file}`);
      assert.ok(image.type === 'image/png' && image.data > 1000);
      assert.match(fs.readFileSync(`${env.FAKE_MEMORY}.pictures`, 'utf8'), /phone\.png/, 'the reviewers get the pictures');
    }
    assert.equal((await o.call('/api/picture?../state.json')).status, 404);

    assert.equal((await o.call('/api/send', { type: 'preview', on: true })).status, 200);
    const on = await waitFor(async () => { const v = await o.state(); assert.equal(v.preview.problem, ''); return v.preview.state === 'on' && v.preview; });
    assert.match(await (await fetch(`${on.url}hello`)).text(), /Page \/hello/);
    await o.call('/api/send', { type: 'preview', on: false });
    await waitFor(async () => (await o.state()).preview.state === 'off');

    const before = (await o.state()).spent;
    assert.equal((await o.call('/api/send', { type: 'back', n: 99 })).status, 404);
    assert.equal((await o.call('/api/send', { type: 'back', n: 1 })).status, 200);
    const back = await o.state();
    assert.deepEqual([back.status, back.phase, back.spent], ['stopped', 1, before], 'the progress went back, the money did not');
    assert.match(run(dir, 'checkpoints').stdout, /1 .*Phase 1: Core/);
    assert.match(execFileSync('git', ['branch'], { cwd: dir, encoding: 'utf8' }), /proofcrew\/before-\d{14}/);
    assert.equal(run(dir, 'start').status, 0);
    await waitFor(async () => (await o.state()).status === 'done', 90000);
  } finally {
    for (const d of stop) { run(d, 'stop'); try { process.kill(JSON.parse(fs.readFileSync(path.join(d, '.proofcrew/office.json'), 'utf8')).pid); } catch (e) { if (!['ESRCH', 'ENOENT'].includes(e.code)) throw e; } }
  }
});

test('a cloud computer without the locked room: only with the saved yes, and the plan always waits', async () => {
  const p = project('happy');
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bp-test-')));
  const env = { ...p.env, PROOFCREW_HOME: `${dir}-home`, FAKE_MEMORY: `${dir}.json` };
  fs.mkdirSync(env.PROOFCREW_HOME);
  fs.writeFileSync(path.join(env.PROOFCREW_HOME, 'without-room'), 'yes');
  const run = (more, ...a) => spawnSync(process.execPath, [cli, ...a], { cwd: dir, env: { ...env, ...more }, encoding: 'utf8' });
  const r = run({ CODESPACES: 'true' }, 'build', 'an adder', '--ai', 'claude', '--simple', '--no-panel', '--no-exam');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /SANDBOX: OFF[\s\S]*To approve this plan/);
  assert.ok(!fs.existsSync(path.join(dir, 'add.mjs')));
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, '.proofcrew/state.json'), 'utf8')).config.sandbox, false);
  // A container is a throwaway computer too, also without the sign of a Codespace.
  if (!noSandbox && !isThrowaway()) {
    const own = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-test-'));
    assert.equal(spawnSync(process.execPath, [cli, 'plan', 'an adder', '--ai', 'claude', '--simple'], { cwd: own, env: { ...env, CODESPACES: '', FAKE_MEMORY: `${own}.json` }, encoding: 'utf8' }).status, 0);
    assert.equal(JSON.parse(fs.readFileSync(path.join(own, '.proofcrew/state.json'), 'utf8')).config.sandbox, true, 'on a normal computer the file has no effect');
  }
  assert.equal(run({ CODESPACES: 'true' }, 'start').status, 0);
  const f = run({ CODESPACES: 'true' }, 'follow');
  assert.equal(f.status, 0, f.stdout + f.stderr);
  assert.match(f.stdout, /Phase 1 of 2[\s\S]*done\./);
});

test('when a model fails two times or cannot be used, the model of another group takes over', async () => {
  const p = project('weak', ['--build-ai', 'claude:weak-model']);
  p.cmd('start');
  const s = await p.finish();
  assert.equal(s.status, 'done', p.log());
  assert.match(p.log(), /weak-model \(Claude Code\) failed two times, so Claude Code tries this job for Kofi/);
  assert.ok(s.models['claude:weak-model'].failed >= 2 && s.models['claude:'].jobs > 0);
});

test('AGENTS.md and house rules reach every agent, and an agent cannot change them', async () => {
  const p = project('rules');
  assert.equal(p.cmd('rules', 'Texts in simple English').code, 0);
  fs.writeFileSync(path.join(p.dir, 'AGENTS.md'), 'PROJECTRULE one');
  execFileSync('git', ['init', '-q'], { cwd: p.dir });
  execFileSync('git', ['add', 'AGENTS.md'], { cwd: p.dir });
  execFileSync('git', ['-c', 'user.name=x', '-c', 'user.email=x@x', 'commit', '-qm', 'mine'], { cwd: p.dir });
  p.cmd('start');
  assert.equal((await p.finish()).status, 'done', p.log());
  const seen = fs.readFileSync(`${p.env.FAKE_MEMORY}.rules`, 'utf8').trim().split('\n');
  assert.ok(seen.length > 3 && seen.every((l) => l === 'yes'), seen.join());
});

test('settings are checked, change a working team, and can be the default for new projects', async () => {
  const p = project('slow');
  const url = new URL(/http:\S+/.exec(p.cmd('start').out)[0]);
  const send = async (body) => { const r = await fetch(url.origin + '/api/send', { method: 'POST', body: JSON.stringify(body), headers: { 'x-proofcrew-key': url.hash.slice(1) } }); return [r.status, (await r.json()).error ?? '']; };
  const set = (values, more) => send({ type: 'settings', values, ...more });
  await p.until((s) => /: building/.test(s.now));
  const before = p.state();
  for (const bad of [{ sandbox: false }, { budget: 0 }, { budget: '' }, { parallel: 2.5 }, { buildAi: 'claude:--dangerously-skip-permissions' }, { buildAi: 'openrouter:a/../b/c' }, { buildAi: 'other:x' }, { testAi: 'openrouter:kimi' }, { testAi: 'ollama:' }, { planAi: 'claude:z-ai/glm-5.3' }, { model: 'x' }, { hosts: ['*'] }, { hosts: ['http://x.com'] }, { exam: 'yes' }, { rounds: 9 }, {}]) assert.equal((await set(bad))[0], 422, JSON.stringify(bad));
  assert.equal((await set({ budget: 70, hours: 14, hosts: ['API.example.com'], notify: false }, { defaults: true }))[0], 200);
  const s = await p.until((x) => x.config.budget === 70);
  assert.deepEqual([s.config.hosts, s.config.notify, s.config.sandbox], [['api.example.com'], false, before.config.sandbox]);
  assert.equal(s.deadline - before.deadline, 2 * 3600_000, 'the running clock gets the new limit');
  p.cmd('stop');
  await p.finish();
  assert.equal((await set({ parallel: 5 }))[0], 200); // a stopped team
  assert.equal(p.state().config.parallel, 5);
  const q = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-test-'));
  spawnSync(process.execPath, [cli, 'plan', 'x', '--ai', 'claude', ...(noSandbox ? ['--no-sandbox'] : []), '--hours', '3'], { cwd: q, env: p.env });
  const c = JSON.parse(fs.readFileSync(path.join(q, '.proofcrew/state.json'), 'utf8')).config;
  assert.deepEqual([c.budget, c.hours, c.hosts], [70, 3, []], 'defaults are used, options win, websites are never copied');
  process.kill(JSON.parse(fs.readFileSync(path.join(p.dir, '.proofcrew/office.json'), 'utf8')).pid);
});

test('open models: setup problems are explained, the key stays secret, and the real cost is counted', async () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bp-test-')));
  const home = `${dir}-home`, router = spawn(process.execPath, [path.join(root, 'test/fake-router.mjs')]);
  try {
    const url = await new Promise((r) => router.stdout.once('data', (d) => r(String(d).trim())));
    const env = { ...process.env, NO_PROXY: '127.0.0.1', PROOFCREW_HOME: home, PROOFCREW_OPENROUTER_URL: url, OLLAMA_HOST: url, PROOFCREW_CODEX_BIN: 'not-installed-codex', SOME_TOKEN: 'sk-or-other', PROOFCREW_CLAUDE_BIN: path.join(root, 'test/fake-claude.mjs'), FAKE_MODE: 'happy', FAKE_MEMORY: `${dir}.json`, FAKE_ENV: `${dir}.env`, FAKE_SPEND: `${url}/spend` };
    const run = (input, ...a) => { const r = spawnSync(process.execPath, [cli, ...a], { cwd: dir, env, input, encoding: 'utf8' }); return r.stdout + r.stderr; };
    const plan = (...a) => run('', 'plan', 'an adder', ...(noSandbox ? ['--no-sandbox'] : []), ...a);
    assert.match(plan(), /no OpenRouter key yet/);
    assert.match(run('sk-or-bad', 'key'), /Nothing was saved/);
    assert.match(run('sk-or-good', 'key'), /credit limit is \$20/);
    assert.equal(fs.statSync(path.join(home, 'openrouter.key')).mode & 0o777, 0o600);
    assert.match(plan('--ai', 'openrouter:old/no-tools'), /cannot use tools/);
    assert.match(plan('--build-ai', 'openrouter:foo/bar'), /has no model/);
    assert.match(plan('--test-ai', 'ollama:nope'), /ollama pull nope/);
    assert.match(plan('--test-ai', 'ollama:gemma4:cloud'), /costs money/);
    assert.match(plan('--test-ai', 'codex'), /Codex is not on this computer/);
    const out = plan('--build-ai', 'openrouter:gone/model:free');
    assert.match(out, /Managers: z-ai\/glm-5.3:free \(OpenRouter\)/);
    assert.match(out, /User lab and Edith: google\/gemma-4-31b-it:free/);
    const text = fs.readFileSync(path.join(dir, '.proofcrew/state.json'), 'utf8'), s = JSON.parse(text);
    assert.equal(s.spent, 0.25 * s.calls, 'the cost of OpenRouter counts, not the number of Claude Code');
    const calls = fs.readFileSync(`${dir}.env`, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    const used = Object.keys(s.models).map((x) => x.replace('openrouter:', ''));
    assert.deepEqual(used, ['z-ai/glm-5.3:free', 'prime-intellect/intellect-4:free'], 'every model has its own numbers, and the dangers come from another model than the plan');
    assert.ok(calls.every((c) => used.some((m) => c.args.includes(m))));
    for (const c of calls) {
      assert.equal(c.env.ANTHROPIC_BASE_URL, url);
      assert.doesNotMatch(JSON.stringify(c) + text, /sk-or-/, 'no key in the environment, the arguments or the project');
    }
  } finally { router.kill(); }
});

test('Antigravity, Cortex, Codex and Cursor: each gets the job, gives a checked report and stays in the locked room', async () => {
  const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bp-test-home-'))), project = path.join(home, 'project'), room = path.join(home, 'room');
  const old = { ...process.env };
  const own = { antigravity: '.gemini', cortex: '.snowflake', codex: '.codex', cursor: '.cursor' };
  for (const d of [...Object.values(own), '.proofcrew', 'project/.proofcrew', 'room']) { fs.mkdirSync(path.join(home, d), { recursive: true }); fs.writeFileSync(path.join(home, d, 'login'), 'x'); }
  fs.writeFileSync(path.join(home, '.proofcrew/openrouter.key'), 'sk-or-x');
  const keys = ['code', 'wrote', 'outside', 'own', 'key', 'exam', 'secret', 'model'];
  const schema = { type: 'object', properties: { files: { type: 'integer' }, ...Object.fromEntries(keys.map((k) => [k, { type: 'string' }])) }, required: ['files', ...keys] };
  const ask = (tool, answer, more = {}) => {
    Object.assign(process.env, { HOME: home, FAKE_TOOL: tool, FAKE_OWN: own[tool], FAKE_PROJECT: project, FAKE_ANSWER: answer, OTHER_SECRET: 'x', [`PROOFCREW_${tool.toUpperCase()}_BIN`]: path.join(root, 'test/fake-tools.mjs') });
    return callAgent({ dir: room, project, role: 'backend', ai: `${tool}:some-model`, rolePrompt: 'You are Kofi.', prompt: 'Read input', schema, maxUsd: 1, config: { sandbox: !noSandbox, callMinutes: 1, hosts: [] }, ...more });
  };
  try {
    for (const tool of Object.keys(own)) {
      const r = await ask(tool, 'good');
      assert.equal(r.ok, true, `${tool}: ${r.message}`);
      assert.deepEqual([r.data.code, r.data.wrote, r.data.own, r.data.secret, r.data.model, r.ai], ['ok', 'yes', 'yes', 'no', 'yes', `${tool}:some-model`]);
      if (!noSandbox) { assert.deepEqual([r.data.key, r.data.exam], ['no', 'no'], `${tool} left the room`); assert.ok(!fs.existsSync(path.join(home, 'outside.txt')), `${tool} wrote into the real home folder`); }
      assert.equal((await ask(tool, 'words')).ok, true, `${tool} may write words around the report`);
      const bad = await ask(tool, 'bad');
      assert.deepEqual([bad.kind, bad.report], ['error', true]);
      assert.match(bad.message, /report\.code is missing/);
      assert.equal((await ask(tool, 'login')).kind, 'auth');
      if (!noSandbox) assert.equal((await ask(tool, 'good', { role: 'referee' })).data.wrote, 'no', 'a reader cannot change files');
    }
    const long = await ask('cursor', 'good', { prompt: `Read input ${'x'.repeat(150_000)}` });
    assert.equal(long.ok, true, long.message);
  } finally { for (const k of Object.keys(process.env)) if (!(k in old)) delete process.env[k]; Object.assign(process.env, old); }
});

test('a free model that is gone is replaced by another free one', async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-test-')), router = spawn(process.execPath, [path.join(root, 'test/fake-router.mjs')]);
  const old = { ...process.env };
  try {
    process.env.PROOFCREW_OPENROUTER_URL = await new Promise((r) => router.stdout.once('data', (d) => r(String(d).trim())));
    Object.assign(process.env, { PROOFCREW_HOME: home, NO_PROXY: '127.0.0.1' });
    fs.writeFileSync(path.join(home, 'openrouter.key'), 'sk-or-good');
    assert.equal(await replacement('openrouter', 'gone/model:free'), 'z-ai/glm-5.3:free');
    assert.equal(await replacement('openrouter', 'google/gemma-4-31b-it:free'), '');
    assert.equal(await replacement('openrouter', 'gone/paid'), '', 'a paid model is never chosen for the user');
  } finally { router.kill(); for (const k of Object.keys(process.env)) if (!(k in old)) delete process.env[k]; Object.assign(process.env, old); }
});

test('two tools work in one project and share notes, decisions and bugs', async () => {
  const p = project('happy', ['--test-ai', 'claude:other-model']);
  p.cmd('start');
  const s = await p.finish();
  assert.equal(s.status, 'done', p.log());
  assert.deepEqual(s.decisions.map((d) => d.text), ['Numbers only'], 'the same decision is written one time');
  assert.match(fs.readFileSync(`${p.env.FAKE_MEMORY}.seen`, 'utf8'), /Unit tester saw the notes/);
  assert.equal(s.models['claude:other-model'].bugs, 1);
  assert.equal(s.bugs[0].ai, 'claude:other-model');
  assert.match(p.cmd('report').out, /other-model \(Claude Code\): \d+ job\(s\), 0 failed, 1 proved/);
});

test('the docs and the address of the office, also in GitHub Codespaces', async () => {
  const page = docsPage();
  assert.doesNotMatch(page, /\/\*(FONT|PHOTO)\*\//);
  assert.equal(officeUrl(4000, 'k', {}).url, 'http://127.0.0.1:4000/#k');
  const cloud = officeUrl(4000, 'k', { CODESPACES: 'true', CODESPACE_NAME: 'fuzzy-cat' });
  assert.equal(cloud.url, 'https://fuzzy-cat-4000.app.github.dev/#k');
  assert.ok(cloud.hosts.includes('fuzzy-cat-4000.app.github.dev') && !cloud.hosts.includes('evil.com'));
  const p = project('happy'), url = new URL(p.cmd('office').out.trim().split('\n')[0]);
  assert.match(await (await fetch(`${url.origin}/docs`)).text(), /From a goal to a finished product/);
  const other = await new Promise((r) => http.get({ host: '127.0.0.1', port: url.port, path: '/docs', headers: { host: 'evil.com' } }, (x) => r(x.statusCode)));
  assert.equal(other, 403);
  process.kill(JSON.parse(fs.readFileSync(path.join(p.dir, '.proofcrew/office.json'), 'utf8')).pid);
});

test('the Watcher opens and closes an incident', async () => {
  const p = project('happy');
  let status = 200;
  const app = http.createServer((q, r) => { r.writeHead(status); r.end(); });
  await new Promise((r) => app.listen(0, '127.0.0.1', r));
  const w = () => { try { return JSON.parse(fs.readFileSync(path.join(p.dir, '.proofcrew/watch.json'), 'utf8')); } catch { return { incidents: [] }; } };
  const until = async (f) => { for (let i = 0; i < 150; i++) { if (f(w())) return; await sleep(100); } assert.fail(JSON.stringify(w())); };
  const out = p.cmd('watch', `http://127.0.0.1:${app.address().port}/health`);
  assert.equal(out.code, 0, out.out);
  await until((x) => x.good > 1);
  status = 500;
  await until((x) => x.incidents[0]?.task);
  assert.match(w().incidents[0].why, /500/);
  status = 200;
  await until((x) => x.incidents[0].until);
  p.cmd('watch', 'stop');
  await until((x) => x.events.at(-1).text === 'Stopped watching');
  app.close();
  process.kill(JSON.parse(fs.readFileSync(path.join(p.dir, '.proofcrew/office.json'), 'utf8')).pid);
});

test('a referee can reject a wrong attack test', async () => {
  const p = project('dispute');
  p.cmd('start');
  const s = await p.finish();
  assert.equal(s.status, 'done');
  assert.equal(s.bugs[0].status, 'rejected');
});

test('waits through a usage limit', async () => {
  const p = project('limit');
  p.cmd('start');
  assert.equal((await p.finish()).status, 'done');
  assert.match(p.log(), /at its usage limit/);
});

test('stops safely, then continues', async () => {
  const p = project('slow');
  p.cmd('start');
  await p.until((s) => /: building/.test(s.now));
  assert.match(p.cmd('start').out, /already running/);
  p.cmd('stop');
  assert.equal((await p.finish()).status, 'stopped');
  p.cmd('start');
  await p.until((s) => s.status === 'done');
});

test('continues after the runner is killed', async () => {
  const p = project('slow');
  p.cmd('start');
  await p.until((s) => /: building/.test(s.now));
  while (!fs.existsSync(path.join(p.dir, '.proofcrew/children'))) await sleep(20); // the agent itself must be running
  process.kill(parseInt(fs.readFileSync(path.join(p.dir, '.proofcrew/lock'), 'utf8'), 10), 'SIGKILL');
  await sleep(200);
  const orphan = parseInt(fs.readFileSync(path.join(p.dir, '.proofcrew/children'), 'utf8'), 10);
  const alive = () => /^[^Z]/.test(spawnSync('ps', ['-o', 'stat=', '-p', String(orphan)], { encoding: 'utf8' }).stdout.trim());
  assert.ok(alive());
  assert.match(p.cmd('status').out, /interrupted/);
  p.cmd('start');
  await p.until((s) => s.status === 'done');
  assert.ok(!alive(), 'the leftover agent was stopped');
});

test('stops at the spending limit and when signed out', async () => {
  const p = project('happy', ['--budget', '5']);
  p.cmd('start');
  const s = await p.finish();
  assert.equal(s.status, 'paused');
  assert.ok(s.spent <= 5.01);
  assert.match(s.reason, /spending limit/);
  p.cmd('start', '--budget', '40');
  await p.until((x) => x.status === 'done');
  const q = project('auth');
  q.cmd('start');
  assert.match((await q.finish()).reason, /Not logged in/);
});

test('protects work the user already has', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-test-'));
  const go = () => spawnSync(process.execPath, [cli, 'plan', 'x', '--no-sandbox'], { cwd: dir, encoding: 'utf8', env: { ...process.env, PROOFCREW_CLAUDE_BIN: path.join(root, 'test/fake-claude.mjs') } }).stderr;
  fs.writeFileSync(path.join(dir, 'mine.txt'), 'x');
  assert.match(go(), /no git project/);
  execFileSync('git', ['init', '-q'], { cwd: dir });
  assert.match(go(), /not committed/);
});

test('sandbox blocks outside files, network and secrets', { skip: noSandbox || false }, async () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bp-test-')));
  fs.mkdirSync(path.join(dir, '.git'));
  process.env.MY_SECRET_TOKEN = 'abc';
  const go = (c) => runProjectCommand(dir, c, { sandbox: true, timeoutMs: 20000 });
  const outside = path.join(os.homedir(), 'bp-escape');
  const diary = path.join(os.homedir(), `bp-diary-${process.pid}`);
  fs.writeFileSync(diary, 'private');
  try { assert.notEqual((await go(`cat "${diary}"`)).code, 0, 'private files cannot be read'); } finally { fs.rmSync(diary); }
  await go(`touch "${outside}"`); // it lands in an empty home folder that is thrown away
  assert.ok(!fs.existsSync(outside));
  assert.notEqual((await go('touch .git/x')).code, 0);
  fs.mkdirSync(path.join(dir, '.proofcrew'));
  fs.writeFileSync(path.join(dir, '.proofcrew/office.json'), 'key');
  assert.notEqual((await go('cat .proofcrew/office.json')).code, 0, 'project code cannot read the office key');
  assert.equal((await go('touch ok && touch "$TMPDIR/ok"')).code, 0);
  assert.equal((await go('echo "[$MY_SECRET_TOKEN]"')).stdout.trim(), '[]');
  assert.notEqual((await go(`node -e "require('net').connect(443,'1.1.1.1').on('connect',()=>process.exit(0)).on('error',()=>process.exit(1))"`)).code, 0);
  assert.equal((await go(`node -e "const n=require('net');const s=n.createServer().listen(0,'127.0.0.1',()=>n.connect(s.address().port,'127.0.0.1').on('connect',()=>process.exit(0)))"`)).code, 0, 'local servers work');
  const slow = await runProjectCommand(dir, 'sleep 30', { sandbox: true, timeoutMs: 300 });
  assert.equal(slow.ended, 'timeout');
});

test('agent rules', () => {
  const base = { dir: '/p', rolePrompt: 'r', schema: {}, maxUsd: 3, config: { sandbox: true, hosts: [], model: '' } };
  const settings = (role) => { const a = buildArgs({ ...base, role }); return JSON.parse(a[a.indexOf('--settings') + 1]); };
  assert.ok(settings('medic').permissions.deny.includes('Edit(proofcrew-tests/**)'));
  assert.ok(!settings('unit').permissions.deny.includes('Edit(proofcrew-tests/**)'));
  assert.equal(settings('backend').sandbox.allowUnsandboxedCommands, false);
  assert.ok(!buildArgs({ ...base, role: 'backend' }).join(' ').includes('dangerously'));
  assert.equal(classify("You've hit your weekly limit"), 'limit');
});
