// The docs must not promise something that does not exist. Every rule returns its mistakes, and the build stops with all of them.
import { COMMANDS, OPTION_INFO } from '../../src/commands.js';
import { ERRORS } from '../../src/errors.js';
import type { Heading } from './render.ts';

export interface Checked { readonly slug: string; readonly source: string; readonly headings: readonly Heading[] }

function links(pages: readonly Checked[]): string[] {
  const anchors = new Map(pages.map((p) => [p.slug, new Set(p.headings.map((h) => h.id))]));
  return pages.flatMap((p) => [...p.source.matchAll(/(?<!!)\[[^\]]*\]\(([^)\s]+)\)/g)].flatMap(([, href = '']) => {
    if (/^https:\/\//.test(href)) return [];
    const [, slug = '', anchor] = /^([\w-]+)\.md(?:#([\w-]+))?$/.exec(href) ?? [];
    const known = anchors.get(slug);
    if (!known) return [`${p.slug}.md links to "${href}", which is not a page and not an https address`];
    return anchor && !known.has(anchor) ? [`${p.slug}.md links to "${href}", but this heading does not exist`] : [];
  }));
}

/** Code blocks as lines, and code inside a sentence. */
function codeOf(source: string): string[] {
  const fences = [...source.matchAll(/^```\w*\n([\s\S]*?)^```/gm)].flatMap((m) => (m[1] ?? '').split('\n'));
  const spans = [...source.replace(/^```\w*\n[\s\S]*?^```/gm, '').matchAll(/`([^`\n]+)`/g)].map((m) => m[1] ?? '');
  return [...fences, ...spans];
}

function commands(pages: readonly Checked[]): string[] {
  return pages.flatMap((p) => codeOf(p.source).flatMap((line) => {
    const call = /(?:^|\s)proofcrew ([a-z][a-z-]*)(.*)$/.exec(line);
    const words = (text: string): string[] => [...text.replace(/"[^"]*"/g, '""').matchAll(/(?:^|\s)--([a-z][a-z-]*)/g)].map((m) => m[1] ?? '');
    if (call) {
      if (call[1] === 'help') return [];
      const command = COMMANDS.find((c) => c.name === call[1]);
      if (!command) return [`${p.slug}.md uses the command "${call[1]}", which does not exist`];
      return words(call[2] ?? '').filter((o) => !command.options.includes(o)).map((o) => `${p.slug}.md uses --${o} with "${command.name}", which does not accept it`);
    }
    return line.startsWith('--') ? words(line).filter((o) => !Object.hasOwn(OPTION_INFO, o)).map((o) => `${p.slug}.md names --${o}, which does not exist`) : [];
  }));
}

const codes = (pages: readonly Checked[]): string[] => pages.flatMap((p) => [...p.source.matchAll(/\bPC\d{3}\b/g)].filter(([c]) => !Object.hasOwn(ERRORS, c)).map(([c]) => `${p.slug}.md names ${c}, which does not exist`));

function headings(pages: readonly Checked[]): string[] {
  return pages.flatMap((p) => {
    const seen = new Set<string>();
    let level = 1;
    return p.headings.flatMap((h) => {
      const list: string[] = [];
      if (seen.has(h.id)) list.push(`${p.slug}.md has the heading "${h.id}" two times`);
      if (h.level === 1) list.push(`${p.slug}.md has a title in the text. The title belongs in the head`);
      if (h.level > level + 1) list.push(`${p.slug}.md jumps from heading level ${level} to ${h.level} at "${h.text}"`);
      seen.add(h.id);
      level = h.level;
      return list;
    });
  });
}

const words = (pages: readonly Checked[]): string[] => pages.flatMap((p) => [
  ...(/[\u2013\u2014]/.test(p.source) ? [`${p.slug}.md has a long dash`] : []),
  ...(/\b(TODO|TBD|FIXME|lorem ipsum)\b/i.test(p.source.replace(/`[^`\n]*`/g, '')) ? [`${p.slug}.md is not finished`] : []),
  ...[...p.source.matchAll(/!\[\s*\]/g)].map(() => `${p.slug}.md has a picture without a description`),
  ...(/sk-or-v1-[a-z0-9]{8}/i.test(p.source) ? [`${p.slug}.md contains a key`] : []),
]);

export const findProblems = (pages: readonly Checked[]): string[] => [links, commands, codes, headings, words].flatMap((rule) => rule(pages));
