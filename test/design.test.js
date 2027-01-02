// The design kit and the check that agents run themselves. Every mistake is planted, and correct code must stay quiet.
import './clean-env.js';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { examplePictures, hasOwnLook, installKit, kitCss, STYLE_NAMES, STYLES } from '../src/design.js';
import { CHECK_FILE, KINDS, selfCheck } from '../src/selfcheck.js';

const walk = (d, at = '') => fs.readdirSync(path.join(d, at), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(d, path.join(at, e.name)) : [path.join(at, e.name)]));
const make = (files, style = 'clear') => {
  const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'pc-kit-')));
  if (style) assert.equal(installKit(d, style), true);
  for (const [f, t] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), t); }
  return d;
};
const kinds = (d) => selfCheck(d, walk(d)).findings.map((x) => `${x.kind} ${x.file}:${x.line}`);
const PAGE = (body, head = '<link rel="stylesheet" href="/design/kit.css">') => `<!DOCTYPE html>\n<html lang="en"><head><title>T</title><meta name="viewport" content="width=device-width">${head}</head>\n<body>\n${body}\n</body></html>`;

test('every style is complete, and every text can be read on its background', () => {
  const light = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const [name, s] of Object.entries(STYLES)) for (const mode of ['light', 'dark']) {
    const v = s[mode];
    for (const [front, back] of [['text', 'page'], ['text', 'surface'], ['muted', 'page'], ['muted', 'surface'], ['muted', 'soft'], ['link', 'surface'], ['link', 'accent-soft'], ['on-accent', 'accent'], ['on-accent', 'accent-strong'], ['good', 'good-soft'], ['warn', 'warn-soft'], ['bad', 'bad-soft'], ['bad', 'surface'], ['bar-text', 'bar']]) assert.ok(contrast(v[`--${front}`], v[`--${back}`]) >= 4.5, `${name} ${mode}: ${front} on ${back}`);
  }
  for (const name of STYLE_NAMES) {
    const css = kitCss(name), used = new Set([...css.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]));
    for (const v of used) assert.ok(new RegExp(`${v}:`).test(css) || v === '--value', `${name}: ${v} has a value`);
    assert.equal(examplePictures(name).length, 2);
  }
});

test('the kit goes into a new project, but never over a folder of the user', () => {
  const d = make({}, '');
  fs.mkdirSync(path.join(d, 'design')); fs.writeFileSync(path.join(d, 'design/notes.txt'), 'mine');
  assert.equal(installKit(d, 'clear'), false);
  assert.deepEqual(fs.readdirSync(path.join(d, 'design')), ['notes.txt']);
  assert.ok(hasOwnLook(['src/site.css']) && hasOwnLook(['tailwind.config.js']) && !hasOwnLook(['design/kit.css', 'a.js']));
  const linked = make({}, ''), away = make({ 'kit.css': 'ProofCrew design kit' }, '');
  fs.symlinkSync(away, path.join(linked, 'design'));
  assert.equal(installKit(linked, 'clear'), false);
  const again = make({}), secret = path.join(make({ 'bashrc': 'mine' }, ''), 'bashrc');
  fs.rmSync(path.join(again, 'design/kit.css')); fs.symlinkSync(secret, path.join(again, 'design/kit.css'));
  assert.equal(installKit(again, 'clear', true), true);
  assert.equal(fs.readFileSync(secret, 'utf8'), 'mine', 'a link is never followed');
});

test('ten planted style mistakes are found with their line, and the example of the kit is clean', () => {
  const d = make({
    'public/site.css': '.a { color: #ff0000; }\n.b { background: rgb(1 2 3); }\n.c { border: 1px solid red; }\n.d { font-size: 13px; }\n.e { font: 700 1.3rem Arial; }\n.f { box-shadow: 0 0 2px hsl(1 2% 3%); }\n.ok { color: var(--text); font-size: var(--text-s); border: 1px solid var(--line); background: url(red.png); }\n/* color: #fff */\n.white-box { margin: 1px; }',
    'public/index.html': PAGE('<p style="color:red">x</p>\n<div class="bar"><i style="--value:40"></i></div>\n<img src="a.png">', '<style>h1{color:#123456}</style><link rel="stylesheet" href="/design/kit.css"><link rel="stylesheet" href="site.css">'),
    'src/View.jsx': 'export const V = () => <b style={{ color: "#abc" }}>x</b>;\nexport const W = ({ n }) => <i style={{ width: n }} />;\n',
    'src/index.js': 'import "./View.jsx";\n',
  });
  assert.deepEqual(kinds(d).sort(), ['own color public/site.css:1', 'own color public/site.css:2', 'own color public/site.css:3', 'own text size public/site.css:4', 'own text size public/site.css:5', 'own color public/site.css:6', 'inline style public/index.html:4', 'own color public/index.html:2', 'inline style src/View.jsx:1', 'page basics public/index.html:6'].sort());
  const ex = make({}, 'studio');
  fs.cpSync(path.join(ex, 'design'), path.join(ex, 'public'), { recursive: true });
  assert.deepEqual(kinds(ex), []);
});

test('dead buttons are found, and living ones are left alone', () => {
  const d = make({
    'public/index.html': PAGE('<button class="button" type="button">Dead</button>\n<button id="save" type="button">Alive</button>\n<form><button>Sends</button></form>\n<a href="#">Dead</a>\n<button type="button" data-open-menu>Alive</button>\n<button disabled>Off</button>\n<a href="#top">Jump</a>\n<script src="app.js"></script>'),
    'public/app.js': 'document.getElementById("save").onclick = save;\nfunction save() { if (event.target.dataset.openMenu) open(); }\n',
    'src/App.jsx': 'export default () => <button onClick={() => {}}>x</button>;\n// see main\n',
    'src/main.js': 'import App from "./App.jsx";\n',
  });
  assert.deepEqual(kinds(d).sort(), ['dead button public/index.html:4', 'dead button public/index.html:7', 'dead button src/App.jsx:1']);
});

test('repeated code, unused files, a page without the kit, and places that are kept with a reason', () => {
  const block = Array.from({ length: 14 }, (_, i) => `  const value${i} = compute(${i}, input.field${i}, options.limit);`).join('\n');
  const d = make({
    'src/index.js': `import { a } from './a.js';\nimport { b } from './b.js';\na(); b();\n`,
    'src/a.js': `export function a() {\n${block}\n}\n`, 'src/b.js': `export function b() {\n${block}\n}\n`, 'src/old.js': 'export const x = 1;\n',
    'public/index.html': PAGE('<p>Hi</p>', ''),
    'src/later.test.js': '// TODO more\n',
    'src/index.css': '/* proofcrew-ok: the brand color of the customer */\n.x { color: #123456; }\n.y { color: #654321; } /* proofcrew-ok: */\n',
  });
  const r = selfCheck(d, walk(d));
  assert.deepEqual(r.findings.map((x) => `${x.kind} ${x.file}`).sort(), ['kit not used design/kit.css', 'own color src/index.css', 'repeated code src/b.js', 'unfinished work src/later.test.js', 'unused file src/old.js'].sort());
  assert.deepEqual(r.kept.map((x) => x.line), [2]);
  for (const x of r.findings) assert.ok(KINDS[x.kind], `${x.kind} has a repair and a rule`);
});

test('an agent can run the check as one file, and its exit code tells the truth', () => {
  const d = make({ 'index.js': 'const a = 1; // TODO\n', '.gitignore': 'skip/\n', 'skip/x.js': '// TODO\n' }, '');
  execFileSync('git', ['init', '-q'], { cwd: d });
  fs.copyFileSync(new URL('../src/selfcheck.js', import.meta.url), path.join(d, CHECK_FILE));
  const go = () => spawnSync(process.execPath, [CHECK_FILE], { cwd: d, encoding: 'utf8' });
  const bad = go();
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /^1 place\(s\) to repair:\n- index\.js:1 unfinished work/);
  fs.writeFileSync(path.join(d, 'index.js'), 'const a = 1;\n');
  const good = go();
  assert.deepEqual([good.status, good.stdout], [0, 'All good.\n']);
});
