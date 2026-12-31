// The page around the text: navigation, search, table of contents. One template makes the website and the offline page.
import fs from 'node:fs';
import { ORDER, SECTIONS } from './nav.ts';
import type { Page } from './pages.ts';
import { escapeHtml as e, linkTo, type Entry, type Mode, type Rendered } from './render.ts';

export interface Built { readonly page: Page; readonly rendered: Rendered; readonly markdown: string }
export interface SearchData { readonly pages: Readonly<Record<string, { title: string; section: string; markdown: string }>>; readonly entries: readonly Entry[] }
interface Assets { readonly css: string; readonly client: string; readonly version: string; readonly home?: string }

// The green house with a tick stands for work that is finished and proved. The office uses the same file.
const LOGO_FILE = fs.readFileSync(new URL('../../src/logo.svg', import.meta.url), 'utf8').trim();
export const LOGO = LOGO_FILE.replace('<svg ', '<svg width="28" height="28" aria-hidden="true" ');
export const ICON = `data:image/svg+xml,${encodeURIComponent(LOGO_FILE)}`;

export function searchData(built: readonly Built[]): SearchData {
  return {
    pages: Object.fromEntries(built.map(({ page, markdown }) => [page.slug, { title: page.title, section: page.section, markdown }])),
    entries: built.flatMap((b) => b.rendered.entries),
  };
}

/** JSON inside a script tag: "<" is written as an escape, so a text can never end the tag. */
export const safeJson = (data: unknown): string => JSON.stringify(data).replaceAll('<', '\\u003c').replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');

function sideNav(mode: Mode, built: readonly Built[], current: string): string {
  const title = (slug: string): string => built.find((b) => b.page.slug === slug)?.page.title ?? slug;
  return SECTIONS.map((s) => `<p class="nav-title" id="nav-${s.pages[0]}">${e(s.title)}</p><ul aria-labelledby="nav-${s.pages[0]}">${s.pages.map((slug) => `<li><a href="${linkTo(mode, slug)}" data-page="${slug}"${slug === current ? ' aria-current="page"' : ''}>${e(slug === 'index' ? 'Overview' : title(slug))}</a></li>`).join('')}</ul>`).join('');
}

function article(mode: Mode, built: readonly Built[], { page, rendered }: Built): string {
  const at = ORDER.indexOf(page.slug);
  const neighbour = (offset: number, word: string, cls: string): string => {
    const other = built.find((b) => b.page.slug === ORDER[at + offset])?.page;
    return other ? `<a class="${cls}" href="${linkTo(mode, other.slug)}"><span>${word}</span>${e(other.title)}</a>` : '';
  };
  const parts = rendered.headings.filter((h) => h.level === 2 || h.level === 3);
  const toc = parts.length > 1 ? `<aside class="toc" aria-label="On this page"><p>On this page</p><ul>${parts.map((h) => `<li class="l${h.level}"><a href="#${mode === 'single' ? `${page.slug}.` : ''}${h.id}">${e(h.text)}</a></li>`).join('')}</ul></aside>` : '<aside class="toc" hidden></aside>';
  return `<article class="page" id="${mode === 'single' ? page.slug : 'top'}" data-page="${page.slug}" data-title="${e(page.title)}" tabindex="-1"><div class="text">
<div class="above"><p class="crumbs">${e(page.section)}</p><button type="button" class="copy-page">Copy page as Markdown</button></div>
<h1>${e(page.title)}</h1><p class="lead">${e(page.description)}</p>
${rendered.html}
<nav class="next" aria-label="Previous and next page">${neighbour(-1, 'Previous', 'prev')}${neighbour(1, 'Next', 'after')}</nav></div>${toc}</article>`;
}

function shell(mode: Mode, built: readonly Built[], shown: readonly Built[], assets: Assets, head: string, scripts: string): string {
  const first = shown[0]?.page;
  const title = mode === 'site' && first && first.slug !== 'index' ? `${first.title} | ProofCrew docs` : 'ProofCrew docs';
  return `<!DOCTYPE html>
<html lang="en" data-mode="${mode}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${e(title)}</title><meta name="description" content="${e(first?.description ?? '')}">
<link rel="icon" href="${ICON}">
${head}</head><body>
<a class="skip" href="#content">Skip to the text</a>
<header class="top"><button type="button" id="menu" aria-expanded="false" aria-controls="side">Menu</button><a class="logo" href="${assets.home ? e(assets.home) : linkTo(mode, 'index')}">${LOGO}<b>ProofCrew</b> <span>docs</span></a>
<button type="button" id="open-search"><span>Search the docs</span><kbd>/</kbd></button>${assets.home ? `<a class="get" href="${e(assets.home)}#download">Download</a>` : ''}<button type="button" id="theme" aria-label="Change between light and dark">Dark</button></header>
<div class="shell"><nav id="side" aria-label="All pages">${sideNav(mode, built, mode === 'site' ? first?.slug ?? '' : '')}<p class="version">Version ${e(assets.version)}</p></nav>
<main id="content">${shown.map((b) => article(mode, built, b)).join('\n')}</main></div>
<dialog id="search" aria-label="Search the docs"><form method="dialog"><label for="q" class="hide">Search</label><input id="q" type="search" placeholder="Search, for example: sandbox, budget, PC301" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="hits"><button type="submit">Close</button></form><ul id="hits" role="listbox" aria-label="Results"></ul><p id="search-note" role="status"></p></dialog>
<p id="said" class="hide" role="status"></p>
${scripts}</body></html>
`;
}

export function sitePage(built: readonly Built[], one: Built, assets: Assets): string {
  return shell('site', built, [one], assets, `<link rel="stylesheet" href="docs.css"><link rel="alternate" type="text/markdown" href="${one.page.slug}.md">\n`, '<script src="search-data.js" defer></script><script src="docs.js" defer></script>');
}

/** The offline page. The office puts the font and the picture in when it sends the page. */
export function singlePage(built: readonly Built[], assets: Assets): string {
  return shell('single', built, built, assets, `<style>${assets.css}</style>\n`, `<script>window.proofcrewDocs=${safeJson(searchData(built))}</script><script>${assets.client.replaceAll('</script', '<\\/script')}</script>`);
}

/** The short index for AI tools, in the form of llmstxt.org. */
export function llmsTxt(built: readonly Built[]): string {
  const list = SECTIONS.map((s) => `## ${s.title}\n\n${s.pages.map((slug) => { const page = built.find((b) => b.page.slug === slug)?.page; return `- [${page?.title ?? slug}](${slug}.md): ${page?.description ?? ''}`; }).join('\n')}`);
  return `# ProofCrew\n\n> A crew of AI agents that plans, builds, attacks and fixes a software project on the computer of the user. Plain code decides if the work is good.\n\n${list.join('\n\n')}\n`;
}
