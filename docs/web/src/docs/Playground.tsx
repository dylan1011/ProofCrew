import { LoaderCircle, Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Code, CopyButton, Tabs } from '../ui/parts.tsx';
import { Stamp } from '../ui/tick.tsx';
import { ANSWERS } from './tutorial.ts';

type State = 'ready' | 'loading' | 'done';

export function Playground() {
  const [id, setId] = useState('event');
  const [state, setState] = useState<State>('ready');
  const answer = ANSWERS.find((a) => a.id === id) ?? ANSWERS[0];
  const ms = answer?.ms ?? 0;
  useEffect(() => {
    if (state !== 'loading') return undefined;
    const timer = setTimeout(() => setState('done'), ms + 500);
    return () => clearTimeout(timer);
  }, [state, ms]);
  if (!answer) return null;
  const choose = (next: string): void => { setId(next); setState('ready'); };
  return (
    <section aria-label="Playground" className="overflow-hidden rounded-lg border-4 border-ink bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 pb-2"><p className="font-display text-xl font-bold">Try it live</p><p className="text-[13px] text-mute">Simulation with recorded answers. Nothing is sent.</p></div>
      <Tabs items={ANSWERS.map((a) => ({ id: a.id, label: a.name }))} value={id} onChange={choose} label="Requests">
        <p className="px-4 pt-4 text-[15px] text-mute">{answer.about}</p>
        <div className="flex flex-wrap items-center gap-3 p-4">
          <code className="flex min-h-11 flex-1 basis-64 items-center overflow-x-auto rounded-md border-2 border-line bg-canvas px-3.5 font-mono text-[13px] whitespace-nowrap">{answer.request}</code>
          <button type="button" onClick={() => setState('loading')} disabled={state === 'loading'} className="key shadow-key inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md bg-brand px-5 text-[15px] font-bold text-card hover:bg-brand-up disabled:cursor-wait disabled:opacity-80">{state === 'loading' ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <Play className="size-4" aria-hidden />}{state === 'loading' ? 'Running' : 'Run request'}</button>
        </div>
        <div className="min-h-[300px] bg-screen text-screen-ink" aria-live="polite" aria-busy={state === 'loading'}>
          {state === 'ready' && <p className="px-4 py-6 text-[15px] text-screen-mute">Press “Run request” to see the answer.</p>}
          {state === 'loading' && <div className="grid animate-pulse gap-3 p-5"><span className="sr-only">Loading</span>{[40, 72, 58, 66, 34].map((w) => <span key={w} style={{ width: `${w}%` }} className="h-3.5 rounded-sm bg-screen-up" />)}</div>}
          {state === 'done' && <div className="toast"><div className="flex items-center gap-4 border-b border-screen-line pr-1 pl-4 text-[13px]"><span className={`flex items-center gap-2 ${answer.good ? 'text-screen-good' : 'text-screen-warm'}`}>{answer.good ? <Stamp size={20} /> : <i className="size-2.5 rounded-full bg-lamp" />}{answer.status}</span><span className="ml-auto" /><CopyButton text={answer.body} what="Answer copied" /></div><Code code={answer.body} lang={answer.lang} numbers={answer.lang === 'json'} /></div>}
        </div>
      </Tabs>
    </section>
  );
}
