// The proof tick: the sign of ProofCrew. It is used only for things that are proved or finished.

/** A green stamp with the tick. It lands with a short press. */
export function Stamp({ size = 28, still = false }: { readonly size?: number; readonly still?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden className={`shrink-0 ${still ? '' : 'stamp'}`}>
      <path d="M16 1.5 19.6 4l4.3-.4 1.8 4 4 1.8-.4 4.3L31.500 17l-2.400 3.500.4 4.300-4 1.800-1.800 4-4.300-.4L16 31.800l-3.500-2.200-4.300.4-1.800-4-4-1.800.4-4.300L.500 17l2.300-3.300-.4-4.300 4-1.800 1.800-4 4.300.4z" fill="var(--color-brand)" />
      <path d="m9.500 16.800 4.500 4.500 8.700-9.300" fill="none" stroke="var(--color-card)" strokeWidth="3.600" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** One pen stroke under a word that ends in the tick. */
export function Underline() {
  return <svg viewBox="0 0 320 46" aria-hidden className="tick-line pointer-events-none absolute top-[74%] left-0 -z-10 h-auto w-[108%]"><path d="M4 28C70 18 170 16 262 25l14 14L314 5" fill="none" stroke="var(--color-lamp)" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
