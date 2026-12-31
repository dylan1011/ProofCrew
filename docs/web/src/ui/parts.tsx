import { Check, Copy } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import site from 'virtual:site';
import { highlight } from '../lib/highlight.tsx';
import type { Lang } from '../lib/types.ts';
import { useToast } from './toast.tsx';

const STYLES = {
  primary: 'bg-brand text-card shadow-key hover:bg-brand-up',
  second: 'border-2 border-edge bg-card text-ink shadow-key-light hover:bg-lamp-soft',
} as const;
export const buttonClass = (kind: keyof typeof STYLES = 'primary', more = ''): string => `inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 key rounded-md px-5 text-[15px] font-bold whitespace-nowrap ${STYLES[kind]} ${more}`;

export function Brand({ note }: { readonly note?: string }) {
  return <span className="flex items-center gap-2.5 font-display font-bold tracking-tight"><img src={site.logo} alt="" width={26} height={26} />ProofCrew{note && <span className="font-normal text-mute">{note}</span>}</span>;
}

export function SectionHead({ title, children }: { readonly title: string; readonly children?: ReactNode }) {
  return <div className="mb-12 max-w-2xl"><h2 className="font-display text-[2rem] leading-[1.08] font-bold tracking-tight text-balance sm:text-[2.75rem] sm:leading-[1.08]">{title}</h2>{children && <p className="mt-4 text-lg text-pretty text-mute">{children}</p>}</div>;
}

export function CopyButton({ text, what }: { readonly text: string; readonly what?: string }) {
  const { copy } = useToast();
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return undefined;
    const timer = setTimeout(() => setDone(false), 1600);
    return () => clearTimeout(timer);
  }, [done]);
  return (
    <button type="button" onClick={() => { void copy(text, what).then(setDone); }} className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-3 text-[13px] font-medium text-screen-mute transition-all duration-200 hover:bg-screen-up hover:text-screen-ink">
      {done ? <Check className="size-3.5 text-screen-good" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}{done ? 'Copied' : 'Copy'}
    </button>
  );
}

export function Code({ code, lang, numbers = false }: { readonly code: string; readonly lang: Lang; readonly numbers?: boolean }) {
  return (
    <pre tabIndex={0} className="overflow-x-auto p-4 font-mono text-[13px] leading-6 text-screen-ink">
      {numbers ? (
        <code className="grid w-max min-w-full grid-cols-[auto_1fr]">
          <span aria-hidden className="border-r border-screen-line pr-4 text-right text-screen-mute tabular-nums select-none">{code.split('\n').map((_, i) => <span key={i} className="block">{i + 1}</span>)}</span>
          <span className="pl-4">{highlight(code, lang)}</span>
        </code>
      ) : <code className="break-words whitespace-pre-wrap">{highlight(code, lang)}</code>}
    </pre>
  );
}

export function CodeBox({ code, lang, title, numbers }: { readonly code: string; readonly lang: Lang; readonly title: string; readonly numbers?: boolean }) {
  return (
    <div className="overflow-hidden rounded-md bg-screen">
      <div className="flex items-center justify-between gap-3 border-b border-screen-line pr-1 pl-4"><span className="truncate font-mono text-[13px] text-screen-mute">{title}</span><CopyButton text={code} /></div>
      <Code code={code} lang={lang} numbers={numbers} />
    </div>
  );
}

export interface TabItem { readonly id: string; readonly label: string; readonly icon?: ReactNode }

/** Tabs for mouse, touch and keyboard: arrow keys, Home and End change the tab. */
export function Tabs({ items, value, onChange, label, children, look = 'line' }: { readonly items: readonly TabItem[]; readonly value: string; readonly onChange: (id: string) => void; readonly label: string; readonly children: ReactNode; readonly look?: 'line' | 'pill' }) {
  const base = useId();
  const list = useRef<HTMLDivElement>(null);
  const onKey = (e: KeyboardEvent): void => {
    const at = items.findIndex((i) => i.id === value);
    const to = { ArrowRight: (at + 1) % items.length, ArrowLeft: (at - 1 + items.length) % items.length, Home: 0, End: items.length - 1 }[e.key];
    const next = to === undefined ? undefined : items[to];
    if (!next || to === undefined) return;
    e.preventDefault();
    onChange(next.id);
    list.current?.querySelectorAll<HTMLButtonElement>('[role=tab]')[to]?.focus();
  };
  const style = (on: boolean): string => (look === 'pill'
    ? `rounded-sm ${on ? 'bg-lamp text-ink' : 'text-mute hover:text-ink'}`
    : `border-b-4 ${on ? 'border-lamp text-ink' : 'border-transparent text-mute hover:border-line hover:text-ink'}`);
  return (
    <>
      <div ref={list} role="tablist" aria-label={label} onKeyDown={onKey} className={`no-bar flex overflow-x-auto ${look === 'pill' ? 'gap-1 bg-card p-1.5' : 'gap-1 border-b border-line px-2'}`}>
        {items.map((i) => (
          <button key={i.id} type="button" role="tab" id={`${base}-${i.id}`} aria-controls={`${base}-panel`} aria-selected={i.id === value} tabIndex={i.id === value ? 0 : -1} onClick={() => onChange(i.id)} className={`flex min-h-11 shrink-0 cursor-pointer items-center gap-2 px-3 text-sm font-semibold transition-all duration-200 ${style(i.id === value)}`}>{i.icon}{i.label}</button>
        ))}
      </div>
      <div role="tabpanel" id={`${base}-panel`} aria-labelledby={`${base}-${value}`}>{children}</div>
    </>
  );
}
