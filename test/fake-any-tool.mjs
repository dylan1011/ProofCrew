#!/usr/bin/env node
// Stands in for an agent tool that ProofCrew has never seen. It prints colors, logs and brackets around its answer.
import fs from 'node:fs';
import path from 'node:path';
const [mode, ...rest] = process.argv.slice(2), prompt = mode === 'stdin' ? fs.readFileSync(0, 'utf8') : rest.at(-1), home = process.env.HOME;
const tryIt = (f) => { try { f(); return 'yes'; } catch { return 'no'; } };
const report = { code: /Read input/.test(prompt) ? 'ok' : 'none', files: rest.length, own: tryIt(() => fs.readFileSync(path.join(home, '.config/mytool/login'))), other: tryIt(() => fs.readFileSync(path.join(home, '.codex/login'))), keys: tryIt(() => fs.readFileSync(path.join(home, '.proofcrew/keys/svc.key'))), mine: process.env.MYTOOL_API_KEY ? 'yes' : 'no', secret: process.env.OTHER_SECRET ? 'yes' : 'no', outside: tryIt(() => fs.writeFileSync(path.join(home, 'outside.txt'), 'x')) };
if (mode === 'file') { fs.writeFileSync(/file (\S+report\.json)/.exec(prompt)[1], JSON.stringify(report)); console.log('All done, see the file.'); }
else if (mode === 'wrapped') console.log(JSON.stringify({ type: 'result', response: `Here it is: ${JSON.stringify(report)}` }));
else if (mode === 'silent') console.log('I changed some files { and forgot the report');
else console.log(`\u001b[32m> thinking { not json\u001b[0m\nfunction a() { return 1; }\n\u001b[1m${JSON.stringify(report)}\u001b[0m\nTokens: {"used": 12}`);
