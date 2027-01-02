import type { Facts } from './webapp.ts';
// Builds the public website: home page, download and docs. Put the folder "website" on any host for static pages.
//   npm run website
import { LEVELS, STAGES, total, usualJobs } from '../../src/stages.js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { buildDocs } from './main.ts';
import { pack, type Package } from './pack.ts';
import { DocsError } from './problem.ts';
import { buildInstallers } from '../../installers/build.ts';
import { buildWebApp } from './webapp.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const at = (...parts: string[]): string => path.join(ROOT, ...parts);
/** The same numbers as in the docs and in the office. */
const levelFacts = (): Facts['levels'] => {
  const usual = usualJobs();
  return Object.entries(LEVELS).map(([id, l]) => {
    const jobs = l.simple ? usual.small : l.enterprise ? usual.enterprise : usual.full;
    return { id, name: l.name, text: l.text, jobs: total(Object.fromEntries(Object.entries(jobs).filter(([k]) => k === 'build' || l.on.includes(k)))), stages: Object.entries(STAGES).map(([k, x]) => ({ name: x.name, on: l.on.includes(k) })) };
  });
};
const Settings = z.strictObject({ onNpm: z.boolean(), contact: z.union([z.literal(''), z.email(), z.url({ protocol: /^https$/ })]) });

const KINDS = [['windows', '.exe'], ['mac', '-mac.zip'], ['linux', '.deb'], ['other', '.tgz']] as const;
const sizeOf = (bytes: number): string => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`);
const hashOf = (data: Buffer): string => crypto.createHash('sha256').update(data).digest('hex');

/** The bold titles of the changes in this version. */
export const notesOf = (version: string, text: string = fs.readFileSync(at('docs/content/changelog.md'), 'utf8')): string[] => {
  const part = text.split(/^## /m).find((p) => p.startsWith(`${version}\n`)) ?? '';
  return [...part.matchAll(/^- \*\*(.+?)\*\*/gm)].map((m) => (m[1] ?? '').replace(/`/g, '').replace(/[.,]$/, '')).slice(0, 12);
};

/** The installers come from "npm run installers". The website shows only files that exist. */
export function buildWebsite(one: Package = pack(), preview = false, installers: ReadonlyMap<string, Buffer> = new Map([[one.file, one.data]])): Map<string, string | Buffer> {
  const settings = Settings.parse(JSON.parse(fs.readFileSync(at('docs/website/settings.json'), 'utf8')));
  const downloads = KINDS.flatMap(([kind, end]) => [...installers].filter(([name]) => name.endsWith(end)).map(([file, data]) => ({ kind, file, size: sizeOf(data.length), hash: hashOf(data) })));
  if (downloads.length !== installers.size || downloads.some((d) => !d.file.includes(one.version))) throw new DocsError(['an installer has a name or a version that the website does not know. Run: npm run installers']);
  const contact = !settings.contact || settings.contact.startsWith('https://') ? settings.contact : `mailto:${settings.contact}`;
  const { files: docs, pages } = buildDocs(undefined, { home: '../index.html' });
  const app = buildWebApp({
    version: one.version, levels: levelFacts(), downloads, contact, preview, onNpm: settings.onNpm,
    install: settings.onNpm ? 'npm install -g proofcrew' : `npm install -g ./${one.file}`, images: { office: 'images/office.webp', gate: 'images/gate.webp', changes: 'images/changes.webp', product: 'images/product.webp' },
  }, pages);
  const home = String(app.get('index.html'));
  const files = new Map<string, string | Buffer>([
    ...app, ['font-licenses.txt', fs.readFileSync(at('docs/web/src/fonts/LICENSES.txt'))],
    ...fs.readdirSync(at('docs/website/images')).map((f): [string, Buffer] => [`images/${f}`, fs.readFileSync(at('docs/website/images', f))]),
    ...[...installers].map(([name, data]): [string, Buffer] => [`download/${name}`, data]), ['download/proofcrew.tgz', one.data],
    ['download/SHA256SUMS.txt', [...downloads.map((d) => `${d.hash}  ${d.file}`), `${hashOf(one.data)}  proofcrew.tgz`, ''].join('\n')],
    // "proofcrew update" reads this file.
    ['download/latest.json', `${JSON.stringify({ version: one.version, file: one.file, sha256: hashOf(one.data), size: one.data.length, notes: notesOf(one.version) }, null, 2)}\n`],
    ['robots.txt', 'User-agent: *\nAllow: /\n'],
    // Vercel reads this file. The names stay as they are, and the browser gets strict rules.
    ['vercel.json', `${JSON.stringify({ cleanUrls: false, headers: [{ source: '/(.*)', headers: [{ key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'X-Frame-Options', value: 'DENY' }, { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }, { key: 'Content-Security-Policy', value: "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" }] }] }, null, 2)}\n`],
  ]);
  for (const [name, data] of docs) files.set(`docs/${name}`, data);
  files.set('llms.txt', String(docs.get('llms.txt')).replace(/\]\(([\w-]+\.md)\)/g, '](docs/$1)'));
  const missing = [...home.matchAll(/(?:href|src)="([^"#:]+)(?:#[^"]*)?"/g)].map((m) => (m[1] ?? '').replace(/^\.\//, '')).filter((href) => !files.has(href));
  if (missing.length) throw new DocsError(missing.map((href) => `the home page needs ${href}`));
  return files;
}

function main(): number {
  try {
    const files = buildWebsite(undefined, false, buildInstallers());
    const out = at('website');
    fs.rmSync(out, { recursive: true, force: true });
    for (const [name, data] of files) { const file = path.join(out, name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, data); }
    process.stdout.write(`${files.size} files in the folder "website". Put this folder online.\n`);
    return 0;
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  }
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main();
