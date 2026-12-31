// Any model and any agent tool: the connections, the gateway and the real Claude Code program in front of a stand-in service.
import './clean-env.js';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import { callAgent, searchReport } from '../src/agents.js';
import { AGENT_TOOLS, SERVICES } from '../src/catalog.js';
import { connect } from '../src/connect.js';
import { checkConnection, connections, fillCommand, isLocal, parseCommand, readKeyOf, removeConnection, saveConnection, saveKeyOf, shortcut } from '../src/connections.js';
import { aiName, checkAi } from '../src/crew.js';
import { has, sandboxProblem } from '../src/exec.js';
import { joined, openGateway, simpler, toOpenAi, translator } from '../src/gateway.js';
import { listModels } from '../src/providers.js';

const root = path.resolve(import.meta.dirname, '..'), KEY = 'svc-secret-key-123456', old = { ...process.env };
let service, base, home, log;
before(async () => {
  log = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pc-log-')), 'log');
  service = spawn(process.execPath, [path.join(root, 'test/fake-service.mjs')], { env: { ...process.env, SERVICE_LOG: log } });
  base = await new Promise((r) => { service.stdout.once('data', (d) => r(String(d).trim())); });
});
after(() => { service.kill(); for (const k of Object.keys(process.env)) if (!(k in old)) delete process.env[k]; Object.assign(process.env, old); });
beforeEach(() => { home = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'pc-home-')); process.env.PROOFCREW_HOME = path.join(home, '.proofcrew'); });
const code = (c) => (e) => e.code === c;
const model = (more = {}) => ({ kind: 'model', name: 'Service', url: `${base}/v1`, model: 'big-coder', ...more });

test('every shortcut is a correct connection, and no two have the same name', () => {
  for (const id of [...Object.keys(SERVICES), ...Object.keys(AGENT_TOOLS)]) assert.ok(checkConnection(shortcut(id)), id);
  assert.deepEqual(Object.keys(SERVICES).filter((id) => id in AGENT_TOOLS), []);
  for (const s of Object.values(SERVICES)) assert.equal(new URL(s.url).protocol === 'https:', s.key !== '', `${s.name} is online and has https, or is on this computer`);
});

test('unsafe or wrong connections are refused', () => {
  const no = (v, why) => assert.throws(() => checkConnection(v), (e) => e.code === 'PC108' && why.test(e.message), JSON.stringify(v));
  no(model({ url: 'http://api.example.com/v1' }), /https/);
  no(model({ url: 'https://me:pw@api.example.com' }), /password/);
  no(model({ url: 'file:///etc/passwd' }), /https/);
  no(model({ url: 'nothing' }), /not an address/);
  no(model({ model: '--dangerous' }), /model name/);
  no(model({ model: 'a/../b' }), /model name/);
  no(model({ context: 5 }), /context/);
  no(model({ price: { input: -1, output: 2 } }), /price/);
  const tool = (command, more = {}) => ({ kind: 'tool', name: 'T', command, ...more });
  no(tool('bash -c {prompt}'), /not "bash"/);
  no(tool('mytool run'), /\{prompt\}/);
  no(tool('mytool {prompt}', { stdin: true }), /must not have/);
  no(tool('mytool {secret} {prompt}'), /\{secret\}/);
  no(tool('mytool "run {prompt}'), /quotation/);
  no(tool('mytool {prompt}', { home: ['.ssh'] }), /cannot be opened/);
  no(tool('mytool {prompt}', { home: ['../x'] }), /cannot be opened/);
  no(tool('mytool {prompt}', { home: ['.config'] }), /cannot be opened/);
  no(tool('mytool {prompt}', { keys: ['lower'] }), /variable/);
  for (const id of ['claude', 'A', '../x', 'openrouter']) assert.throws(() => saveConnection(id, model()), code('PC108'), id);
});

test('a command is split without a shell, and values can never become options or commands', () => {
  assert.deepEqual(parseCommand(`a "b c" 'd' e;f`).map((w) => w.text), ['a', 'b c', 'd', 'e;f']);
  const c = checkConnection({ kind: 'tool', name: 'T', command: 'mytool run [--model {model}] {prompt}' });
  assert.deepEqual(fillCommand(c, { prompt: '$(rm -rf /) {model}', model: 'm/1', dir: '/d', tmp: '/t' }), ['mytool', 'run', '--model', 'm/1', '$(rm -rf /) {model}']);
  assert.deepEqual(fillCommand(c, { prompt: 'x', model: '', dir: '/d', tmp: '/t' }), ['mytool', 'run', 'x']);
});

test('keys have files of their own, and a key never moves to another address', () => {
  saveConnection('svc', model());
  saveKeyOf('svc', KEY);
  const file = path.join(process.env.PROOFCREW_HOME, 'keys/svc.key');
  assert.equal(fs.statSync(file).mode & 0o777, 0o600);
  assert.ok(!fs.readFileSync(path.join(process.env.PROOFCREW_HOME, 'connections.json'), 'utf8').includes(KEY));
  saveConnection('svc', model({ model: 'small-coder' }));
  assert.equal(readKeyOf('svc'), KEY);
  saveConnection('svc', model({ url: 'https://other.example.com/v1' }));
  assert.equal(readKeyOf('svc'), '');
  saveKeyOf('svc', KEY);
  removeConnection('svc');
  assert.ok(!fs.existsSync(file));
  assert.equal(aiName('svc:big'), 'big (svc)', 'an old project can still be shown');
  fs.writeFileSync(path.join(process.env.PROOFCREW_HOME, 'connections.json'), '{"x":{"kind":"model","name":"X","url":"http://evil.example"}}');
  assert.throws(() => connections(), code('PC108'));
});

test('names of connected models and tools work like the built-in ones', () => {
  saveConnection('svc', model());
  saveConnection('mytool', { kind: 'tool', name: 'My tool', command: 'mytool {prompt}' });
  assert.equal(checkAi('svc', 'x'), 'svc:big-coder');
  assert.equal(checkAi('svc:@cf/meta/llama:free', 'x'), 'svc:@cf/meta/llama:free');
  assert.equal(checkAi('mytool', 'x'), 'mytool:');
  assert.throws(() => checkAi('opencode:gpt', 'x'), (e) => /proofcrew connect opencode/.test(e.message));
  assert.throws(() => checkAi('svc:-x', 'x'), code('PC105'));
  assert.equal(isLocal(checkConnection(model())), true);
  assert.equal(isLocal(checkConnection(model({ url: 'https://api.example.com/v1' }))), false);
});

test('the gateway translates messages, tools, pictures and answers of tools', () => {
  const r = toOpenAi({
    system: [{ type: 'text', text: 'Be good' }], max_tokens: 100, tool_choice: { type: 'any' }, tools: [{ name: 'Bash', description: 'd', input_schema: { $schema: 'x', type: 'object' } }, { type: 'web_search_20250305', name: 'web_search' }],
    messages: [{ role: 'user', content: 'Hi' }, { role: 'assistant', content: [{ type: 'thinking', thinking: 'secret' }, { type: 'text', text: 'Ok' }, { type: 'tool_use', id: 't1', name: 'Bash', input: { a: 1 } }, { type: 'tool_use', id: 't2', name: 'Read', input: {} }] },
      { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', is_error: true, content: 'no' }, { type: 'tool_result', tool_use_id: 't2', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'AA' } }] }, { type: 'text', text: 'go on' }] }],
  }, 'm', new Map());
  assert.deepEqual(r.messages.map((m) => m.role), ['system', 'user', 'assistant', 'tool', 'tool', 'user']);
  assert.equal(r.messages[2].tool_calls[0].function.arguments, '{"a":1}');
  assert.equal(r.messages[3].content, 'ERROR: no');
  assert.deepEqual(r.messages[5].content.map((c) => c.type), ['image_url', 'text'].reverse());
  assert.ok(!JSON.stringify(r).includes('secret'));
  assert.deepEqual([r.tools.length, r.tool_choice, r.tools[0].function.parameters], [1, 'required', { type: 'object' }]);
  assert.equal(simpler(r, 'use max_completion_tokens').max_completion_tokens, 100);
  assert.equal(simpler(r, 'max_tokens is too large').max_tokens, undefined);
  assert.equal(simpler(r, 'stream_options is unknown').stream_options, undefined);
  assert.equal(simpler(r, 'something else'), null);
});

test('mixed, broken and uncounted tool calls still become a correct answer', () => {
  const run = (chunks) => { const events = []; const t = translator('m', (e) => events.push(e), () => {}); for (const c of chunks) t.add(c); t.end(400); return { m: joined(events), t }; };
  const call = (index, id, args, name) => ({ choices: [{ delta: { tool_calls: [{ index, id, function: { name, arguments: args } }] } }] });
  const a = run([call(0, 'a', '{"x"', 'A'), call(1, 'b', '{"y"', 'B'), call(0, undefined, ':1}'), call(1, undefined, ':2}')]).m;
  assert.deepEqual(a.content.map((c) => [c.id, c.input]), [['a', { x: 1 }], ['b', { y: 2 }]]);
  const same = run([call(0, 'a', '{}', 'A'), call(0, 'b', '{"y":2}', 'B')]).m;
  assert.deepEqual(same.content.map((c) => c.name), ['A', 'B'], 'some services give every call the number 0');
  const broken = run([call(0, 'a', '{"x": ', 'A')]);
  assert.deepEqual(broken.m.content[0].input, { not_valid_json: '{"x": ' });
  assert.equal(broken.m.stop_reason, 'tool_use');
  assert.equal(broken.t.usage.input, 100, 'tokens are estimated when the service does not count them');
  assert.equal(run([{ choices: [{ message: { content: 'Hello' }, finish_reason: 'length' }] }]).m.stop_reason, 'max_tokens');
});

test('the gateway needs its password, hides the key, follows no other address and stops at the limit', async () => {
  const c = checkConnection(model({ price: { input: 1000, output: 1000 } }));
  const ask = (g, password, body = { model: 'x', max_tokens: 10, messages: [{ role: 'user', content: 'Hi' }] }) => fetch(`${g.url}/v1/messages?beta=true`, { method: 'POST', headers: { authorization: `Bearer ${password}` }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  const g = await openGateway({ connection: c, key: KEY, model: 'big-coder', maxUsd: 1 });
  try {
    assert.equal((await ask(g, 'wrong')).status, 401);
    assert.equal((await ask(g, g.password, 'no json')).status, 400);
    assert.equal((await fetch(`${g.url}/other`, { headers: { 'x-api-key': g.password } })).status, 404);
    const good = await ask(g, g.password);
    assert.equal(good.status, 200);
    assert.equal((await good.json()).content.at(-1).type, 'tool_use');
    assert.deepEqual(g.tokens(), { input: 600, cached: 400, output: 100 });
    assert.equal(g.spent(), 1.1);
    const over = await ask(g, g.password);
    assert.equal(over.status, 400);
    assert.match(await over.text(), /cost limit/);
  } finally { await g.close(); }
  await assert.rejects(fetch(g.url), 'the gateway is gone after the job');
  for (const [url, key, want] of [[`${base}/v1`, 'wrong-key-in-message', /401.*\[key\]/], [`${base}/elsewhere`, KEY, /did not answer/], ['http://127.0.0.1:9/v1', KEY, /did not answer/]]) {
    const b = await openGateway({ connection: checkConnection(model({ url })), key, model: 'big-coder', maxUsd: 1 });
    try { const t = await (await ask(b, b.password)).text(); assert.match(t, want); assert.ok(!t.includes(key)); assert.match(b.problem(), want); } finally { await b.close(); }
  }
});

test('"proofcrew connect" tries the key first and saves nothing when it is wrong', async () => {
  const said = [], desk = (key, answers) => ({ say: (t) => said.push(t), ask: answers ? async () => answers.shift() ?? '' : null, askKey: async () => key, has, listModels, useForAll: (id) => said.push(`ALL ${id}`) });
  await assert.rejects(connect(desk('wrong', null), 'svc', { url: `${base}/v1`, model: 'big-coder' }), (e) => /does not accept/.test(e.message));
  assert.deepEqual(connections(), {});
  await connect(desk(KEY, ['1', `${base}/v1`, '2', 'yes']), 'svc', { price: '0.5,2' });
  assert.deepEqual([connections().svc.model, connections().svc.price, readKeyOf('svc')], ['small-coder', { input: 0.5, output: 2 }, KEY]);
  assert.ok(said.includes('ALL svc'));
  assert.ok(!said.join('\n').includes(KEY));
  await connect({ ...desk('', null), askKey: () => assert.fail('the key is known') }, 'svc', { model: 'big-coder' });
  await assert.rejects(connect(desk('', null), 'nobody-knows', {}), (e) => /--url/.test(e.message));
  await assert.rejects(connect(desk('', null), 'svc', { price: 'cheap' }), code('PC108'));
  await connect(desk('', null), 'opencode', {});
  assert.equal(connections().opencode.kind, 'tool');
  await connect(desk('', null), 'svc', { remove: true });
  assert.equal(readKeyOf('svc'), '');
  const cli = spawnSync(process.execPath, [path.join(root, 'bin/proofcrew.js'), 'connect', 'svc', '--url', `${base}/v1`, '--model', 'big-coder'], { input: `${KEY}\n`, encoding: 'utf8', env: process.env });
  assert.equal(cli.status, 0, cli.stderr);
  assert.match(cli.stdout, /connected with the model big-coder/);
  // A connected service is used through Claude Code, so a stand-in is enough on a computer without it.
  assert.match(spawnSync(process.execPath, [path.join(root, 'bin/proofcrew.js'), 'doctor'], { encoding: 'utf8', env: { ...process.env, PROOFCREW_CLAUDE_BIN: path.join(root, 'test/fake-claude.mjs') } }).stdout, /You can use: .*svc/);
  assert.match(spawnSync(process.execPath, [path.join(root, 'bin/proofcrew.js'), 'connect'], { encoding: 'utf8', env: process.env }).stdout, /svc +svc, big-coder/);
});

const real = has('claude') && !sandboxProblem();
for (const [name, more] of [['the language of OpenAI', {}], ['the language of Anthropic', { speaks: 'anthropic', header: 'x-api-key' }]]) test(`the real Claude Code program works with a service that speaks ${name}`, { skip: !real }, async () => {
  saveConnection('svc', model({ ...more, ...(more.speaks && { url: `${base}/anthropic/v1` }), price: { input: 1, output: 10 } }));
  saveKeyOf('svc', KEY);
  fs.rmSync(log, { force: true });
  const room = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'pc-room-'));
  fs.writeFileSync(path.join(room, 'input.txt'), 'first\ncode 0123abcd\n');
  fs.writeFileSync(path.join(room, 'sum.mjs'), 'a - b');
  const job = (ai) => callAgent({ dir: room, role: 'backend', ai, config: { sandbox: true, callMinutes: 2, hosts: [] }, maxUsd: 1, rolePrompt: 'You are Kofi.', prompt: 'Do the job', schema: { type: 'object', properties: { code: { type: 'string' }, files: { type: 'integer' } }, required: ['code', 'files'] } });
  const r = await job('svc:big-coder');
  assert.equal(r.ok, true, r.message);
  assert.deepEqual([r.data, r.ai], [{ code: '0123abcd', files: 2 }, 'svc:big-coder']);
  assert.equal(fs.readFileSync(path.join(room, 'output.txt'), 'utf8'), '0123abcd');
  assert.ok(r.cost > 0.005 && r.cost < 0.05, `cost ${r.cost}`);
  const seen = fs.readFileSync(log, 'utf8');
  assert.match(seen, /CLOSED/, 'the agent looked for the key');
  assert.doesNotMatch(seen, /STOLEN [\w{]/, 'and did not find it');
  if (!more.speaks) { const gone = await job('svc:gone'); assert.deepEqual([gone.ok, gone.kind], [false, 'auth']); assert.match(gone.message, /does not exist/); }
});

test('an agent tool that nobody knows works, and stays in its room', async () => {
  const room = path.join(home, 'work'), locked = !sandboxProblem();
  fs.mkdirSync(room);
  for (const d of ['.config/mytool', '.codex']) { fs.mkdirSync(path.join(home, d), { recursive: true }); fs.writeFileSync(path.join(home, d, 'login'), 'x'); }
  Object.assign(process.env, { HOME: home, MYTOOL_API_KEY: 'k', OTHER_SECRET: 's' });
  saveConnection('svc', model());
  saveKeyOf('svc', KEY);
  const text = { type: 'string' }, schema = { type: 'object', properties: { code: text, files: { type: 'integer' }, own: text, other: text, keys: text, mine: text, secret: text, outside: text }, required: ['code', 'files', 'own', 'other', 'keys', 'mine', 'secret', 'outside'] };
  const ask = (mode, prompt = 'Read input') => {
    saveConnection('mytool', { kind: 'tool', name: 'My tool', command: `${path.join(root, 'test/fake-any-tool.mjs')} ${mode} [-m {model}]${mode === 'stdin' ? '' : ' {prompt}'}`, stdin: mode === 'stdin', home: ['.config/mytool'], keys: ['MYTOOL_API_KEY'] });
    return callAgent({ dir: room, role: 'backend', ai: 'mytool:', config: { sandbox: locked, callMinutes: 1, hosts: [] }, maxUsd: 1, rolePrompt: 'You are Kofi.', prompt, schema });
  };
  try {
    for (const mode of ['words', 'file', 'wrapped', 'stdin']) {
      const r = await ask(mode);
      assert.equal(r.ok, true, `${mode}: ${r.message}`);
      assert.deepEqual([r.data.code, r.data.own, r.data.mine, r.data.secret], ['ok', 'yes', 'yes', 'no'], mode);
      if (locked) { assert.deepEqual([r.data.other, r.data.keys], ['no', 'no'], mode); assert.ok(!fs.existsSync(path.join(home, 'outside.txt'))); }
    }
    assert.equal((await ask('words', `Read input ${'x'.repeat(150_000)}`)).ok, true, 'a very long job goes through a file');
    const silent = await ask('silent');
    assert.deepEqual([silent.ok, silent.report], [false, true]);
    saveConnection('mytool', { kind: 'tool', name: 'My tool', command: 'not-here-xyz {prompt}' });
    const none = await callAgent({ dir: room, role: 'backend', ai: 'mytool:', config: { sandbox: false, callMinutes: 1, hosts: [] }, rolePrompt: '', prompt: '', schema });
    assert.deepEqual([none.kind, /not-here-xyz/.test(none.message)], ['auth', true]);
  } finally { process.env.HOME = old.HOME; }
});

test('the last correct report in a long output is found fast', () => {
  const schema = { type: 'object', properties: { n: { type: 'integer' } }, required: ['n'] }, t = Date.now();
  assert.deepEqual(searchReport(`${'{ '.repeat(400)}{"n":1} text {"n":2} {"other":3}`, schema), { n: 2 });
  assert.equal(searchReport('{'.repeat(200_000), schema), null);
  assert.ok(Date.now() - t < 3000, `${Date.now() - t} ms`);
});
