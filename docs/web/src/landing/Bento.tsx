import { Bug, FolderLock, Globe, KeyRound, Lock, Undo2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { SectionHead } from '../ui/parts.tsx';
import { Stamp } from '../ui/tick.tsx';

function Room({ sign, title, text, className, children }: { readonly sign: string; readonly title: string; readonly text: string; readonly className: string; readonly children: ReactNode }) {
  return <article className={`flex flex-col rounded-lg p-5 sm:p-6 ${className}`}><p className="sign">{sign}</p><h3 className="mt-4 font-display text-2xl leading-tight font-bold">{title}</h3><p className="mt-1.5 mb-5 text-base">{text}</p><div className="mt-auto rounded-md bg-card p-4">{children}</div></article>;
}
const small = 'key shadow-key-light min-h-11 cursor-pointer rounded-md border-2 border-edge bg-card px-4 text-[15px] font-bold hover:bg-lamp-soft';

const TRY = "book('10:00', 'Ana')   // saved\nbook('10:00', 'Ben')   // must be refused, but it is saved too";

/** A bug counts only after two failures. The reader can run the test and see it. */
function Proof() {
  const [runs, setRuns] = useState(1);
  const proved = runs >= 2;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3"><Bug className={`size-5 ${proved ? 'text-bug' : 'text-mute'}`} aria-hidden /><span className="min-w-0 flex-1 basis-52 text-sm">Two people can book the same time</span><span className={`inline-flex items-center gap-2 rounded-sm px-2.5 py-1 text-sm font-bold ${proved ? 'bg-bug-soft text-bug' : 'bg-canvas-deep text-mute'}`}>{proved ? <><Stamp size={20} />Proved: repair it</> : 'Not proved yet'}</span></div>
      <pre className="mt-3 overflow-x-auto rounded-sm bg-screen px-4 py-3 font-mono text-[13px] leading-6 text-screen-ink">{TRY}</pre>
      <div className="mt-3 grid grid-cols-2 gap-2">{[1, 2].map((n) => <div key={n} className={`rounded-sm border px-3 py-2.5 text-sm transition-all duration-200 ${runs >= n ? 'border-bug bg-bug-soft font-medium text-bug' : 'border-dashed border-edge text-mute'}`}>Test run {n}: {runs >= n ? 'failed' : 'waiting'}</div>)}</div>
      <button type="button" onClick={() => setRuns(proved ? 1 : 2)} className={`${small} mt-3`}>{proved ? 'Start again' : 'Run the test again'}</button>
    </div>
  );
}

const WHO = {
  Agents: [[true, 'Write in the project folder'], [true, 'Load packages from npm and PyPI'], [false, 'Read your saved key'], [false, 'Change the .git folder']],
  'Your project code': [[true, 'Write in the project folder'], [false, 'Use the internet'], [false, 'Read your home folder'], [false, 'Change the .git folder']],
} as const;
const ICONS = [FolderLock, Globe, KeyRound, Lock] as const;

function Access() {
  const [who, setWho] = useState<keyof typeof WHO>('Agents');
  return (
    <div>
      <div role="group" aria-label="Who is in the room" className="mb-3 grid grid-cols-2 gap-1 rounded-md border border-line bg-canvas p-1">{(Object.keys(WHO) as (keyof typeof WHO)[]).map((w) => <button key={w} type="button" aria-pressed={w === who} onClick={() => setWho(w)} className={`min-h-11 cursor-pointer rounded-sm px-1 text-sm font-bold transition-all duration-200 ${w === who ? 'bg-lamp text-ink' : 'text-mute hover:text-ink'}`}>{w}</button>)}</div>
      <ul className="grid gap-1">{WHO[who].map(([may, what], i) => { const Icon = ICONS[i] ?? Lock; return <li key={what} className="flex items-center gap-3 py-1.5 text-sm"><Icon className="size-4 shrink-0 text-mute" aria-hidden /><span className="flex-1">{what}</span><span className={`rounded-sm px-2 py-0.5 text-[13px] ${may ? 'bg-brand-soft text-brand' : 'bg-bug-soft text-bug'}`}>{may ? 'Yes' : 'No'}</span></li>; })}</ul>
    </div>
  );
}

function Budget() {
  const [limit, setLimit] = useState(10);
  const spent = 6.4, stopped = limit <= spent;
  return (
    <div>
      <p className="flex items-baseline justify-between tabular-nums"><span className="font-mono text-3xl font-bold tracking-tight">${Math.min(spent, limit).toFixed(2)}</span><span className="text-sm text-mute">of ${limit}</span></p>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-line"><div style={{ width: `${Math.min(100, (spent / limit) * 100)}%` }} className={`h-full rounded-full transition-all duration-200 ${stopped ? 'bg-bug' : 'bg-brand'}`} /></div>
      <input id="limit" type="range" min={2} max={30} value={limit} onChange={(e) => setLimit(Number(e.target.value))} aria-label="Cost limit in dollars" className="mt-3 h-11 w-full cursor-pointer accent-brand" />
      <p className="text-sm text-mute">{stopped ? 'The crew stopped here. All work is saved.' : 'The crew works until this limit.'}</p>
    </div>
  );
}

const MODELS = ['Free online', 'Ollama', 'Claude Code', 'Codex', 'Your own connection'] as const;
function Mix() {
  const [picks, setPicks] = useState<Readonly<Record<string, string>>>({ Plan: 'Claude Code', Build: 'Free online', Test: 'Codex', Review: 'Free online' });
  const same = picks['Build'] === picks['Test'];
  return (
    <div>
      <div className="grid gap-2 sm:grid-cols-2">{Object.entries(picks).map(([group, model]) => (
        <label key={group} className="flex items-center gap-3 rounded-md border border-line bg-canvas py-1 pr-2 pl-3.5 text-sm"><span className="w-14 text-mute">{group}</span>
          <select id={`mix-${group}`} value={model} onChange={(e) => setPicks({ ...picks, [group]: e.target.value })} className="h-11 flex-1 cursor-pointer rounded-md bg-canvas text-ink">{MODELS.map((m) => <option key={m}>{m}</option>)}</select></label>
      ))}</div>
      <p className={`mt-3 text-sm ${same ? 'font-medium text-bug' : 'text-mute'}`} aria-live="polite">{same ? 'The builder and the tester use the same AI, so they can miss the same mistakes.' : 'A different AI tests what another one built.'}</p>
    </div>
  );
}

const POINTS = ['Before the work', 'Phase 1: calendar', 'Phase 2: owner page'] as const;
function Back() {
  const [at, setAt] = useState(2);
  return (
    <ol className="grid gap-1">{POINTS.map((p, i) => (
      <li key={p} className={`flex min-h-11 items-center gap-3 text-sm transition-all duration-200 ${i > at ? 'text-mute' : ''}`}>
        <span className={`flex size-6 items-center justify-center rounded-full border ${i <= at ? 'border-transparent' : 'border-dashed border-edge'}`}>{i <= at && <Stamp size={26} />}</span><span className="flex-1">{p}</span>
        {i === at ? <span className="text-[13px] text-mute">Now</span> : <button type="button" onClick={() => setAt(i)} className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md px-2 text-sm font-bold text-brand hover:underline">{i < at && <Undo2 className="size-3.5" aria-hidden />}{i < at ? 'Go back' : 'Saved on a branch'}</button>}
      </li>
    ))}</ol>
  );
}

const TESTERS = [['API routes', 7], ['Unit', 9], ['Security', 6], ['Load', 4], ['Phones', 5], ['Keyboard', 3]] as const;
function Lab() {
  return <div role="img" aria-label="Sample chart: attack tests of one phase for six of the testers" className="grid gap-2.5">{TESTERS.map(([name, n]) => <div key={name} className="flex items-center gap-3 text-[13px]"><span className="w-20 shrink-0 text-mute">{name}</span><span className="h-2 flex-1 overflow-hidden rounded-full bg-line"><span style={{ width: `${n * 10}%` }} className="block h-full rounded-full bg-brand" /></span><span className="w-4 text-right tabular-nums">{n}</span></div>)}</div>;
}

export function Bento() {
  return (
    <section id="features" className="mx-auto max-w-[1240px] px-gutter py-section">
      <SectionHead title="AI does the work. Plain code decides if it is good.">A phase ends only when every test passes. No agent can talk the release gate open.</SectionHead>
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        <Room sign="Test lab" title="Every bug must be proved" text="A tester writes a small program that fails. It runs two times before anybody spends money on a repair." className="bg-room-lab lg:col-span-2"><Proof /></Room>
        <Room sign="Locked room" title="Agents stay in their room" text="Code from agents runs in a sandbox. These are the rules on the door." className="bg-room-vault"><Access /></Room>
        <Room sign="Cost desk" title="A limit that stops" text="Set the most you want to spend." className="bg-room-cost"><Budget /></Room>
        <Room sign="Library" title="Change your mind" text="Go back to an earlier point. Newer work is never lost." className="bg-room-library"><Back /></Room>
        <Room sign="Attack table" title="A lab that tries to break it" text="Testers look for weak places in every phase." className="bg-room-lab md:col-span-2 lg:col-span-1"><Lab /></Room>
        <Room sign="Team table" title="Mix the AI you want" text="Each group of the crew can use another one." className="bg-room-team md:col-span-2 lg:col-span-3"><Mix /></Room>
      </div>
      <p className="mt-5 text-[13px] text-mute">The numbers in these rooms are samples. Click and change them.</p>
    </section>
  );
}
