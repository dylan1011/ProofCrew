import { useState } from 'react';
import { Code, CopyButton, SectionHead, Tabs } from '../ui/parts.tsx';
import { FLOWS } from './flows.ts';

export function Workflow() {
  const [id, setId] = useState('terminal');
  const flow = FLOWS.find((f) => f.id === id) ?? FLOWS[0];
  if (!flow) return null;
  return (
    <section id="workflow" className="bg-canvas-deep">
      <div className="mx-auto max-w-[1240px] px-gutter py-section">
        <SectionHead title="Fits the tools you already have">Normal folders, normal git, normal log files. You can stop using it at any time and keep everything.</SectionHead>
        <div className="panel overflow-hidden border-ink">
          <Tabs items={FLOWS} value={id} onChange={setId} label="Examples">
            <div className="grid lg:grid-cols-[320px_1fr]">
              <div className="border-b border-line p-6 lg:border-r lg:border-b-0"><h3 className="text-xl font-display font-bold tracking-tight">{flow.title}</h3><p className="mt-2 text-[15px] text-mute">{flow.text}</p></div>
              <div className="bg-screen lg:min-h-[330px]"><div className="flex items-center justify-between border-b border-screen-line pr-1 pl-4 font-mono text-[13px] text-screen-mute">{flow.file}<CopyButton text={flow.code} /></div><Code code={flow.code} lang={flow.lang} numbers /></div>
            </div>
          </Tabs>
        </div>
      </div>
    </section>
  );
}
