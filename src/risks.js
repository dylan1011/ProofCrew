// @ts-check
// Risks that the user closed, with the reason. The office writes this file and the engine only reads it, so both can work at the same time.
import path from 'node:path';
import { readMap, writeMap } from './access.js';
import { fail } from './errors.js';
import { risksOf } from './trace.js';

/** @param {string} dir */
const file = (dir) => path.join(dir, '.proofcrew', 'risks.json');
/** By the words of the risk, so a new plan cannot close another risk by accident. @param {string} dir */
export const closedRisks = (dir) => readMap(file(dir));

/** @param {string} dir @param {Record<string, any>} state @param {string} id @param {string} text An empty reason opens the risk again. */
export function closeRisk(dir, state, id, text) {
  const closed = closedRisks(dir), risk = risksOf(state, closed).find((r) => r.id === id), why = text.replace(/\s+/g, ' ').trim().slice(0, 500);
  if (!risk) throw fail('PC110', 'This risk does not exist anymore.');
  if (why && why.length < 5) throw fail('PC110', 'Write the reason in a few words.');
  const { [risk.text]: _, ...others } = closed;
  writeMap(file(dir), why ? { ...others, [risk.text]: why } : others);
  return risk;
}
