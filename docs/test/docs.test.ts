import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { findProblems, type Checked } from '../build/check.ts';
import { buildDocs } from '../build/main.ts';
import { ORDER } from '../build/nav.ts';
import { DocsError } from '../build/problem.ts';
import { blocks, render, toMarkdown } from '../build/render.ts';
import { safeJson } from '../build/site.ts';
import { appHtml } from '../build/webapp.ts';
import { buildWebsite } from '../build/website.ts';
import { systemOf } from '../web/src/lib/platform.ts';
import { GUIDES, kindOf } from '../web/src/landing/downloads.ts';
import { FLOWS } from '../web/src/landing/flows.ts';
import { FOLLOW, GOAL, PREPARE, RESULT, WEBHOOK } from '../web/src/docs/tutorial.ts';

const page = (source: string, slug = 'a'): Checked => ({ slug, source, headings: render(slug, source, 'site').headings });

test('the real docs build: every page, every format, and no broken place', () => {
  const { files, single } = buildDocs();
  for (const slug of ORDER) assert.ok(files.has(`${slug}.html`) && files.has(`${slug}.md`), slug);
  const ids = new Set([...single.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  const broken = [...single.matchAll(/href="#([^"]+)"/g)].map((m) => m[1] ?? '').filter((id) => !ids.has(id));
  assert.deepEqual(broken, [], 'every link inside the offline page has a target');
  const all = [...single.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(all.length, new Set(all).size, 'no name is used two times');
  for (const [name, text] of files) {
    if (!name.endsWith('.html') || typeof text !== 'string') continue;
    for (const [, href = ''] of text.matchAll(/(?:href|src)="([^"#:]+)(?:#[^"]*)?"/g)) assert.ok(files.has(href), `${name} needs ${href}`);
    assert.doesNotMatch(text, /(?:src|href)="https?:[^"]+\.(?:js|css|woff2)"/, 'nothing is loaded from another website');
    assert.doesNotMatch(text, /\{\{|:::|\{#/, `${name} shows a building instruction`);
  }
  assert.match(String(files.get('llms.txt')), /^# ProofCrew\n\n> /);
});

test('the website: every link and file exists, the rules for browsers hold, and the download is the real package', () => {
  const data = Buffer.from('package');
  const files = buildWebsite({ file: 'proofcrew-9.9.9.tgz', version: '9.9.9', data });
  assert.equal(files.get('download/proofcrew.tgz'), data);
  const home = String(files.get('index.html')), app = String(files.get('app.js'));
  assert.match(app, /proofcrew-9\.9\.9\.tgz/);
  assert.doesNotMatch(home, /<!--icon-->|<script(?![^>]* src=)|<style| style="| on\w+="/, 'the strict rules for browsers allow no code inside the page');
  for (const [, name = ''] of app.matchAll(/["'\\]((?:images|docs)\/[\w-]+\.webp)/g)) assert.ok(files.has(name), name);
  const docs = String(files.get('docs/install.html'));
  assert.match(docs, /href="\.\.\/index\.html#download"/);
  assert.doesNotMatch(docs, /<script(?! src)|<style| style="/);
  assert.match(String(files.get('download/SHA256SUMS.txt')), new RegExp(crypto.createHash('sha256').update(data).digest('hex')));
});

test('the app: links of the docs lead to a page and a heading that exist', () => {
  const { pages } = buildDocs();
  const places = new Set(pages.flatMap((b) => [`#docs-${b.page.slug}`, ...b.rendered.headings.map((h) => `#docs-${b.page.slug}--${h.id}`)]));
  const html = pages.map((b) => appHtml(b.page.slug, b.rendered.html)).join('');
  assert.deepEqual([...html.matchAll(/ href="(#[^"]*)"/g)].map((m) => m[1] ?? '').filter((href) => !places.has(href)), []);
  assert.doesNotMatch(html, / href="[\w-]+\.html/);
  // Links that are written by hand in the app.
  const dir = new URL('../web/src/', import.meta.url);
  const code = fs.readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f)).map((f) => fs.readFileSync(new URL(f, dir), 'utf8')).join('\n');
  for (const [, slug = ''] of code.matchAll(/(?:docHref\('|<Link to=")([\w-]+)/g)) assert.ok(ORDER.includes(slug), slug);
  for (const [, id = ''] of code.matchAll(/["']#([a-z]+)["']/g)) assert.ok(id === 'docs' || code.includes(`id="${id}"`), `#${id}`);
  assert.doesNotMatch(code, /\u2014/, 'no long dashes');
});

test('the download fits the computer', () => {
  const chrome = (os: string): string => `Mozilla/5.0 (${os}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36`;
  const cases: readonly (readonly [string, Parameters<typeof systemOf>[0], string | null])[] = [
    ['Windows', { userAgent: chrome('Windows NT 10.0; Win64; x64'), platform: 'Windows', touchPoints: 10 }, 'windows'], ['Firefox on Windows', { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:146.0) Gecko/20100101 Firefox/146.0' }, 'windows'],
    ['Mac', { userAgent: chrome('Macintosh; Intel Mac OS X 10_15_7'), platform: 'macOS', touchPoints: 0 }, 'mac'], ['iPad', { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/26.0 Safari/605.1.15', touchPoints: 5 }, null],
    ['iPhone', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148' }, null], ['Android', { userAgent: chrome('Linux; Android 15; Pixel 9'), platform: 'Android', mobile: true }, null], ['Android tablet', { userAgent: chrome('Linux; Android 15; SM-X910'), platform: 'Android' }, null],
    ['Ubuntu', { userAgent: 'Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0' }, 'linux'], ['Linux', { userAgent: chrome('X11; Linux x86_64'), platform: 'Linux' }, 'linux'], ['Fedora', { userAgent: 'Mozilla/5.0 (X11; Fedora; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0' }, 'other'],
    ['Chromebook', { userAgent: chrome('X11; CrOS x86_64 14541.0.0') }, 'linux'], ['nothing', { userAgent: '' }, 'other'],
  ];
  for (const [name, hints, expected] of cases) assert.equal(kindOf(systemOf(hints)), expected, name);
  assert.throws(() => buildWebsite({ file: 'proofcrew-9.9.9.tgz', version: '9.9.9', data: Buffer.from('x') }, false, new Map([['ProofCrew-Setup-1.0.0.exe', Buffer.from('x')]])), /npm run installers/);
});

test('the app: every command in it is a real one', () => {
  const texts = [PREPARE, GOAL, FOLLOW, RESULT, WEBHOOK, ...FLOWS.map((f) => f.code), ...GUIDES.flatMap((g) => (g.code ? [g.code('proofcrew-1.0.0.tgz')] : []))].map((t) => t.replaceAll('"$WEBHOOK"', 'https://example.com'));
  assert.deepEqual(findProblems([page(texts.map((t) => `\`\`\`sh\n${t}\n\`\`\``).join('\n\n'))]), []);
});

test('the theme: every pair of text and background is easy to read (WCAG AA), and no other color is used', () => {
  const css = fs.readFileSync(new URL('../web/src/theme.css', import.meta.url), 'utf8');
  const colors = new Map([...css.matchAll(/--color-([\w-]+): (#[0-9A-F]{6});/g)].map((m) => [m[1] ?? '', m[2] ?? '']));
  const light = (name: string): number => {
    const hex = colors.get(name);
    assert.ok(hex, `${name} is in the theme`);
    const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: string, b: string): number => { const [x, y] = [light(a), light(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const rooms = [...colors.keys()].filter((c) => c.startsWith('room-'));
  const paper = ['canvas', 'canvas-deep', 'card', 'brand-soft', 'lamp-soft'];
  const text: readonly (readonly [string, readonly string[]])[] = [
    ['ink', [...paper, ...rooms, 'lamp', 'floor', 'bug-soft']], ['mute', paper], ['brand', [...paper, 'room-vault']], ['bug', ['card', 'canvas', 'bug-soft']], ['card', ['brand', 'brand-up']], ['canvas', ['brand-deep']],
    ...['ink', 'mute', 'good', 'warm', 'cool', 'bug'].map((c): [string, string[]] => [`screen-${c}`, ['screen', 'screen-up']]),
  ];
  for (const [front, backs] of text) for (const back of backs) assert.ok(ratio(front, back) >= 4.5, `${front} on ${back}: ${ratio(front, back).toFixed(2)}`);
  for (const back of ['canvas', 'card', 'canvas-deep']) assert.ok(ratio('edge', back) >= 3, `the edge of a button on ${back}: ${ratio('edge', back).toFixed(2)}`);
  const dir = new URL('../web/src/', import.meta.url);
  for (const file of fs.readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => /\.(tsx?|css)$/.test(f) && f !== 'theme.css')) assert.doesNotMatch(fs.readFileSync(new URL(file, dir), 'utf8'), /#[0-9a-fA-F]{6}\b|-(?:indigo|violet|purple|blue|sky|slate|gray|zinc|white|black)(?:-\d|\/|\b)(?!-space)/, `${file} uses a color that is not in the theme`);
});

test('mistakes are found', () => {
  const cases: readonly [string, RegExp][] = [
    ['[x](nowhere.md)', /not a page/], ['[x](a.md#nowhere)', /heading does not exist/], ['[x](http://a.example)', /not an https/],
    ['`proofcrew fly`', /command "fly"/], ['```sh\nproofcrew status --budget 5\n```', /does not accept/], ['Use `--fast`', /--fast/], ['See PC999', /PC999/],
    ['## A\n\n## A', /two times/], ['## A\n\n#### B', /jumps/], ['# A', /title in the text/], ['a \u2014 b', /long dash/], ['TODO', /not finished/], ['![](x.webp)', /without a description/],
  ];
  for (const [source, expected] of cases) assert.match(findProblems([page(source)]).join('\n'), expected, source);
  assert.deepEqual(findProblems([page('## Good {#own}\n\nSee [this](a.md#own), `proofcrew build "x --y" --ask` and PC301.')]), []);
});

test('blocks must be complete', () => {
  assert.throws(() => blocks('a', '::: note\ntext'), /has no end/);
  assert.throws(() => blocks('a', ':::'), /none is open/);
  assert.throws(() => blocks('a', '::: magic\n:::'), /unknown block/);
  assert.throws(() => blocks('a', '::: tabs os\n@tab One\nx\n:::'), /two or more/);
  assert.throws(() => blocks('a', '```\ncode'), /code block has no end/);
  assert.equal(blocks('a', '```\n::: note\n```').length, 1, 'code is never special');
});

test('text can never become code', () => {
  const { html } = render('a', '<script>alert(1)</script>\n\n`<img onerror=x>`\n\n[x](javascript:alert(1))\n\n```\n</code><script>\n```', 'single');
  assert.doesNotMatch(html, /<script|<img|href="javascript/);
  assert.doesNotMatch(safeJson({ a: '</script>' }), /<\/script/);
});

test('the Markdown for AI tools has no special signs', () => {
  assert.equal(toMarkdown('a', 'T', '## H {#own}\n\n::: warning\nBe careful\n:::\n\n::: tabs os\n@tab Mac\none\n@tab Linux\ntwo\n:::'), '# T\n\n## H\n\n> **Important.** Be careful\n\n**Mac**\n\none\n\n**Linux**\n\ntwo\n');
});

test('missing pages and wrong heads stop the build', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pc-docs-'));
  assert.throws(() => buildDocs(dir), (e: unknown) => e instanceof DocsError && e.problems.length === ORDER.length);
  for (const slug of ORDER) fs.writeFileSync(path.join(dir, `${slug}.md`), '---\ntitle: X\n---\ntext');
  assert.throws(() => buildDocs(dir), /title/);
});

test('the pages for GitHub: every link leads to a file and a heading, and every named module exists', () => {
  const root = path.resolve(import.meta.dirname, '../..');
  const list = ['README.md', 'CONTRIBUTING.md', 'SECURITY.md', ...['docs/design', 'docs/guide'].flatMap((d) => fs.readdirSync(path.join(root, d)).filter((f) => f.endsWith('.md')).map((f) => `${d}/${f}`))];
  const headings = (file: string): string[] => [...fs.readFileSync(file, 'utf8').replace(/^```[\s\S]*?^```/gm, '').matchAll(/^#+ (.+)$/gm)].map((m) => (m[1] ?? '').toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, '').replace(/ /g, '-'));
  const wrong: string[] = [];
  for (const file of list) {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    for (const m of text.replace(/^```[\s\S]*?^```/gm, '').matchAll(/\]\(([^)\s]+)\)/g)) {
      const [to = '', heading] = (m[1] ?? '').split('#');
      if (/^(?:https?:|mailto:)/.test(to)) continue;
      const target = path.resolve(root, path.dirname(file), to || path.basename(file));
      if (!fs.existsSync(target)) wrong.push(`${file}: ${to} does not exist`);
      // The guide has own names for headings, for example of error codes, that GitHub does not know. The page still opens.
      else if (heading && !file.startsWith('docs/guide/') && !headings(target).includes(heading)) wrong.push(`${file}: ${m[1]} has no such heading`);
    }
    if (file.startsWith('docs/design/')) for (const m of text.matchAll(/`([\w-]+\.(?:js|html))`/g)) if (!fs.existsSync(path.join(root, 'src', m[1] ?? ''))) wrong.push(`${file}: src/${m[1]} does not exist`);
    if (/\u2014|\u2013|\bTODO:/.test(file.startsWith('docs/guide/') ? '' : text)) wrong.push(`${file}: a long dash or an open note`);
  }
  assert.deepEqual(wrong, []);
});
