// Markdown to HTML. Raw HTML in a page is not allowed and is shown as text.
import MarkdownIt from 'markdown-it';

export type Mode = 'site' | 'single';
export interface Heading { readonly level: number; readonly id: string; readonly text: string }
export interface Entry { readonly page: string; readonly id: string; readonly heading: string; readonly text: string }
export interface Rendered { readonly html: string; readonly headings: readonly Heading[]; readonly entries: readonly Entry[] }

export const escapeHtml = (text: string): string => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
export const slugOf = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
export const plain = (markdown: string): string => markdown.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*]/g, '');

/** Where a link to another page goes: a file on the website, or a place inside the one offline page. */
export function linkTo(mode: Mode, slug: string, anchor = ''): string {
  if (mode === 'site') return `${slug}.html${anchor ? `#${anchor}` : ''}`;
  return `#${slug}${anchor ? `.${anchor}` : ''}`;
}

const NOTES = { note: 'Note', tip: 'Tip', warning: 'Important', danger: 'Warning' } as const;
type NoteKind = keyof typeof NOTES;
const isNote = (kind: string): kind is NoteKind => Object.hasOwn(NOTES, kind);

export type Block =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'note'; readonly note: NoteKind; readonly title: string; readonly text: string }
  | { readonly kind: 'tabs'; readonly group: string; readonly tabs: readonly { readonly name: string; readonly text: string }[] };

/** Finds the ::: blocks. Lines inside a code block are never special. */
export function blocks(slug: string, source: string): Block[] {
  const out: Block[] = [];
  let text: string[] = [];
  let open: { kind: string; title: string; lines: string[] } | null = null;
  let fence = false;
  const flush = (): void => { if (text.join('').trim()) out.push({ kind: 'text', text: text.join('\n') }); text = []; };
  for (const line of source.split('\n')) {
    if (line.startsWith('```')) fence = !fence;
    const mark = fence ? null : /^:::\s*(\w*)\s*(.*)$/.exec(line);
    if (!mark) { (open ? open.lines : text).push(line); continue; }
    const [, kind = '', title = ''] = mark;
    if (kind) {
      if (open) throw new Error(`${slug}.md: a ::: block begins inside another one`);
      if (kind !== 'tabs' && !isNote(kind)) throw new Error(`${slug}.md: unknown block ":::${kind}"`);
      flush();
      open = { kind, title, lines: [] };
    } else if (open) {
      out.push(finish(slug, open));
      open = null;
    } else throw new Error(`${slug}.md: a ::: block ends, but none is open`);
  }
  if (open) throw new Error(`${slug}.md: the block ":::${open.kind}" has no end`);
  if (fence) throw new Error(`${slug}.md: a code block has no end`);
  flush();
  return out;
}

function finish(slug: string, block: { kind: string; title: string; lines: string[] }): Block {
  const body = block.lines.join('\n').trim();
  if (isNote(block.kind)) return { kind: 'note', note: block.kind, title: block.title || NOTES[block.kind], text: body };
  const tabs = body.split(/^@tab\s+/m).slice(1).map((part) => { const end = part.indexOf('\n'); return { name: part.slice(0, end).trim(), text: part.slice(end + 1).trim() }; });
  if (tabs.length < 2 || !block.title) throw new Error(`${slug}.md: a tabs block needs a name and two or more tabs`);
  return { kind: 'tabs', group: block.title, tabs };
}

/** The page as clean Markdown, for "Copy page" and for AI tools. */
export function toMarkdown(slug: string, title: string, source: string): string {
  const body = blocks(slug, source).map((b) => {
    if (b.kind === 'text') return b.text.trim();
    if (b.kind === 'note') return `> **${b.title}.** ${b.text.replaceAll('\n', '\n> ')}`;
    return b.tabs.map((t) => `**${t.name}**\n\n${t.text}`).join('\n\n');
  }).join('\n\n');
  return `# ${title}\n\n${body.replace(/^(#{2,4} .*?)\s*\{#[\w-]+\}$/gm, '$1')}\n`;
}

export function render(slug: string, source: string, mode: Mode): Rendered {
  const headings: Heading[] = [];
  const entries: Entry[] = [];
  const idOf = (id: string): string => (mode === 'single' ? `${slug}.${id}` : id);
  let current: { id: string; heading: string; parts: string[] } = { id: '', heading: '', parts: [] };
  const close = (): void => { entries.push({ page: slug, id: current.id, heading: current.heading, text: current.parts.join(' ').replace(/\s+/g, ' ').trim() }); };

  const md = new MarkdownIt({ html: false, linkify: false, typographer: false });
  md.core.ruler.push('docs', (state) => {
    let labels: string[] = [];
    let column = 0;
    let inHead = false;
    state.tokens.forEach((token, i) => {
      const inline = state.tokens[i + 1];
      if (token.type === 'heading_open' && inline?.type === 'inline') {
        const own = /\s*\{#([\w-]+)\}$/.exec(inline.content);
        const last = inline.children?.at(-1);
        if (own && last) { last.content = last.content.replace(/\s*\{#[\w-]+\}$/, ''); inline.content = inline.content.slice(0, own.index); }
        const text = plain(inline.content);
        const id = own?.[1] ?? slugOf(text);
        headings.push({ level: Number(token.tag.slice(1)), id, text });
        token.attrSet('id', idOf(id));
        close();
        current = { id, heading: text, parts: [] };
      } else if (token.type === 'inline' && state.tokens[i - 1]?.type !== 'heading_open') current.parts.push(plain(token.content));
      else if (token.type === 'fence') current.parts.push(token.content);
      // Every cell knows its column title, so a table can be read on a narrow phone.
      if (token.type === 'thead_open') { inHead = true; labels = []; }
      if (token.type === 'thead_close') inHead = false;
      if (token.type === 'tr_open') column = 0;
      if (token.type === 'th_open' && inHead) { labels.push(plain(inline?.content ?? '')); token.attrSet('scope', 'col'); }
      if (token.type === 'td_open') { const label = labels[column]; if (label && column > 0 && labels.length > 2) token.attrSet('data-label', label); column += 1; }
    });
  });
  md.renderer.rules['heading_close'] = (tokens, i) => {
    const id = String(tokens[i - 2]?.attrGet('id') ?? '');
    const text = tokens[i - 1]?.content ?? '';
    return `<a class="anchor" href="#${escapeHtml(id)}" aria-label="Link to ${escapeHtml(plain(text))}">#</a></${tokens[i]?.tag ?? 'h2'}>\n`;
  };
  md.renderer.rules['fence'] = (tokens, i) => {
    const token = tokens[i];
    const code = (token?.content ?? '').replace(/\n$/, '');
    return `<div class="code"><pre tabindex="0"><code>${escapeHtml(code)}</code></pre><button type="button" class="copy">Copy</button></div>\n`;
  };
  md.renderer.rules['table_open'] = () => '<div class="scroll"><table>\n';
  md.renderer.rules['table_close'] = () => '</table></div>\n';
  md.renderer.rules['link_open'] = (tokens, i, options, _env, self) => {
    const token = tokens[i];
    if (!token) return '';
    const href = String(token.attrGet('href') ?? '');
    const inside = /^([\w-]+)\.md(?:#([\w-]+))?$/.exec(href);
    if (inside?.[1]) token.attrSet('href', linkTo(mode, inside[1], inside[2]));
    else { token.attrSet('target', '_blank'); token.attrSet('rel', 'noopener noreferrer'); }
    return self.renderToken(tokens, i, options);
  };
  md.renderer.rules['image'] = (tokens, i) => {
    const token = tokens[i];
    const name = String(token?.attrGet('src') ?? '');
    return `<img src="${mode === 'single' ? '/*PHOTO*/' : escapeHtml(name)}" alt="${escapeHtml(token?.content ?? '')}" width="1200" height="728" class="hero">`;
  };

  const html = blocks(slug, source).map((b, n) => {
    if (b.kind === 'text') return md.render(b.text);
    if (b.kind === 'note') { current.parts.push(b.title); return `<div class="note ${b.note}" role="note"><p class="note-title">${escapeHtml(b.title)}</p>${md.render(b.text)}</div>\n`; }
    const base = `${slug}-t${n}`;
    const buttons = b.tabs.map((t, k) => `<button type="button" role="tab" id="${base}-${k}" aria-controls="${base}-${k}p" aria-selected="${k === 0}" tabindex="${k === 0 ? 0 : -1}" data-name="${escapeHtml(t.name)}">${escapeHtml(t.name)}</button>`).join('');
    // Without a script every panel stays visible, each with its name.
    const panels = b.tabs.map((t, k) => { current.parts.push(t.name); return `<div role="tabpanel" id="${base}-${k}p" aria-labelledby="${base}-${k}"><p class="tab-name">${escapeHtml(t.name)}</p>${md.render(t.text)}</div>`; }).join('');
    return `<div class="tabs" data-group="${escapeHtml(b.group)}"><div role="tablist" aria-label="Choose">${buttons}</div>${panels}</div>\n`;
  }).join('');
  close();
  return { html, headings, entries: entries.filter((e) => e.id || e.text) };
}
