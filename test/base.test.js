// The base: saved files, locks, messages, settings, logs. Each test here stands for a mistake that was found by an attack.
import './clean-env.js';
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeEach, test } from 'node:test';
import { checkpoints, goBack, saveCheckpoint } from '../src/checkpoints.js';
import { checkEnv } from '../src/env.js';
import { alone, lockPid, programId, programLine, programOf, readJson, tryLock, writeWhole } from '../src/files.js';
import { cleanLine, Logger, redact } from '../src/logger.js';
import { homeFile, listProjects, realStatus, rememberProject } from '../src/projects.js';
import { Runner } from '../src/runner.js';
import { addHouseRule, checkSettings, defaultSettings, houseRules, saveDefaults } from '../src/settings.js';
import { loadState, log, paths, post, readMessages, saveState, stopLeftovers, takeLock } from '../src/state.js';

const src = path.resolve(import.meta.dirname, '../src'), cli = path.resolve(src, '../bin/proofcrew.js');
const folder = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'pc-base-')));
const code = (c) => (e) => e.code === c;
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const state = (more = {}) => ({ version: 2, idea: 'x', status: 'stopped', reason: '', now: '', config: { budget: 20, hours: 12 }, bugs: [], phase: 0, spent: 1, calls: 1, plan: { name: 'P', phases: [{ title: 'A', tasks: [] }], checks: [], choices: [] }, ...more });
const put = (dir, text) => { fs.mkdirSync(paths(dir).base, { recursive: true }); fs.writeFileSync(paths(dir).state, text); };
const program = (text, env = process.env) => new Promise((resolve) => { const p = spawn(process.execPath, ['--input-type=module', '-e', text], { env }); let out = ''; p.stdout.on('data', (d) => { out += d; }); p.on('close', () => resolve(out.trim())); });
const quiet = (work) => { const { write } = process.stderr, said = []; process.stderr.write = (t) => { said.push(String(t)); return true; }; try { work(); } finally { process.stderr.write = write; } return said.join(''); };
beforeEach(() => { process.env.PROOFCREW_HOME = path.join(folder(), 'home'); });

test('a damaged state is said clearly, and never looks like an empty folder', () => {
  for (const bad of ['null', '[]', '{}', '"x"', '{"status":"done"}', '', '{"version":2,', JSON.stringify(state({ bugs: {} })), JSON.stringify(state({ spent: 'much' })), JSON.stringify(state({ plan: {} }))]) {
    const dir = folder();
    put(dir, bad);
    assert.throws(() => loadState(dir), code('PC314'), bad);
  }
  const dir = folder();
  put(dir, JSON.stringify(state({ version: 9 })));
  assert.throws(() => loadState(dir), code('PC319'));
  assert.equal(loadState(folder()), null);
});

test('a state from an older version gets the missing parts, and keeps what it has', () => {
  const dir = folder();
  put(dir, JSON.stringify({ version: 2, status: 'done', config: {}, bugs: [{ id: 'BUG-1' }] }));
  const s = loadState(dir);
  assert.deepEqual([s.bugs.length, s.tickets, s.costs, s.spent, s.exam, s.handled], [1, [], {}, 0, null, []]);
});

test('only the user can read the progress, also in a folder from an older version', () => {
  const dir = folder();
  fs.mkdirSync(paths(dir).base, { mode: 0o755 });
  saveState(dir, state());
  log(dir, 'x');
  assert.deepEqual([paths(dir).base, paths(dir).state, paths(dir).log].map((f) => (fs.statSync(f).mode & 0o777).toString(8)), ['700', '600', '600']);
  assert.ok(Date.now() - Date.parse(loadState(dir).updated) < 5000, 'the time of the last save is always there');
});

test('a program that is killed while it saves leaves a complete file', async () => {
  const dir = folder();
  for (let i = 0; i < 6; i++) {
    const p = spawn(process.execPath, ['--input-type=module', '-e', `import { saveState } from ${JSON.stringify(`${src}/state.js`)}; for (let n = 0; ; n++) saveState(${JSON.stringify(dir)}, { version: 2, status: 'running', config: {}, bugs: [], n, long: 'x'.repeat(400000) });`]);
    const gone = new Promise((r) => { p.on('close', r); });
    for (let k = 0; k < 200 && !fs.existsSync(paths(dir).state); k++) await sleep(10);
    await sleep(30 + i * 23);
    p.kill('SIGKILL');
    await gone;
    assert.equal(loadState(dir).long.length, 400000);
  }
});

test('a full disk: the old file stays, no half file is left, and the message says what to do', (t) => {
  const dir = folder();
  saveState(dir, state({ now: 'old' }));
  const full = () => { throw Object.assign(new Error('ENOSPC: no space left on device'), { code: 'ENOSPC' }); };
  t.mock.method(fs, 'fsyncSync', full);
  assert.throws(() => saveState(dir, state({ now: 'new' })), code('PC318'));
  assert.equal(loadState(dir).now, 'old');
  assert.deepEqual(fs.readdirSync(paths(dir).base), ['state.json']);
  t.mock.method(fs, 'appendFileSync', full);
  assert.match(quiet(() => { log(dir, 'a'); log(dir, 'b'); }), /^The log cannot be written: [^\n]*\n$/, 'a log line never stops the work, and it is said one time');
});

test('two programs never get the same lock, also when an old one is lying there', async () => {
  for (let i = 0; i < 12; i++) {
    const dir = folder(), lock = path.join(dir, 'lock'), go = Date.now() + 450;
    if (i % 3) fs.writeFileSync(lock, i % 3 === 1 ? '999999999' : '');
    const text = `import { tryLock } from ${JSON.stringify(`${src}/files.js`)}; while (Date.now() < ${go}); console.log(tryLock(${JSON.stringify(lock)}) ? 'got' : 'no'); setTimeout(() => {}, 700);`;
    assert.deepEqual((await Promise.all(Array.from({ length: 5 }, () => program(text)))).sort(), ['got', 'no', 'no', 'no', 'no'], `round ${i}`);
    assert.deepEqual(fs.readdirSync(dir), ['lock'], 'nothing else is left');
  }
});

test('a lock belongs to one program, not to its number', (t) => {
  const dir = folder(), lock = path.join(dir, 'lock');
  const release = tryLock(lock);
  assert.equal(lockPid(lock), process.pid);
  // WSL2 can move its clock by hours after a sleep. The crew still works then.
  const real = Date.now;
  t.mock.method(Date, 'now', () => real() + 5 * 3600_000);
  assert.equal(lockPid(lock), process.pid);
  t.mock.restoreAll();
  fs.writeFileSync(lock, `${process.pid} another-start`);
  assert.equal(lockPid(lock), null, 'the number was used again by another program');
  release();
  assert.ok(fs.existsSync(lock), 'nobody removes a lock of somebody else');
  assert.equal(programId(0), null);
  assert.equal(programId(999999999), null);
  assert.equal(programOf(programLine(process.pid)).pid, process.pid);
  assert.equal(programOf('nonsense'), null);
  const dir2 = folder(), stop = takeLock(dir2);
  assert.throws(() => takeLock(dir2), code('PC305'));
  stop();
  takeLock(dir2)();
});

test('the way for a Mac: the time of the start comes from ps', async () => {
  const lock = path.join(folder(), 'lock');
  const text = `Object.defineProperty(process, 'platform', { value: 'darwin' }); const { lockPid, programId, tryLock } = await import(${JSON.stringify(`${src}/files.js`)}); tryLock(${JSON.stringify(lock)}); console.log(/\\d\\d:\\d\\d:\\d\\d/.test(programId(process.pid)), lockPid(${JSON.stringify(lock)}) === process.pid, programId(999999999));`;
  assert.equal(await program(text), 'true true null');
});

test('left agents are stopped, and a foreign program with the same number is not', async () => {
  const dir = folder();
  fs.mkdirSync(paths(dir).base);
  const run = () => spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)', 'proofcrew'], { detached: true, stdio: 'ignore' });
  const ours = run(), foreign = run();
  const ended = (p) => new Promise((r) => { p.on('close', () => r('ended')); });
  const a = ended(ours), b = ended(foreign);
  fs.writeFileSync(paths(dir).children, `${programLine(ours.pid)}\n${foreign.pid} another-start\n0\n-5\nabc\n`);
  stopLeftovers(dir);
  assert.equal(await a, 'ended');
  assert.equal(await Promise.race([b, sleep(300).then(() => 'alive')]), 'alive');
  foreign.kill('SIGKILL');
  await b;
  assert.ok(!fs.existsSync(paths(dir).children));
});

test('many programs change one file, and nothing gets lost', async () => {
  const env = { ...process.env };
  await Promise.all(Array.from({ length: 12 }, (_, i) => program(`import { rememberProject } from ${JSON.stringify(`${src}/projects.js`)}; rememberProject('/project-${i}');`, env)));
  assert.equal(JSON.parse(fs.readFileSync(homeFile('projects.json'), 'utf8')).length, 12);
  assert.deepEqual(fs.readdirSync(homeFile('')), ['projects.json']);
  const file = path.join(folder(), 'x');
  assert.throws(() => alone(file, () => { throw new Error('inside'); }), /inside/);
  assert.equal(alone(file, () => 5), 5, 'a problem inside frees the file');
});

test('a damaged list is kept before a new one is written', () => {
  fs.mkdirSync(homeFile(''), { recursive: true });
  fs.writeFileSync(homeFile('projects.json'), '["/a","/b"');
  assert.match(quiet(() => { rememberProject('/c'); readJson(homeFile('projects.json'), []); }), /A copy is in .*projects\.json\.damaged/);
  assert.equal(fs.readFileSync(homeFile('projects.json.damaged'), 'utf8'), '["/a","/b"');
});

test('the list of projects: a damaged one is shown, a deleted one is not, and a lost crew is seen', () => {
  const good = folder(), bad = folder(), gone = folder();
  saveState(good, state({ status: 'running' }));
  put(bad, '{');
  for (const d of [good, bad, gone]) rememberProject(d);
  const list = Object.fromEntries(listProjects(good).map((p) => [p.dir, p.status]));
  assert.deepEqual(list, { [good]: 'running', [bad]: 'damaged' });
  saveState(good, state({ status: 'done' }));
  assert.equal(listProjects(good).find((p) => p.dir === good).status, 'done', 'a change is seen at once');
  assert.equal(realStatus(good, { status: 'running' }), 'interrupted', 'without a time');
  assert.equal(realStatus(good, { status: 'running', updated: '2999-01-01T00:00:00Z' }), 'interrupted', 'with a time in the future');
});

test('a message is used one time, also after a crash between saving and removing', () => {
  const dir = folder(), r = new Runner(dir, state());
  post(dir, { type: 'ticket', text: 'The date is wrong' });
  post(dir, { type: 'message', text: 'Hello' });
  post(dir, { type: 'strange', text: 'x' });
  fs.mkdirSync(path.join(paths(dir).inbox, 'folder.json'));
  fs.writeFileSync(path.join(paths(dir).inbox, '1.json'), '{"type":');
  const before = readMessages(dir).map((m) => m.name);
  const files = before.map((n) => [n, fs.readFileSync(path.join(paths(dir).inbox, n))]);
  assert.equal(r.takeInbox(), 'Hello');
  assert.deepEqual(fs.readdirSync(paths(dir).inbox), ['folder.json']);
  for (const [n, data] of files) fs.writeFileSync(path.join(paths(dir).inbox, n), data); // as if the computer stopped before the removal
  const again = new Runner(dir, loadState(dir));
  assert.equal(again.takeInbox(), '');
  assert.deepEqual([again.state.tickets.length, again.state.chat.length], [1, 1]);
});

test('logs hold no keys and no signs that change a terminal, and normal words stay', () => {
  const secrets = ['sk-or-v1-abcdefghijklmnop1234', 'postgres://me:hunter22@db/x', 'https://hooks.slack.com/services/T0/B0/xyzabc', 'AIzaSyA1234567890abcdefghijklmnopqrstuv', 'password: hunter22', '-----BEGIN RSA PRIVATE KEY-----\nabc\n-----END RSA PRIVATE KEY-----'];
  for (const s of secrets) assert.doesNotMatch(redact(`x ${s} y`), /hunter22|abcdefghijklm|xyzabc|\nabc/, s);
  for (const s of ['task-management', 'risk-analysis', 'a desk-reservation-system-for-two', 'the token limit was reached', 'http://127.0.0.1:4000/a@b']) assert.equal(redact(s), s);
  assert.equal(cleanLine('a\x1b[2J\x1b[31mb\x1b[0m\x07\x1b]0;title\x07c\u202ed\te\nf'), 'abcd\te\nf');
  const dir = folder();
  log(dir, `A bug: \x1b[2J${secrets[0]}`);
  assert.match(fs.readFileSync(paths(dir).log, 'utf8'), /^\S+ {2}A bug: \[removed\]\n$/);
  new Logger(dir, { runId: 'real' }).info('a.b', { runId: 'fake', event: 'fake', x: 1 });
  assert.deepEqual((({ runId, event, x }) => [runId, event, x])(JSON.parse(fs.readFileSync(path.join(paths(dir).base, 'events.jsonl'), 'utf8'))), ['real', 'a.b', 1]);
});

test('settings: strange numbers are refused, and one old value does not throw away the others', () => {
  for (const bad of [true, null, [5], {}, '', ' ', 'x', Infinity, 0]) assert.throws(() => checkSettings({ budget: bad }), code('PC106'), String(bad));
  assert.equal(checkSettings({ budget: '25' }).budget, 25);
  saveDefaults({ budget: 50, brutal: true, webhook: 'https://ntfy.sh/my-secret', hosts: ['a.example.com'] });
  assert.equal(fs.statSync(homeFile('settings.json')).mode & 0o777, 0o600, 'the address for news is a secret');
  writeWhole(homeFile('settings.json'), JSON.stringify({ budget: 50, brutal: true, planAi: 'gone:model', old: 1 }));
  let v;
  assert.match(quiet(() => { v = defaultSettings(); defaultSettings(); }), /^(?:One of your default settings is not used[^\n]*\n){2}$/, 'each problem is said one time');
  assert.deepEqual(v, { budget: 50, brutal: true, rounds: 2 });
});

test('house rules: one rule in each line, and never half a rule', () => {
  fs.mkdirSync(homeFile(''), { recursive: true });
  fs.writeFileSync(homeFile('rules.md'), '- one');
  addHouseRule('two\nlines');
  assert.equal(houseRules(), '- one\n- two lines');
  assert.throws(() => addHouseRule('  '), code('PC103'));
  assert.throws(() => addHouseRule('x'.repeat(6000)), code('PC106'));
  fs.writeFileSync(homeFile('rules.md'), Array.from({ length: 300 }, (_, i) => `- rule number ${i} is long enough`).join('\n'));
  assert.match(houseRules(), /- rule number \d+ is long enough$/);
});

test('the environment: a typing mistake in a name and a time that a timer cannot wait are found', () => {
  assert.throws(() => checkEnv({ PROOFCREW_HOEM: '/x' }), code('PC107'));
  for (const v of ['3000000000', '1e3', '0x10', '-1', '']) if (v) assert.throws(() => checkEnv({ PROOFCREW_WAIT_MS: v }), code('PC107'), v);
  checkEnv({ PROOFCREW_WAIT_MS: '1000' });
});

test('checkpoints: a damaged one does not stop the work, and a damaged project can go back', () => {
  const dir = folder(), git = (...a) => execFileSync('git', ['-c', 'user.name=x', '-c', 'user.email=x@x.x', ...a], { cwd: dir, encoding: 'utf8' });
  git('init', '-q');
  git('checkout', '-qb', 'proofcrew/build');
  fs.writeFileSync(path.join(dir, '.gitignore'), '.proofcrew\n');
  const step = (n) => { fs.writeFileSync(path.join(dir, 'a.txt'), String(n)); git('add', '-A'); git('commit', '-qm', `step ${n}`); return saveCheckpoint(dir, state({ phase: n }), `Phase ${n}`); };
  assert.deepEqual([step(1), step(2), step(3)], [1, 2, 3]);
  fs.writeFileSync(path.join(paths(dir).checkpoints, '3.json'), '{"n":3,');
  assert.deepEqual(checkpoints(dir).map((c) => c.n), [1, 2]);
  assert.equal(step(4), 4, 'a number is never used again');
  const a = goBack(dir, state({ spent: 9 }), 2);
  assert.deepEqual([loadState(dir).phase, loadState(dir).spent, fs.readFileSync(path.join(dir, 'a.txt'), 'utf8')], [2, 9, '2'], 'code and progress go back together, the money does not');
  assert.deepEqual(fs.readdirSync(paths(dir).checkpoints).sort(), ['1.json', '2.json']);
  const b = goBack(dir, state(), 2);
  assert.notEqual(a.kept, b.kept, 'two times in one second');
  put(dir, '{"status":');
  const r = spawnSync(process.execPath, [cli, 'back', '1'], { cwd: dir, encoding: 'utf8' });
  assert.match(r.stdout + r.stderr, /You are at: Phase 1/);
  assert.deepEqual([loadState(dir).phase, fs.readFileSync(`${paths(dir).state}.damaged`, 'utf8')], [1, '{"status":']);
  git('checkout', '-qb', 'mine');
  const names = git('branch');
  assert.throws(() => goBack(dir, state(), 1), code('PC309'));
  assert.equal(git('branch'), names, 'a refused way back leaves no branch behind');
});
