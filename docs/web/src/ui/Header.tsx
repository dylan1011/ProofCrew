import { Menu, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DownloadButton } from '../landing/Download.tsx';
import { Brand, buttonClass } from './parts.tsx';

const LINKS = [['#features', 'Features'], ['#security', 'Security'], ['#docs', 'Docs'], ['#pricing', 'Pricing']] as const;
const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent);

export function Header({ view, onSearch }: { readonly view: 'home' | 'docs'; readonly onSearch: () => void }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const close = (): void => setOpen(false);
    window.addEventListener('hashchange', close);
    return () => window.removeEventListener('hashchange', close);
  }, []);
  const link = (name: string): string => `flex min-h-11 items-center rounded-md px-3 text-[15px] font-medium transition-all duration-200 hover:text-ink hover:underline hover:decoration-lamp hover:decoration-4 hover:underline-offset-8 ${name === 'Docs' && view === 'docs' ? 'text-ink underline decoration-lamp decoration-4 underline-offset-8' : 'text-mute'}`;
  return (
    <header className="sticky top-0 z-40 border-b-2 border-line bg-canvas">
      <div className="mx-auto flex h-16 max-w-[1320px] items-center gap-2 px-4 sm:px-6">
        <a href="#top" className="flex min-h-11 items-center rounded-md"><Brand note={view === 'docs' ? 'docs' : undefined} /></a>
        <nav aria-label="Main" className="ml-4 hidden md:flex">{LINKS.map(([href, name]) => <a key={name} href={href} aria-current={name === 'Docs' && view === 'docs' ? 'page' : undefined} className={link(name)}>{name}</a>)}</nav>
        <button type="button" onClick={onSearch} aria-label="Search the docs" className="ml-auto flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2.5 rounded-md border-2 border-line bg-card px-3 text-sm text-mute transition-all duration-200 hover:border-edge hover:text-ink">
          <Search className="size-4" aria-hidden /><span className="hidden lg:inline">Search the docs</span><kbd className="hidden rounded-sm border border-line px-1.5 font-mono text-xs lg:inline">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
        </button>
        <a href="#office" className={buttonClass('second', 'max-lg:hidden')}>See the office</a>
        <DownloadButton short className="max-[400px]:hidden" />
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="menu" aria-label="Menu" className="flex size-11 cursor-pointer items-center justify-center rounded-md text-mute hover:text-ink md:hidden">{open ? <X className="size-5" /> : <Menu className="size-5" />}</button>
      </div>
      {open && <nav id="menu" aria-label="Main, small screen" className="grid border-t border-line px-3 py-2 md:hidden">{[...LINKS, ['#download', 'Download'] as const].map(([href, name]) => <a key={name} href={href} onClick={() => setOpen(false)} className={link(name)}>{name}</a>)}</nav>}
    </header>
  );
}
