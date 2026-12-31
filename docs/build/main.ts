// Builds the docs: npm run docs          writes src/docs.html, the website in docs/dist, and docs/guide for GitHub
//                  npm run docs:check    only checks, and fails when src/docs.html or docs/guide is old
import fs from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { findProblems } from './check.ts';
import { expand } from './generate.ts';
import { loadPages } from './pages.ts';
import { DocsError } from './problem.ts';
import { render, toMarkdown, type Mode } from './render.ts';
import { llmsTxt, safeJson, searchData, singlePage, sitePage, type Built } from './site.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const at = (...parts: string[]): string => path.join(ROOT, ...parts);

export interface Output { readonly single: string; readonly files: ReadonlyMap<string, string | Buffer>; readonly pages: readonly Built[] }

/** Makes everything in memory. Nothing is written when a page has a mistake. */
export function buildDocs(content = at('docs/content'), options: { readonly home?: string } = {}): Output {
  const { version } = z.object({ version: z.string().regex(/^\d+\.\d+\.\d+$/) }).parse(JSON.parse(fs.readFileSync(at('package.json'), 'utf8')));
  const pages = loadPages(content).map((page) => ({ ...page, source: expand(page.slug, page.source, version) }));
  const make = (mode: Mode): Built[] => pages.map((page) => ({ page, rendered: render(page.slug, page.source, mode), markdown: toMarkdown(page.slug, page.title, page.source) }));
  const site = make('site');
  const problems = findProblems(site.map((b) => ({ slug: b.page.slug, source: b.page.source, headings: b.rendered.headings })));
  if (!pages.find((p) => p.slug === 'changelog')?.source.includes(`## ${version}`)) problems.push(`changelog.md does not describe version ${version}`);
  if (problems.length) throw new DocsError(problems);

  const css = fs.readFileSync(at('docs/theme/docs.css'), 'utf8');
  const client = stripTypeScriptTypes(fs.readFileSync(at('docs/theme/client.ts'), 'utf8'));
  const assets = { css, client, version, ...options };
  const files = new Map<string, string | Buffer>([
    ...site.map((b): [string, string] => [`${b.page.slug}.html`, sitePage(site, b, assets)]),
    ...site.map((b): [string, string] => [`${b.page.slug}.md`, b.markdown]),
    ['docs.css', css.replace('/*FONT*/', 'hanken.woff2')], ['docs.js', client], ['search-data.js', `window.proofcrewDocs=${safeJson(searchData(site))}\n`],
    ['llms.txt', llmsTxt(site)], ['llms-full.txt', site.map((b) => b.markdown).join('\n---\n\n')],
    ['floor.webp', fs.readFileSync(at('src/floor.webp'))], ['hanken.woff2', fs.readFileSync(at('src/hanken.woff2'))],
  ]);
  return { single: singlePage(make('single'), assets), files, pages: site };
}

/** The same pages as plain Markdown, so people can read them on GitHub. The sources have signs that only our builder knows. */
export function guideFiles(files: Output['files'], pages: readonly Built[]): Map<string, string | Buffer> {
  const sections = [...new Set(pages.map((b) => b.page.section))];
  const list = sections.map((s) => `## ${s}\n\n${pages.filter((b) => b.page.section === s).map((b) => `- [${b.page.title}](${b.page.slug}.md): ${b.page.description}`).join('\n')}`).join('\n\n');
  const guide = new Map<string, string | Buffer>([['README.md', `# User docs\n\nThis folder is made by \`npm run docs\`. Change the pages in \`docs/content\`, not here. The design of the tool is in [docs/design](../design/README.md).\n\n${list}\n`]]);
  for (const [name, data] of files) if (name.endsWith('.md') || name === 'floor.webp') guide.set(name, data);
  return guide;
}
const sameFiles = (dir: string, wanted: ReadonlyMap<string, string | Buffer>): boolean => fs.existsSync(dir) && fs.readdirSync(dir).length === wanted.size && [...wanted].every(([name, data]) => { const file = path.join(dir, name); return fs.existsSync(file) && fs.readFileSync(file).equals(Buffer.from(data)); });

function main(args: readonly string[]): number {
  try {
    const { single, files, pages } = buildDocs();
    const target = at('src/docs.html'), guide = at('docs/guide'), wanted = guideFiles(files, pages);
    if (args.includes('--check')) {
      if (fs.existsSync(target) && fs.readFileSync(target, 'utf8') === single && sameFiles(guide, wanted)) { process.stdout.write('The docs are correct and up to date.\n'); return 0; }
      process.stderr.write('src/docs.html or docs/guide is old. Run: npm run docs\n');
      return 1;
    }
    for (const [out, list] of [[at('docs/dist'), files], [guide, wanted]] as const) {
      fs.rmSync(out, { recursive: true, force: true });
      fs.mkdirSync(out, { recursive: true });
      for (const [name, data] of list) fs.writeFileSync(path.join(out, name), data);
    }
    fs.writeFileSync(target, single);
    process.stdout.write(`${files.size} files in docs/dist, ${wanted.size} in docs/guide, and src/docs.html with ${Math.round(single.length / 1024)} KB\n`);
    return 0;
  } catch (error) {
    if (!(error instanceof DocsError) && !(error instanceof Error)) throw error;
    process.stderr.write(`${error instanceof DocsError ? error.message : error.stack ?? error.message}\n`);
    return 1;
  }
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
