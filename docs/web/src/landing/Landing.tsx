import site from 'virtual:site';
import { docHref } from '../lib/route.ts';
import { buttonClass } from '../ui/parts.tsx';
import { Underline } from '../ui/tick.tsx';
import { Bento } from './Bento.tsx';
import { Download, DownloadButton, ownFormat } from './Download.tsx';
import { Levels } from './Levels.tsx';
import { Pricing } from './Pricing.tsx';
import { ProductWindow } from './ProductWindow.tsx';
import { Security } from './Security.tsx';
import { Workflow } from './Workflow.tsx';

const TOOLS = ['OpenRouter', 'Ollama', 'Claude Code', 'OpenAI Codex', 'Cursor', 'Google Antigravity', 'Snowflake Cortex Code', 'OpenAI', 'Gemini', 'Mistral', 'DeepSeek', 'GitHub Copilot', 'OpenCode', 'LM Studio', 'and any other'];

function Hero() {
  return (
    <section id="top" className="relative isolate overflow-hidden pt-10 sm:pt-16">
      <div className="mx-auto max-w-[1240px] px-gutter">
        <div className="grid items-end gap-x-14 gap-y-7 pb-16 lg:grid-cols-[1.35fr_1fr]">
          <h1 className="font-display text-[2.9rem] leading-[1] font-bold tracking-tight sm:text-[4.4rem]">An office of AI agents that <span className="relative inline-block whitespace-nowrap">proves its work<Underline /></span></h1>
          <div>
            <p className="text-lg text-pretty text-mute sm:text-xl">Write one sentence. The crew plans the project, builds it, attacks it and repairs it, while you do something else.</p>
            <div className="mt-6 flex flex-wrap gap-3"><DownloadButton className="min-h-13 px-6 text-lg" /><a href="#docs" className={buttonClass('second', 'min-h-13 px-6 text-lg')}>Read the tutorial</a></div>
            <p className="mt-4 text-[15px] text-mute">{ownFormat}. Free, no account. <a href="#download" className="link">Other systems</a></p>
          </div>
        </div>
      </div>
      <div className="relative pb-10"><div aria-hidden className="floor absolute inset-x-0 top-[38%] bottom-0 -z-10 border-t-8 border-ink/80" /><div className="px-gutter"><ProductWindow /></div></div>
    </section>
  );
}

const FOOT: readonly (readonly [string, readonly (readonly [string, string])[]])[] = [
  ['Product', [['Features', '#features'], ['Pricing', '#pricing'], ['Download', '#download'], ['Changelog', docHref('changelog')]]],
  ['Security', [['Protection', docHref('security')], ['Network', docHref('network')], ['Use in a company', docHref('company')], ['Not proved yet', docHref('limits')]]],
  ['Resources', [['Tutorial', '#docs'], ['Commands', docHref('commands')], ['Fix a problem', docHref('troubleshooting')], ['Questions', docHref('faq')]]],
  ['Legal', [['Your data', docHref('data')], ['MIT license', 'https://opensource.org/license/mit']]],
];

function Footer() {
  return (
    <footer className="bg-brand-deep text-canvas"><div className="mx-auto max-w-[1240px] px-gutter py-16">
      <div className="grid gap-12 lg:grid-cols-[1.3fr_2fr]">
        <div><p className="font-display text-3xl leading-tight font-bold">Give the crew something to build.</p>
          <div className="mt-6"><a href="#download" className="key shadow-key-light inline-flex min-h-12 items-center rounded-md bg-lamp px-6 text-base font-bold text-ink">Get ProofCrew</a></div></div>
        <nav aria-label="More" className="grid grid-cols-2 gap-8 sm:grid-cols-4">{FOOT.map(([title, links]) => <div key={title}><p className="font-display text-lg font-bold">{title}</p><ul className="mt-1">{links.map(([name, href]) => <li key={name}><a href={href} {...(href.startsWith('https:') ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className="inline-flex min-h-10 items-center text-[15px] decoration-lamp decoration-[3px] underline-offset-4 hover:underline">{name}</a></li>)}</ul></div>)}</nav>
      </div>
      <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-canvas/25 pt-6 text-[15px]"><p className="flex items-center gap-2.5"><Lamp />No server that can go down. It runs on your computer.</p><p>ProofCrew {site.version}{site.contact && <> <a href={site.contact} className="ml-4 underline">Contact</a></>}</p></div>
    </div></footer>
  );
}

/** The lamp is on: something is working at this moment. */
function Lamp() {
  return <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden><path d="M8 3h8l4 9H4z" fill="var(--color-lamp)" /><path d="M12 12v8M7.500 21h9" stroke="var(--color-canvas)" strokeWidth="2.200" strokeLinecap="round" /></svg>;
}

export function Landing() {
  return (
    <>
      <main id="main" tabIndex={-1}>
        <Hero />
        <section aria-label="AI tools" className="border-b-2 border-line bg-canvas-deep"><div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-8 gap-y-3 px-gutter py-7"><p className="font-display text-lg font-bold">Connect any model or agent tool</p><ul className="flex flex-wrap gap-2">{TOOLS.map((t) => <li key={t} className="rounded-sm border border-edge bg-card px-3 py-1 text-[15px] font-medium">{t}</li>)}</ul></div></section>
        <Bento /><Levels /><Workflow /><Security /><Pricing /><Download />
      </main>
      <Footer />
    </>
  );
}
