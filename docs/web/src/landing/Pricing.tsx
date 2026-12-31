import { Check, Minus } from 'lucide-react';
import { useState } from 'react';
import { docHref } from '../lib/route.ts';
import { buttonClass, SectionHead } from '../ui/parts.tsx';

type Use = 'test' | 'real';
interface Plan { readonly name: string; readonly for: string; readonly best?: boolean; readonly price: Readonly<Record<Use, readonly [string, string]>>; readonly points: readonly string[]; readonly href: string; readonly action: string }
const PLANS: readonly Plan[] = [
  { name: 'Your own computer', for: 'Models with Ollama', price: { test: ['$0', 'nothing to pay'], real: ['$0', 'nothing to pay, but slower'] }, points: ['Your code stays on your computer', 'Works without a daily limit', 'Needs 24 GB of memory'], href: docHref('free-and-local'), action: 'Set up Ollama' },
  { name: 'Free online models', for: 'Open models with OpenRouter', best: true, price: { test: ['$0', '50 requests a day'], real: ['$10', 'one time, for 1,000 requests a day'] }, points: ['Works on every normal computer', 'A different model tests the code', 'Your code is sent to the companies that run the models'], href: '#download', action: 'Get ProofCrew' },
  { name: 'A tool you already pay for', for: 'Claude Code, Codex, Cursor, Antigravity, Cortex Code', price: { test: ['Your plan', 'no extra price from us'], real: ['Your plan', 'the limits of your plan count'] }, points: ['Strong models need fewer repairs', 'You sign in with your own account', 'Your code goes to the maker of that tool'], href: docHref('choose-ai'), action: 'Connect your tool' },
];
type Cell = boolean | string;
const ROWS: readonly (readonly [string, Cell, Cell, Cell])[] = [
  ['Complete crew, office and tests', true, true, true], ['Code stays on your computer', true, false, false], ['Works on a small computer', false, true, true], ['Cost limit can stop it', 'Not needed', 'Yes', 'Claude Code only'], ['Mix with other models', true, true, true],
];
const show = (cell: Cell) => (typeof cell === 'string' ? cell : cell ? <><Check className="mx-auto size-4 text-brand" aria-hidden /><span className="sr-only">Yes</span></> : <><Minus className="mx-auto size-4 text-mute" aria-hidden /><span className="sr-only">No</span></>);

export function Pricing() {
  const [use, setUse] = useState<Use>('test');
  return (
    <section id="pricing" className="bg-canvas-deep">
      <div className="mx-auto max-w-[1240px] px-gutter py-section">
        <div className="flex flex-wrap items-end justify-between gap-x-10">
          <SectionHead title="ProofCrew is free. You choose who thinks.">There is no paid version. The only cost can come from the AI that you connect.</SectionHead>
          <div role="group" aria-label="What do you want to do?" className="mb-12 flex rounded-md border-2 border-line bg-card p-1">{([['test', 'First test'], ['real', 'Real project']] as const).map(([id, name]) => <button key={id} type="button" aria-pressed={use === id} onClick={() => setUse(id)} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-sm px-4 text-[15px] font-bold transition-all duration-200 ${use === id ? 'bg-lamp text-ink' : 'text-mute hover:text-ink'}`}>{name}{id === 'real' && <span className="rounded-sm bg-brand-soft px-1.5 py-0.5 text-[13px] text-brand">20x requests</span>}</button>)}</div>
        </div>
        <div className="grid items-stretch gap-4 lg:grid-cols-3">
          {PLANS.map((p) => (
            <article key={p.name} className={`panel live relative flex flex-col p-6 ${p.best ? 'border-brand! bg-brand-soft!' : ''}`}>
              <h3 className="flex flex-wrap items-center justify-between gap-2 font-display text-xl font-bold">{p.name}{p.best && <span className="rounded-sm bg-lamp px-2 py-0.5 text-[13px] font-bold text-ink">Best way to start</span>}</h3>
              <p className="mt-1 text-sm text-mute lg:min-h-12">{p.for}</p>
              <p className="mt-6 font-display text-5xl font-bold tracking-tight tabular-nums" aria-live="polite">{p.price[use][0]}</p><p className="mt-1.5 text-sm text-mute">{p.price[use][1]}</p>
              <ul className="my-6 grid gap-2.5 text-[15px]">{p.points.map((x) => <li key={x} className="flex gap-2.5"><Check className="mt-1 size-4 shrink-0 text-brand" aria-hidden />{x}</li>)}</ul>
              <a href={p.href} className={buttonClass(p.best ? 'primary' : 'second', 'mt-auto w-full')}>{p.action}</a>
            </article>
          ))}
        </div>
        <div className="panel relative mt-4 overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm">
          <thead><tr className="text-[13px] text-mute"><th scope="col" className="px-6 py-4 font-medium">Compare</th>{PLANS.map((p) => <th key={p.name} scope="col" className="px-4 py-4 text-center font-medium">{p.name}</th>)}</tr></thead>
          <tbody>{ROWS.map(([name, ...cells]) => <tr key={name} className="border-t border-line"><th scope="row" className="px-6 py-3.5 font-normal">{name}</th>{cells.map((c, i) => <td key={i} className="px-4 py-3.5 text-center text-mute">{show(c)}</td>)}</tr>)}</tbody>
        </table></div>
        <p className="mt-5 max-w-3xl text-[13px] text-mute">Limits of OpenRouter as of December 2026. The other companies can change their prices. They do not make or support ProofCrew.</p>
      </div>
    </section>
  );
}
