// From a wish to its proof: numbers, tests, departments, decisions and risks. Everything here is decided by plain code.
import './clean-env.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { readRequest } from '../src/guard.js';
import { closedRisks, closeRisk } from '../src/risks.js';
import { levelSettings, stageOn, stagesOf } from '../src/stages.js';
import { BUILDERS, notNeeded, PEOPLE, TEAMS } from '../src/teams.js';
import { decisionFile, exitsOf, findProofs, mayWrite, recordsOf, risksOf, traceOf, uncovered, unprovedDangers, wishes } from '../src/trace.js';

const req = (n, must = true, by = 'test') => ({ id: `REQ-${n}`, feature: `Wish ${n}`, why: 'w', must, check: 'c', by });
const state = (more = {}) => ({
  brief: { requirements: [req(1), req(2), req(3, false, 'person'), req(4, false)], out: [] },
  threats: [{ id: 'SEC-1', threat: 'Read another account', how: 'h', harm: 'critical', defence: 'd', proof: 'p' }, { id: 'SEC-2', threat: 'Small', how: 'h', harm: 'low', defence: 'd', proof: 'p' }], privacy: [{ id: 'PRIV-1', data: 'Name', rule: 'deleted after a year', proof: 'p' }],
  architecture: { decisions: [{ topic: 'Database', chosen: 'SQLite', why: 'one server', instead: 'PostgreSQL' }] },
  plan: { has_ui: false, choices: [{ topic: 'Database', chosen: 'SQLite', why: 'one server', instead: 'PostgreSQL', who: 'architect' }], blueprint: Array.from({ length: 8 }, (_, i) => ({ area: `a${i}`, decision: 'd', proof: 'p' })), phases: [{ tasks: [{ title: 'A', owner: 'backend', covers: ['REQ-1', 'SEC-1', 'REQ-3'] }] }, { tasks: [{ title: 'B', owner: 'data', covers: ['REQ-2', 'PRIV-1'] }] }] },
  phase: 1, status: 'running', bugs: [], accepted: [], reviews: [], decisions: [], meetings: [], guidance: [], risks: [{ text: 'One server can fail', harm: 'medium', plan: 'restart', who: 'architect' }], proofs: { 'REQ-1': ['test/a.test.js'] }, ...more,
});
const all = stagesOf(levelSettings('complete'));

test('every point says what is true now', () => {
  const at = (s) => Object.fromEntries(traceOf(s).map((l) => [l.id, l.state]));
  assert.deepEqual(at(state()), { 'REQ-1': 'proved', 'REQ-2': 'open', 'REQ-3': 'unproved', 'REQ-4': 'left', 'SEC-1': 'unproved', 'SEC-2': 'left', 'PRIV-1': 'open' });
  assert.equal(at(state({ reviews: [{ finished: true }] }))['REQ-3'], 'seen', 'a person has looked at it');
  assert.equal(at(state({ plan: { phases: [{ tasks: [{ title: 'A', owner: 'data' }] }], choices: [] } }))['REQ-1'], 'proved', 'a test counts also when no task names the point');
  assert.deepEqual([traceOf({}), wishes({}), risksOf({}), recordsOf({})], [[], [], [], []], 'projects from older versions have no list');
});

test('an important point cannot be forgotten in the plan', () => {
  const s = state();
  assert.deepEqual(uncovered(s.plan, wishes(s)), []);
  assert.deepEqual(uncovered({ phases: [{ tasks: [{ title: 'x' }] }] }, wishes(s)).map((w) => w.id), ['REQ-1', 'REQ-2', 'SEC-1', 'PRIV-1'], 'small dangers and extra wishes need no task');
});

test('only real test files of the project count as a proof', () => {
  const files = { 'test/a.test.js': "test('REQ-1: works')", 'src/a.js': '// REQ-2', 'README.md': 'REQ-2', 'proofcrew-tests/x.mjs': 'REQ-2', 'node_modules/x/test/a.js': 'REQ-2', 'internal/pay_test.go': 'func TestPay() { t.Run("SEC-1 no second payment") }', 'src/AppTest.java': '// PRIV-1', 'e2e/flow.spec.ts': 'REQ-1 REQ-12', 'src/latest.js': 'REQ-9' };
  assert.deepEqual(findProofs(Object.keys(files), (f) => files[f]), { 'REQ-1': ['test/a.test.js', 'e2e/flow.spec.ts'], 'SEC-1': ['internal/pay_test.go'], 'PRIV-1': ['src/AppTest.java'], 'REQ-12': ['e2e/flow.spec.ts'] });
});

test('departments hand over only finished work', () => {
  const by = (s, on = all) => Object.fromEntries(exitsOf(s, on).map((e) => [e.team, e.result]));
  assert.deepEqual(by(state()), { product: 'pass', architecture: 'pass', security: 'pass', design: 'note', developers: 'wait', testers: 'wait', panel: 'wait', operations: 'wait', release: 'wait' });
  assert.deepEqual([by(state({ plan: { ...state().plan, blueprint: [] } })).architecture, by(state({ plan: { ...state().plan, phases: [{ tasks: [] }] } })).security], ['fail', 'fail']);
  const end = by(state({ phase: 2, bugs: [{ id: 'BUG-1', status: 'known issue', severity: 'high', title: 't' }], reviews: [{ finished: false }], kit: [], noGuides: ['README.md: x'], grade: { results: [{ must: true, result: 'pass' }] } }));
  assert.deepEqual([end.developers, end.testers, end.panel, end.operations, end.release], ['pass', 'fail', 'pass', 'fail', 'pass']);
  assert.ok(Object.values(by({ plan: { phases: [{ tasks: [] }], choices: [] }, phase: 0, bugs: [] }, stagesOf(levelSettings('basic')))).every((r) => ['note', 'wait'].includes(r)));
  for (const e of exitsOf(state(), all)) assert.ok(TEAMS[e.team] && PEOPLE[e.who], e.team);
});

test('a risk stays until there is a proof or the user closes it with a reason', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pc-risk-')), s = state({ status: 'done', phase: 2 });
  assert.deepEqual(risksOf(s).map((r) => [r.id, r.harm]), [['SEC-1', 'critical'], ['REQ-2', 'high'], ['PRIV-1', 'high'], ['RISK-1', 'medium']]);
  assert.equal(unprovedDangers(s, closedRisks(dir)).length, 1, 'the release stays closed');
  assert.throws(() => closeRisk(dir, s, 'SEC-1', 'ok'), (e) => e.code === 'PC110');
  assert.throws(() => closeRisk(dir, s, 'SEC-7', 'a good reason'), (e) => e.code === 'PC110');
  closeRisk(dir, s, 'SEC-1', 'Only I use this tool');
  assert.deepEqual([unprovedDangers(s, closedRisks(dir)).length, risksOf(s, closedRisks(dir)).at(-1).closed], [0, 'Only I use this tool']);
  closeRisk(dir, s, 'SEC-1', '');
  assert.equal(unprovedDangers(s, closedRisks(dir)).length, 1, 'it can be opened again');
  assert.equal(risksOf({ ...s, proofs: { 'SEC-1': ['t.test.js'], 'REQ-1': ['t.test.js'], 'REQ-2': ['t.test.js'], 'PRIV-1': ['t.test.js'] } }).length, 1, 'with a proof it is gone');
  for (const bad of [{ id: '../x', text: 'reason' }, { id: 'SEC-1' }, { id: 5, text: 'x' }]) assert.throws(() => readRequest(JSON.stringify({ type: 'risk', ...bad })), (e) => e.code === 'PC110');
  assert.deepEqual(readRequest('{"type":"risk","id":"SEC-1","text":"x"}'), { type: 'risk', id: 'SEC-1', text: 'x' });
});

test('decisions keep their reason, and a file by the user is never changed', () => {
  const s = state({ decisions: [{ who: 'data', text: 'Times in UTC', about: 'Table' }], meetings: [{ topic: 'Bug', decision: 'Lock the row' }], guidance: ['Blue buttons'] });
  assert.deepEqual(recordsOf(s).map((r) => [r.id, r.who]), [['D1', 'architect'], ['D2', 'data'], ['D3', 'commander'], ['D4', 'you']]);
  const text = decisionFile(s, (id) => id);
  assert.match(text, /## D1\. Database[\s\S]*Not chosen:\*\* PostgreSQL/);
  assert.deepEqual([mayWrite(null), mayWrite(text), mayWrite('# My own decisions')], [true, true, false]);
});

test('specialists come only when the plan has work for them', () => {
  const away = notNeeded(state().plan);
  assert.ok(['payments', 'aiengineer', 'mobileapp'].every((x) => away.includes(x)) && !away.includes('backend') && !away.includes('protection'));
  assert.deepEqual(notNeeded(null), []);
  assert.ok(BUILDERS.every((b) => PEOPLE[b]));
  assert.deepEqual([stageOn({ simple: true }, 'threats'), stageOn({}, 'threats'), stageOn(levelSettings('standard'), 'threats'), stageOn(levelSettings('basic'), 'threats')], [false, true, true, false], 'small projects from older versions get no new jobs');
});
