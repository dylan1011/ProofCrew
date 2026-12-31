import { useCallback, useState } from 'react';

/** Remembers a small choice in this browser. The page works the same when the browser does not allow it. */
export function useSaved<T>(name: string, first: T, check: (value: unknown) => value is T): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(`proofcrew.${name}`) ?? 'null');
      return check(saved) ? saved : first;
    } catch { return first; }
  });
  const save = useCallback((next: T) => {
    setValue(next);
    try { localStorage.setItem(`proofcrew.${name}`, JSON.stringify(next)); } catch { /* A private window does not save. The choice still works until the page closes. */ }
  }, [name]);
  return [value, save];
}
