import type { Lang } from '../lib/types.ts';

// All commands and texts of the interactive tutorial. A test compares every command with the real program.
export interface Snippet { readonly lang: Lang; readonly name: string; readonly file: string; readonly code: string }
export interface Answer { readonly id: string; readonly name: string; readonly request: string; readonly about: string; readonly status: string; readonly good: boolean; readonly ms: number; readonly lang: Lang; readonly body: string }

export const STEPS = [
  { id: 'prepare', title: 'Prepare' }, { id: 'goal', title: 'Give the goal' }, { id: 'plan', title: 'Read the plan' },
  { id: 'follow', title: 'Follow the work' }, { id: 'news', title: 'Get news' }, { id: 'result', title: 'Take the result' },
] as const;
export type StepId = (typeof STEPS)[number]['id'];

export const PREPARE = 'proofcrew setup\nmkdir salon && cd salon';
export const GOAL = 'proofcrew build "A booking page for a hair salon. Customers choose a service, a day and a free time, and write their name and phone number. The owner sees all bookings of a day. Two people can never book the same time. No payments and no customer accounts." --level standard --ask --budget 5 --hours 3';
export const FOLLOW = 'proofcrew status    # one short answer\nproofcrew follow    # every new step until the end';
export const RESULT = 'proofcrew report     # ready, or not ready with the reason\nproofcrew preview    # try it in a safe copy\n\ngit checkout main\ngit merge proofcrew/build';

/** The same message that ProofCrew sends: Slack reads "text" and Discord reads "content". */
export const NEWS: readonly Snippet[] = [
  { lang: 'ts', name: 'TypeScript', file: 'test-news.ts', code: `const address = process.env.WEBHOOK;
if (!address) throw new Error('Set WEBHOOK first');

const text = 'ProofCrew test message';
const answer = await fetch(address, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ text, content: text }),
  signal: AbortSignal.timeout(10_000),
});
if (!answer.ok) throw new Error(\`Status \${answer.status}\`);` },
  { lang: 'py', name: 'Python', file: 'test_news.py', code: `import json, os, urllib.request

text = "ProofCrew test message"
request = urllib.request.Request(
    os.environ["WEBHOOK"],
    data=json.dumps({"text": text, "content": text}).encode(),
    headers={"content-type": "application/json", "user-agent": "news-test"},
)
# A wrong status raises an error here
with urllib.request.urlopen(request, timeout=10) as answer:
    print(answer.status)` },
  { lang: 'sh', name: 'cURL', file: 'terminal', code: `curl --fail --max-time 10 "$WEBHOOK" \\
  -H "content-type: application/json" \\
  -d '{"text":"ProofCrew test message","content":"ProofCrew test message"}'` },
];
export const WEBHOOK = 'proofcrew start --webhook "$WEBHOOK"';

/** Recorded from a small sample project with a stand-in for the AI. The page shows these texts again. It sends nothing. */
export const ANSWERS: readonly Answer[] = [
  { id: 'event', name: 'Last event', request: 'tail -n 1 .proofcrew/events.jsonl', about: 'The last line of the event log. Your own tools can read it.', status: 'Exit code 0', good: true, ms: 420, lang: 'json', body: JSON.stringify({ time: '2026-12-29T10:38:33.727Z', level: 'info', event: 'run.finished', runId: '96c9a900-9e98-4c4b-990e-9ec3207c5669', status: 'done', code: null, phase: 2, jobs: 28, usd: 28 }, null, 2) },
  { id: 'job', name: 'One job', request: 'grep evaluator .proofcrew/events.jsonl', about: 'Who worked, with which model, how long, and what it cost.', status: 'Exit code 0', good: true, ms: 510, lang: 'json', body: JSON.stringify({ time: '2026-12-29T10:38:33.712Z', level: 'info', event: 'agent.finished', runId: '96c9a900-9e98-4c4b-990e-9ec3207c5669', who: 'evaluator', role: 'evaluator', model: 'claude:', result: 'ok', ms: 128, usd: 1, phase: 3 }, null, 2) },
  { id: 'status', name: 'Status', request: 'proofcrew status', about: 'The short answer in the terminal.', status: 'Exit code 0', good: true, ms: 640, lang: 'text', body: 'Adder: done\nNow:    done: Every phase is built and tested. The product is ready for your review. Final exam: 2 of 3 passed.\nPhase:  2 of 2\nBugs:   1 proved, 1 fixed, 0 open\nCost:   about $28.00 of $60' },
  { id: 'locked', name: 'Office without key', request: 'curl http://127.0.0.1:PORT/api/state', about: 'The office answers nobody without the random key, also not on your own computer.', status: '401 Unauthorized', good: false, ms: 380, lang: 'json', body: JSON.stringify({ error: 'Open the link printed by "proofcrew office"', requestId: '8801f349-fd25-456c-95d3-cbec3846d88b' }, null, 2) },
];
