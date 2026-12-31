// Tests for the small parts: errors, logs, network calls, request checks, environment, commands and quality rules.
import './clean-env.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { COMMANDS, OPTION_INFO } from '../src/commands.js';
import { checkEnv } from '../src/env.js';
import { ERRORS, explain, fail, ProofCrewError } from '../src/errors.js';
import { publicError, RateLimit, readRequest } from '../src/guard.js';
import { Breaker, callJson } from '../src/http.js';
import { Logger, redact } from '../src/logger.js';
import { AREAS, findLeftovers, missingGuides, planProblems } from '../src/quality.js';
import { screenPath } from '../src/pictures.js';
import { openProduct } from '../src/preview.js';
import { findSecrets, readAudit } from '../src/safety.js';
import { checkSettings } from '../src/settings.js';
import { runSetup } from '../src/setup.js';
import { writeSupportFile } from '../src/support.js';
import { tell, webhookProblem } from '../src/tell.js';

const SRC = new URL('../src/', import.meta.url);
const room = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pc-part-'));
const serve = async (answer) => {
  const server = http.createServer(answer);
  await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
};

test('every error code in the program is explained, and every explained code is used', () => {
  const code = fs.readdirSync(SRC).filter((f) => f.endsWith('.js') && f !== 'errors.js').map((f) => fs.readFileSync(new URL(f, SRC), 'utf8')).join('\n') + fs.readFileSync(new URL('../bin/proofcrew.js', import.meta.url), 'utf8');
  const used = new Set(code.match(/\bPC\d{3}\b/g));
  assert.deepEqual([...used].filter((c) => !ERRORS[c]), []);
  assert.deepEqual(Object.keys(ERRORS).filter((c) => !used.has(c)), []);
  assert.doesNotMatch(code, /throw new Error\(/, 'every problem for a person needs a code');
  assert.throws(() => fail('PC999', 'x'), TypeError);
  assert.match(explain('pc301'), /cd/);
  assert.equal(explain('constructor'), null);
});

test('the log is JSON, holds no secrets and does not grow without end', () => {
  const dir = room(), log = new Logger(dir, { runId: 'r1' });
  log.info('a.b', { text: 'key sk-or-v1-abcdef123456 and password=hunter22', n: 1, nothing: undefined });
  const [line] = fs.readFileSync(log.file, 'utf8').trim().split('\n').map(JSON.parse);
  assert.deepEqual([line.level, line.event, line.runId, line.n], ['info', 'a.b', 'r1', 1]);
  assert.doesNotMatch(line.text, /abcdef|hunter/);
  assert.equal(redact('Authorization: Bearer abcdefgh1234'), 'Authorization: Bearer [removed]');
  assert.equal(redact('the token limit was reached'), 'the token limit was reached');
  fs.writeFileSync(log.file, 'x'.repeat(5 * 1024 * 1024 + 1));
  log.warn('next');
  assert.ok(fs.existsSync(`${log.file}.1`) && fs.statSync(log.file).size < 500);
});

test('network calls: tries again after a short problem, not after a wrong request, and leaves a dead service alone', async () => {
  let calls = 0;
  const s = await serve((_, r) => { calls += 1; r.writeHead(calls < 3 ? 503 : 200); r.end(calls < 3 ? '{}' : '{"ok":true}'); });
  assert.deepEqual(await callJson(s.url, { firstPauseMs: 1, breaker: new Breaker() }), { ok: true });
  assert.equal(calls, 3);
  s.close();
  calls = 0;
  const no = await serve((_, r) => { calls += 1; r.writeHead(401); r.end('{"error":{"message":"bad key"}}'); });
  await assert.rejects(callJson(no.url, { firstPauseMs: 1, breaker: new Breaker() }), (e) => e.status === 401 && /bad key/.test(e.message));
  assert.equal(calls, 1);
  no.close();
  const text = await serve((_, r) => r.end('<html>'));
  await assert.rejects(callJson(text.url, { firstPauseMs: 1, breaker: new Breaker() }), /did not answer with JSON/);
  text.close();
  const slow = await serve(() => {});
  await assert.rejects(callJson(slow.url, { timeoutMs: 40, tries: 2, firstPauseMs: 1, breaker: new Breaker() }), /did not answer/);
  slow.close();
  let now = 0;
  const gate = new Breaker({ limit: 2, pauseMs: 100, now: () => now });
  gate.bad(); assert.equal(gate.open, false);
  gate.bad(); assert.equal(gate.open, true);
  await assert.rejects(callJson('http://127.0.0.1:1/', { breaker: gate }), (e) => e.status === 503);
  now = 101; assert.equal(gate.open, false);
});

test('the office accepts only known requests and never shows unexpected details', () => {
  assert.deepEqual(readRequest('{"type":"stop","x":1}'), { type: 'stop' });
  assert.deepEqual(readRequest('{"type":"ticket","text":"  a "}'), { type: 'ticket', text: 'a' });
  for (const [bad, code] of [['', 'PC503'], ['[]', 'PC503'], ['null', 'PC503'], ['{"type":"rm"}', 'PC503'], ['{"type":"message","text":5}', 'PC103'], [JSON.stringify({ type: 'message', text: 'x'.repeat(8001) }), 'PC103'], ['{"type":"open"}', 'PC502'], ['{"type":"settings","values":[]}', 'PC106']])
    assert.throws(() => readRequest(bad), (e) => e instanceof ProofCrewError && e.code === code, bad.slice(0, 60));
  assert.deepEqual(publicError(fail('PC106', 'wrong'), 'id'), { status: 422, body: { error: 'wrong', code: 'PC106', requestId: 'id' } });
  const hidden = publicError(new Error('/home/me/secret'), 'id');
  assert.equal(hidden.status, 500);
  assert.doesNotMatch(JSON.stringify(hidden), /secret/);
});

test('the request limit lets a burst through and then slows down', () => {
  let now = 0;
  const limit = new RateLimit({ burst: 2, perSecond: 1, now: () => now });
  assert.deepEqual([limit.take(), limit.take(), limit.take()], [0, 0, 1]);
  now = 1000;
  assert.equal(limit.take(), 0);
});

test('variables of the environment are checked', () => {
  checkEnv({});
  checkEnv({ OLLAMA_HOST: '192.168.1.20:11434', PROOFCREW_OPENROUTER_URL: 'http://127.0.0.1:9/api', PROOFCREW_HOME: '/tmp/x' });
  for (const bad of [{ PROOFCREW_WAIT_MS: 'soon' }, { OLLAMA_CONTEXT_LENGTH: '10' }, { PROOFCREW_HOME: 'here' }, { PROOFCREW_OPENROUTER_URL: 'http://evil.example/api' }, { PROOFCREW_OPENROUTER_URL: 'file:///x' }, { OLLAMA_HOST: 'http://' }]) assert.throws(() => checkEnv(bad), { code: 'PC107' }, JSON.stringify(bad));
});

test('commands: the list, the program and the options are the same', () => {
  const cli = fs.readFileSync(new URL('cli.js', SRC), 'utf8');
  const cases = [...cli.matchAll(/^ {4}case '([a-z]+)'/gm)].map((m) => m[1]);
  assert.deepEqual(cases.sort(), COMMANDS.map((c) => c.name).sort());
  for (const c of COMMANDS) for (const o of c.options) assert.ok(OPTION_INFO[o], `${c.name} names --${o}`);
  const used = new Set(COMMANDS.flatMap((c) => c.options));
  assert.deepEqual(Object.keys(OPTION_INFO).filter((o) => !used.has(o)), ['help', 'version']);
});

test('the support file has facts and no private words', () => {
  const dir = room();
  new Logger(dir).info('agent.finished', { who: 'backend' });
  const state = { idea: 'SECRETGOAL', status: 'paused', code: 'PC401', phase: 0, calls: 3, spent: 1, bugs: [{ status: 'fixed', title: 'SECRETBUG' }], plan: { name: 'SECRETNAME', phases: [{}] }, config: { budget: 5, hosts: ['secret.example.com'], webhook: 'https://hooks.example/SECRETHOOK' } };
  const text = fs.readFileSync(writeSupportFile(dir, { version: '1', doctor: [`in ${os.homedir()}/x`], tools: ['claude'], state }), 'utf8');
  assert.doesNotMatch(text, /SECRET|secret\.example/);
  assert.ok(!JSON.parse(text).doctor[0].includes(os.homedir()) || os.homedir() === '/');
  assert.deepEqual([JSON.parse(text).project.code, JSON.parse(text).events.length], ['PC401', 1]);
});

test('a plan without an expected feature or an area is not complete', () => {
  const expected = [{ id: 'F1', feature: 'History', why: '', must: true }, { id: 'F2', feature: 'Themes', why: '', must: false }];
  const blueprint = Object.keys(AREAS).map((area) => ({ area, decision: 'd', proof: 'p' }));
  assert.deepEqual(planProblems({ phases: [{ title: 'a' }], features: [{ id: 'F1', phase: 1 }], blueprint }, expected), []);
  const wrong = planProblems({ phases: [{ title: 'a' }], features: [{ id: 'F2', phase: 4 }], blueprint: blueprint.slice(1).concat({ area: 'security', decision: 'd', proof: ' ' }) }, expected);
  assert.equal(wrong.length, 3);
  assert.match(wrong.join('\n'), /security[\s\S]*F1[\s\S]*phase 4/);
  assert.equal(planProblems({ phases: [] }, []).length, 8, 'a plan of an old version');
});

test('careless places are found, and honest code is left alone', () => {
  const dir = room();
  const write = (name, text) => { fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true }); fs.writeFileSync(path.join(dir, name), text); return name; };
  const files = [
    write('bad.js', '// TODO later\ntry { a(); } catch (e) {}\n// In a real app, this would be saved\nconst x = "Lorem ipsum";\n// ... rest of code\n'),
    write('bad.py', 'try:\n  a()\nexcept: pass\n'), write('a.test.js', 'test.skip("x", () => {});\nconst name = "John Doe";\n'),
    write('good.js', 'const TODO_LIST = [];\nconst title = "My TODO app";\ntry { a(); } catch (e) { report(e); }\nconst s = "do not skip()";\n'),
    write('notes.md', 'TODO write'), write('node_modules/x.js', '// TODO'), 'deleted.js',
  ];
  const found = findLeftovers(dir, files);
  assert.deepEqual(found.map((f) => `${f.file}:${f.line}`), ['bad.js:1', 'bad.js:2', 'bad.js:3', 'bad.js:4', 'bad.js:5', 'bad.py:3', 'a.test.js:1']);
});

test('empty guides do not count', () => {
  const dir = room();
  fs.writeFileSync(path.join(dir, 'README.md'), '# Hi');
  assert.equal(missingGuides(dir).length, 5);
  fs.writeFileSync(path.join(dir, 'README.md'), 'word '.repeat(200));
  assert.equal(missingGuides(dir).length, 4);
});

test('keys in the code are found, and examples are left alone', () => {
  const dir = room();
  const write = (name, text) => { fs.writeFileSync(path.join(dir, name), text); return name; };
  const files = [
    write('a.js', `const k = "AKIA${'ABCDEFGHIJKLMNOP'}";\nconst g = "ghp_${'a1B2'.repeat(9)}";\n`), write('b.env', `URL=postgres://app:${'Xk29sLq0'}@db.company.com/main\n`), write('k.pem', '-----BEGIN RSA PRIVATE KEY-----\n'),
    write('ok.js', 'const u = "postgres://user:password@localhost/db";\nconst v = `postgres://${user}:${pass}@${host}`;\nconst sk = "sk-short";\nconst local = "postgres://app:devdevdev@localhost:5432/x";\n'), write('bin', `\0AKIA${'ABCDEFGHIJKLMNOP'}`), 'gone.js',
  ];
  assert.deepEqual(findSecrets(dir, files).map((s) => `${s.file}:${s.line} ${s.kind}`), ['a.js:1 AWS key', 'a.js:2 GitHub token', 'b.env:1 password in an address', 'k.pem:1 private key']);
});

test('the answer of npm audit: only serious holes count, and strange answers do no harm', () => {
  const holes = readAudit({ vulnerabilities: { a: { name: 'a', severity: 'critical', via: [{ title: 'Runs code' }], fixAvailable: { name: 'a', version: '2.0.0' } }, b: { name: 'b', severity: 'low', via: [] }, c: { name: 'c', severity: 'high', via: ['a'], fixAvailable: false } } });
  assert.deepEqual(holes.map((h) => [h.name, h.title, h.fix]), [['a', 'Runs code', 'use a 2.0.0'], ['c', 'through another package', 'no repair exists yet, use another package']]);
  for (const x of [null, [], 'x', { error: 1 }, { vulnerabilities: null }, { vulnerabilities: { a: null } }]) assert.deepEqual(readAudit(x), []);
});

test('news: only safe addresses, the right form for each service, and it tries again', async () => {
  assert.equal(webhookProblem('') + webhookProblem('https://ntfy.sh/x'), '');
  for (const bad of ['http://x.com', 'x', 'https://a:b@x.com', 'file:///etc/passwd']) assert.ok(webhookProblem(bad), bad);
  const sent = [];
  let n = 0;
  const send = async (url, o) => { sent.push([url, o.headers['content-type'], o.body]); n += 1; return new Response(null, { status: n === 1 ? 503 : 200 }); };
  assert.equal(await tell('https://hooks.slack.com/x', 'Hi', { send, pauseMs: 1 }), '');
  assert.equal(sent.length, 2);
  assert.deepEqual(JSON.parse(sent[1][2]), { text: 'Hi', content: 'Hi' });
  await tell('https://ntfy.sh/x', 'Hi', { send });
  assert.equal(sent[2][2], 'Hi');
  assert.match(await tell('https://x.com', 'Hi', { send: async () => new Response(null, { status: 404 }), pauseMs: 1 }), /404/);
});

test('limits from the terminal have the same rules as in the office', () => {
  for (const bad of [{ every: '0.0001' }, { hours: '9999' }, { parallel: '1000' }, { budget: 'x' }, { webhook: 'http://x' }]) assert.throws(() => checkSettings(bad), { code: 'PC106' });
});

test('only addresses inside the product are photographed', () => {
  assert.deepEqual(['/', '/a/b?x=1', '', undefined].map(screenPath), ['/', '/a/b?x=1', '/', '/']);
  for (const bad of ['//evil.com', 'https://evil.com', '/../x', 'javascript:1', '/a b']) assert.equal(screenPath(bad), '');
});

test('the preview: a copy, stopped completely, and a clear message when it fails', async () => {
  const dir = room();
  fs.writeFileSync(path.join(dir, 's.mjs'), 'import http from "node:http"; import fs from "node:fs"; fs.writeFileSync("made", "x"); http.createServer((q, r) => r.end("ok " + q.url)).listen(process.env.PORT);');
  const p = await openProduct(dir, { command: 'node s.mjs', sandbox: false });
  assert.equal(await (await fetch(`${p.url}a`)).text(), 'ok /a');
  await p.stop();
  await assert.rejects(fetch(p.url));
  assert.ok(!fs.existsSync(path.join(dir, 'made')), 'the project was not touched');
  await assert.rejects(openProduct(dir, { command: 'echo no luck; exit 3', sandbox: false }), (e) => e.code === 'PC504' && /no luck/.test(e.message));
});

// A stand-in for the computer of the user: it answers the questions in order and writes down what happened.
const computer = (answers, more = {}) => {
  const did = [], said = [], programs = new Set(['git', 'bwrap', 'socat', 'claude']);
  const c = {
    did, said, programs, say: (t) => said.push(t), ask: async (q) => { const a = answers.shift(); if (a === undefined) throw new Error(`No answer for: ${q}`); return a; },
    run: async (cmd) => { did.push(cmd.join(' ')); if (cmd.includes('-y')) for (const p of ['bwrap', 'socat']) programs.add(p); if (cmd.includes('@openai/codex')) programs.add('codex'); return true; },
    has: (p) => programs.has(p), roomProblem: () => (programs.has('bwrap') ? null : 'Missing: bwrap'), throwaway: false, canApt: true, npmNeedsAdmin: () => false, isRoot: false,
    roomIsOff: () => false, setRoomOff: (off) => did.push(`room off: ${off}`), keyWorks: async () => true, askKey: async () => { did.push('key'); },
    saveCrew: (tool, model) => did.push(`crew ${tool}:${model}`), aiProblem: async () => '', tryModels: async () => { did.push('try'); return true; }, openOffice: async () => { did.push('office'); }, ...more,
  };
  return c;
};

test('setup: the short way asks almost nothing', async () => {
  const c = computer(['', '']);
  assert.equal(await runSetup(c), true);
  assert.deepEqual(c.did, ['room off: false', 'crew openrouter:', 'try', 'office']);
});

test('setup: missing programs are installed only after a yes', async () => {
  const c = computer(['yes', '9', 'x', '3', 'maybe', 'y', 'no', 'no']);
  c.programs.delete('bwrap');
  assert.equal(await runSetup(c), true);
  assert.deepEqual(c.did, ['sudo apt-get update', 'sudo apt-get install -y bubblewrap socat', 'room off: false', 'npm install -g @openai/codex', 'crew codex:', 'try']);
  const no = computer(['no']);
  no.programs.delete('bwrap');
  assert.equal(await runSetup(no), false);
  assert.deepEqual(no.did, []);
});

test('setup: npm gets sudo only when its folder belongs to the system', async () => {
  const c = computer(['3', 'yes', 'no', 'no'], { npmNeedsAdmin: () => true });
  assert.equal(await runSetup(c), true);
  assert.ok(c.did.includes('sudo npm install -g @openai/codex'), c.did.join('\n'));
  const root = computer(['3', 'yes', 'no', 'no'], { npmNeedsAdmin: () => true, isRoot: true });
  await runSetup(root);
  assert.ok(root.did.includes('npm install -g @openai/codex'));
});

test('setup: the locked room can be left out only on a throwaway computer, and only after a yes', async () => {
  const broken = { roomProblem: () => 'It cannot start' };
  const own = computer([], broken);
  assert.equal(await runSetup(own), false);
  assert.deepEqual(own.did, []);
  const refused = computer(['no'], { ...broken, throwaway: true });
  assert.equal(await runSetup(refused), false);
  assert.deepEqual(refused.did, []);
  const agreed = computer(['', 'y', 'yes', '1', 'no'], { ...broken, throwaway: true });
  assert.equal(await runSetup(agreed), true);
  assert.equal(agreed.did[0], 'room off: true');
});

test('setup: a wrong key can be tried three times, and a failed test stops it', async () => {
  let n = 0;
  const c = computer(['1'], { keyWorks: async () => false, askKey: async () => { n += 1; throw new Error('wrong key'); } });
  assert.equal(await runSetup(c), false);
  assert.equal(n, 3);
  assert.ok(!c.did.some((d) => d.startsWith('crew')), 'nothing was saved');
  const weak = computer(['1'], { tryModels: async () => false });
  assert.equal(await runSetup(weak), false);
  assert.ok(!weak.did.includes('office'));
});
