import { FileDiff, LayoutGrid, Play, RotateCcw, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import site from 'virtual:site';
import { Tabs } from '../ui/parts.tsx';
import { Stamp } from '../ui/tick.tsx';

const ROOMS = [
  { name: 'Planning studio', at: [1, 15.9, 21.3, 19.8], text: 'Amara studies professional products of the same kind. Sofia writes what finished means, Anton decides the structure, and Marcus plans the tasks.' },
  { name: 'Meeting room', at: [23.2, 15.9, 22, 19.8], text: 'The crew meets here only when a problem cannot be solved at a desk.' },
  { name: 'Operations room', at: [46, 15.9, 26.3, 19.8], text: 'Samuel adds health checks and logs. Hana can watch your live app, and Clara finds the cause of a problem.' },
  { name: 'Developer tables', at: [1, 37.6, 30.6, 33.5], text: 'Developers build one task after another. The project tests run after every task.' },
  { name: 'Ideas hub', at: [32.5, 37.6, 14.7, 33.5], text: 'Ruby plans crashes, restarts and lost connections. Ideas that were not in your sentence wait here for you.' },
  { name: 'Test lab', at: [48, 37.6, 24.3, 33.5], text: 'Testers attack every phase. A bug counts only when a test shows it two times.' },
  { name: 'Design studio', at: [1, 73.1, 9.8, 23.6], text: 'Elena designs the screens and the words on them. Tessa writes the user guide.' },
  { name: 'Security room', at: [11.5, 73.1, 9.8, 23.6], text: 'Yara lists the dangers before the first line of code. Paul sets the rules for personal data.' },
  { name: 'Coffee', at: [22, 73.1, 9.7, 23.6], text: 'People who have no task at the moment.' },
  { name: 'User lab', at: [32.5, 73.1, 22.6, 23.6], text: 'Five reviewers use the product and say where a user gets lost. They are AI, not real people.' },
  { name: 'Release desk', at: [56, 73.1, 16.3, 23.6], text: 'Edith wrote an exam from your sentence before the work began. The crew never sees the questions.' },
  { name: 'Work panel', at: [73.4, 6.6, 26.4, 93.1], text: 'Who does what now, what needs you, what is left of your limits, and how your product looks today.' },
] as const;

function Office() {
  const [room, setRoom] = useState(5);
  const one = ROOMS[room] ?? ROOMS[0];
  return (
    <div>
      <div className="relative">
        <img src={site.images.office} width={1800} height={1090} fetchPriority="high" className="block h-auto w-full" alt="The office of a sample project: people work in rooms for planning, development, testing, user review and release, and a panel shows the current work and a picture of the product" />
        {ROOMS.map((r, i) => (
          <button key={r.name} type="button" aria-label={r.name} aria-pressed={i === room} onClick={() => setRoom(i)} onMouseEnter={() => setRoom(i)} onFocus={() => setRoom(i)} style={{ left: `${r.at[0]}%`, top: `${r.at[1]}%`, width: `${r.at[2]}%`, height: `${r.at[3]}%` }} className={`absolute cursor-pointer rounded-md border-2 transition-all duration-200 ${i === room ? 'border-ink outline-3 outline-lamp' : 'border-transparent'}`} />
        ))}
      </div>
      <p className="min-h-24 bg-screen px-5 py-4 text-base text-screen-ink sm:min-h-0" aria-live="polite"><b className="mr-2.5 text-screen-warm">{one.name}</b>{one.text}</p>
    </div>
  );
}

const RUN: readonly (readonly ['in' | 'info' | 'good' | 'bad', string])[] = [
  ['in', 'proofcrew build "A booking page for a hair salon" --ask'],
  ['info', 'Amara looks at professional booking products'],
  ['info', 'Marcus wrote a plan with 3 phases. It needs your yes.'],
  ['in', 'yes'],
  ['info', 'Phase 1 of 3: Kofi builds the calendar'],
  ['good', 'Project tests passed'],
  ['bad', 'BUG-1 proved two times by Leila: two people can book the same time'],
  ['info', 'Rosa repairs BUG-1'],
  ['good', 'All project tests and all attack tests passed'],
  ['good', 'Phase 1 is finished. Checkpoint saved.'],
];

function Run() {
  const [shown, setShown] = useState(() => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? RUN.length : 1));
  useEffect(() => {
    if (shown >= RUN.length) return undefined;
    const timer = setTimeout(() => setShown((n) => n + 1), 750);
    return () => clearTimeout(timer);
  }, [shown]);
  const colors = { in: 'text-screen-ink', info: 'text-screen-mute', good: 'text-screen-good', bad: 'text-screen-bug' } as const;
  return (
    <div className="min-h-[400px] bg-screen p-5 font-mono text-[13px] leading-7 sm:min-h-[470px] sm:p-7 sm:text-sm sm:leading-8">
      {RUN.slice(0, shown).map(([kind, text]) => (
        <p key={text} className={`toast flex gap-3 ${colors[kind]}`}><span aria-hidden className="w-5 shrink-0 text-screen-warm">{kind === 'in' ? '$' : kind === 'good' ? <span className="mt-1 block sm:mt-1.5"><Stamp size={19} /></span> : ''}</span><span className="min-w-0 break-words">{text}</span></p>
      ))}
      {shown >= RUN.length && <button type="button" onClick={() => setShown(1)} className="key shadow-key-light mt-4 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md bg-lamp px-4 font-sans text-[15px] font-bold text-ink"><RotateCcw className="size-4" aria-hidden />Run it again</button>}
    </div>
  );
}

const TABS = [
  { id: 'office', label: 'Office', icon: <LayoutGrid className="size-4" aria-hidden /> }, { id: 'run', label: 'Sample run', icon: <Play className="size-4" aria-hidden /> },
  { id: 'gate', label: 'Release gate', icon: <ShieldCheck className="size-4" aria-hidden /> }, { id: 'changes', label: 'Changes', icon: <FileDiff className="size-4" aria-hidden /> },
];

export function ProductWindow() {
  const [tab, setTab] = useState('office');
  return (
    <div id="office" className="relative mx-auto max-w-[1120px] scroll-mt-24">
      <div className="overflow-hidden rounded-lg border-4 border-ink bg-card shadow-float">
        <Tabs items={TABS} value={tab} onChange={setTab} label="Screens of ProofCrew" look="pill">
          {tab === 'office' && <Office />}
          {tab === 'run' && <Run />}
          {tab === 'gate' && <img src={site.images.gate} width={1556} height={886} className="block h-auto w-full" alt="The release gate of a sample project: a list of checks, who made them, the proof and the result" />}
          {tab === 'changes' && <img src={site.images.changes} width={1556} height={886} className="block h-auto w-full" alt="Changed lines of code in a sample project, with removed and added lines in color" />}
        </Tabs>
      </div>
      <p className="mt-4 text-center text-[15px] font-medium text-ink">This is a sample project. In the office, choose a room to see who works there.</p>
    </div>
  );
}
