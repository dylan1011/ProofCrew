// Builds the React app in docs/web with the facts of this version: numbers, package, and the text of all docs pages.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DocsError } from './problem.ts';
import { ICON, type Built } from './site.ts';

const WEB = fileURLToPath(new URL('../web/', import.meta.url));

export interface Facts { readonly levels: readonly { readonly id: string; readonly name: string; readonly text: string; readonly jobs: number; readonly stages: readonly { readonly name: string; readonly on: boolean }[] }[]; readonly version: string; readonly downloads: readonly { readonly kind: string; readonly file: string; readonly size: string; readonly hash: string }[]; readonly install: string; readonly onNpm: boolean; readonly contact: string; readonly preview: boolean; readonly images: Readonly<Record<string, string>> }

/** In the app, #docs-install--step-3 is a place. The pages were made for files, so their links are changed. */
export function appHtml(slug: string, html: string): string {
  return html
    .replace(/ id="([^"]+)"/g, ' id="d-$1"').replace(/ (aria-controls|aria-labelledby)="([^"]+)"/g, ' $1="d-$2"')
    .replace(/ href="#([^"]+)"/g, (_, id: string) => ` href="#docs-${slug}--${id}"`)
    .replace(/ href="([\w-]+)\.html(?:#([\w-]+))?"/g, (_, page: string, id?: string) => ` href="#docs-${page}${id ? `--${id}` : ''}"`);
}

export function buildWebApp(facts: Facts, pages: readonly Built[]): Map<string, string | Buffer> {
  if (!fs.existsSync(path.join(WEB, 'node_modules/vite'))) throw new DocsError(['the website needs its libraries one time. Run: npm install --prefix docs/web']);
  const site = {
    ...facts, logo: ICON,
    pages: pages.map(({ page, rendered }) => ({ slug: page.slug, section: page.section, title: page.title, description: page.description, html: appHtml(page.slug, rendered.html).replace(/ src="([\w.-]+)"/g, (_, name: string) => ` src="${facts.images[name] ?? `docs/${name}`}"`), headings: rendered.headings })),
    search: pages.flatMap((b) => b.rendered.entries),
  };
  const room = fs.mkdtempSync(path.join(os.tmpdir(), 'proofcrew-web-'));
  try {
    const input = path.join(room, 'site.json'), out = path.join(room, 'out');
    fs.writeFileSync(input, JSON.stringify(site).replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029'));
    execFileSync(process.execPath, [path.join(WEB, 'node_modules/vite/bin/vite.js'), 'build', '--logLevel', 'error'], { cwd: WEB, env: { ...process.env, NODE_ENV: 'production', SITE_FACTS: input, SITE_OUT: out }, stdio: ['ignore', 'pipe', 'inherit'], timeout: 180_000 });
    const files = new Map<string, string | Buffer>(fs.readdirSync(out).map((name) => [name, fs.readFileSync(path.join(out, name))]));
    const page = String(files.get('index.html') ?? '').replace('<!--icon-->', `<link rel="icon" href="${ICON}">`);
    if (!page.includes('app.js') || !files.has('app.js') || !files.has('app.css')) throw new DocsError(['the website was built, but a file is missing']);
    files.set('index.html', page);
    return files;
  } finally { fs.rmSync(room, { recursive: true, force: true }); }
}
