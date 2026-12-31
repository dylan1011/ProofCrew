import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import site from 'virtual:site';
import { DocsView } from './docs/DocsView.tsx';
import { Landing } from './landing/Landing.tsx';
import { useRoute } from './lib/route.ts';
import { Header } from './ui/Header.tsx';
import { Search } from './ui/Search.tsx';
import { ToastProvider } from './ui/toast.tsx';

export function App() {
  const pages = useMemo(() => new Set(site.pages.map((p) => p.slug)), []);
  const route = useRoute(pages);
  const [searching, setSearching] = useState(false);
  const shown = useRef('');
  const close = useCallback(() => setSearching(false), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const typing = e.target instanceof HTMLElement && e.target.matches('input, textarea, select');
      if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !typing)) { e.preventDefault(); setSearching((s) => (e.key === '/' ? true : !s)); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // A new view begins at its place: the named section, or the top.
  useEffect(() => {
    const place = route.anchor ? document.getElementById(route.view === 'docs' ? `d-${route.anchor}` : route.anchor) : null;
    const here = `${route.view}/${route.page}`, behavior = shown.current === here ? 'auto' : 'instant';
    shown.current = here;
    if (place) place.scrollIntoView({ behavior }); else window.scrollTo({ top: 0, behavior });
  }, [route]);

  return (
    <ToastProvider>
      <a href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }} className="fixed top-2 left-2 z-50 -translate-y-20 rounded-md bg-brand px-4 py-3 font-bold text-card focus:translate-y-0">Skip to the text</a>
      <Header view={route.view} onSearch={() => setSearching(true)} />
      {route.view === 'docs' ? <DocsView page={route.page} /> : <Landing />}
      <Search open={searching} onClose={close} />
    </ToastProvider>
  );
}
