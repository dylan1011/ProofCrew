import { Info, Lightbulb, TriangleAlert, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import site from 'virtual:site';
import { docHref } from '../lib/route.ts';
import { useSaved } from '../lib/store.ts';
import { CodeBox, Tabs } from '../ui/parts.tsx';
import { Stamp } from '../ui/tick.tsx';
import { Playground } from './Playground.tsx';
import { FOLLOW, GOAL, NEWS, PREPARE, RESULT, STEPS, WEBHOOK, type StepId } from './tutorial.ts';

const LOOKS = {
  info: [Info, 'Good to know', 'bg-room-vault'], warning: [TriangleAlert, 'Be careful', 'bg-lamp-soft'], tip: [Lightbulb, 'Tip', 'bg-brand-soft'],
} as const satisfies Record<string, readonly [LucideIcon, string, string]>;

function Callout({ kind, children }: { readonly kind: keyof typeof LOOKS; readonly children: ReactNode }) {
  const [Icon, title, look] = LOOKS[kind];
  return <div role="note" className={`flex gap-3 rounded-md px-4 py-4 ${look}`}><Icon className="mt-1 size-5 shrink-0" aria-hidden /><div><p className="font-semibold text-ink">{title}</p><div className="mt-1 text-[15px]">{children}</div></div></div>;
}
const Link = ({ to, children }: { readonly to: string; readonly children: ReactNode }) => <a href={docHref(to)}>{children}</a>;

const isDone = (v: unknown): v is readonly StepId[] => Array.isArray(v) && v.every((x) => STEPS.some((s) => s.id === x));

export function Tutorial() {
  const [done, setDone] = useSaved<readonly StepId[]>('tutorial', [], isDone);
  const [lang, setLang] = useState('ts');
  const news = NEWS.find((n) => n.lang === lang) ?? NEWS[0];
  const step = (id: StepId, children: ReactNode) => {
    const n = STEPS.findIndex((s) => s.id === id), on = done.includes(id);
    return (
      <section aria-labelledby={`d-${id}`} className="relative mt-14! grid gap-5 sm:pl-15">
        <span aria-hidden className={`absolute top-0 left-0 hidden size-10 items-center justify-center rounded-full border-2 font-display text-lg font-bold tabular-nums transition-all duration-200 sm:flex ${on ? 'border-transparent' : 'border-edge bg-card text-ink'}`}>{on ? <Stamp size={42} /> : n + 1}</span>
        <h2 id={`d-${id}`} className="mt-0!">{STEPS[n]?.title}</h2>
        {children}
        <label className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-md border-2 px-4 text-base font-medium transition-all duration-200 ${on ? 'border-brand bg-brand-soft text-ink' : 'border-line hover:border-edge'}`}>
          <input id={`step-${id}`} type="checkbox" checked={on} onChange={() => setDone(on ? done.filter((x) => x !== id) : [...done, id])} className="size-[18px] accent-brand" />{on ? 'Done. Nice work.' : 'Mark this step as finished'}
        </label>
      </section>
    );
  };
  return (
    <div className="prose">
      <div className="sticky top-16 z-10 -mx-1 bg-canvas px-1 py-3 lg:static lg:bg-transparent">
        <div className="flex items-center justify-between text-sm"><p aria-live="polite" className="tabular-nums">{done.length === STEPS.length ? 'All steps finished. The salon is open.' : <><b>{done.length}</b> of {STEPS.length} steps finished</>}</p>{done.length > 0 && <button type="button" onClick={() => setDone([])} className="min-h-11 cursor-pointer px-2 text-mute transition-all duration-200 hover:text-ink">Start again</button>}</div>
        <div className="mt-1 h-3 overflow-hidden rounded-full bg-line"><div style={{ width: `${(done.length / STEPS.length) * 100}%` }} className="h-full rounded-full bg-brand transition-all duration-200" /></div>
      </div>
      <p>In this tutorial, the crew builds a booking page for a hair salon. You need about 10 minutes, and the crew needs a few hours.</p>
      {step('prepare', <><p>First <Link to="install">install ProofCrew</Link>. Then run the setup one time and make an empty folder. One folder holds one project.</p><CodeBox title="terminal" lang="sh" code={PREPARE} /><Callout kind="warning">Do not start a project when the small test in the setup fails. A weak model wastes hours.</Callout></>)}
      {step('goal', <><p>Write what users can do, and also what you do not want. <code>--level standard</code> keeps this first try small.</p><CodeBox title="terminal" lang="sh" code={GOAL} /><ul><li><code>--ask</code> shows the plan before anything is built.</li><li><code>--budget 5</code> stops the work at about $5. Free models do not use this money.</li><li><code>--hours 3</code> stops the run after 3 hours.</li></ul><Callout kind="tip">You can do this without the terminal too. Run <code>proofcrew office</code>, write the goal and press <b>Start the crew</b>.</Callout></>)}
      {step('plan', <><p>After a few minutes you see the choices, the phases, the people and the commands that will run on your computer.</p><ul><li>Type <code>yes</code> to begin.</li><li>Write what to change, for example <code>Use SQLite</code>. The plan is made again.</li><li>Type <code>no</code> to leave. The plan is saved, and <code>proofcrew start</code> begins it later.</li></ul></>)}
      {step('follow', <><p>The terminal prints a link to the office. Point at a person to see the task. You do not have to do anything.</p><CodeBox title="terminal" lang="sh" code={FOLLOW} /><p>Every step is also written to a log that other programs can read. See here what the answers look like:</p><Playground /><Callout kind="info">The sample was recorded with a stand-in for the AI, so its times and costs are not real. See all fields in <Link to="monitoring">Logs and monitoring</Link>.</Callout></>)}
      {step('news', <><p>This step is optional. ProofCrew can send short news to a Slack or Discord channel. First test the address of your channel with the same kind of message:</p>
        {news && <div className="overflow-hidden rounded-lg border border-line bg-card"><Tabs items={NEWS.map((x) => ({ id: x.lang, label: x.name }))} value={news.lang} onChange={setLang} label="Language"><div className="p-3"><CodeBox title={news.file} lang={news.lang} code={news.code} numbers /></div></Tabs></div>}
        <p>When the message arrives, give the address to the crew. Do this after a pause, or use the same option with the first command:</p><CodeBox title="terminal" lang="sh" code={WEBHOOK} /><Callout kind="warning">The address works like a password. Everybody who has it can write to your channel, so do not put it in your code.</Callout></>)}
      {step('result', <><p>The first lines of the report say if the product is ready for your review, or <b>NOT ready for release</b> with the reason. Try it yourself and book a time. When you like it, take it into your main branch:</p><CodeBox title="terminal" lang="sh" code={RESULT} /><Callout kind="info">A new folder may have <code>master</code> and not <code>main</code>. If git says that <code>main</code> does not exist, run <code>git checkout -b main proofcrew/build</code>.</Callout></>)}
      <p className="text-[13px] text-mute">Written for version {site.version}. Your finished steps are saved only in this browser.</p>
    </div>
  );
}
