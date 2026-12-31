import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { ORDER, SECTIONS } from './nav.ts';
import { DocsError } from './problem.ts';

const Head = z.strictObject({
  title: z.string().min(3).max(50),
  description: z.string().min(20).max(180),
});

export interface Page { readonly slug: string; readonly section: string; readonly title: string; readonly description: string; readonly source: string }

function readHead(slug: string, text: string): { head: z.infer<typeof Head>; body: string } {
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  if (!match?.[1] || match[2] === undefined) throw new DocsError([`${slug}.md has no head with a title and a description`]);
  const fields = Object.fromEntries(match[1].split('\n').map((line) => { const i = line.indexOf(':'); return [line.slice(0, i).trim(), line.slice(i + 1).trim()]; }));
  const head = Head.safeParse(fields);
  if (!head.success) throw new DocsError(head.error.issues.map((i) => `${slug}.md, ${i.path.join('.') || 'head'}: ${i.message}`));
  return { head: head.data, body: match[2].trim() };
}

/** Reads all pages in the order of the navigation. A page without a place, or a place without a page, is a mistake. */
export function loadPages(dir: string): Page[] {
  const files = new Set(fs.readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)));
  const problems = [
    ...ORDER.filter((slug) => !files.has(slug)).map((slug) => `${slug}.md is in the navigation, but the file is missing`),
    ...[...files].filter((slug) => !ORDER.includes(slug)).map((slug) => `${slug}.md is not in the navigation`),
    ...ORDER.filter((slug, i) => ORDER.indexOf(slug) !== i).map((slug) => `${slug} is in the navigation two times`),
  ];
  if (problems.length) throw new DocsError(problems);
  return SECTIONS.flatMap((section) => section.pages.map((slug) => {
    const { head, body } = readHead(slug, fs.readFileSync(path.join(dir, `${slug}.md`), 'utf8'));
    return { slug, section: section.title, ...head, source: body };
  }));
}
