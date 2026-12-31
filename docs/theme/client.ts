// The script of the docs. Without it, every page can still be read.
interface DocsEntry { page: string; id: string; heading: string; text: string }
interface DocsData { pages: Record<string, { title: string; section: string; markdown: string }>; entries: DocsEntry[] }

(() => {
  const root = document.documentElement;
  const single = root.dataset['mode'] === 'single';
  const data: DocsData = (window as Window & { proofcrewDocs?: DocsData }).proofcrewDocs ?? { pages: {}, entries: [] };
  const need = <T extends HTMLElement>(id: string, type: new () => T): T => {
    const node = document.getElementById(id);
    if (!(node instanceof type)) throw new Error(`The docs page has no ${id}`);
    return node;
  };
  const say = (text: string): void => { need('said', HTMLElement).textContent = text; };

  // Private windows can block the storage. The choice then lasts only for this visit.
  const memory = new Map<string, string>();
  const load = (key: string): string | null => { try { return localStorage.getItem(`proofcrew-docs-${key}`); } catch { return memory.get(key) ?? null; } };
  const save = (key: string, value: string): void => { memory.set(key, value); try { localStorage.setItem(`proofcrew-docs-${key}`, value); } catch { say('Your browser does not save this choice.'); } };

  // Light and dark
  const theme = need('theme', HTMLButtonElement);
  const isDark = (): boolean => (root.dataset['theme'] ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';
  const showTheme = (): void => { theme.textContent = isDark() ? 'Light' : 'Dark'; };
  const saved = load('theme');
  if (saved === 'light' || saved === 'dark') root.dataset['theme'] = saved;
  theme.addEventListener('click', () => { const next = isDark() ? 'light' : 'dark'; root.dataset['theme'] = next; save('theme', next); showTheme(); });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', showTheme);
  showTheme();

  // Menu on small screens
  const menu = need('menu', HTMLButtonElement);
  const setMenu = (open: boolean): void => { document.body.classList.toggle('menu-open', open); menu.setAttribute('aria-expanded', String(open)); menu.textContent = open ? 'Close' : 'Menu'; };
  menu.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));

  // Copy
  const copy = async (text: string): Promise<boolean> => {
    try { await navigator.clipboard.writeText(text); return true; } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.className = 'hide';
      document.body.append(area);
      area.select();
      const done = document.execCommand('copy');
      area.remove();
      return done;
    }
  };
  const answer = (button: HTMLButtonElement, ok: boolean): void => {
    const before = button.dataset['label'] ?? button.textContent ?? '';
    button.dataset['label'] = before;
    button.textContent = ok ? 'Copied' : 'Select and copy';
    say(ok ? 'Copied' : 'Copying is blocked in this browser. Select the text and copy it.');
    setTimeout(() => { button.textContent = before; }, 1800);
  };
  document.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest('button') : null;
    if (!button) return;
    if (button.classList.contains('copy')) void copy(button.previousElementSibling?.textContent ?? '').then((ok) => answer(button, ok));
    if (button.classList.contains('copy-page')) void copy(data.pages[button.closest('article')?.dataset['page'] ?? '']?.markdown ?? '').then((ok) => answer(button, ok));
  });

  // Tabs. One choice, for example "Mac", changes every group of the same kind on all pages.
  const groups = [...document.querySelectorAll<HTMLElement>('.tabs')];
  const pick = (group: HTMLElement, name: string): boolean => {
    const tabs = [...group.querySelectorAll<HTMLButtonElement>('[role=tab]')];
    if (!tabs.some((t) => t.dataset['name'] === name)) return false;
    for (const tab of tabs) {
      const on = tab.dataset['name'] === name;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(tab.getAttribute('aria-controls') ?? '');
      if (panel) panel.hidden = !on;
    }
    return true;
  };
  const guess = (): string => (/Mac/.test(navigator.userAgent) ? 'Mac' : /Windows/.test(navigator.userAgent) ? 'Windows' : /Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent) ? 'Linux' : 'Codespaces');
  for (const group of groups) {
    const kind = group.dataset['group'] ?? '';
    group.classList.add('ready');
    const first = group.querySelector<HTMLButtonElement>('[role=tab]')?.dataset['name'] ?? '';
    if (!pick(group, load(`tab-${kind}`) ?? (kind === 'os' ? guess() : first))) pick(group, first);
    const choose = (tab: HTMLButtonElement): void => {
      const name = tab.dataset['name'] ?? '';
      const before = tab.getBoundingClientRect().top;
      for (const other of groups) if (other.dataset['group'] === kind) pick(other, name);
      save(`tab-${kind}`, name);
      tab.focus({ preventScroll: true });
      scrollBy({ top: tab.getBoundingClientRect().top - before, behavior: 'instant' });
    };
    group.addEventListener('click', (event) => { const tab = event.target instanceof Element ? event.target.closest('[role=tab]') : null; if (tab instanceof HTMLButtonElement) choose(tab); });
    group.addEventListener('keydown', (event) => {
      if (!(event.target instanceof HTMLButtonElement) || event.target.getAttribute('role') !== 'tab') return;
      const tabs = [...group.querySelectorAll<HTMLButtonElement>('[role=tab]')];
      const at = tabs.indexOf(event.target);
      const next = { ArrowRight: tabs[(at + 1) % tabs.length], ArrowLeft: tabs[(at - 1 + tabs.length) % tabs.length], Home: tabs[0], End: tabs.at(-1) }[event.key];
      if (next) { event.preventDefault(); choose(next); }
    });
  }

  // "On this page" follows the reader.
  let watcher: IntersectionObserver | null = null;
  const follow = (article: HTMLElement): void => {
    watcher?.disconnect();
    const items = [...article.querySelectorAll<HTMLAnchorElement>('.toc a')];
    watcher = new IntersectionObserver((list) => {
      const now = list.find((x) => x.isIntersecting)?.target.id;
      if (!now) return;
      for (const a of items) { if (decodeURIComponent(a.hash.slice(1)) === now) { a.setAttribute('aria-current', 'true'); a.scrollIntoView({ block: 'nearest' }); } else a.removeAttribute('aria-current'); }
    }, { rootMargin: '-70px 0px -75% 0px' });
    for (const h of article.querySelectorAll('h2[id],h3[id]')) watcher.observe(h);
  };

  // The offline page holds all pages. The address after "#" says which one is shown.
  const articles = [...document.querySelectorAll<HTMLElement>('article.page')];
  const route = (first: boolean): void => {
    const hash = decodeURIComponent(location.hash.slice(1));
    if (hash === 'content') return;
    const target = hash ? document.getElementById(hash) : null;
    const article = target?.closest<HTMLElement>('article.page') ?? articles[0];
    if (!article) return;
    const changed = article.hidden || first;
    for (const a of articles) a.hidden = a !== article;
    for (const a of document.querySelectorAll<HTMLAnchorElement>('#side a')) { if (a.dataset['page'] === article.dataset['page']) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
    document.title = article.dataset['page'] === 'index' ? 'ProofCrew docs' : `${article.dataset['title'] ?? ''} | ProofCrew docs`;
    setMenu(false);
    if (changed) follow(article);
    if (target && target !== article) target.scrollIntoView({ behavior: 'instant' });
    else if (!first) { scrollTo({ top: 0, behavior: 'instant' }); article.focus({ preventScroll: true }); }
  };
  if (single) { route(true); addEventListener('hashchange', () => route(false)); } else if (articles[0]) follow(articles[0]);
  document.querySelector('#side a[aria-current]')?.scrollIntoView({ block: 'nearest' });

  // Search. Every word must be found. A hit in a title counts more than a hit in the text.
  const dialog = need('search', HTMLDialogElement);
  const input = need('q', HTMLInputElement);
  const hits = need('hits', HTMLUListElement);
  const note = need('search-note', HTMLElement);
  const lower = data.entries.map((x) => ({ entry: x, title: (data.pages[x.page]?.title ?? '').toLowerCase(), heading: x.heading.toLowerCase(), text: x.text.toLowerCase() }));
  const mark = (node: HTMLElement, text: string, terms: readonly string[]): void => {
    const pattern = new RegExp(`(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
    for (const part of text.split(pattern)) {
      if (terms.includes(part.toLowerCase())) { const m = document.createElement('mark'); m.textContent = part; node.append(m); } else node.append(part);
    }
  };
  let active = 0;
  const select = (n: number): void => {
    const all = [...hits.children];
    if (!all.length) { input.removeAttribute('aria-activedescendant'); return; }
    active = (n + all.length) % all.length;
    all.forEach((li, i) => li.setAttribute('aria-selected', String(i === active)));
    all[active]?.scrollIntoView({ block: 'nearest' });
    input.setAttribute('aria-activedescendant', `hit-${active}`);
  };
  const search = (): void => {
    const terms = [...new Set(input.value.toLowerCase().split(/\s+/).filter(Boolean))].slice(0, 8);
    hits.replaceChildren();
    if (!terms.length) { note.textContent = data.entries.length ? 'Write one or two words. An error code works too.' : 'The search is not available on this page.'; select(0); return; }
    const found = lower.flatMap((x) => {
      let score = 0;
      for (const t of terms) {
        const s = (x.heading.startsWith(t) ? 12 : x.heading.includes(t) ? 8 : 0) + (x.title.includes(t) ? 6 : 0) + (x.text.includes(t) ? 1 : 0);
        if (!s) return [];
        score += s;
      }
      return [{ entry: x.entry, score: score + (x.entry.id ? 0 : 2) }];
    }).sort((a, b) => b.score - a.score);
    found.slice(0, 12).forEach(({ entry }, i) => {
      const li = document.createElement('li');
      li.id = `hit-${i}`;
      li.setAttribute('role', 'option');
      const a = document.createElement('a');
      a.tabIndex = -1;
      a.href = single ? `#${entry.page}${entry.id ? `.${entry.id}` : ''}` : `${entry.page}.html${entry.id ? `#${entry.id}` : ''}`;
      const page = data.pages[entry.page];
      const top = document.createElement('b');
      mark(top, entry.heading || page?.title || entry.page, terms);
      const where = document.createElement('span');
      where.textContent = `${page?.section ?? ''} / ${page?.title ?? ''}`;
      const line = document.createElement('p');
      const at = Math.max(0, Math.min(...terms.map((t) => entry.text.toLowerCase().indexOf(t)).filter((n) => n >= 0), entry.text.length) - 40);
      mark(line, `${at ? '...' : ''}${entry.text.slice(at < entry.text.length ? at : 0, at + 150)}`, terms);
      a.append(top, where, line);
      a.addEventListener('click', () => dialog.close());
      li.append(a);
      hits.append(li);
    });
    note.textContent = found.length ? `${found.length} result${found.length === 1 ? '' : 's'}` : 'Nothing found. Try one shorter word.';
    select(0);
  };
  const openSearch = (): void => { setMenu(false); if (!dialog.open) dialog.showModal(); input.select(); search(); };
  need('open-search', HTMLButtonElement).addEventListener('click', openSearch);
  input.addEventListener('input', search);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); select(active + (event.key === 'ArrowDown' ? 1 : -1)); }
    if (event.key === 'Enter') { event.preventDefault(); hits.children[active]?.querySelector('a')?.click(); }
  });
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  addEventListener('keydown', (event) => {
    const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
    if ((event.key === '/' && !typing) || (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey))) { event.preventDefault(); openSearch(); }
    if (event.key === 'Escape' && document.body.classList.contains('menu-open')) { setMenu(false); menu.focus(); }
  });
})();
