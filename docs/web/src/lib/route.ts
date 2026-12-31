import { useEffect, useState } from 'react';

/** Every view has a plain name in the address: #pricing, #docs-install, #docs-install--step-3. */
export interface Route { readonly view: 'home' | 'docs'; readonly page: string; readonly anchor: string }

export function parseHash(hash: string, pages: ReadonlySet<string>): Route {
  let name = '';
  try { name = decodeURIComponent(hash.replace(/^#/, '')); } catch { name = ''; }
  if (name === 'docs') return { view: 'docs', page: 'first-project', anchor: '' };
  if (!name.startsWith('docs-')) return { view: 'home', page: '', anchor: name };
  const [page = '', anchor = ''] = name.slice(5).split('--');
  return { view: 'docs', page: pages.has(page) ? page : 'index', anchor: pages.has(page) ? anchor : '' };
}

export const docHref = (page: string, anchor = ''): string => `#docs-${page}${anchor ? `--${anchor}` : ''}`;

export function useRoute(pages: ReadonlySet<string>): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash, pages));
  useEffect(() => {
    const changed = (): void => setRoute(parseHash(window.location.hash, pages));
    window.addEventListener('hashchange', changed);
    return () => window.removeEventListener('hashchange', changed);
  }, [pages]);
  return route;
}
