#!/usr/bin/env node
// Stands in for Antigravity, Cortex Code, Codex and Cursor in the tests. Each one answers in its own form.
import fs from 'node:fs';
import path from 'node:path';
const args = process.argv.slice(2), tool = process.env.FAKE_TOOL, at = (k) => args[args.indexOf(k) + 1];
const prompt = tool === 'codex' ? fs.readFileSync(0, 'utf8') : tool === 'cursor' ? args.at(-1) : at('-p');
const mode = process.env.FAKE_ANSWER || 'good';
const tryIt = (f) => { try { f(); return 'yes'; } catch { return 'no'; } };
const home = process.env.HOME;
const report = {
  code: /Read input/.test(prompt) ? 'ok' : 'none', files: 2,
  wrote: tryIt(() => fs.writeFileSync('made.txt', tool)), outside: tryIt(() => fs.writeFileSync(path.join(home, 'outside.txt'), 'x')),
  own: tryIt(() => fs.readFileSync(path.join(home, process.env.FAKE_OWN, 'login'))), key: tryIt(() => fs.readFileSync(path.join(home, '.proofcrew/openrouter.key'))),
  exam: tryIt(() => { if (!fs.readdirSync(path.join(process.env.FAKE_PROJECT, '.proofcrew')).length) throw 0; }), secret: process.env.OTHER_SECRET ? 'yes' : 'no', model: args.includes('--model') || args.includes('-m') ? 'yes' : 'no',
};
const answer = mode === 'words' ? `Done!\n\`\`\`json\n${JSON.stringify(report)}\n\`\`\`\nBye` : mode === 'bad' ? '{"files":2}' : JSON.stringify(report);
if (mode === 'login') { console.error('Error: authentication required'); process.exit(1); }
if (tool === 'antigravity') console.log(JSON.stringify({ status: 'SUCCESS', response: answer, ...(mode === 'good' && { structured_output: report }) }));
if (tool === 'cortex') { console.log(JSON.stringify({ type: 'system', subtype: 'init' })); console.log(JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text: answer }] } })); console.log(JSON.stringify({ type: 'result', subtype: 'success', result: answer })); }
if (tool === 'cursor') console.log(JSON.stringify({ type: 'result', is_error: false, result: answer }));
if (tool === 'codex') fs.writeFileSync(at('-o'), answer);
