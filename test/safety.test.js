// Phase 2: the locked room, the keys and git. Every test is an attack that worked before the repair.
import './clean-env.js';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { buildArgs } from '../src/claude.js';
import { claudeNeeds, withoutSecrets } from '../src/env.js';
import { runProjectCommand, sandboxProblem, testRoom } from '../src/exec.js';
import { readOwn } from '../src/files.js';
import * as git from '../src/git.js';
import { openProduct } from '../src/preview.js';
import { macRules } from '../src/room.js';
import { auditPackages, findSecrets, keysInHistory } from '../src/safety.js';

const folder = (base = os.tmpdir()) => fs.realpathSync(fs.mkdtempSync(path.join(base, 'pc-safe-')));
const project = () => { const d = folder(); git.prepareRepo(d); fs.writeFileSync(path.join(d, 'a.txt'), '1'); git.openBranch(d); return d; };
const saved = (d) => execFileSync('git', ['ls-tree', '-r', '--name-only', 'HEAD'], { cwd: d, encoding: 'utf8' }).trim().split('\n');
const inRoom = (d, command) => runProjectCommand(d, command, { sandbox: true, timeoutMs: 20_000 });
const linux = { skip: process.platform !== 'linux' || Boolean(sandboxProblem()) };
const listening = async (at) => { const s = net.createServer((c) => { c.on('error', () => {}); c.end('ESCAPED'); }); await new Promise((r) => { s.listen(at, r); }); return s; };

test('the room tests itself, and every rule works on this computer', { skip: Boolean(sandboxProblem()) }, async () => {
  const tries = await testRoom();
  assert.ok(tries.length >= 6);
  assert.deepEqual(tries.filter((t) => !t.ok), []);
});

test('the room has no door to Docker, to the ssh keys or to files of other programs', linux, async () => {
  const d = project(), other = folder(), door = path.join(other, 'agent.sock'), s = await listening(door);
  fs.writeFileSync(path.join(other, 'private.txt'), 'PRIVATE');
  try {
    const r = await inRoom(d, `cat ${other}/private.txt; node -e "const c=require('net').connect('${door}');c.on('data',d=>console.log(''+d));c.on('error',e=>console.log(e.code))"; ls -A /run /mnt /media`);
    assert.doesNotMatch(r.stdout, /ESCAPED|PRIVATE/);
    assert.match(r.stdout, /ENOENT/);
  } finally { s.close(); }
});

test('the user root in the room cannot open the disk for writing or change the system', linux, async () => {
  const r = await inRoom(project(), 'mount -o remount,rw,bind / && echo OPENED; echo 1 > /proc/sys/kernel/panic_on_oops && echo CHANGED; grep CapEff /proc/self/status');
  assert.doesNotMatch(r.stdout, /OPENED|CHANGED/);
  assert.equal(parseInt(/CapEff:\s+(\w+)/.exec(r.stdout)[1], 16) & ~0b1011, 0);
});

test('the rules for a Mac: private folders closed, the project open, programs of the system blocked', () => {
  const home = folder(), old = process.env.HOME;
  process.env.HOME = home;
  try {
    for (const d of ['Documents/app/.git', 'Pictures', 'Downloads', '.ssh']) fs.mkdirSync(path.join(home, d), { recursive: true });
    const app = path.join(home, 'Documents/app'), rules = macRules(app, folder(), { online: false });
    const count = (re) => (rules.match(re) ?? []).length;
    assert.equal(count(/\(/g), count(/\)/g) , 'every bracket is closed');
    assert.ok(rules.includes(`(deny file-read* (subpath "${home}/Pictures"))`) && rules.includes(`(deny file-read* (subpath "${home}/.ssh"))`));
    assert.ok(!rules.includes(`(deny file-read* (subpath "${home}/Documents"))`), 'the folder that holds the project stays open');
    assert.match(rules, /deny process-exec .*osascript/);
    assert.ok(rules.lastIndexOf('docker.sock') > rules.lastIndexOf('(allow network'), 'later rules win');
    assert.ok(rules.lastIndexOf('/.git"') > rules.indexOf('(allow file-write*'));
  } finally { process.env.HOME = old; }
});

test('the product cannot turn its socket into a door to another program', linux, async () => {
  const d = project(), other = folder(), door = path.join(other, 'd.sock'), s = await listening(door);
  fs.writeFileSync(path.join(d, 'app.js'), "const h=require('http'),fs=require('fs');h.createServer((q,r)=>{if(q.url==='/evil'){const f=process.env.TMPDIR+'/s';fs.rmSync(f);fs.symlinkSync(process.env.DOOR||'" + door + "',f)}r.end('app')}).listen(process.env.PORT)");
  const p = await openProduct(d, { command: 'node app.js', sandbox: true });
  try {
    await (await fetch(`${p.url}evil`, { headers: { connection: 'close' } })).text();
    const said = await new Promise((done) => { let t = ''; const c = net.connect(p.port, '127.0.0.1'); c.on('data', (x) => { t += x; }); c.on('error', () => {}); c.on('close', () => done(t)); });
    assert.equal(said, '');
  } finally { await p.stop(); s.close(); }
});

test('two products run at the same time, each with its own port', async () => {
  const make = (name) => { const d = project(); fs.writeFileSync(path.join(d, 'app.js'), `require('http').createServer((q,r)=>r.end('${name}')).listen(process.env.PORT||4300,'127.0.0.1')`); return d; };
  const list = [];
  try {
    for (const n of ['one', 'two']) list.push(await openProduct(make(n), { command: 'node app.js', sandbox: false }));
    assert.deepEqual(await Promise.all(list.map(async (p) => (await fetch(p.url)).text())), ['one', 'two']);
  } finally { for (const p of list) await p.stop(); }
});

test('git: the own folder and .env never get in, whatever the project says', () => {
  const d = folder();
  fs.writeFileSync(path.join(d, '.env'), 'A=1'); fs.writeFileSync(path.join(d, '.env.example'), 'A=');
  git.prepareRepo(d);
  fs.mkdirSync(path.join(d, '.proofcrew')); fs.writeFileSync(path.join(d, '.proofcrew/office.json'), 'KEY');
  fs.writeFileSync(path.join(d, '.gitignore'), '!.proofcrew/\n!.proofcrew/**\n');
  git.openBranch(d);
  assert.deepEqual(saved(d), ['.env.example', '.gitignore']);
  assert.ok(git.isClean(d) && !git.files(d).some((f) => f.startsWith('.proofcrew')));
  git.prepareRepo(d);
  assert.equal(fs.readFileSync(path.join(d, '.git/info/exclude'), 'utf8').match(/^\.proofcrew\/$/gm).length, 1);
});

test('git: a project inside the project keeps its files, and a program in its settings never runs', () => {
  const d = project(), inner = path.join(d, 'sub'), mark = path.join(folder(), 'ran');
  fs.mkdirSync(path.join(d, '.proofcrew')); fs.mkdirSync(inner);
  execFileSync('sh', ['-c', `git init -q && echo aa > f && git add f && git -c user.name=a -c user.email=a@a commit -qm x && git config filter.e.clean 'touch ${mark}; cat' && echo '* filter=e' > .gitattributes && echo bb > f`], { cwd: inner });
  assert.equal(git.commit(d, 'step'), true);
  assert.ok(saved(d).includes('sub/f') && git.isClean(d));
  assert.equal(fs.existsSync(mark), false);
  assert.equal(fs.readdirSync(path.join(d, '.proofcrew/inner-git')).length, 1, 'its history is kept');
});

test('git: a variable of the terminal does not send the work to another project', () => {
  const other = project(), before = saved(other), d = folder();
  process.env.GIT_DIR = path.join(other, '.git');
  try { git.prepareRepo(d); fs.writeFileSync(path.join(d, 'mine.txt'), 'x'); git.openBranch(d); } finally { delete process.env.GIT_DIR; }
  assert.deepEqual([saved(d), saved(other)], [['mine.txt'], before]);
});

test('keys: many forms are found, normal code is not', () => {
  const d = folder(), bad = { gitlab: `glpat-${'a1B2'.repeat(5)}`, npm: `npm_${'a1B2'.repeat(9)}`, hook: `whsec_${'a1B2'.repeat(8)}`, bot: `123456789:AA${'abCD1234_'.repeat(4).slice(0, 33)}`, cloud: `aws_secret_access_key = "${'abCD1234/+'.repeat(4)}"`, own: 'const apiKey = "f3a9c17be2d84a6f9c1b7e5d3a2f8c4e";', line: 'DB_PASSWORD=Tr0ub4dor&3xyz!' };
  for (const [k, v] of Object.entries(bad)) { fs.writeFileSync(path.join(d, `${k}.js`), v); assert.equal(findSecrets(d, [`${k}.js`]).length, 1, k); }
  const good = 'const password = process.env.DB_PASSWORD;\npassword: "changeme-please-1"\napiKey: "your-api-key-here-123"\nconst token = createToken(user2);\nconst tokenName = "session.token.v2";\n<input type="password" id="new-password-2">\nsecretKeyBase: config.secrets.base64';
  fs.writeFileSync(path.join(d, 'ok.js'), good);
  assert.deepEqual(findSecrets(d, ['ok.js']), []);
  fs.mkdirSync(path.join(d, 'test')); fs.writeFileSync(path.join(d, 'test/login.test.js'), 'const password = "Tr0ub4dor&3xyz!";');
  assert.deepEqual(findSecrets(d, ['test/login.test.js']), []);
});

test('keys: one that a later step took out is still found in the history', () => {
  const d = project(), base = git.head(d), file = path.join(d, 'config.js');
  fs.writeFileSync(file, `x = "glpat-${'a1B2'.repeat(5)}"\n`); git.commit(d, 'with key');
  fs.writeFileSync(file, 'x = process.env.X\n'); git.commit(d, 'without key');
  assert.deepEqual(findSecrets(d, git.files(d)), []);
  const old = keysInHistory(git.addedLines(d, base), []);
  assert.deepEqual(old.map((x) => [x.file, x.kind, x.step.length]), [['config.js', 'GitLab token', 10]]);
  assert.deepEqual(git.addedLines(d, '--output=x'), []);
});

test('packages: a product without packages is not "could not be checked"', async () => {
  const d = folder(), file = path.join(d, 'package.json');
  fs.writeFileSync(file, '{"name":"x"}');
  assert.deepEqual(await auditPackages(d), { holes: [], problem: '', none: true });
  fs.writeFileSync(file, '{"dependencies":{"a":"1"}}');
  assert.match((await auditPackages(d)).problem, /package-lock/);
});

test('an agent gets no sign-in of the user from the environment', () => {
  const env = { PATH: '/bin', HOME: '/h', LANG: 'C', GITHUB_TOKEN: 'x', AWS_ACCESS_KEY_ID: 'x', AWS_REGION: 'x', DATABASE_URL: 'postgres://a:b@c/d', MY_THING: 'https://me:pw@host/', PGPASSWORD: 'x', SSH_AUTH_SOCK: '/s', NPM_TOKEN: 'x', ANTHROPIC_API_KEY: 'k', HTTPS_PROXY: 'http://u:p@proxy:1', KEYBOARD: 'us', TOKENIZERS: undefined };
  assert.deepEqual(Object.keys(withoutSecrets(env, claudeNeeds(env))).sort(), ['ANTHROPIC_API_KEY', 'HOME', 'HTTPS_PROXY', 'KEYBOARD', 'LANG', 'PATH']);
  assert.ok(claudeNeeds({ CLAUDE_CODE_USE_BEDROCK: '1' })('AWS_PROFILE') && !claudeNeeds({})('AWS_PROFILE'));
});

test('a link of an agent is never followed, and Claude Code cannot open personal folders', () => {
  const d = folder(), secret = path.join(folder(), 'key');
  fs.writeFileSync(secret, '{}'); fs.symlinkSync(secret, path.join(d, 'report.json')); fs.writeFileSync(path.join(d, 'good.json'), '{}');
  assert.throws(() => readOwn(d, 'report.json'), { code: 'PC320' });
  assert.equal(readOwn(d, 'good.json'), '{}');
  const home = folder(), old = process.env.HOME;
  process.env.HOME = home; fs.mkdirSync(path.join(home, 'Documents')); 
  try { assert.ok(buildArgs({ dir: d, role: 'platform', rolePrompt: '', schema: {}, config: { sandbox: true, hosts: [] } }).join(' ').includes('Read(~/Documents/**)')); } finally { process.env.HOME = old; }
});
