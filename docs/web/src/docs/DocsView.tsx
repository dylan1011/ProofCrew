import { ArrowLeft, ArrowRight, ChevronRight, ListTree, Search } from 'lucide-react';
import { memo, useEffect, useMemo, useRef, useState, type MouseEvent as Click } from 'react';
import site from 'virtual:site';
import { docHref } from '../lib/route.ts';
import type { DocPage, Heading } from '../lib/types.ts';
import { useToast } from '../ui/toast.tsx';
import { STEPS } from './tutorial.ts';
import { Tutorial } from './Tutorial.tsx';

const sections = [...new Set(site.pages.map((p) => p.section))].map((title) => ({ title, pages: site.pages.filter((p) => p.section === title) }));
const nameOf = (p: DocPage): string => (p.slug === 'index' ? 'Overview' : p.title);

function Sidebar({ page }: { readonly page: DocPage }) {
  const [filter, setFilter] = useState('');
  const [closed, setClosed] = useState<ReadonlySet<string>>(() => new Set(sections.map((s) => s.title).filter((t) => t !== page.section && t !== 'Get started')));
  useEffect(() => { setClosed((c) => (c.has(page.section) ? new Set([...c].filter((t) => t !== page.section)) : c)); }, [page.section]);
  const word = filter.trim().toLowerCase();
  const shown = sections.map((s) => ({ ...s, pages: s.pages.filter((p) => !word || nameOf(p).toLowerCase().includes(word) || p.description.toLowerCase().includes(word)) })).filter((s) => s.pages.length);
  return (
    <nav aria-label="All pages">
      <label className="flex items-center gap-2.5 rounded-lg border border-line bg-card px-3 transition-all duration-200 focus-within:border-brand"><Search className="size-4 shrink-0 text-mute" aria-hidden /><span className="sr-only">Filter the pages</span><input id="filter" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter pages" autoComplete="off" className="h-11 w-full bg-transparent text-base outline-none placeholder:text-mute lg:text-sm" /></label>
      <div className="mt-4 grid gap-1">
        {shown.map((s) => {
          const open = Boolean(word) || !closed.has(s.title);
          return (
            <div key={s.title}>
              <button type="button" aria-expanded={open} onClick={() => setClosed((c) => { const next = new Set(c); if (!next.delete(s.title)) next.add(s.title); return next; })} className="flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-left text-sm font-semibold transition-all duration-200 hover:bg-canvas-deep"><ChevronRight className={`size-3.5 text-mute transition-all duration-200 ${open ? 'rotate-90' : ''}`} aria-hidden />{s.title}</button>
              {open && <ul className="mb-2 ml-[15px] border-l border-line">{s.pages.map((p) => { const on = p.slug === page.slug; return <li key={p.slug}><a href={docHref(p.slug)} aria-current={on ? 'page' : undefined} className={`-ml-px flex min-h-9 items-center border-l-2 py-1 pr-2 pl-4 text-sm transition-all duration-200 ${on ? 'border-lamp bg-lamp-soft font-medium text-ink' : 'border-transparent text-mute hover:border-edge hover:text-ink'}`}>{nameOf(p)}</a></li>; })}</ul>}
            </div>
          );
        })}
        {!shown.length && <p className="px-2 py-4 text-sm text-mute">No page has this word. Press / to search inside the text.</p>}
      </div>
    </nav>
  );
}

/** The last heading above the upper part of the window is the current one. At the end of the page, it is the last heading. */
function useCurrent(ids: readonly string[]): string {
  const [current, setCurrent] = useState(ids[0] ?? '');
  useEffect(() => {
    let waiting = 0;
    const look = (): void => {
      waiting = 0;
      const end = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      const above = ids.filter((id) => (document.getElementById(`d-${id}`)?.getBoundingClientRect().top ?? Infinity) < 140);
      setCurrent((end && window.scrollY > 0 ? ids.at(-1) : above.at(-1)) ?? ids[0] ?? '');
    };
    const later = (): void => { waiting ||= requestAnimationFrame(look); };
    look();
    window.addEventListener('scroll', later, { passive: true });
    window.addEventListener('resize', later);
    return () => { cancelAnimationFrame(waiting); window.removeEventListener('scroll', later); window.removeEventListener('resize', later); };
  }, [ids]);
  return current;
}

function OnThisPage({ page, headings }: { readonly page: string; readonly headings: readonly Heading[] }) {
  const ids = useMemo(() => headings.map((h) => h.id), [headings]);
  const current = useCurrent(ids);
  if (headings.length < 2) return null;
  return <nav aria-label="On this page"><p className="text-sm font-semibold">On this page</p><ul className="mt-3 border-l border-line">{headings.map((h) => <li key={h.id}><a href={docHref(page, h.id)} onClick={() => document.getElementById(`d-${h.id}`)?.scrollIntoView()} aria-current={h.id === current ? 'location' : undefined} className={`-ml-px block border-l-2 py-1.5 pr-1 text-sm leading-snug transition-all duration-200 ${h.level === 3 ? 'pl-7' : 'pl-4'} ${h.id === current ? 'border-lamp text-ink' : 'border-transparent text-mute hover:text-ink'}`}>{h.text}</a></li>)}</ul></nav>;
}

/** The HTML comes from our own Markdown files at build time. Raw HTML is not allowed in them. */
const Article = memo(function Article({ html }: { readonly html: string }) {
  const { copy } = useToast();
  const box = useRef<HTMLDivElement>(null);
  const pick = (tab: HTMLElement): void => {
    const group = tab.closest('.tabs');
    group?.querySelectorAll<HTMLElement>('[role=tab]').forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(t.getAttribute('aria-controls') ?? '');
      if (panel) panel.hidden = !on;
    });
  };
  useEffect(() => {
    const root = box.current;
    if (!root) return undefined;
    root.querySelectorAll<HTMLElement>('.tabs [role=tab]:first-child').forEach(pick);
    const onKey = (e: KeyboardEvent): void => {
      const tab = e.target instanceof HTMLElement && e.target.matches('[role=tab]') ? e.target : null;
      if (!tab || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
      const all = [...(tab.parentElement?.querySelectorAll<HTMLElement>('[role=tab]') ?? [])];
      const next = all[(all.indexOf(tab) + (e.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length];
      if (next) { e.preventDefault(); pick(next); next.focus(); }
    };
    root.addEventListener('keydown', onKey);
    return () => root.removeEventListener('keydown', onKey);
  }, [html]);
  const onClick = (e: Click): void => {
    if (!(e.target instanceof HTMLElement)) return;
    const tab = e.target.closest<HTMLElement>('[role=tab]');
    if (tab) pick(tab);
    const button = e.target.closest('.copy');
    if (button) void copy(button.parentElement?.querySelector('code')?.textContent ?? '');
  };
  return <div ref={box} className="prose" onClick={onClick} dangerouslySetInnerHTML={{ __html: html }} />;
});

const STEP_HEADINGS: readonly Heading[] = STEPS.map((s) => ({ level: 2, id: s.id, text: s.title }));

export function DocsView({ page: slug }: { readonly page: string }) {
  const at = Math.max(0, site.pages.findIndex((p) => p.slug === slug));
  const page = site.pages[at];
  const headings = useMemo(() => (slug === 'first-project' ? STEP_HEADINGS : (page?.headings ?? []).filter((h) => h.level === 2 || h.level === 3)), [slug, page]);
  const [menu, setMenu] = useState(false);
  useEffect(() => setMenu(false), [slug]);
  if (!page) return <main id="main" className="p-10">This page does not exist.</main>;
  const side = (other: DocPage | undefined, word: 'Previous' | 'Next') => (other
    ? <a href={docHref(other.slug)} className={`panel live block p-5 ${word === 'Next' ? 'text-right sm:col-start-2' : ''}`}><span className={`flex items-center gap-2 text-sm text-mute ${word === 'Next' ? 'justify-end' : ''}`}>{word === 'Previous' && <ArrowLeft className="size-4" aria-hidden />}{word}{word === 'Next' && <ArrowRight className="size-4" aria-hidden />}</span><b className="mt-1 block font-semibold">{nameOf(other)}</b></a> : null);
  return (
    <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:grid lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-12 xl:grid-cols-[250px_minmax(0,1fr)_210px]">
      <aside className="lg:sticky lg:top-16 lg:h-[calc(100dvh-4rem)] lg:overflow-y-auto lg:py-8 lg:pr-2">
        <button type="button" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-controls="pages" className="mt-4 flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-lg border border-line bg-card px-4 text-sm font-medium lg:hidden"><ListTree className="size-4 text-mute" aria-hidden />All pages<ChevronRight className={`ml-auto size-4 text-mute transition-all duration-200 ${menu ? 'rotate-90' : ''}`} aria-hidden /></button>
        <div id="pages" className={`${menu ? 'mt-3 block' : 'hidden'} lg:block`}><Sidebar page={page} /></div>
      </aside>
      <main id="main" tabIndex={-1} className="py-8 lg:py-10">
        <article className="mx-auto max-w-[740px]">
          <p className="font-bold text-brand">{page.section}</p>
          <h1 className="mt-2 text-4xl font-display font-bold tracking-tight sm:text-[2.75rem] sm:leading-[1.08]">{nameOf(page)}</h1>
          <p className="mt-4 mb-8 text-lg text-pretty text-mute">{page.slug === 'first-project' ? 'From an empty folder to a finished booking page. Do one step, mark it, and go on.' : page.description}</p>
          {page.slug === 'first-project' ? <Tutorial /> : <Article key={page.slug} html={page.html} />}
          <nav aria-label="Previous and next page" className="mt-16 grid gap-4 border-t border-line pt-8 sm:grid-cols-2">{side(site.pages[at - 1], 'Previous')}{side(site.pages[at + 1], 'Next')}</nav>
        </article>
      </main>
      <aside className="hidden xl:sticky xl:top-16 xl:block xl:h-[calc(100dvh-4rem)] xl:overflow-y-auto xl:py-11"><OnThisPage key={page.slug} page={page.slug} headings={headings} /></aside>
    </div>
  );
}
