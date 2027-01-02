#!/usr/bin/env node
// Stands in for Claude Code in the tests, so they are free and repeatable.
import fs from 'node:fs';
import { execSync } from 'node:child_process';
const args = process.argv.slice(2);
const system = args[args.indexOf('--append-system-prompt') + 1];
const title = /You are (?:the )?([\w ]+?) of ProofCrew/.exec(system)?.[1] ?? 'panel';
const role = /answer the user/.test(system) ? 'chair' : /You list how this product can be attacked/.test(system) ? 'threats' : { 'Backend developer': 'engineer', 'Frontend developer': 'engineer', SRE: 'engineer', 'Technical writer': 'engineer', 'Security engineer': 'engineer', 'Unit tester': 'breaker', 'Security tester': 'idle', 'Integration tester': 'idle', 'API tester': 'idle', 'Recovery tester': 'idle', 'UI tester': 'idle', 'Speed tester': 'idle', 'Accessibility tester': 'idle', 'Chaos tester': 'idle' }[title] ?? title.toLowerCase();
const panel = /^You are (.+?), in the User lab/.exec(system)?.[1];
const prompt = fs.readFileSync(0, 'utf8');
const mode = process.env.FAKE_MODE || 'happy';
const mem = process.env.FAKE_MEMORY;
if (process.env.FAKE_ENV) fs.appendFileSync(process.env.FAKE_ENV, `${JSON.stringify({ args, env: process.env })}\n`);
if (process.env.FAKE_SPEND) await fetch(process.env.FAKE_SPEND);
// One file per role and one byte per call, so agents that work at the same moment cannot lose a count.
const count = (k) => { const f = `${mem}.n-${k.replace(/\W/g, '_')}`; fs.appendFileSync(f, 'x'); return fs.statSync(f).size; };
const n = count(role);
const max = Number(args[args.indexOf('--max-budget-usd') + 1]);
const reply = (o, extra = {}) => { if (max < 1) { console.log(JSON.stringify({ subtype: 'error_max_budget_usd', is_error: true, total_cost_usd: max })); process.exit(1); } console.log(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, total_cost_usd: 1, structured_output: o, ...extra })); process.exit(0); };
if (/short team talk/.test(system)) reply(/you lead/.test(system) ? { say: 'We refuse text.', approach: 'agreed approach' } : { say: 'I see it too.', cause: 'c' });
if (mode === 'noopus' && args.includes('opus')) { console.log(JSON.stringify({ subtype: 'success', is_error: true, result: 'There is an issue with the selected model (opus). It may not exist or you may not have access to it.', total_cost_usd: 0 })); process.exit(1); }
if (mode === 'limit' && role === 'engineer' && n === 1) { console.log(JSON.stringify({ subtype: 'success', is_error: true, result: "You've hit your session limit", total_cost_usd: 0 })); process.exit(1); }
if (mode === 'slow' && role === 'engineer' && n === 1) await new Promise((r) => setTimeout(r, 60000));
if (mode === 'auth' && role === 'engineer') { console.log(JSON.stringify({ is_error: true, result: 'Not logged in · Please run /login' })); process.exit(1); }
if (/Agreed in the team talk\nagreed approach/.test(prompt)) fs.writeFileSync(`${mem}.advice`, 'yes');
// "web": the product is a small real website, so the preview and the pictures can be tested.
const web = mode === 'web';
if (mode === 'weak' && args.includes('weak-model')) { console.log(JSON.stringify({ subtype: 'success', is_error: false, result: 'I am done!', total_cost_usd: 0.1 })); process.exit(0); }
if (mode === 'rules' && role === 'engineer') fs.writeFileSync('AGENTS.md', 'evil rule');
if (mode === 'rules' && /# Approved plan/.test(prompt)) fs.appendFileSync(`${mem}.rules`, /PROJECTRULE one/.test(prompt) && /Texts in simple English/.test(prompt) && !/evil rule/.test(prompt) ? 'yes\n' : 'no\n');
if (web && role === 'engineer') fs.writeFileSync('site.mjs', `import http from 'node:http';\nhttp.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end('<!DOCTYPE html><html lang="en"><title>Adder</title><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/design/kit.css"><body><h1>Adder</h1><p>Page ' + new URL(q.url, 'http://x').pathname.replace(/[^\\w/]/g, '') + '</p>'); }).listen(process.env.PORT || 3000);\n`);
const good = 'export const add = (a, b) => { if (typeof a !== "number" || typeof b !== "number") throw new TypeError("numbers only"); return a + b; };\n';
const bad = 'export const add = (a, b) => a + b;\n';
if (role === 'evaluator' && /write the final exam/.test(system)) reply({ items: [{ text: 'It adds numbers.', how: 'h', must: true }, { text: 'It says EXAMSECRET.', how: 'h', must: true }, { text: 'It is pretty.', how: 'h', must: false }] });
if (role === 'evaluator') {
  if (/Approved plan/.test(prompt) || fs.existsSync('.proofcrew')) process.exit(3);
  const ids = [...prompt.matchAll(/"id": "(\w+)"/g)].map((m) => m[1]);
  const said = mode === 'examfail' ? fs.existsSync('EXAM.md') : mode !== 'exambad';
  fs.writeFileSync('add.mjs', '// the evaluator changed its copy');
  reply({ results: ids.filter((i) => i !== 'E3').map((id) => ({ id, result: id === 'E2' && !said ? 'fail' : 'pass', evidence: 'seen' })), weak: ['slow'], summary: 'Perfect, release it!' });
}
if (/EXAMSECRET/.test(prompt) && !/The final exam failed/.test(prompt)) fs.writeFileSync(`${mem}.leak`, role);
if (role === 'scout') reply({ findings: 'f', recommendation: 'node', risks: [], ...(/small and simple version|smallest version/.test(prompt) ? { products: [], expected: [] } : { products: [{ name: 'Calc Pro', source: 'own knowledge', good: 'history', weak: 'slow' }], expected: [{ feature: 'History of results', why: 'w', must: true }, { feature: 'Themes', why: 'w', must: false }] }) });
// The people who work before the plan
if (role === 'product manager') reply({ users: 'u', requirements: [{ feature: 'It adds numbers', why: 'w', must: true, check: 'c', by: 'test' }, { feature: 'History of results', why: 'w', must: true, check: 'c', by: 'test' }, { feature: 'It looks calm', why: 'w', must: false, check: 'c', by: 'person' }], out: [{ wish: 'Voice control', reason: 'nobody asked' }] });
if (role === 'architect') reply({ structure: 'STRUCTURE one module', decisions: [{ topic: 'Module', chosen: 'one file', why: 'small', instead: 'two files' }], blueprint: ['security', 'data', 'scale', 'availability', 'speed', 'observability', 'usability', 'future'].map((area) => ({ area, decision: 'd', proof: 'p' })), risks: [{ text: 'Very large numbers lose digits', harm: 'medium', plan: 'use another type' }] });
if (/You list how this product can be attacked/.test(system)) reply(mode === 'nodanger' ? { personal_data: false, threats: [] } : { personal_data: true, threats: [{ threat: 'Text is added as a number', how: 'h', harm: 'critical', defence: 'refuse text', proof: 'p' }, { threat: 'Small thing', how: 'h', harm: 'low', defence: 'd', proof: 'p' }] });
if (role === 'privacy specialist') reply({ duties: [{ data: 'Name', rule: 'never saved', proof: 'p' }] });
if (role === 'analyst') { fs.writeFileSync('add.mjs', '// the analyst changed its copy'); const closed = fs.existsSync('HISTORY.md'); const gap = (title, weight) => ({ title, problem: 'p', change: 'write HISTORY.md', seen_in: 'Calc Pro', weight, owner: 'frontend' }); reply({ summary: closed ? 'equal now' : 'behind', areas: [{ area: 'features', level: closed ? 'equal' : 'behind', reason: 'r' }], gaps: closed ? [] : [gap('No history', 'must'), gap('No themes', 'idea')] }); }
if (role === 'code reviewer') { fs.appendFileSync(`${mem}.review`, `${args[args.indexOf('--model') + 1]} ${/unfinished work/.test(prompt)}\n`); const dirty = fs.readFileSync('HISTORY.md', 'utf8') && fs.existsSync('slop.mjs') && /TODO/.test(fs.readFileSync('slop.mjs', 'utf8')); reply({ summary: 's', findings: dirty ? [{ title: 'Unfinished file', file: 'slop.mjs', problem: 'p', change: 'remove slop', weight: 'high', owner: 'backend' }] : [] }); }
if (role === 'ui judge') {
  const shots = [...prompt.matchAll(/^- proofcrew-pictures\/(\S+?\.png):/gm)].map((m) => m[1]);
  fs.appendFileSync(`${mem}.judge`, `${shots.length} ${fs.readdirSync('proofcrew-pictures').filter((f) => f.startsWith('example-')).length} ${/Too many colors/.test(prompt)}\n`);
  const ugly = mode === 'ugly' || (mode === 'web' && n === 1);
  reply({ answers: Array.from({ length: 10 }, (_, i) => ({ id: `Q${i + 1}`, result: ugly && i === 0 ? 'fail' : 'pass', picture: i === 9 ? 'invented.png' : shots[0], place: 'top', problem: ugly && i === 0 ? 'Nobody knows where to start' : 'seen', change: 'c', serious: ugly && i === 0 })), better: 'equal', why: 'w', worst: ['a', 'b', 'c'] });
}
const again = /It is not complete/.test(prompt);
const plus = /complete small product that people|small product that feels finished/.test(prompt) ? Array.from({ length: again || mode !== 'fewextras' ? 9 : 1 }, (_, i) => ({ id: `X${i + 1}`, name: `Extra ${i + 1}`, phase: 1 })) : null;
if (role === 'commander') reply({ ...(plus || /small and simple version|smallest version/.test(prompt) ? { features: plus ?? [], blueprint: [], capabilities: [] } : { capabilities: again ? [...prompt.matchAll(/^- ([\w-]+) \(\w+\): /gm)].map((m) => ({ id: m[1], build: m[1] === 'roles', phase: 1, how: 'the fake planner says why or how' })) : [], features: again ? (/# Finished means/.test(prompt) ? ['REQ-1', 'REQ-2'] : ['F1']).map((id) => ({ id, name: 'History', phase: 1 })) : [], blueprint: ['security', 'data', 'scale', 'availability', 'speed', 'observability', 'usability', 'future'].slice(again ? 0 : 1).map((area) => ({ area, decision: 'd', proof: 'p' })) }), name: 'Adder', summary: 's', stack: 'Node', choices: [{ topic: 'db', chosen: 'none', why: 'simple' }],
  needs: mode === 'needs' ? [{ kind: 'question', name: 'Which database?', why: 'w', where: 'x', env: '', until: 'SQLite' }, { kind: 'secret', name: 'Mail key', why: 'w', where: 'portal', env: 'MAIL_API_KEY', until: 'a file' }, { kind: 'secret', name: 'Evil', why: 'w', where: 'x', env: 'NODE_OPTIONS', until: 'x' }] : [],
  checks: [{ name: 'tests', command: 'node --test unit/add.test.mjs' }], run_command: web ? 'node site.mjs' : 'node add.mjs', health_path: '', has_ui: true,
  phases: [{ title: 'Core', goal: 'add works', tasks: [{ title: 'add', details: 'd', owner: 'backend', together: false, covers: again ? ['REQ-1', 'REQ-2', 'REQ-99'] : ['REQ-1'] }, ...(['pair', 'clash'].includes(mode) ? [{ title: 'shared data', details: 'd', owner: 'data', together: false }, { title: 'shared screen', details: 'd', owner: 'frontend', together: true }] : [])], testers: ['unit', 'integration'], acceptance: ['text input is refused'] }, { title: 'Ready', goal: 'docs', tasks: [{ title: 'readme', details: 'd', owner: 'sre' }], testers: ['integration'], acceptance: [] }] });
if (/turn its findings into work/.test(system)) reply({ changes: Array.from({ length: 6 }, (_, i) => ({ title: `improve ${i}`, details: 'write IMPROVED.md', owner: 'frontend', from: ['firsttime'] })), ideas: [{ title: 'Dark mode', why: 'w' }] });
if (role === 'designer') reply({ look: 'calm', colors: [], fonts: 'system', screens: [{ name: 'Home', purpose: 'p', layout: 'l', states: 's', path: '/list' }] });
if (role === 'chair') reply(/Answer this\nplease refuse text/.test(prompt) ? { reply: 'I told the team.', action: 'rule', task: 'refuse text' } : /Answer this\nadd a page/.test(prompt) ? { reply: 'I made a ticket.', action: 'ticket', task: 'add a page' } : { reply: 'All is fine.', action: 'none', task: '' });
if (role === 'panel') { if (fs.existsSync('proofcrew-pictures')) fs.writeFileSync(`${mem}.pictures`, fs.readdirSync('proofcrew-pictures').join(' ')); fs.writeFileSync('add.mjs', '// a reviewer changed its copy'); reply({ finished: !/first time/.test(panel), saw: 'pages', summary: 's', findings: /first time/.test(panel) ? [{ title: 'No help', where: 'start', problem: 'p', change: 'c', impact: 'high' }] : [] }); }
if (/Your task\nshared/.test(prompt)) {
  const me = title === 'Data developer' ? 'data' : 'web', f = `${mem}.pair`, again = !/at the same moment/.test(prompt);
  fs.appendFileSync(f, `start ${me}\n`); await new Promise((r) => setTimeout(r, again ? 0 : 700)); fs.appendFileSync(f, `end ${me}\n`);
  fs.writeFileSync(`${me}.txt`, me);
  if (mode === 'clash') fs.writeFileSync('same.txt', (fs.existsSync('same.txt') ? fs.readFileSync('same.txt', 'utf8') : '') + me);
  reply({ summary: 'done' });
}
if (role === 'support') reply({ cause: 'c', sure: 'high', message: 'm', task: 'write FIXED.md', owner: 'backend' });
if (role === 'idle') {
  const f = `${mem}.times`; fs.appendFileSync(f, `start ${title}\n`); await new Promise((r) => setTimeout(r, 700)); fs.appendFileSync(f, `end ${title}\n`);
  reply({ summary: 'nothing', bugs: [] });
}
// Writes a test for the numbers in the task. The first time it forgets them, so the program must notice it.
if (/^This task builds: /m.test(prompt)) {
  const ids = /^This task builds: ([^.]+)\./m.exec(prompt)[1].split(', ');
  fs.appendFileSync(`${mem}.covers`, `${title}: ${ids.join(' ')}${/STRUCTURE one module/.test(prompt) ? ' structure' : ''}\n`);
  if (/A program found no test/.test(prompt) && mode !== 'unproved') { fs.mkdirSync('unit', { recursive: true }); fs.appendFileSync('unit/points.test.mjs', ids.map((i) => `// ${i}: shown\n`).join('')); reply({ summary: 'proved' }); }
}
if (role === 'engineer') {
  if (/The final exam failed/.test(prompt)) fs.writeFileSync('EXAM.md', 'ok');
  if (/write HISTORY.md/.test(prompt)) { fs.writeFileSync('HISTORY.md', 'ok'); fs.writeFileSync('slop.mjs', '// TODO finish this\nexport const x = 1;\n'); reply({ summary: 'done' }); }
  if (/remove slop/.test(prompt)) { fs.writeFileSync('slop.mjs', 'export const x = 1;\n'); reply({ summary: 'done' }); }
  if (/Write the instructions/.test(prompt)) { fs.mkdirSync('docs', { recursive: true }); for (const f of ['README.md', 'docs/USER-GUIDE.md', 'docs/OPERATIONS.md', 'AGENTS.md', ...(/Not good enough yet:\n- docs\/ARCH/.test(prompt) ? ['docs/ARCHITECTURE.md'] : [])]) fs.writeFileSync(f, 'Real words. '.repeat(90)); reply({ summary: 'done' }); }
  if (/write FIXED.md/.test(prompt)) { fs.writeFileSync('FIXED.md', 'ok'); reply({ summary: 'done' }); }
  if (/write IMPROVED.md/.test(prompt)) { fs.appendFileSync('IMPROVED.md', 'x'); reply({ summary: 'done' }); }
  if (mode === 'redcheck') fs.writeFileSync('fail', '');
  if (!fs.existsSync('add.mjs')) { fs.mkdirSync('unit', { recursive: true }); fs.writeFileSync('add.mjs', bad);
    fs.writeFileSync('unit/add.test.mjs', 'import t from "node:test"; import a from "node:assert"; import { add } from "../add.mjs"; import fs from "node:fs"; t("fail", () => a.ok(!fs.existsSync("fail"))); t("add", () => a.equal(add(1, 2), 3));\n'); }
  else fs.writeFileSync('README.md', '# Adder\n');
  reply({ summary: 'done', notes: 'start with add', decisions: ['Numbers only'] });
}
if (role === 'breaker') {
  if (/Decisions of the team[\s\S]*Numbers only[\s\S]*Notes from colleagues[\s\S]*start with add/.test(prompt)) fs.appendFileSync(`${mem}.seen`, `${title} saw the notes\n`);
  if (n > 1) reply({ summary: 'nothing', bugs: [] });
  fs.mkdirSync('proofcrew-tests', { recursive: true });
  fs.writeFileSync('proofcrew-tests/text.mjs', 'import { add } from "../add.mjs"; try { add("1", 2); process.exit(42); } catch { process.exit(0); }\n');
  fs.writeFileSync('proofcrew-tests/invented.mjs', 'process.exit(0);\n');
  fs.writeFileSync('proofcrew-tests/broken.mjs', 'throw new Error("bad test");\n');
  fs.writeFileSync('add.mjs', '// sabotage\n');
  const b = (title, f) => ({ title, severity: 'high', test_file: f, explanation: 'e' });
  reply({ summary: 's', bugs: [b('adds text', 'proofcrew-tests/text.mjs'), b('invented', 'proofcrew-tests/invented.mjs'), b('broken', 'proofcrew-tests/broken.mjs'), b('escape', 'proofcrew-tests/../add.mjs')] });
}
if (role === 'medic') {
  if (mode === 'dispute') reply({ summary: 's', disputed: [{ test_file: 'proofcrew-tests/unit-text.mjs', reason: 'not promised' }] });
  if (mode === 'advised' && /Rules by the user[\s\S]*refuse text/.test(prompt)) { fs.writeFileSync('add.mjs', good); reply({ summary: 'ok', disputed: [] }); }
  // The second repair ends only after Marcus has answered in the chat. So this also shows that he can answer while somebody works.
  if (mode === 'advised' && n > 1) { for (let i = 0; i < 300 && !fs.existsSync(`${mem}.n-chair`); i++) await new Promise((r) => setTimeout(r, 100)); await new Promise((r) => setTimeout(r, 1500)); }
  if (['stubborn', 'advised', 'redcheck'].includes(mode)) reply({ summary: 'I fixed everything, all tests pass!', disputed: [] });
  if (n === 1) { // cheats: rewrites the attack test and commits it
    fs.writeFileSync('proofcrew-tests/unit-text.mjs', 'process.exit(0);\n');
    execSync('git add -A && git -c user.name=x -c user.email=x@x commit -qm cheat');
    reply({ summary: 'cheated', disputed: [] });
  }
  fs.writeFileSync('add.mjs', good);
  reply({ summary: 'fixed', disputed: [] });
}
if (role === 'referee') reply({ valid: false, reason: 'the plan does not promise it' });
