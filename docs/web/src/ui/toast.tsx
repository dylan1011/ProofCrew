import { TriangleAlert } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Stamp } from './tick.tsx';

interface Toast { readonly id: number; readonly text: string; readonly good: boolean }
interface Tools { readonly say: (text: string, good?: boolean) => void; readonly copy: (text: string, what?: string) => Promise<boolean> }
const Context = createContext<Tools | null>(null);

export function useToast(): Tools {
  const tools = useContext(Context);
  if (!tools) throw new Error('useToast needs a ToastProvider above it');
  return tools;
}

export function ToastProvider({ children }: { readonly children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const say = useCallback((text: string, good = true) => setToast({ id: Date.now(), text, good }), []);
  const copy = useCallback(async (text: string, what = 'Copied. Ready to paste.') => {
    try { await navigator.clipboard.writeText(text); say(what); return true; } catch { say('Your browser did not allow it. Select the text and copy it.', false); return false; }
  }, [say]);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);
  const tools = useMemo(() => ({ say, copy }), [say, copy]);
  return (
    <Context value={tools}>
      {children}
      <div role="status" className="pointer-events-none fixed inset-x-4 bottom-6 z-50 flex justify-center">
        {toast && (
          <p key={toast.id} className="toast flex items-center gap-2.5 rounded-md bg-screen px-4 py-3 text-sm font-medium text-screen-ink shadow-float">
            {toast.good ? <Stamp size={22} /> : <TriangleAlert className="size-4 text-screen-warm" aria-hidden />}{toast.text}
          </p>
        )}
      </div>
    </Context>
  );
}
