import { Download as Arrow, Laptop } from 'lucide-react';
import { useEffect, useState } from 'react';
import site from 'virtual:site';
import { thisSystem } from '../lib/platform.ts';
import { docHref } from '../lib/route.ts';
import { buttonClass, CodeBox, CopyButton, SectionHead, Tabs } from '../ui/parts.tsx';
import { useToast } from '../ui/toast.tsx';
import { GUIDES, kindOf, type Kind } from './downloads.ts';

const guides = GUIDES.filter((g) => site.downloads.some((d) => d.kind === g.id));
const fileOf = (kind: Kind | null) => site.downloads.find((d) => d.kind === kind);
const own = kindOf(thisSystem());
const mine = guides.find((g) => g.id === own);

/** One click downloads the right file for this computer and shows what to do next. */
export function DownloadButton({ kind = mine?.id ?? null, className = '', short = false }: { readonly kind?: Kind | null; readonly className?: string; readonly short?: boolean }) {
  const { say } = useToast();
  const guide = guides.find((g) => g.id === kind), file = fileOf(kind);
  if (!guide || !file) return <a href="#download" className={buttonClass('primary', className)}>{short ? 'Download' : <><Laptop className="size-5" aria-hidden />Get it for your computer</>}</a>;
  const label = short ? 'Download' : <><Arrow className="size-5" aria-hidden />Download for {guide.id === 'linux' ? 'Linux' : guide.id === 'other' ? 'your system' : guide.name}</>;
  const next = (): void => { window.location.hash = '#download'; window.dispatchEvent(new CustomEvent('proofcrew:kind', { detail: guide.id })); };
  if (site.preview) return <button type="button" onClick={() => { next(); say(`Preview only. The real website sends ${file.file} here.`); }} className={buttonClass('primary', className)}>{label}</button>;
  return <a href={`download/${file.file}`} download={file.file} onClick={() => { setTimeout(next, 150); say(`${file.file} is on its way.`); }} className={buttonClass('primary', className)}>{label}</a>;
}

/** A download button in another place also opens the right tab here. */
function useShown(show: (kind: Kind) => void): void {
  useEffect(() => {
    const chosen = (e: Event): void => { const kind = e instanceof CustomEvent ? guides.find((g) => g.id === e.detail)?.id : undefined; if (kind) show(kind); };
    window.addEventListener('proofcrew:kind', chosen);
    return () => window.removeEventListener('proofcrew:kind', chosen);
  }, [show]);
}

export const ownFormat = mine ? `${mine.format} file for ${mine.name}, ${fileOf(mine.id)?.size ?? ''}` : 'ProofCrew needs a computer with Windows, macOS or Linux';

export function Download() {
  const [id, setId] = useState<Kind>(mine?.id ?? guides[0]?.id ?? 'other');
  useShown(setId);
  const guide = guides.find((g) => g.id === id) ?? guides[0], file = fileOf(guide?.id ?? null);
  if (!guide || !file) return null;
  return (
    <section id="download" className="mx-auto max-w-[1240px] px-gutter py-section">
      <SectionHead title="Get ProofCrew for your computer">{mine ? `This looks like ${mine.id === 'windows' ? 'a Windows computer' : mine.id === 'mac' ? 'a Mac' : 'a Linux computer'}, so we chose the ${mine.format} file. You can choose another one.` : 'Open this page on the computer where the crew will work, or choose a file here.'}</SectionHead>
      <div className="panel overflow-hidden border-ink">
        <Tabs items={guides.map((g) => ({ id: g.id, label: g.id === 'other' ? 'Other' : g.id === 'linux' ? 'Linux' : g.name }))} value={guide.id} onChange={(next) => { const g = guides.find((x) => x.id === next); if (g) setId(g.id); }} label="Your computer">
          <div className="grid gap-x-12 gap-y-8 p-5 sm:p-8 lg:grid-cols-[1fr_1.25fr]">
            <div>
              <h3 className="font-display text-2xl font-bold">{guide.name}</h3>
              <p className="mt-1 mb-5 text-mute">{guide.fits}</p>
              <DownloadButton kind={guide.id} className="min-h-13 px-6 text-lg" />
              <p className="mt-4 text-[15px] text-mute"><b className="text-ink">{file.file}</b><br />Version {site.version}, {file.size}, MIT license</p>
              <div className="mt-4 rounded-md bg-canvas-deep pl-3.5"><div className="flex items-center justify-between"><span className="text-[13px] font-bold">SHA-256</span><span className="rounded-md [&_button]:text-ink [&_button:hover]:bg-lamp"><CopyButton text={file.hash} what="Copied. Compare it with your file." /></span></div><code className="block pr-3.5 pb-3 font-mono text-[13px] break-all">{file.hash}</code></div>
            </div>
            <div>
              <h4 className="font-display text-xl font-bold">After the download</h4>
              <ol className="mt-3 grid gap-3">{guide.steps.map((s, i) => <li key={s} className="flex gap-3"><span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full bg-lamp font-display text-base font-bold">{i + 1}</span><span>{s}</span></li>)}</ol>
              {guide.code && <div className="mt-5"><CodeBox title="terminal" lang="sh" code={guide.code(file.file)} /></div>}
              {guide.warning && <p className="mt-5 rounded-md bg-lamp-soft px-4 py-3.5 text-base">{guide.warning}</p>}
            </div>
          </div>
        </Tabs>
      </div>
      <div className="mt-8 grid gap-x-12 gap-y-6 lg:grid-cols-2">
        <p className="text-mute"><b className="text-ink">Please know before you start.</b> With a real AI model, only two very small projects were built until now, on a Mac. Most tests ran on Linux. The files for Windows and Mac were built and checked on Linux, but never opened on a real Windows or Mac. <a href={docHref('limits')} className="link">See everything that is not proved</a></p>
        <p className="text-mute"><b className="text-ink">Do not want to install anything?</b> Use the file for other Linux in a free GitHub Codespace. It is a computer in your browser. <a href={docHref('install')} className="link">Read how</a></p>
      </div>
    </section>
  );
}
