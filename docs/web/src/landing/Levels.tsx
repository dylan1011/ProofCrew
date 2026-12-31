import { Check, Minus } from 'lucide-react';
import { useState } from 'react';
import site from 'virtual:site';
import { docHref } from '../lib/route.ts';
import { CopyButton, SectionHead } from '../ui/parts.tsx';

/** How much should the crew do? The visitor sees what each level includes and how many AI jobs it needs. */
export function Levels() {
  const [id, setId] = useState('complete');
  const level = site.levels.find((l) => l.id === id) ?? site.levels[0], most = Math.max(...site.levels.map((l) => l.jobs));
  if (!level) return null;
  const command = `proofcrew build "your idea" --level ${level.id}`;
  return (
    <section id="levels" className="mx-auto max-w-[1240px] px-gutter pb-section">
      <SectionHead title="A small idea stays small">You choose how much the crew does. Fewer stages need fewer AI jobs, so they cost less money and time.</SectionHead>
      <div className="grid gap-4 lg:grid-cols-[1fr_1.15fr]">
        <div role="group" aria-label="Levels" className="grid content-start gap-3">{site.levels.map((l) => (
          <button key={l.id} type="button" aria-pressed={l.id === level.id} onClick={() => setId(l.id)} className={`cursor-pointer rounded-md border-2 p-4 text-left transition-colors duration-200 ${l.id === level.id ? 'border-ink bg-lamp-soft' : 'border-line bg-card hover:border-edge'}`}>
            <span className="flex items-baseline justify-between gap-4"><b className="font-display text-xl">{l.name}</b><span className="text-[15px] tabular-nums text-mute">about {l.jobs} AI jobs</span></span>
            <span className="mt-1 block text-[15px] text-mute">{l.text}</span>
            <span aria-hidden className="mt-3 block h-2 rounded-sm bg-canvas-deep"><span className="block h-2 rounded-sm bg-brand" style={{ width: `${Math.max(3, 100 * l.jobs / most)}%` }} /></span>
          </button>))}</div>
        <div className="panel flex flex-col p-6" aria-live="polite">
          <h3 className="font-display text-2xl font-bold">{level.name}</h3>
          <ul className="my-5 grid gap-x-6 gap-y-3 sm:grid-cols-2">{[{ name: 'Plan and build', on: true }, { name: 'Tests of the project', on: true }, ...level.stages].map((s) => <li key={s.name} className={`flex items-center gap-2.5 ${s.on ? '' : 'text-mute'}`}>{s.on ? <Check className="size-4 shrink-0 text-brand" aria-hidden /> : <Minus className="size-4 shrink-0" aria-hidden />}{s.name}{!s.on && <span className="text-[14px]">(off)</span>}</li>)}</ul>
          <div className="mt-auto flex items-center justify-between gap-3 rounded-md bg-screen px-4 py-2 text-screen-ink"><code className="min-w-0 font-mono text-[14px] break-words">{command}</code><CopyButton text={command} /></div>
          <p className="mt-4 text-[15px] text-mute">Every stage can be switched on or off by itself. The numbers are for a project of a usual size, without repairs. <a href={docHref('levels')} className="link">All stages</a></p>
        </div>
      </div>
    </section>
  );
}
