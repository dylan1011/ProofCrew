// "proofcrew update" with a real npm in a folder of its own, and a website on this computer that also lies.
import './clean-env.js';
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { beforeEach, test } from 'node:test';
import { checkLatest, isNewer, newerKnown, switchLook } from '../src/update.js';

const root = path.resolve(import.meta.dirname, '..');
const folder = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'pc-up-')));
beforeEach(() => { process.env.PROOFCREW_HOME = path.join(folder(), 'home'); });
const good = { version: '9.0.0', file: 'proofcrew-9.0.0.tgz', sha256: 'a'.repeat(64), size: 10, notes: ['New'] };

test('numbers of versions, and an answer of the website that cannot be true', () => {
  assert.deepEqual([isNewer('0.10.0', '0.9.9'), isNewer('1.0.0', '1.0.0'), isNewer('0.9.0', '0.10.0'), isNewer('x', '0.1.0'), isNewer('1.0.0-beta', '0.1.0')], [true, false, false, false, false]);
  for (const bad of [null, [], {}, { ...good, file: '../../x.tgz' }, { ...good, file: 'proofcrew-8.0.0.tgz' }, { ...good, sha256: 'x' }, { ...good, size: 1e12 }, { ...good, version: '9.0.0;rm' }]) assert.throws(() => checkLatest(bad), { code: 'PC206' });
  assert.deepEqual(checkLatest({ ...good, notes: ['a\u001b[2Jb', 5] }).notes, ['a [2Jb']);
});

/** A package with another number. "broken": it does not start. */
function pack(version, broken = false) {
  const d = folder(), p = path.join(d, 'p');
  for (const f of ['bin', 'src', 'skill', 'LICENSE', 'README.md']) fs.cpSync(path.join(root, f), path.join(p, f), { recursive: true });
  fs.writeFileSync(path.join(p, 'package.json'), JSON.stringify({ ...JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')), version }));
  if (broken) fs.writeFileSync(path.join(p, 'bin/proofcrew.js'), '#!/usr/bin/env node\nprocess.exit(1)\n');
  return fs.readFileSync(path.join(d, execFileSync('npm', ['pack', '--silent', '--pack-destination', d, p], { encoding: 'utf8', cwd: d }).trim()));
}

test('the command installs a new version, refuses a wrong file, and brings the old one back', { timeout: 240_000 }, async () => {
  const prefix = folder(), first = path.join(folder(), 'a.tgz');
  fs.writeFileSync(first, pack('1.0.0'));
  const env = { ...process.env, npm_config_prefix: prefix, npm_config_update_notifier: 'false' };
  execFileSync('npm', ['install', '-g', '--ignore-scripts', '--no-audit', '--no-fund', first], { env, cwd: prefix });
  const bin = path.join(prefix, 'bin/proofcrew'), version = () => spawnSync(bin, ['--version'], { encoding: 'utf8', env }).stdout.trim();
  let offer = { ...good }, data = Buffer.from('x');
  const seen = [];
  const server = http.createServer((q, r) => { seen.push(q.url); if (q.url === '/download/latest.json') r.end(JSON.stringify(offer)); else if (q.url === `/download/${offer.file}`) r.end(data); else { r.statusCode = 404; r.end(); } });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  const site = `http://127.0.0.1:${server.address().port}`;
  // Not spawnSync, because the website lives in this process.
  const go = (...a) => new Promise((done) => { const c = spawn(bin, ['update', ...a], { env: { ...env, PROOFCREW_SITE: site } }); let out = ''; c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; }); c.stdin.end(); c.on('close', (code) => done({ code, out })); });
  const put = (v, bytes, more = {}) => { data = bytes; offer = { version: v, file: `proofcrew-${v}.tgz`, sha256: crypto.createHash('sha256').update(bytes).digest('hex'), size: bytes.length, notes: ['Something new'], ...more }; };
  try {
    put('1.0.0', data);
    assert.match((await go()).out, /You have the newest version, 1\.0\.0/);
    const two = pack('2.0.0');
    put('2.0.0', two);
    const asks = await go();
    assert.ok(asks.code !== 0 && /Something new/.test(asks.out) && /--yes/.test(asks.out), asks.out);
    put('2.0.0', two, { sha256: 'b'.repeat(64) });
    assert.match((await go('--yes')).out, /PC206/);
    put('3.0.0', two);
    assert.match((await go('--yes')).out, /PC206/, 'the number inside of the file counts too');
    put('4.0.0', pack('4.0.0', true));
    assert.match((await go('--yes')).out, /The old version is back/);
    assert.equal(version(), '1.0.0');
    put('2.0.0', two);
    const done = await go('--yes');
    assert.deepEqual([done.code, version()], [0, '2.0.0'], done.out);
  } finally { server.close(); server.closeAllConnections(); }
  const gone = await go('--yes');
  assert.match(gone.out, /PC205/);
  assert.ok(seen.every((u) => /^\/download\/(latest\.json|proofcrew-[\d.]+\.tgz)$/.test(u)), 'nothing about the user is sent');
});

test('the office looks one time a day, and not at all when it is switched off', async () => {
  let asked = 0;
  const server = http.createServer((_, r) => { asked += 1; r.end(JSON.stringify(good)); });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  const site = `http://127.0.0.1:${server.address().port}`, day = 24 * 3600_000;
  let now = Date.now();
  const look = () => newerKnown('1.0.0', site, () => now), settle = () => new Promise((r) => { setTimeout(r, 300); });
  try {
    assert.equal(look(), ''); look(); await settle();
    assert.deepEqual([look(), asked], ['9.0.0', 1]);
    now += day + 1000; look(); await settle();
    assert.equal(asked, 2);
    switchLook(false); now += 2 * day;
    assert.deepEqual([look(), asked, newerKnown('1.0.0', '')], ['', 2, '']);
  } finally { server.close(); server.closeAllConnections(); }
});
