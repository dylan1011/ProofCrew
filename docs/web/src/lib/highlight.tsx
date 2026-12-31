import type { ReactNode } from 'react';
import type { Lang } from './types.ts';

type Kind = 'comment' | 'string' | 'key' | 'number' | 'word' | 'flag' | 'plain';
const COLORS: Readonly<Record<Kind, string>> = { comment: 'text-screen-mute', string: 'text-screen-good', key: 'text-screen-cool', number: 'text-screen-warm', word: 'text-screen-warm', flag: 'text-screen-cool', plain: '' };

const STRING = `"(?:[^"\\\\\\n]|\\\\.)*"|'(?:[^'\\\\\\n]|\\\\.)*'|\`(?:[^\`\\\\]|\\\\.)*\``;
const RULES: Readonly<Record<Exclude<Lang, 'text'>, readonly (readonly [Kind, string])[]>> = {
  sh: [['comment', '(?<=^|\\s)#[^\\n]*'], ['string', STRING], ['flag', '(?<=\\s)--?[a-zA-Z][\\w-]*'], ['word', '(?<=^|\\n|&& |\\| )(?:sudo |)[a-z][\\w-]*']],
  ts: [['comment', '//[^\\n]*'], ['string', STRING], ['word', '\\b(?:import|from|const|let|await|async|for|of|if|new|return|throw|type|interface|as)\\b'], ['number', '\\b\\d[\\d_]*\\b']],
  py: [['comment', '#[^\\n]*'], ['string', `[fr]?(?:${STRING})`], ['word', '\\b(?:import|from|with|as|for|in|if|not|and|raise|return|def|print|open)\\b'], ['number', '\\b\\d+\\b']],
  json: [['key', '"[^"\\n]*"(?=\\s*:)'], ['string', STRING], ['number', '-?\\b\\d[\\d.]*\\b'], ['word', '\\b(?:true|false|null)\\b']],
};

/** Splits one text into colored parts. Text stays text, so nothing in it can become code of the page. */
export function highlight(code: string, lang: Lang): ReactNode[] {
  if (lang === 'text') return [code];
  const rules = RULES[lang];
  const all = new RegExp(rules.map(([, r]) => `(${r})`).join('|'), 'g');
  const out: ReactNode[] = [];
  let at = 0;
  for (const m of code.matchAll(all)) {
    const kind = rules[m.slice(1).findIndex((g) => g !== undefined)]?.[0] ?? 'plain';
    if (m.index > at) out.push(code.slice(at, m.index));
    out.push(<span key={m.index} className={COLORS[kind]}>{m[0]}</span>);
    at = m.index + m[0].length;
  }
  out.push(code.slice(at));
  return out;
}
