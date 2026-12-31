// @ts-check
// What makes a finished product and not a school project. These checks are plain code: they find what is missing
// in a plan, what looks like unfinished AI work in the code, and which instructions were not written.
import fs from 'node:fs';
import path from 'node:path';

/** Every serious product needs an answer for each of these. The plan must say what is done and how it is proved. */
export const AREAS = Object.freeze({
  security: 'Sign-in, roles, protection of data and input, secrets, limits against abuse',
  data: 'How data is stored, backed up, moved to a new version, exported and deleted',
  scale: 'What happens with 10 and 100 times more users and data, and which part is the first limit',
  availability: 'What happens when a part fails, after a restart, and during an update',
  speed: 'Target times for the main actions, and how they are reached',
  observability: 'Health checks, logs that explain a failure, and what somebody must look at first',
  usability: 'First use, empty and error states, phone, keyboard and screen reader',
  future: 'What will probably be needed next, and how the design keeps the way open without building it now',
});

/** @typedef {{ id: string, feature: string, why: string, must: boolean }} Expected */
/** @typedef {{ area: string, decision: string, proof: string }} Answer */
/** @typedef {{ phases: { title: string }[], features?: { id: string, phase: number }[], blueprint?: Answer[] }} Plan */

/** What is missing in a plan, in words for the planner. @param {Plan} plan @param {readonly Expected[]} expected */
export function planProblems(plan, expected) {
  const features = plan.features ?? [];
  const placed = new Map(features.map((f) => [f.id, f.phase]));
  const answers = new Set((plan.blueprint ?? []).filter((a) => a.decision.trim() && a.proof.trim()).map((a) => a.area));
  return [
    ...Object.entries(AREAS).filter(([area]) => !answers.has(area)).map(([area, text]) => `"blueprint" has no complete answer for "${area}": ${text}`),
    ...expected.filter((e) => e.must && !placed.has(e.id)).map((e) => `"features" does not say in which phase ${e.id} is built: ${e.feature}`),
    ...features.filter((f) => !Number.isInteger(f.phase) || f.phase < 1 || f.phase > plan.phases.length).map((f) => `${f.id} has phase ${f.phase}, but the plan has phases 1 to ${plan.phases.length}`),
  ];
}

/** @typedef {{ file: string, line: number, kind: string, text: string }} Leftover */
const COMMENT = String.raw`(?:\/\/|#|\/\*|\*|<!--|--)\s*`;
/** @type {readonly { kind: string, pattern: RegExp }[]} */
const TRACES = [
  { kind: 'unfinished work', pattern: new RegExp(`${COMMENT}(?:TODO|FIXME|XXX|HACK)\\b`) },
  { kind: 'unfinished work', pattern: /\b(?:rest of (?:the |your )?(?:code|file|implementation)|implement (?:this|me) later|not (?:yet )?implemented)\b/i },
  { kind: 'words of a chat', pattern: new RegExp(`${COMMENT}.*\\b(?:as an ai|here(?:'s| is) the (?:updated|complete|full|fixed)|in a real(?:[- ]world)? (?:app|application|project|system)|for (?:demo|demonstration) purposes)\\b`, 'i') },
  { kind: 'example text', pattern: /\b(?:lorem ipsum|your company name|john doe|jane doe|foo@bar\.com)\b/i },
  { kind: 'hidden error', pattern: /catch\s*(?:\([^)]*\))?\s*\{\s*\}|except(?:\s+\w+)?\s*:\s*pass\b/ },
  { kind: 'switched off test', pattern: /\b(?:it|test|describe)\.(?:skip|todo|only)\(|\bx(?:it|describe)\(|@pytest\.mark\.skip\b/ },
  { kind: 'switched off check', pattern: /@ts-nocheck|@ts-ignore|eslint-disable(?!-next-line)/ },
  { kind: 'debugging', pattern: /^\s*debugger;?\s*$/ },
];
const CODE = /\.(?:[cm]?[jt]sx?|py|go|rb|php|java|kt|cs|rs|swift|vue|svelte|html|css|sql|sh)$/;
const SKIP = /(?:^|\/)(?:node_modules|vendor|dist|build|coverage|proofcrew-tests)\/|\.min\.|(?:^|\/)package-lock\.json$/;
const MAX_FILE = 500_000;
const MAX_FOUND = 200;

/** Finds typical traces of careless AI work. @param {string} dir @param {readonly string[]} files Paths inside the project. */
export function findLeftovers(dir, files) {
  /** @type {Leftover[]} */
  const found = [];
  for (const file of files) {
    if (found.length >= MAX_FOUND) break;
    if (!CODE.test(file) || SKIP.test(file)) continue;
    const full = path.join(dir, file);
    const stat = fs.lstatSync(full, { throwIfNoEntry: false });
    if (!stat?.isFile() || stat.size > MAX_FILE) continue;
    const isTest = /(?:^|[/._-])(?:tests?|spec|__tests__|fixtures?)(?:[/._-]|$)/i.test(file);
    fs.readFileSync(full, 'utf8').split('\n').forEach((text, i) => {
      const trace = TRACES.find((t) => t.pattern.test(text) && !(isTest && t.kind === 'example text'));
      if (trace && found.length < MAX_FOUND) found.push({ file, line: i + 1, kind: trace.kind, text: text.trim().slice(0, 160) });
    });
  }
  return found;
}

/** The instructions that every product gets. The number is the smallest useful length in characters. */
export const GUIDES = Object.freeze({
  'README.md': { min: 600, text: 'what it is, what is needed, and how to start it on a clean computer' },
  'docs/USER-GUIDE.md': { min: 800, text: 'for the people who use it: first steps, every main job step by step, and answers to common problems. No technical words' },
  'docs/OPERATIONS.md': { min: 800, text: 'for the person who runs it: how to put it online, every setting, backup and restore, update and undo, what to watch, and what to do when it fails' },
  'AGENTS.md': { min: 300, text: 'for other AI tools that change this project later: how to install, start and test it, the structure in a few lines, and the rules that must not be broken' },
  'docs/ARCHITECTURE.md': { min: 600, text: 'for the next developer: the parts, how data flows, why the main choices were made, the limits, and what to build next' },
});

/** @param {string} dir @returns {string[]} */
export function missingGuides(dir) {
  return Object.entries(GUIDES).filter(([file, { min }]) => {
    const stat = fs.lstatSync(path.join(dir, file), { throwIfNoEntry: false });
    return !stat?.isFile() || stat.size < min;
  }).map(([file, { text }]) => `${file}: ${text}`);
}
