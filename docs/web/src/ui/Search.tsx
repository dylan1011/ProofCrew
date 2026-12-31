import { BookOpen, CornerDownLeft, Search as Glass } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import site from 'virtual:site';
import { docHref } from '../lib/route.ts';

interface Hit { readonly href: string; readonly title: string; readonly place: string; readonly text: string }
const START: readonly Hit[] = [
  { href: '#docs', title: 'Build your first project', place: 'Interactive tutorial', text: 'From an empty folder to a finished booking page' },
  { href: '#download', title: 'Download ProofCrew', place: 'Website', text: 'Mac, Linux, Windows with WSL2, or in the browser' },
  { href: '#pricing', title: 'Pricing', place: 'Website', text: 'What each AI costs' },
  { href: docHref('troubleshooting'), title: 'Fix a problem', place: 'Help', text: 'What to do when something does not work' },
];
const names = new Map(site.pages.map((p) => [p.slug, p]));

function find(query: string): readonly Hit[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return START;
  return site.search.flatMap((e) => {
    const page = names.get(e.page);
    if (!page) return [];
    const head = `${page.title} ${e.heading}`.toLowerCase(), body = e.text.toLowerCase();
    if (!words.every((w) => head.includes(w) || body.includes(w))) return [];
    const score = words.reduce((n, w) => n + (e.heading.toLowerCase().includes(w) ? 6 : 0) + (page.title.toLowerCase().includes(w) ? 4 : 0) + (body.includes(w) ? 1 : 0), 0);
    const at = Math.max(0, body.indexOf(words[0] ?? '') - 30);
    return [{ score, hit: { href: docHref(e.page, e.id), title: e.heading || page.title, place: e.heading ? page.title : page.section, text: `${at ? '…' : ''}${e.text.slice(at, at + 110)}` } }];
  }).sort((a, b) => b.score - a.score).slice(0, 12).map((x) => x.hit);
}

export function Search({ open, onClose }: { readonly open: boolean; readonly onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  const [at, setAt] = useState(0);
  const late = useDeferredValue(query);
  const hits = useMemo(() => find(late), [late]);
  useEffect(() => {
    const d = box.current;
    if (!d) return;
    if (open && !d.open) { setQuery(''); setAt(0); d.showModal(); }
    if (!open && d.open) d.close();
  }, [open]);
  useEffect(() => { document.getElementById(`hit-${at}`)?.scrollIntoView({ block: 'nearest' }); }, [at]);
  const go = (hit: Hit | undefined): void => { if (!hit) return; onClose(); window.location.hash = hit.href; };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setAt((n) => Math.min(n + 1, hits.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setAt((n) => Math.max(n - 1, 0)); }
    if (e.key === 'Enter') { e.preventDefault(); go(hits[at]); }
  };
  return (
    <dialog ref={box} onClose={onClose} onClick={(e) => { if (e.target === box.current) onClose(); }} aria-label="Search" className="mx-auto mt-[12vh] w-[min(640px,calc(100vw-32px))] rounded-lg border-2 border-ink bg-card p-0 text-ink shadow-float backdrop:bg-ink/55">
      <div className="flex items-center gap-3 border-b border-line px-4">
        <Glass className="size-4 shrink-0 text-mute" aria-hidden />
        <input id="search" value={query} onChange={(e) => { setQuery(e.target.value); setAt(0); }} onKeyDown={onKey} role="combobox" aria-expanded aria-controls="hits" aria-activedescendant={hits.length ? `hit-${at}` : undefined} aria-label="Search the docs" placeholder="Search the docs, for example: sandbox, budget, PC301" autoComplete="off" spellCheck={false} className="h-14 w-full bg-transparent text-base outline-none placeholder:text-mute" />
        <button type="button" onClick={onClose} className="min-h-11 cursor-pointer rounded-md px-2 text-[13px] text-mute transition-all duration-200 hover:text-ink">Close</button>
      </div>
      <ul id="hits" role="listbox" aria-label="Results" className="max-h-[52vh] overflow-y-auto p-2">
        {hits.map((h, i) => (
          <li key={h.href} id={`hit-${i}`} role="option" aria-selected={i === at} onMouseMove={() => setAt(i)} onClick={() => go(h)} className={`flex cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 ${i === at ? 'bg-lamp-soft' : ''}`}>
            <BookOpen className="size-4 shrink-0 text-mute" aria-hidden />
            <span className="min-w-0 flex-1"><span className="flex gap-2 text-sm"><b className="truncate font-medium">{h.title}</b><span className="shrink-0 text-mute">{h.place}</span></span><span className="block truncate text-[13px] text-mute">{h.text}</span></span>
            {i === at && <CornerDownLeft className="size-4 shrink-0 text-brand" aria-hidden />}
          </li>
        ))}
      </ul>
      {!hits.length && <p className="px-5 pb-6 text-sm text-mute">No page about “{query}” yet. Try one shorter word.</p>}
    </dialog>
  );
}
