// The order of the docs. It follows what a reader needs: learn, do, understand, manage, look up, repair.
export interface Section { readonly title: string; readonly pages: readonly string[] }

export const SECTIONS: readonly Section[] = [
  { title: 'Get started', pages: ['index', 'install', 'choose-ai', 'connect', 'first-project'] },
  { title: 'Guides', pages: ['write-a-goal', 'levels', 'access', 'rules', 'follow-the-work', 'try-the-product', 'changes-and-tickets', 'go-back', 'existing-project', 'mix-models', 'free-and-local', 'while-away', 'watch-a-live-app'] },
  { title: 'Understand it', pages: ['quality', 'screens', 'proof', 'enterprise', 'how-it-works', 'testing', 'the-crew'] },
  { title: 'Manage and protect', pages: ['security', 'data', 'network', 'cost-control', 'monitoring', 'company', 'update-and-remove'] },
  { title: 'Look up', pages: ['commands', 'options', 'settings', 'environment', 'files', 'errors', 'glossary'] },
  { title: 'Help', pages: ['troubleshooting', 'faq', 'get-help', 'limits', 'changelog'] },
];

export const ORDER: readonly string[] = SECTIONS.flatMap((s) => s.pages);
