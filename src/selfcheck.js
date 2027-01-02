// @ts-check
// The checks that an agent runs itself before it says "done". ProofCrew copies this one file into the project as
// proofcrew-check.mjs, and repeats the same checks afterwards with its own copy. So it must not import anything local.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/** @typedef {{ file: string, line: number, kind: string, text: string }} Finding */
/** @typedef {{ findings: Finding[], kept: Finding[] }} Result "kept": places that a developer marked as right, with a reason. */

export const CHECK_FILE = 'proofcrew-check.mjs';
const COMMENT = String.raw`(?:\/\/|#|\/\*|\*|<!--|--)\s*`;
/** Words and places that show careless work. @type {readonly { kind: string, pattern: RegExp }[]} */
const TRACES = [
  { kind: 'unfinished work', pattern: new RegExp(`${COMMENT}(?:TODO|FIXME|XXX|HACK)\\b`) },
  { kind: 'unfinished work', pattern: /\b(?:rest of (?:the |your )?(?:code|file|implementation)|implement (?:this|me) later|not (?:yet )?implemented)\b/i },
  { kind: 'words of a chat', pattern: new RegExp(`${COMMENT}.*\\b(?:as an ai|here(?:'s| is) the (?:updated|complete|full|fixed)|in a real(?:[- ]world)? (?:app|application|project|system)|for (?:demo|demonstration) purposes)\\b`, 'i') },
  { kind: 'example text', pattern: /\b(?:lorem ipsum|your company name|john doe|jane doe|foo@bar\.com)\b/i },
  { kind: 'hidden error', pattern: /catch\s*(?:\([^)]*\))?\s*\{\s*\}|except(?:\s+\w+)?\s*:\s*pass\b/ },
  { kind: 'switched off test', pattern: /\b(?:it|test|describe)\.(?:skip|todo|only)\(|\bx(?:it|describe)\(|@pytest\.mark\.skip\b/ },
  { kind: 'switched off check', pattern: /@ts-nocheck|@ts-ignore|eslint-disable(?!-next-line)/ },
  { kind: 'debugging', pattern: /^\s*debugger;?\s*$/ },
];
/** What each kind means, how to repair it, and the short rule for agents that make this mistake often. */
export const KINDS = Object.freeze({
  'unfinished work': { fix: 'Finish it now, or remove it.', rule: 'Leave no TODO and no half-finished part behind.', who: 'all', hard: true },
  'words of a chat': { fix: 'Remove the comment.', rule: 'Write no comment that talks to a reader of a chat.', who: 'all', hard: false },
  'example text': { fix: 'Use real text, or an empty state.', rule: 'Put no invented people, companies or sample text into the product.', who: 'all', hard: false },
  'hidden error': { fix: 'Handle the error, or say in a comment why it can be ignored.', rule: 'Never catch an error and say nothing.', who: 'all', hard: false },
  'switched off test': { fix: 'Repair the test and switch it on.', rule: 'Never switch a test off.', who: 'all', hard: false },
  'switched off check': { fix: 'Repair the cause.', rule: 'Never switch off a check of the types or the code style.', who: 'all', hard: false },
  debugging: { fix: 'Remove it.', rule: 'Remove every debugging line.', who: 'all', hard: false },
  'dead button': { fix: 'Give it its work, or remove it.', rule: 'Every button and every link does something when it is pressed.', who: 'screen', hard: true },
  'own color': { fix: 'Use a value of the kit, for example var(--accent) or var(--muted).', rule: 'Use only the colors of design/kit.css.', who: 'screen', hard: false },
  'own text size': { fix: 'Use var(--text-s), var(--text-m), var(--text-l) or a larger one.', rule: 'Use only the text sizes of design/kit.css.', who: 'screen', hard: false },
  'inline style': { fix: 'Use a class of the kit, or your own class in a CSS file.', rule: 'Write no style="..." into a page.', who: 'screen', hard: false },
  'kit not used': { fix: 'Load design/kit.css on every page and use its classes.', rule: 'Load design/kit.css on every page.', who: 'screen', hard: false },
  'kit changed': { fix: 'Put your own CSS into another file.', rule: 'Never change design/kit.css.', who: 'screen', hard: false },
  'page basics': { fix: 'Add what is missing.', rule: 'Every page has a language, a title and a viewport, and every picture has an alt text.', who: 'screen', hard: false },
  'repeated code': { fix: 'Move it into one function that both places use.', rule: 'Look for an existing function before you write a similar one.', who: 'all', hard: false },
  'unused file': { fix: 'Use it or delete it.', rule: 'Leave no file behind that nothing uses.', who: 'all', hard: false },
});

const CODE = /\.(?:[cm]?[jt]sx?|py|go|rb|php|java|kt|cs|rs|swift|vue|svelte|html|css|sql|sh)$/;
const SKIP = /(?:^|\/)(?:node_modules|vendor|dist|build|coverage|proofcrew-tests|\.git|\.proofcrew)\/|\.min\.|(?:^|\/)package-lock\.json$|(?:^|\/)proofcrew-check\.mjs$/;
const TEST = /(?:^|[/._-])(?:tests?|specs?|__tests__|fixtures?|e2e)(?:[/._-]|$)/i;
const SCREEN = /\.(?:html|css|jsx|tsx|vue|svelte|ejs|hbs)$/;
const MAX_FILE = 500_000;
const MAX_FOUND = 200;
const OKAY = /proofcrew-ok:\s*\S.{7,}/;

/** @param {string} dir @param {string} file @returns {string | null} */
function read(dir, file) {
  const full = path.join(dir, file), stat = fs.lstatSync(full, { throwIfNoEntry: false });
  return stat?.isFile() && stat.size <= MAX_FILE ? fs.readFileSync(full, 'utf8') : null;
}
/** @param {string} text @param {number} at */
const lineAt = (text, at) => text.slice(0, at).split('\n').length;

/** Finds typical traces of careless AI work. @param {string} dir @param {readonly string[]} files Paths inside the project. @returns {Finding[]} */
export function findLeftovers(dir, files) {
  /** @type {Finding[]} */
  const found = [];
  for (const file of files) {
    if (found.length >= MAX_FOUND) break;
    if (!CODE.test(file) || SKIP.test(file)) continue;
    const text = read(dir, file);
    if (text === null) continue;
    const isTest = TEST.test(file);
    text.split('\n').forEach((line, i) => {
      const trace = TRACES.find((t) => t.pattern.test(line) && !(isTest && t.kind === 'example text'));
      if (trace && found.length < MAX_FOUND) found.push({ file, line: i + 1, kind: trace.kind, text: line.trim().slice(0, 160) });
    });
  }
  return found;
}

const NAMES = 'black|white|red|green|blue|yellow|orange|purple|pink|gray|grey|brown|navy|teal|silver|gold|crimson|tomato|coral|indigo|violet|salmon|maroon|olive|lime|aqua|cyan|magenta|beige|ivory|khaki|lavender|dodgerblue|steelblue|slategray|whitesmoke|lightgray|lightgrey|darkgray|darkgrey|dimgray';
const COLOR = new RegExp(String.raw`(?:^|[\s:,(])(#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})\b|(?:rgb|hsl|hwb|lab|lch|oklab|oklch)a?\(|(?:${NAMES})(?=\s*(?:[;,)}!]|$)))`, 'i');
const COLOR_RULE = /(?:^|[;{\s])(?:color|background(?:-color|-image)?|border(?:-[a-z]+)*|outline(?:-color)?|fill|stroke|box-shadow|text-shadow|caret-color|--[\w-]+)\s*:\s*([^;{}]*)/gi;
const SIZE = /(?:^|[;{\s])font(?:-size)?\s*:\s*([^;{}]*)/gi;

/** @param {string} css @param {(at: number, kind: string, text: string) => void} add */
function checkCss(css, add) {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' ')).replace(/url\([^)]*\)/g, (c) => ' '.repeat(c.length));
  for (const m of plain.matchAll(COLOR_RULE)) if (COLOR.test(` ${m[1] ?? ''}`)) add((m.index ?? 0) + m[0].search(/\S/), 'own color', m[0]);
  for (const m of plain.matchAll(SIZE)) if (/(?:^|[\s(,])\d*\.?\d+(?:px|r?em|pt|vw|%)/.test(m[1] ?? '') && !/var\(--text/.test(m[1] ?? '')) add((m.index ?? 0) + m[0].search(/\S/), 'own text size', m[0]);
}

/** Checks the screens against the design kit. @param {string} dir @param {readonly string[]} files @returns {Finding[]} */
export function checkDesign(dir, files) {
  const kit = read(dir, 'design/kit.css');
  if (!kit?.includes('ProofCrew design kit')) return [];
  /** @type {Finding[]} */
  const found = [];
  const mine = files.filter((f) => !f.startsWith('design/') && !SKIP.test(f) && !TEST.test(f));
  for (const file of mine.filter((f) => SCREEN.test(f) || /\.[cm]?[jt]s$/.test(f))) {
    const text = read(dir, file);
    if (text === null || text.includes('ProofCrew design kit')) continue; // a copy of the kit in the folder of the web server
    const add = (/** @type {number} */ at, /** @type {string} */ kind, /** @type {string} */ what) => { if (found.length < MAX_FOUND) found.push({ file, line: lineAt(text, at), kind, text: what.trim().replace(/\s+/g, ' ').slice(0, 160) }); };
    if (file.endsWith('.css')) { checkCss(text, add); continue; }
    for (const m of text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) checkCss(m[1] ?? '', (at, kind, what) => add((m.index ?? 0) + m[0].indexOf('>') + 1 + at, kind, what));
    // A value that is only known while the product runs, such as the width of a bar, is allowed through a variable.
    for (const m of text.matchAll(/<[a-z][\w-]*\b[^<>]*?\sstyle=("[^"]*"|'[^']*')/gi)) if (!/^["'](?:\s*--[\w-]+\s*:[^;]*;?)+\s*["']$/.test(m[1] ?? '')) add((m.index ?? 0), 'inline style', `style=${m[1]}`);
    for (const m of text.matchAll(/\bstyle=\{\{([^}]*)\}\}/g)) if (COLOR.test(` ${(m[1] ?? '').replace(/["'`]/g, ' ')}`) || /fontSize/.test(m[1] ?? '')) add(m.index ?? 0, 'inline style', m[0]);
  }
  const pages = mine.filter((f) => /\.(?:html|jsx|tsx|vue|svelte|ejs|hbs|css|[cm]?[jt]s)$/.test(f));
  for (const file of mine) { if (!file.endsWith('.css')) continue; const t = read(dir, file); if (t?.includes('ProofCrew design kit') && t !== kit) found.push({ file, line: 1, kind: 'kit changed', text: 'This copy is different from design/kit.css' }); }
  const makesPages = pages.some((f) => /\.(?:html|jsx|tsx|vue|svelte|ejs|hbs)$/.test(f) || /<html|<body/i.test(read(dir, f) ?? ''));
  if (makesPages && !pages.some((f) => { const t = read(dir, f) ?? ''; return /kit\.css|ProofCrew design kit/.test(t); })) found.push({ file: 'design/kit.css', line: 1, kind: 'kit not used', text: 'No page loads the design kit' });
  return found;
}

/** Buttons and links that do nothing, and pages without their basics. @param {string} dir @param {readonly string[]} files @returns {Finding[]} */
export function checkPages(dir, files) {
  /** @type {Finding[]} */
  const found = [];
  const mine = files.filter((f) => CODE.test(f) && !f.startsWith('design/') && !SKIP.test(f) && !TEST.test(f));
  const scripts = mine.filter((f) => /\.(?:html|[cm]?[jt]sx?|vue|svelte)$/.test(f)).map((f) => ({ f, text: read(dir, f) ?? '' }));
  const code = scripts.map(({ f, text }) => (f.endsWith('.html') ? [...text.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).join('\n') : text)).join('\n');
  const known = (/** @type {string} */ name) => name !== '' && new RegExp(`(?<![\\w-])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`).test(code);
  const camel = (/** @type {string} */ s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
  for (const { f: file, text } of scripts) {
    const add = (/** @type {number} */ at, /** @type {string} */ kind, /** @type {string} */ what) => { if (found.length < MAX_FOUND) found.push({ file, line: lineAt(text, at), kind, text: what.trim().replace(/\s+/g, ' ').slice(0, 160) }); };
    for (const m of text.matchAll(/["'`>]?[^"'`<>\n]{0,40}\bcoming soon\b/gi)) add(m.index ?? 0, 'unfinished work', m[0]);
    for (const m of text.matchAll(/\son[A-Z]\w+=\{\s*\(\w*\)\s*=>\s*\{\s*\}\s*\}|\sonclick=(?:""|''|"\s*(?:void 0|return false);?\s*")/g)) add((m.index ?? 0) + 1, 'dead button', m[0]);
    for (const m of text.matchAll(/<a\b[^<>]{0,2000}?\shref=(?:""|''|"#"|'#'|"javascript:[^"]*")[^<>]{0,2000}>/gi)) { const id = /\sid=["']([^"']+)/.exec(m[0])?.[1] ?? ''; if (!/on[a-z]*click/i.test(m[0]) && !known(id)) add(m.index ?? 0, 'dead button', m[0]); }
    if (!file.endsWith('.html')) continue;
    const forms = [...text.matchAll(/<(form|dialog)\b[\s\S]*?<\/\1>/gi)].map((m) => [m.index ?? 0, (m.index ?? 0) + m[0].length]);
    for (const m of text.matchAll(/<button\b[^<>]{0,2000}>/gi)) {
      const t = m[0], at = m.index ?? 0;
      if (/\son\w+=|\s(?:form|popovertarget|commandfor)=|\sdisabled\b/i.test(t) || (!/\stype=["']?button/i.test(t) && forms.some(([a = 0, b = 0]) => at > a && at < b))) continue;
      const names = [.../** @type {Iterable<RegExpMatchArray>} */ (t.matchAll(/\s(?:id|name|class)=["']([^"']+)["']/gi))].flatMap((x) => (x[1] ?? '').split(/\s+/)).filter((n) => !/^(?:button|btn|primary|danger|quiet|small|icon)$/.test(n));
      const data = [...t.matchAll(/\s(data-[\w-]+)/gi)].map((x) => x[1] ?? '');
      // A script that listens on the whole page or on all buttons can be meant for this one.
      if (!names.some(known) && !data.some((d) => known(d) || known(camel(d.slice(5)))) && !/(?:querySelectorAll?|closest|matches|getElementsByTagName)\(\s*["'`][^"'`]*\bbutton\b/.test(code)) add(at, 'dead button', t);
    }
    if (/<html\b/i.test(text)) {
      const lacks = [[/<html\b[^>]*\slang=/i, 'lang'], [/<title>\s*\S/i, 'title'], [/<meta\b[^>]*viewport/i, 'viewport']].filter(([p]) => !(/** @type {RegExp} */ (p).test(text))).map(([, n]) => n);
      if (lacks.length) add(text.search(/<html\b/i), 'page basics', `The page has no ${lacks.join(', no ')}`);
    }
    for (const m of text.matchAll(/<img\b(?![^<>]{0,2000}\salt=)[^<>]{0,2000}>/gi)) add(m.index ?? 0, 'page basics', m[0]);
  }
  return found;
}

const SAME_LINES = 12;
/** The same long piece in two places. @param {string} dir @param {readonly string[]} files @returns {Finding[]} */
export function findRepeats(dir, files) {
  /** @type {Map<string, { file: string, line: number, at: number }>} */
  const seen = new Map();
  /** @type {Finding[]} */
  const found = [];
  for (const file of files) {
    if (!/\.(?:[cm]?[jt]sx?|py|go|rb|php|java|kt|cs|rs|swift|vue|svelte)$/.test(file) || SKIP.test(file) || TEST.test(file) || file.startsWith('design/')) continue;
    const lines = (read(dir, file) ?? '').split('\n').map((t, i) => ({ t: t.trim().replace(/\s+/g, ' '), i: i + 1 })).filter(({ t }) => t.length > 3 && !/^(?:\/\/|#|\*|\/\*|import\b|from\b|export \{|\}\)?;?$)/.test(t));
    for (let n = 0; n + SAME_LINES <= lines.length; n++) {
      const part = lines.slice(n, n + SAME_LINES), key = part.map((l) => l.t).join('\n');
      if (key.length < 240) continue;
      const first = seen.get(key);
      if (!first) { seen.set(key, { file, line: part[0]?.i ?? 1, at: n }); continue; }
      if (first.file === file && n - first.at < SAME_LINES) continue; // a list of equal lines overlaps with itself
      if (found.length < 20) found.push({ file, line: part[0]?.i ?? 1, kind: 'repeated code', text: `Same as ${first.file}:${first.line}` });
      while (n + SAME_LINES < lines.length && seen.has(lines.slice(n + 1, n + 1 + SAME_LINES).map((l) => l.t).join('\n'))) n += 1;
    }
  }
  return found;
}

/** Code files that no other file names. @param {string} dir @param {readonly string[]} files @returns {Finding[]} */
export function findUnused(dir, files) {
  const mine = files.filter((f) => !SKIP.test(f) && !f.startsWith('design/'));
  const texts = mine.filter((f) => CODE.test(f) || /\.(?:json|ya?ml|toml|md|txt)$|(?:^|\/)(?:Dockerfile|Makefile|Procfile)$/.test(f)).map((f) => ({ f, text: read(dir, f) ?? '' }));
  return mine.filter((f) => /\.(?:[cm]?[jt]sx?|vue|svelte|css)$/.test(f) && !TEST.test(f) && !/(?:^|\/)(?:index|main|app|server|cli|sw|service-worker|worker|setup|seed|migrate\w*)\.|\.config\.|\.d\.ts$|(?:^|\/)(?:pages|routes|app|api|migrations|scripts|bin|public\/.*vendor)\//i.test(f))
    .filter((f) => { const name = path.basename(f), stem = name.replace(/\.[^.]+$/, ''); return !texts.some((t) => t.f !== f && (t.text.includes(name) || new RegExp(`[/"'\`]${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'\`]`).test(t.text))); })
    .slice(0, 20).map((file) => ({ file, line: 1, kind: 'unused file', text: 'No other file uses it' }));
}

/** All checks. A place with "proofcrew-ok: reason" in the same or the line before is kept and counted. @param {string} dir @param {readonly string[]} files @returns {Result} */
export function selfCheck(dir, files) {
  const all = [...findLeftovers(dir, files), ...checkPages(dir, files), ...checkDesign(dir, files), ...findRepeats(dir, files), ...findUnused(dir, files)];
  /** @type {Map<string, string[]>} */
  const lines = new Map();
  const linesOf = (/** @type {string} */ f) => { let l = lines.get(f); if (!l) { l = (read(dir, f) ?? '').split('\n'); lines.set(f, l); } return l; };
  const okay = (/** @type {Finding} */ x) => { const l = linesOf(x.file); return OKAY.test(l[x.line - 1] ?? '') || OKAY.test(l[x.line - 2] ?? ''); };
  const once = all.filter((x, i) => all.findIndex((y) => y.file === x.file && y.line === x.line && y.kind === x.kind) === i);
  return { findings: once.filter((x) => !okay(x)), kept: once.filter(okay) };
}

/** @param {readonly Finding[]} findings */
export const findingText = (findings) => findings.map((x) => `- ${x.file}:${x.line} ${x.kind}: ${x.text}\n  ${/** @type {Readonly<Record<string, { fix: string }>>} */ (KINDS)[x.kind]?.fix ?? ''}`).join('\n');

/** @param {string} dir @returns {string[]} */
function filesHere(dir) {
  return execFileSync('git', ['-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=/dev/null', 'ls-files', '-z', '-co', '--exclude-standard'], { cwd: dir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).split('\0').filter(Boolean);
}

if (path.basename(process.argv[1] ?? '') === CHECK_FILE) {
  const { findings, kept } = selfCheck(process.cwd(), filesHere(process.cwd()));
  process.stdout.write(findings.length ? `${findings.length} place(s) to repair:\n${findingText(findings.slice(0, 60))}\n\nIf a place is right as it is, write the comment "proofcrew-ok: " with the reason in the line before. The user sees every such reason.\n` : `All good.${kept.length ? ` ${kept.length} place(s) are kept with a reason.` : ''}\n`);
  process.exitCode = findings.length ? 1 : 0;
}
