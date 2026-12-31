import { Ban, EyeOff, KeyRound, PackageSearch, ScrollText, ShieldCheck, type LucideIcon } from 'lucide-react';
import { docHref } from '../lib/route.ts';
import { SectionHead } from '../ui/parts.tsx';

const READY: readonly (readonly [LucideIcon, string, string])[] = [
  [ShieldCheck, 'Sandbox on by default', 'Agents write only in the project and a temporary folder. Tested on Linux.'],
  [Ban, 'Never pushes or deploys', 'It does not publish your project anywhere. That step is always yours.'],
  [EyeOff, 'No usage data for us', 'No account and no server. Only the AI that you choose gets your goal and the code that it reads.'],
  [KeyRound, 'A private office', 'It listens only on your computer, and every request needs a random key.'],
  [PackageSearch, 'Safety check before release', 'Plain code looks for keys in the code and for packages with known security holes.'],
  [ScrollText, 'Logs for your tools', 'JSON events with a run ID. Texts that look like a key are removed.'],
];
const MISSING = [['SOC 2, HIPAA or other certificates', 'None'], ['Company sign-in (SSO, SAML) and roles', 'Missing'], ['Outside security review', 'Not done'], ['Uptime promise', 'None. There is no server']] as const;

export function Security() {
  return (
    <section id="security" className="mx-auto max-w-[1240px] px-gutter py-section">
      <SectionHead title="What your security team will ask">We show what is ready, and also what is not. This is a test version.</SectionHead>
      <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">{READY.map(([Icon, title, text]) => <article key={title} className="border-t-2 border-line pt-5 pb-3"><h3 className="flex items-center gap-2.5 font-display text-xl font-bold"><Icon className="size-6 shrink-0 text-brand" aria-hidden />{title}</h3><p className="mt-1.5 text-[15px] text-mute">{text}</p></article>)}</div>
      <div className="mt-10 grid gap-6 rounded-lg bg-lamp-soft p-6 sm:p-8 lg:grid-cols-[1fr_2fr]">
        <div><h3 className="font-display text-2xl font-bold">Not there yet</h3><p className="mt-1.5 text-[15px] text-mute">Do not use it with private company code today. <a href={docHref('company')} className="link">Read how to try it safely</a></p></div>
        <dl className="grid gap-x-8 sm:grid-cols-2">{MISSING.map(([name, state]) => <div key={name} className="flex items-baseline justify-between gap-4 border-t border-edge/50 py-3 text-[15px]"><dt>{name}</dt><dd className="shrink-0 text-right font-bold">{state}</dd></div>)}</dl>
      </div>
    </section>
  );
}
