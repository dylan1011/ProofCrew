import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { Writable } from 'node:stream';
import { parseArgs } from 'node:util';
import { binOf, callAgent, toolProblem } from './agents.js';
import { aiName, checkAi, crewOf, FREE_CREW, GROUPS, insideClaude, onThisComputer, sameBrain, split, toolName, TOOLS } from './crew.js';
import { connect } from './connect.js';
import { brainOf, checkMode, checkSteps, everyAi, MODES, moneyOf, STEPS } from './brains.js';
import { addOpinion, dropLesson, lessonList } from './lessons.js';
import { checkId, connections, placeOf, saveKeyOf } from './connections.js';
import { helpText, OPTIONS } from './commands.js';
import { checkEnv } from './env.js';
import { explain, fail } from './errors.js';
import { runProjectCommand, sandboxProblem, has, testRoom } from './exec.js';
import * as git from './git.js';
import { makePlan, newState, Runner, writeReport } from './runner.js';
import { docsPage, previewUrl, officeInfo, serveOffice } from './office.js';
import { hasMessages, log, loadState, lockPid, paths, post, runnerPid, saveState } from './state.js';
import { homeFile, rememberProject } from './projects.js';
import { keyInfo, listModels, providerProblem, readKey, replacement, saveKey } from './providers.js';
import { runSetup } from './setup.js';
import { addHouseRule, checkSettings, defaultSettings, houseRules, isThrowaway, readSettings, roomIsOff, saveDefaults, setRoomOff } from './settings.js';
import { checkpoints, goBack } from './checkpoints.js';
import { findBrowser } from './pictures.js';
import { STYLES } from './design.js';
import { openProduct } from './preview.js';
import { forgetSecrets, needStates, saveAnswer, saveSecret, secretValues } from './access.js';
import { CAPABILITIES } from './capabilities.js';
import { closedRisks } from './risks.js';
import { privateFolder } from './files.js';
import { exitsOf, risksOf, traceOf, unprovedDangers } from './trace.js';
import { FIRST_STEPS, jobsOf, LAST_STEPS, levelOf, LEVELS, levelSettings, stageList, stageOn, STAGES, stagesOf, total } from './stages.js';
import { install, installedBy, isNewer, newest, siteOf, switchLook, working } from './update.js';
import { writeSupportFile } from './support.js';
import { full, TEAMS } from './teams.js';
import { readWatch, watch } from './watch.js';

const VERSION = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;

function applyOptions(config, o) {
  // The same limits as in the office, so a typing mistake cannot start 1,000 agents or a note every second.
  for (const k of ['budget', 'hours', 'every', 'parallel', 'webhook']) if (o[k] !== undefined) config[k] = checkSettings({ [k]: o[k] })[k];
  if (o.brutal) Object.assign(config, { brutal: true, rounds: 2 });
  // From wide to exact: a level first, then single stages.
  if (o.level !== undefined) Object.assign(config, levelSettings(o.level));
  if (o.simple) Object.assign(config, { simple: true, extras: false }, Object.fromEntries([...FIRST_STEPS, ...LAST_STEPS].map((x) => [x, false])));
  if (o['no-extras']) config.extras = false;
  if (o['no-kit']) config.designKit = false;
  if (o.mode !== undefined) config.mode = checkMode(o.mode);
  for (const x of o['step-ai'] ?? []) { const i = x.indexOf('='); config.steps = { ...config.steps, ...checkSteps({ [x.slice(0, Math.max(0, i)).trim()]: x.slice(i + 1) }) }; }
  if (o['no-panel']) config.panel = false;
  if (o['no-exam']) config.exam = false;
  if (o.tools !== undefined) config.tools = checkSettings({ tools: o.tools.split(',').map((x) => x.trim()).filter(Boolean) }).tools;
  const skip = o.skip === undefined ? [] : stageList(o.skip, '--skip'), more = o.with === undefined ? [] : stageList(o.with, '--with');
  const both = skip.find((x) => more.includes(x));
  if (both) throw fail('PC106', `"${both}" is in --skip and in --with. Choose one.`);
  for (const x of skip) config[x] = false;
  for (const x of more) config[x] = true;
  if (o.ai) for (const g of Object.keys(GROUPS)) config[`${g}Ai`] = checkAi(o.ai, '--ai');
  for (const g of Object.keys(GROUPS)) if (o[`${g}-ai`]) config[`${g}Ai`] = checkAi(o[`${g}-ai`], `--${g}-ai`);
  if (o['allow-host']) config.hosts = checkSettings({ hosts: [...config.hosts, ...o['allow-host']] }).hosts;
  if (o['no-sandbox']) config.sandbox = false;
  return config;
}

// The group whose AI does a step when nothing else was chosen.
const STEP_GROUP = { plan: 'plan', design: 'plan', hard: 'build', code: 'build', repair: 'build', test: 'test', judge: 'review', review: 'review', exam: 'review', small: 'build' };

const freeCrew = () => Object.fromEntries(Object.entries(FREE_CREW).map(([g, ai]) => [`${g}Ai`, ai]));

// Everything that stops one of the chosen tools from working, in words that say what to do.
async function aiProblems(config) {
  const list = [];
  for (const ai of everyAi(config, crewOf(config))) {
    const { tool, model } = split(ai);
    try { list.push(insideClaude(tool) ? await providerProblem(tool, (await replacement(tool, model)) || model) : toolProblem(tool)); } catch (e) { list.push(e.message); }
  }
  return [...new Set(list.filter(Boolean))];
}

const claudeBin = () => process.env.PROOFCREW_CLAUDE_BIN || 'claude';

function problems(sandbox, config) {
  const list = [];
  if (process.platform === 'win32') return ['Native Windows is not supported yet. Run ProofCrew inside WSL2.'];
  if (!has('git')) list.push('Git is missing.');
  if (!has(claudeBin()) && everyAi(config, crewOf(config)).some((ai) => insideClaude(split(ai).tool))) list.push('Claude Code is missing. It is the program that reads and writes files for every model that is not an agent tool of its own. Install it from https://claude.com/claude-code. To use Claude models, also run "claude" once and sign in.');
  const s = sandbox && sandboxProblem();
  if (s) list.push(`The sandbox is not ready. ${s}`);
  return list;
}

// Things that do not stop the work, but are good to know before a long run.
function computerNotes() {
  const { bavail, bsize } = fs.statfsSync(os.tmpdir());
  const free = (bavail * bsize) / 1e9;
  return [
    free < 5 && `Only ${free.toFixed(1)} GB of disk space is free. Every tester gets its own copy of the project, so have at least 5 GB.`,
    !findBrowser() && 'There is no Chrome, Chromium or Edge, so the crew cannot take pictures of the screens and reviews only the code.',
    os.totalmem() < 7e9 && `This computer has ${(os.totalmem() / 1e9).toFixed(0)} GB of memory. Use --parallel 1.`,
  ].filter(Boolean);
}

// What this computer can do, with the crew that a new project would get.
async function checkComputer() {
  const config = { ...freeCrew(), ...defaultSettings() };
  return { config, notes: computerNotes(), list: [...problems(!roomIsOff(), config), ...(await aiProblems(config))], here: [...Object.keys(TOOLS), ...Object.keys(connections())].filter((t) => has(binOf(t)) && !toolProblem(t)) };
}

const healthInfo = async () => {
  const { config, list, here, notes } = await checkComputer();
  return { list, here, notes, crew: Object.entries(crewOf(config)).map(([g, ai]) => [GROUPS[g], aiName(ai)]) };
};

function reportText(dir) {
  const s = requirePlan(dir);
  if (!runnerPid(dir)) writeReport(dir, s);
  return fs.existsSync(paths(dir).report) ? fs.readFileSync(paths(dir).report, 'utf8') : 'The first report comes after phase 1.';
}

async function supportFile(dir) {
  const { list, here } = await checkComputer();
  let state = null;
  // The file is needed most when the project is damaged, so a damaged project must not stop it.
  try { state = loadState(dir); } catch (e) { list.push(e.message); }
  return writeSupportFile(dir, { version: VERSION, doctor: list, tools: here, state });
}

function requireReady(config) {
  const list = problems(config.sandbox, config);
  if (list.length) throw fail('PC201', list.join('\n       '));
}

function requireState(dir) {
  const s = loadState(dir);
  if (!s || (!s.plan && s.status !== 'planning' && !['paused', 'stopped'].includes(s.status))) throw fail('PC301', 'There is no ProofCrew project in this folder. Begin with: proofcrew build "your idea"');
  if (s.version !== 2) throw fail('PC302', 'This project was made with ProofCrew 0.1. Finish it with 0.1, or delete the .proofcrew folder and plan again.');
  return s;
}

// For everything that needs a finished plan.
function requirePlan(dir) {
  const s = requireState(dir);
  if (!s.plan) throw fail('PC317', 'The plan is not ready yet. See: proofcrew status');
  return s;
}

const names = (ids) => [...new Set(ids)].map((i) => full(i)).join(', ');

// Every important point with its proof, the departments, and what can still go wrong.
function showTrace(dir) {
  const s = requirePlan(dir), WORD = { proved: 'proved', seen: 'seen', unproved: 'NO PROOF', open: 'planned', left: 'left out' }, DONE = { pass: 'complete', fail: 'NOT COMPLETE', wait: 'not yet', note: 'not used' };
  const lines = traceOf(s), risks = risksOf(s, closedRisks(dir));
  console.log(`From wish to proof:\n${lines.map((l) => `  ${WORD[l.state].padEnd(9)} ${l.id.padEnd(8)} ${l.text}${l.tests.length ? `\n${' '.repeat(21)}${l.tests.slice(0, 3).join(', ')}` : ''}`).join('\n') || '  This project has no numbered list. The levels Complete and Enterprise have one.'}`);
  console.log(`\nWhat each department finished:\n${exitsOf(s, stagesOf(s.config)).map((e) => `  ${DONE[e.result].padEnd(13)} ${TEAMS[e.team]}: ${e.name}`).join('\n')}`);
  console.log(`\nRisks:\n${risks.map((r) => `  ${(r.closed ? 'closed' : r.harm).padEnd(9)} ${r.id.padEnd(8)} ${r.text}\n${' '.repeat(21)}${r.closed ? `Your reason: ${r.closed}` : r.plan}`).join('\n') || (stagesOf(s.config).threats ? '  None are known.' : '  Not checked, because the security plan is switched off.')}${risks.some((r) => !r.closed) ? '\n\nYou can close a risk in the office, under Risks.' : ''}`);
}

function showPlan(s) {
  const p = s.plan;
  console.log(`\n${p.name}\n${p.summary}\n\nBuilt with: ${p.stack}\n\nChoices made for you:`);
  for (const c of p.choices) console.log(`  - ${c.topic}: ${c.chosen} (${c.why})`);
  if (s.brief) console.log(`\n"Finished" means ${s.brief.requirements.length} points, ${s.brief.requirements.filter((x) => x.must).length} of them important. See them with: proofcrew trace${s.brief.out.length ? `\nRefused, with the reason:\n${s.brief.out.map((x) => `  - ${x.wish}: ${x.reason}`).join('\n')}` : ''}`);
  if (s.threats) console.log(`\nDangers, listed before the code:\n${s.threats.map((t) => `  - ${t.id} (${t.harm}) ${t.threat}`).join('\n')}`);
  console.log('\nPhases:');
  p.phases.forEach((f, i) => console.log(`  ${i + 1}. ${f.title}: ${f.goal} \n     Developers: ${names(f.tasks.map((t) => t.owner))}. Testers: ${!stageOn(s.config, 'attack') ? 'only the tests of the project' : s.config.brutal ? 'the full test lab' : names(f.testers)}`));
  if (!s.config.simple) {
    if (s.research?.products?.length) console.log(`\nCompared with: ${s.research.products.map((x) => x.name).join(', ')}`);
    if (p.features?.length) console.log(`What users expect from a product like this:\n${p.features.map((f) => `  - ${f.name} (phase ${f.phase})`).join('\n')}`);
    if (p.blueprint?.length) console.log(`\nHow it is made ready for real use:\n${p.blueprint.map((b) => `  - ${b.area}: ${b.decision}`).join('\n')}`);
    const caps = p.capabilities ?? [], built = caps.filter((c) => c.build), left = caps.filter((c) => !c.build);
    if (built.length) console.log(`\nParts of a professional system that are built:\n${built.map((c) => `  - ${CAPABILITIES[c.id].name} (phase ${c.phase})`).join('\n')}`);
    if (left.length) console.log(`\nLeft out, with the reason:\n${left.map((c) => `  - ${CAPABILITIES[c.id].name}: ${c.how}`).join('\n')}`);
  } else console.log(p.features?.length ? `\nAdded for you, because people expect it:\n${p.features.map((f) => `  - ${f.name} (phase ${f.phase})`).join('\n')}\n  To leave one out: proofcrew change "Leave out: ..."` : '\nSmall plan: only what you asked for.');
  if (p.has_ui && s.config.designKit !== false) console.log(`\nLook: the design kit in the style "${STYLES[p.style]?.name ?? STYLES.clear.name}", ${STYLES[p.style]?.text ?? STYLES.clear.text}`);
  if (s.design) console.log(`\nDesign: ${s.design.look}\n  Screens: ${s.design.screens.map((x) => x.name).join(', ')}`);
  const jobs = jobsOf(s.config, p);
  console.log(`\nStages (level: ${LEVELS[levelOf(s.config)]?.name ?? 'your own choice'}). At least ${total(jobs)} AI jobs, and repairs come on top:`);
  console.log(`  on   Plan and build: ${jobs.build} jobs`);
  for (const [k, x] of Object.entries(STAGES)) console.log(stageOn(s.config, k) ? `  on   ${x.name}: ${jobs[k] ? `${jobs[k]} job${jobs[k] === 1 ? '' : 's'}` : 'no AI job'}. ${x.text}` : `  off  ${x.name}. ${x.without}`);
  console.log('  Change it before the start, for example: proofcrew start --skip panel,compare');
  if (p.needs?.length) console.log(`\nNeeded from you (the crew goes on with stand-ins until then). Give it with: proofcrew access\n${needStates(process.cwd(), p.needs).map((n) => `  ${n.done ? 'given' : 'OPEN '}  ${n.name}. ${n.why}`).join('\n')}`);
  console.log('\nCommands that will run on this computer to test the project:');
  for (const c of p.checks) console.log(`  $ ${c.command}`);
  console.log(`\nLimits: $${s.config.budget} estimated, ${s.config.hours} hours. Planning used about $${s.spent.toFixed(2)}.`);
  const crew = crewOf(s.config);
  console.log('\nWho thinks for whom:');
  for (const [g, name] of Object.entries(GROUPS)) console.log(`  ${name}: ${aiName(crew[g])}`);
  const steps = Object.entries(STEPS).map(([k, x]) => [x.name, brainOf(s.config, k, crew[STEP_GROUP[k]])]).filter(([, ai], i) => ai !== crew[STEP_GROUP[Object.keys(STEPS)[i]]]);
  if (steps.length) console.log(`  By step (${MODES[s.config.mode ?? 'balanced'].name}):\n${steps.map(([name, ai]) => `    ${name}: ${aiName(ai)}`).join('\n')}`);
  console.log(`  ${moneyOf(s.config, crew).text}`);
  if (sameBrain(crew)) console.log('  Tip: the developers and the test lab use the same model, so they can miss the same mistakes. Change one with --test-ai.');
  const away = [...new Set(Object.values(crew).map((ai) => split(ai).tool))].filter((t) => !onThisComputer(t));
  console.log(away.length ? `  Your prompts and code are sent to: ${away.map((t) => { const c = connections()[t]; return c?.kind === 'model' ? `${c.name} at ${placeOf(c)}` : toolName(t); }).join(', ')}.` : '  All models run on this computer, so your code is not sent to an AI company.');
  console.log(s.config.sandbox ? 'Sandbox: on.' : 'SANDBOX: OFF. Agents can change any file you can change.');
}

// Checks everything that could go wrong later and gives a new project without a plan.
async function prepare(dir, idea, o) {
  if (!idea) throw fail('PC103', 'Tell me what to build, for example: proofcrew build "a booking app for a salon"');
  if (dir === os.homedir() || dir === path.parse(dir).root) throw fail('PC303', 'Make a new folder for the project and run this inside it.');
  const old = loadState(dir);
  if (old && old.status !== 'planned' && old.status !== 'done' && !(old.status === 'planning' && !old.plan && !runnerPid(dir))) throw fail('PC304', 'A project is already in progress here. Use: proofcrew status');
  if (runnerPid(dir)) throw fail('PC305', 'ProofCrew is already running in this folder.');
  const config = applyOptions({ budget: 20, hours: 12, ...freeCrew(), hosts: [], sandbox: !roomIsOff(), callMinutes: 60, checkMinutes: 10, every: 30, parallel: 3, rounds: 1, brutal: false, ...defaultSettings() }, o);
  requireReady(config);
  const files = fs.readdirSync(dir).filter((f) => f !== '.proofcrew');
  if (files.length && !fs.existsSync(path.join(dir, '.git')))
    throw fail('PC306', 'This folder has files but no git project. Run "git init" and commit first, or use an empty folder.');
  git.prepareRepo(dir);
  if (!git.isClean(dir)) throw fail('PC307', 'You have changes that are not committed. Commit them first, so nothing of yours gets mixed in.');
  const wrong = await aiProblems(config);
  if (wrong.length) throw fail('PC202', wrong.join('\n       '));
  return newState(idea, config);
}

async function plan(dir, idea, o) {
  const s = await prepare(dir, idea, o);
  s.status = 'planned';
  console.log('Planning. This can take a few minutes...');
  await makePlan(dir, s);
  rememberProject(dir);
  return s;
}

// The office opens before the plan exists, so the user can watch the research from the first minute.
async function buildInBackground(dir, idea, o) {
  const s = await prepare(dir, idea, o);
  // Without the locked room, the user always sees the plan and its commands first.
  if (o.ask || !s.config.sandbox) s.config.ask = true;
  s.now = 'The crew is coming in';
  saveState(dir, s);
  rememberProject(dir);
  background(dir, '_run');
  return openOffice(dir);
}

// "Expense list: a page where ..." has its name before the colon. In other sentences, the small words say nothing.
const SMALL = new Set('a an the i me my we our you your it its is are be and or of to for with where which that this in on at from by can could should would want need make build create see show please app page website web tool simple small new one some paste type'.split(' '));
export function shortName(goal) {
  const title = /^([^:\n]{3,40}):\s/.exec(goal)?.[1];
  if (title) return title;
  const words = goal.split(/[^\p{L}\p{N}]+/u).filter((w) => w && !SMALL.has(w.toLowerCase()));
  return words.slice(0, 4).join(' ') || goal;
}

// A project that begins in the office gets its own new folder.
async function newProject({ goal, name, ...o }) {
  if (typeof o.skipExtras === 'boolean') { if (o.skipExtras) o['no-extras'] = true; delete o.skipExtras; }
  const root = process.env.PROOFCREW_PROJECTS || path.join(os.homedir(), 'proofcrew-projects');
  const short = (name || shortName(goal)).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '') || 'project';
  fs.mkdirSync(root, { recursive: true });
  let dir = path.join(root, short);
  for (let i = 2; fs.existsSync(dir); i++) dir = path.join(root, `${short}-${i}`);
  fs.mkdirSync(dir);
  try { return await buildInBackground(fs.realpathSync(dir), goal, o); } catch (e) { if (!loadState(dir)) fs.rmSync(dir, { recursive: true, force: true }); throw e; }
}

const lobby = () => { const dir = homeFile('lobby'); fs.mkdirSync(dir, { recursive: true }); return fs.realpathSync(dir); };

// Asks for everything that only the user can give. Answers go to the crew. Secrets stay in a file outside of the project.
async function giveAccess(dir, o) {
  const s = requirePlan(dir), needs = s.plan.needs ?? [];
  if (o.remove) { forgetSecrets(dir); console.log('All saved keys and passwords of this project were deleted from this computer.'); return; }
  const list = needStates(dir, needs);
  if (!list.length) { console.log('This project needs nothing from you.'); return; }
  console.log(list.map((n) => `${n.done ? 'given' : 'OPEN '}  ${n.kind === 'secret' ? `${n.name} (${n.env}, a secret)` : n.name}${n.answer ? `\n       Your answer: ${n.answer}` : ''}\n       Why: ${n.why}\n       Where: ${n.where}\n       Until then: ${n.until}`).join('\n\n'));
  if (!process.stdin.isTTY) return;
  console.log('\nPress Enter without text to skip one. The AI never sees a secret. Use test accounts, not your real customer data.');
  for (const n of list.filter((x) => !x.done || o.change)) {
    if (n.kind === 'secret') { const value = await readHidden(n.name, `"${n.name}" for ${n.env}`); if (value) { saveSecret(dir, n, value); console.log(`${n.name} is saved outside of the project, only for your user.`); } continue; }
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    try {
      const text = (await rl.question(`${n.name}: `)).trim();
      if (text) { answerNeed(dir, n.id, text); console.log('Saved. The crew reads it from its next step.'); }
    } catch (e) { if (e.code !== 'PC109') throw e; console.log(e.message); } finally { rl.close(); }
  }
}

// When the work has already begun, a ticket makes sure that somebody looks at the new answer.
function answerNeed(dir, id, text) {
  const s = requirePlan(dir), need = saveAnswer(dir, s.plan.needs ?? [], id, text);
  if (!['planned', 'planning', 'starting'].includes(s.status)) send(dir, { type: 'ticket', text: `The user answered "${need.name}": ${text.slice(0, 1500)}. Check that the product fits to it, and change what does not.` });
  log(dir, `You answered: ${need.name}`);
}

// The finished product with the real keys. It still runs in the locked room, but with internet.
async function live(dir) {
  const s = requirePlan(dir), needs = needStates(dir, s.plan.needs ?? []);
  if (runnerPid(dir)) throw fail('PC305', 'Stop the crew first, so no agent works while your keys are in use.');
  const values = secretValues(dir), known = needs.filter((n) => n.kind === 'secret'), open = known.filter((n) => !n.done);
  console.log(`This starts the product with internet and with your real access: ${known.filter((n) => n.done).map((n) => n.env).join(', ') || 'nothing is saved yet'}.${open.length ? `\nStill open: ${open.map((n) => n.env).join(', ')}` : ''}\nThe code was written by AI. It can change data in the systems that you connected, so use test accounts.${s.config.sandbox ? ' It cannot read your other files.' : ' THE LOCKED ROOM IS OFF, so it can also read your files.'}`);
  if (!process.stdin.isTTY) throw fail('PC104', 'Run this in a terminal, because it asks for your yes.');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  let yes;
  try { yes = (await rl.question('Start it? Write the whole word yes: ')).trim().toLowerCase() === 'yes'; } finally { rl.close(); }
  if (!yes) { console.log('Nothing was started.'); return; }
  await useProduct(await openProduct(dir, { command: s.plan.run_command, sandbox: s.config.sandbox, online: true, values: Object.fromEntries(known.filter((n) => n.done).map((n) => [n.env, values[n.env]])) }), 'It runs with your real access. Local files that it writes are gone when you stop it.');
}

async function preview(dir) {
  const s = requirePlan(dir);
  console.log('Starting the product in a safe copy...');
  const product = await openProduct(dir, { command: s.plan.run_command, sandbox: s.config.sandbox });
  await useProduct(product, 'It is a copy without internet. What you enter is gone when you stop it.');
}

async function useProduct(product, note) {
  const address = previewUrl(product.port);
  console.log(`\nOpen: ${address}\n${note} To stop: Ctrl+C`);
  openBrowser(address);
  const stop = () => { product.stop().catch((e) => console.error(e.message)); };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  await product.ended;
  console.log('\nThe product is stopped.');
}

function showChanges(dir, text) {
  const s = requirePlan(dir);
  const list = git.steps(dir, s.base);
  if (!text) { console.log(list.map((x, i) => `${String(i + 1).padStart(3)}  ${x.at.slice(0, 16).replace('T', ' ')}  ${x.text}  (${x.files} file(s), +${x.added} -${x.removed})`).join('\n') || 'No step yet.'); return; }
  const one = list[Number(text) - 1];
  if (!one) throw fail('PC102', `There is no step ${text}. See: proofcrew changes`);
  console.log(git.changesOf(dir, one.id));
}

// Works also when the saved progress is damaged, because then it is needed most.
function back(dir, text) {
  let s = null;
  try { s = requirePlan(dir); } catch (e) {
    if (e.code !== 'PC314') throw e;
    fs.copyFileSync(paths(dir).state, `${paths(dir).state}.damaged`);
  }
  if (runnerPid(dir)) throw fail('PC305', 'Stop the crew first: proofcrew stop');
  if (!/^\d+$/.test(text)) throw fail('PC102', 'Write the number of a checkpoint. See: proofcrew checkpoints');
  const { kept, label } = goBack(dir, s, Number(text));
  return `You are at: ${label}\nThe newer work is safe on the branch ${kept}.\nContinue with: proofcrew start`;
}

async function startBackground(dir) { welcome(await openOffice(dir)); }

function welcome(url) {
  console.log(`\nThe proofcrew is working in the background. You can close this window.
Keep the computer on, plugged in, and the lid open.
Do not edit this folder while it runs.

Office screen: ${url}
This link is only for you. It works only on this computer.`);
}

function start(dir, o) {
  const s = requireState(dir);
  rememberProject(dir);
  if (runnerPid(dir)) throw fail('PC305', 'ProofCrew is already running in this folder.');
  const waiting = s.tickets.some((t) => t.status !== 'closed') || hasMessages(dir);
  // The user accepted the last danger without a test, so the release is decided again.
  const accepted = s.ready === false && unprovedDangers(s).length > 0 && !unprovedDangers(s, closedRisks(dir)).length;
  if (s.status === 'done' && !waiting && !accepted) throw fail('PC308', 'This project is finished. To give the team more work: proofcrew ticket "what is wrong or missing"');
  applyOptions(s.config, o);
  requireReady(s.config);
  if (s.status === 'planned' && !s.change) s.config.ask = false;
  if (s.status === 'planned' && !s.change) { if (!git.isClean(dir)) throw fail('PC307', 'Commit your changes first.'); git.openBranch(dir); }
  if (s.plan && !s.change && git.branch(dir) !== git.BRANCH) throw fail('PC309', `Switch back to the build branch first: git checkout ${git.BRANCH}`);
  if (o.accept) s.accepted.push(...s.plan.checks.map((c) => c.command).filter((c) => !s.accepted.includes(c)));
  if (s.status === 'blocked') Object.assign(s, { fixes: 0, met: false, advice: null });
  s.status = s.plan && !s.change ? 'starting' : 'planning';
  saveState(dir, s);
  fs.rmSync(paths(dir).stop, { force: true });
  background(dir, '_run');
}

async function build(dir, idea, o) {
  // It starts by itself, because the limits and the sandbox protect the computer. Without the sandbox, the user must agree.
  if (!o.ask && !o['no-sandbox'] && !roomIsOff()) {
    welcome(await buildInBackground(dir, idea, o));
    return;
  }
  const s = await plan(dir, idea, o);
  if (!process.stdin.isTTY) { showPlan(s); console.log('\nTo approve this plan: proofcrew start'); return; }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    for (;;) {
      showPlan(s);
      const a = (await rl.question('\nType "yes" to start, "no" to leave, or write what to change: ')).trim();
      if (/^(y|yes)$/i.test(a)) break;
      if (/^(n|no|)$/i.test(a)) { console.log('Nothing was built. The plan is saved. Start later with: proofcrew start'); return; }
      console.log('Changing the plan...');
      await makePlan(dir, s, a);
    }
  } finally { rl.close(); }
  start(dir, {});
  await startBackground(dir);
}

function status(dir) {
  const s = requireState(dir);
  const live = runnerPid(dir);
  const died = !live && ['running', 'starting', 'planning'].includes(s.status);
  const phases = s.plan?.phases ?? [];
  console.log(`${s.plan?.name ?? 'New project'}: ${died ? 'interrupted (continue with: proofcrew start)' : s.status}`);
  console.log(`Now:    ${s.now}`);
  if (!live && s.code) console.log(`Help:   proofcrew explain ${s.code}`);
  console.log(`Phase:  ${phases.length ? `${Math.min(s.phase + 1, phases.length)} of ${phases.length}` : 'planning'}`);
  const count = (x) => s.bugs.filter((b) => b.status === x).length;
  console.log(`Bugs:   ${s.bugs.length} proved, ${count('fixed')} fixed, ${count('open')} open`);
  for (const [who, text] of Object.entries(live ? s.active : {})) console.log(`  ${full(who)}: ${text}`);
  if (live && s.huddle) console.log(`\nMeeting: ${s.huddle.topic}\n${s.huddle.lines.map((x) => `  ${full(x.who)}: ${x.text}`).join('\n')}\n`);
  if (s.chat?.length) console.log(`Chat:\n${s.chat.slice(-4).map((x) => `  ${full(x.who)}: ${x.text}`).join('\n')}`);
  console.log(`Cost:   about $${s.spent.toFixed(2)} of $${s.config.budget}. ${moneyOf(s.config, crewOf(s.config)).text}`);
}

function send(dir, item) {
  requireState(dir);
  if (!item.text) throw fail('PC103', 'Write your message.');
  post(dir, item);
}

function background(dir, command) {
  privateFolder(paths(dir).base);
  const out = fs.openSync(paths(dir).log, 'a', 0o600);
  spawn(process.execPath, [fileURLToPath(new URL('../bin/proofcrew.js', import.meta.url)), command],
    { cwd: dir, detached: true, stdio: ['ignore', out, out] }).unref();
}

async function openOffice(dir) {
  if (!officeInfo(dir)) {
    fs.rmSync(paths(dir).office, { force: true });
    background(dir, '_office');
    for (let i = 0; i < 50 && !officeInfo(dir); i++) await new Promise((r) => setTimeout(r, 100));
  }
  const info = officeInfo(dir);
  if (!info) throw fail('PC501', 'The office screen did not start. See: proofcrew log');
  return info.url;
}

async function watchApp(dir, target, logFile) {
  requirePlan(dir);
  const p = paths(dir);
  if (target === 'stop') {
    if (!lockPid(p.watchLock)) { console.log('Nothing is being watched.'); return; }
    fs.writeFileSync(p.watchStop, '');
    console.log('The Watcher is stopping.');
    return;
  }
  if (!/^https?:\/\/\S+$/.test(target)) throw fail('PC104', 'Give the address of the app, for example: proofcrew watch http://localhost:3000/health');
  if (lockPid(p.watchLock)) throw fail('PC104', 'The Watcher is already working. Use: proofcrew watch stop');
  const file = logFile ? path.resolve(dir, logFile) : '';
  if (file && !fs.existsSync(file)) throw fail('PC104', `There is no log file at ${file}`);
  const old = readWatch(dir);
  fs.writeFileSync(p.watch, JSON.stringify({ url: target, logFile: file, logAt: file ? fs.statSync(file).size : 0, checks: 0, good: 0, spent: old?.spent ?? 0, busy: false, recent: [], events: [], incidents: (old?.incidents ?? []).filter((i) => i.until) }));
  background(dir, '_watch');
  console.log(`Watching ${target} in the background.\nOffice screen: ${await openOffice(dir)}`);
}

function openBrowser(url) {
  const cmd = process.platform === 'darwin' ? 'open' : 'xdg-open';
  const c = spawn(cmd, [url], { stdio: 'ignore', detached: true });
  c.on('error', () => {});
  c.unref();
}

// The key is typed here and not in the office screen, so it never passes through a web page. It is not shown while typing.
async function readHidden(name, what = `your ${name} key`) {
  let key = '';
  if (process.stdin.isTTY) {
    process.stdout.write(`Paste ${what} (it stays hidden), then press Enter: `);
    const quiet = new Writable({ write(_, __, done) { done(); } });
    const rl = readline.createInterface({ input: process.stdin, output: quiet, terminal: true });
    try { key = (await rl.question('')).trim(); } finally { rl.close(); console.log(''); }
  } else key = fs.readFileSync(0, 'utf8').trim();
  return key;
}

// Keys of connected services have their own files, see connections.js.
async function saveServiceKey(id) {
  const c = connections()[checkId(id)];
  if (c?.kind !== 'model') throw fail('PC108', `There is no connected model service "${id}". Connect it first: proofcrew connect ${id}`);
  const key = await serviceKey(c.name);
  await listModels(c, key).catch((e) => { throw fail('PC108', [401, 403].includes(e.status) ? `${c.name} does not accept this key. Nothing was saved.` : `The key could not be checked, so it was not saved. ${e.message}`, e); });
  saveKeyOf(id, key);
  console.log('Saved on this computer only.');
}
async function serviceKey(name) {
  const key = await readHidden(name);
  if (!key || !/^[\x21-\x7e]+$/.test(key)) throw fail('PC108', 'That is not a key. Nothing was saved.');
  return key;
}

async function connectAi(id, o) {
  const ask = process.stdin.isTTY ? async (question) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const left = new Promise((_, no) => { rl.once('close', () => no(fail('PC407', 'Stopped. Nothing more was changed.'))); });
    try { return await Promise.race([rl.question(question), left]); } finally { left.catch(() => {}); rl.close(); }
  } : null;
  await connect({
    ask, has, listModels, askKey: serviceKey, say: (text) => console.log(text),
    useForAll: (tool) => saveDefaults({ ...readSettings({ ...freeCrew(), ...defaultSettings() }), ...Object.fromEntries(Object.keys(GROUPS).map((g) => [`${g}Ai`, checkAi(tool, '--ai')])) }),
  }, id, o);
}

async function askKey() {
  const key = await readHidden('OpenRouter');
  if (!key || /\s/.test(key)) throw fail('PC203', 'That is not a key. Make one at https://openrouter.ai/keys');
  const info = await keyInfo(key).catch((e) => { throw [401, 403].includes(e.status) ? fail('PC203', 'OpenRouter does not accept this key. Nothing was saved.', e) : fail('PC204', `The key could not be checked, so it was not saved. ${e.message}`, e); });
  saveKey(key);
  console.log(`Saved on this computer only. ${info.limit == null ? 'This key has no credit limit. Set one at https://openrouter.ai/keys, it is the safest way to stop the cost.' : `Its credit limit is $${info.limit}.`}`);
}

// Some open models write good text but use tools badly. Three tiny jobs show that before a real build costs money.
// Plain code checks the files, so the model cannot talk itself through.
async function tryModel(o) {
  const config = applyOptions({ ...freeCrew(), hosts: [], sandbox: !roomIsOff(), callMinutes: 10, ...defaultSettings() }, o);
  requireReady(config);
  let good = 0, cost = 0;
  const names = [...new Set(Object.values(crewOf(config)))];
  // Free models have few requests for a day, so they get one job and not three.
  for (const ai of names) {
    const jobs = ai.endsWith(':free') ? 1 : 3;
    let passed = 0;
    for (let i = 1; i <= jobs; i++) {
      const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'proofcrew-try-'));
      const secret = crypto.randomBytes(4).toString('hex');
      try {
        fs.writeFileSync(path.join(dir, 'input.txt'), `first line\ncode ${secret}\n`);
        fs.writeFileSync(path.join(dir, 'sum.mjs'), 'export const sum = (list) => list.reduce((a, b) => a - b, 0);\n');
        const r = await callAgent({
          dir, role: 'backend', ai, config, maxUsd: 0.5, rolePrompt: 'You are a careful developer. Do exactly what is asked and use your tools.',
          prompt: 'Read input.txt and write only the code from its second line, without the word "code", into output.txt. Then sum.mjs has one bug: sum([1, 2, 3]) must be 6. Fix it and check it with node. Then report the code and how many files you changed or made.',
          schema: { type: 'object', properties: { code: { type: 'string' }, files: { type: 'integer' } }, required: ['code', 'files'], additionalProperties: false },
        });
        cost += r.cost;
        if (r.note) console.log(`  ${r.note}`);
        if (r.kind === 'auth') throw fail('PC403', r.message);
        if (r.kind === 'limit') throw fail('PC406', `${aiName(ai)} is at its limit now. Free models start again at midnight UTC. ${r.message.slice(0, 200)}`);
        const read = (f) => { try { return fs.readFileSync(path.join(dir, f), 'utf8'); } catch { return ''; } };
        // Its code runs in the locked room, like the code of every project.
        const test = await runProjectCommand(dir, 'node --input-type=module -e "import { sum } from \'./sum.mjs\'; process.exit(sum([1, 2, 3]) === 6 && sum([]) === 0 ? 0 : 1)"', { sandbox: config.sandbox, timeoutMs: 20_000 });
        const wrong = !r.ok ? r.message : read('output.txt').trim() !== secret ? 'It did not write the right file.' : test.code !== 0 ? 'It did not fix the bug.' : r.data.code !== secret ? 'Its report was wrong.' : '';
        console.log(`  ${aiName(ai)}, job ${i} of ${jobs}: ${wrong ? `failed. ${wrong}` : 'passed'}`);
        if (!wrong) passed += 1;
      } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    }
    if (passed === jobs) good += 1;
  }
  const unknown = names.some((ai) => { const { tool } = split(ai), c = connections()[tool]; return !onThisComputer(tool) && (c ? c.kind === 'tool' || !c.price : !insideClaude(tool)); });
  console.log(`Cost: ${unknown ? 'not known, because not every AI here tells it' : `about $${cost.toFixed(3)}`}. ${good === names.length ? 'Good enough to start a small project.' : 'Not reliable enough. Try another model, or for Ollama a longer context.'}`);
  return good === names.length ? 0 : 1;
}

// Node.js from the package manager of Linux keeps its programs in a folder that belongs to the system.
function npmNeedsAdmin() {
  const r = spawnSync('npm', ['root', '-g'], { encoding: 'utf8', timeout: 15_000 });
  let folder = r.status === 0 ? r.stdout.trim() : '';
  if (!folder) return false;
  while (!fs.existsSync(folder)) folder = path.dirname(folder);
  try { fs.accessSync(folder, fs.constants.W_OK); return false; } catch { return true; }
}

async function setup() {
  if (!process.stdin.isTTY) throw fail('PC103', 'The setup asks questions, so run it yourself in a terminal: proofcrew setup');
  // A new line reader for every question. So other programs, such as a sign-in, can use the terminal in between.
  const ask = async (question) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const left = new Promise((_, no) => { rl.once('close', () => no(fail('PC407', 'The setup was stopped. Start it again with: proofcrew setup'))); });
    try { return await Promise.race([rl.question(question), left]); } finally { left.catch(() => {}); rl.close(); }
  };
  const run = (command) => new Promise((done) => {
    const child = spawn(command[0], command.slice(1), { stdio: 'inherit' });
    child.once('error', (e) => { console.error(e.message); done(false); });
    child.once('exit', (code) => done(code === 0));
  });
  const crew = (tool, model) => (tool === 'openrouter' ? freeCrew() : Object.fromEntries(Object.keys(GROUPS).map((g) => [`${g}Ai`, `${tool}:${model}`])));
  const good = await runSetup({
    ask, run, askKey, isRoot: process.getuid?.() === 0, throwaway: isThrowaway(), canApt: has('apt-get'), roomIsOff, setRoomOff,
    npmNeedsAdmin,
    say: (text) => console.log(text),
    has: (program) => has(program === 'claude' ? claudeBin() : program),
    roomProblem: sandboxProblem,
    keyWorks: async () => { const key = readKey(); if (!key) return false; try { await keyInfo(key); console.log('Your saved key works.'); return true; } catch (e) { console.log(`The saved key does not work: ${e.message}`); return false; } },
    aiProblem: async (tool, model) => (await aiProblems(crew(tool, model))).join('\n'),
    saveCrew: (tool, model) => saveDefaults({ ...readSettings({ ...freeCrew(), ...defaultSettings() }), ...crew(tool, model) }),
    tryModels: async () => { try { return (await tryModel({})) === 0; } catch (e) { console.log(e.message); return false; } },
    openOffice: async () => { const url = await openOffice(lobby()); console.log(`The office: ${url}`); openBrowser(url); if (process.env.CODESPACES === 'true') console.log('Codespaces stops after 30 minutes without activity. When the crew works, run this in the project folder and leave it open: proofcrew follow'); },
  });
  return good ? 0 : 1;
}

// One line for everything new. In a Codespace, the output also keeps the computer awake.
async function follow(dir) {
  requireState(dir);
  let said = '', at = 0;
  for (;;) {
    const s = loadState(dir), live = runnerPid(dir);
    const phases = s.plan?.phases.length ?? 0;
    const line = `${phases ? `Phase ${Math.min(s.phase + 1, phases)} of ${phases}` : 'Planning'}, $${s.spent.toFixed(2)}, ${s.now}`;
    if (line !== said || Date.now() - at > 4 * 60_000) { console.log(`${new Date().toLocaleTimeString()}  ${line}`); said = line; at = Date.now(); }
    if (!live && !['starting', 'planning'].includes(s.status)) { console.log(`${s.status}. ${s.reason}${s.code ? `\nMore help: proofcrew explain ${s.code}` : ''}`); return s.status === 'done' || s.status === 'planned' ? 0 : 1; }
    // A crew that was only planned to start, but never came, must not be waited for without end.
    if (!live && Date.now() - Date.parse(s.updated) > 60_000) { console.log('The crew does not work any more. Continue with: proofcrew start'); return 1; }
    await new Promise((r) => { setTimeout(r, 2000); });
  }
}

async function update(text, o) {
  if (['on', 'off'].includes(text)) { switchLook(text === 'on'); console.log(text === 'on' ? 'The office looks for a new version one time a day.' : 'The office does not look for new versions. "proofcrew update" still works.'); return 0; }
  if (text) throw fail('PC102', 'Write only: proofcrew update, proofcrew update on, or proofcrew update off');
  const site = siteOf(), latest = await newest(site);
  if (!isNewer(latest.version, VERSION)) { console.log(`You have the newest version, ${VERSION}.`); return 0; }
  console.log(`New version: ${latest.version}. You have ${VERSION}.${latest.notes.length ? `\n\nWhat is new:\n${latest.notes.map((n) => `  - ${n}`).join('\n')}` : ''}\n`);
  const way = installedBy();
  if (way !== 'npm') { console.log(way === 'package' ? `You installed ProofCrew with a file for your system. Download the new one and open it: ${site}` : 'This is a copy of the source code, so it is not changed here. Use git or the new source file.'); return 1; }
  const busy = working();
  if (busy.length) throw fail('PC305', `A crew is working: ${busy.join(', ')}. Stop it first with "proofcrew stop" in its folder, or update when it is finished.`);
  if (!o.yes) {
    if (!process.stdin.isTTY) throw fail('PC102', 'Nobody can answer here. Use: proofcrew update --yes');
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    try { if (!/^y(es)?$/i.test((await rl.question('Install it now? (yes/no) ')).trim())) { console.log('Nothing was changed.'); return 0; } } finally { rl.close(); }
  }
  console.log('Downloading and checking...');
  await install(site, latest);
  console.log(`Done. You have ${latest.version} now. An office that is still open shows the old version until you open it again.`);
  return 0;
}

function installSkill() {
  const target = path.join(os.homedir(), '.claude', 'skills', 'proofcrew');
  fs.mkdirSync(target, { recursive: true });
  fs.copyFileSync(new URL('../skill/SKILL.md', import.meta.url), path.join(target, 'SKILL.md'));
  console.log(`Added /proofcrew to Claude Code (${target}). To remove it, delete that folder.`);
}

export async function main(argv) {
  let parsed;
  try { parsed = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true }); } catch (e) { throw fail('PC102', `${e.message} See: proofcrew help`, e); }
  const { values: o, positionals: [cmd, ...rest] } = parsed;
  const dir = fs.realpathSync(process.cwd());
  const text = rest.join(' ').trim();
  if (o.version) { console.log(VERSION); return 0; }
  if (!cmd || o.help || cmd === 'help') { console.log(helpText()); return 0; }
  if (cmd !== 'explain' && cmd !== 'docs') checkEnv();
  switch (cmd) {
    case 'build': await build(dir, text, o); return 0;
    case 'plan': showPlan(await plan(dir, text, o)); console.log('\nTo approve: proofcrew start\nTo change it: proofcrew change "what to change"'); return 0;
    case 'change': {
      const s = requirePlan(dir);
      if (s.status !== 'planned') throw fail('PC313', 'The plan can only be changed before the build begins.');
      if (!text) throw fail('PC103', 'Write what to change.');
      requireReady(s.config);
      await makePlan(dir, s, text);
      showPlan(s);
      return 0;
    }
    case 'preview': await preview(dir); return 0;
    case 'changes': showChanges(dir, text); return 0;
    case 'checkpoints': { if (!checkpoints(dir).length) requirePlan(dir); console.log(checkpoints(dir).map((c) => `${String(c.n).padStart(3)}  ${new Date(c.at).toLocaleString()}  ${c.label}`).join('\n') || 'The first one comes after phase 1.'); return 0; }
    case 'back': console.log(back(dir, text)); return 0;
    case 'rules': if (text) console.log(`Saved in ${addHouseRule(text)}. Every project gets it from its next step.`); else console.log(houseRules() || 'No house rule yet. Add one: proofcrew rules "Write all texts in simple English"'); return 0;
    case 'good':
    case 'bad': addOpinion(cmd === 'good', text); console.log(cmd === 'good' ? 'Thank you. It is remembered on this computer.' : 'Remembered. The UI judge looks for it in the next projects. To repair it here: proofcrew ticket "..."'); return 0;
    case 'lessons':
      if (text) { dropLesson(text); console.log('Removed. This rule does not come back.'); return 0; }
      console.log(lessonList().map((l) => `${l.kind.padEnd(18)} ${l.rule}\n${' '.repeat(19)}Since then: ${l.projects} project(s), it came back in ${l.again}`).join('\n') || 'Nothing yet. A mistake that comes back in three projects becomes a rule.');
      return 0;
    case 'start': start(dir, o); await startBackground(dir); return 0;
    case 'office': { const url = await openOffice(loadState(dir) ? dir : lobby()); console.log(url); openBrowser(url); return 0; }
    case 'say': send(dir, { type: 'message', text }); console.log(runnerPid(dir) ? 'Sent. Marcus answers in a moment. See: proofcrew status' : 'Saved. Marcus answers when the team works again: proofcrew start'); return 0;
    case 'ticket': send(dir, { type: 'ticket', text }); console.log(runnerPid(dir) ? 'Ticket saved. The team works on it after the phases.' : 'Ticket saved. Begin with: proofcrew start'); return 0;
    case 'worklog': console.log(fs.existsSync(paths(dir).worklog) ? fs.readFileSync(paths(dir).worklog, 'utf8') : 'No notes yet.'); return 0;
    case 'watch': await watchApp(dir, text, o.log); return 0;
    case 'status': status(dir); return 0;
    case 'log': console.log(fs.existsSync(paths(dir).log) ? fs.readFileSync(paths(dir).log, 'utf8') : 'No log yet.'); return 0;
    case 'report': console.log(reportText(dir)); return 0;
    case 'trace': showTrace(dir); return 0;
    case 'stop':
      requireState(dir);
      if (!runnerPid(dir)) { console.log('Nothing is running.'); return 0; }
      fs.writeFileSync(paths(dir).stop, '');
      console.log('Stopping. Progress is saved. Continue later with: proofcrew start');
      return 0;
    case 'doctor': {
      const { config: c, list, here, notes } = await checkComputer();
      console.log(`You can use: ${here.map(toolName).join(', ') || 'nothing yet'}\nNot found: ${[...Object.keys(TOOLS), ...Object.keys(connections())].filter((t) => !here.includes(t)).map(toolName).join(', ') || 'nothing'}\nConnect any other model or agent tool with: proofcrew connect\n`);
      for (const [g, ai] of Object.entries(crewOf(c))) console.log(`${GROUPS[g]}: ${aiName(ai)}`);
      // The rules are tried on this computer, because a new version of the system can change how they work.
      if (!sandboxProblem()) {
        const tries = await testRoom(), bad = tries.filter((t) => !t.ok);
        console.log(`\nLocked room: ${tries.length - bad.length} of ${tries.length} checks are good`);
        for (const t of tries) console.log(`  ${t.ok ? 'good' : 'BAD '}  ${t.text}`);
        if (bad.length) list.push(`The locked room does not protect you completely on this computer: ${bad.map((t) => t.text).join(', ')}. Do not build here before it is repaired. Run "proofcrew support" and send the file.`);
      }
      if (!list.length) console.log('\nReady.');
      for (const n of notes) console.log(`Good to know: ${n}`);
      for (const p of list) console.log(`Problem: ${p}`);
      return list.length ? 1 : 0;
    }
    case 'docs': {
      const file = homeFile('docs.html');
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, docsPage());
      console.log(`The guide: ${file}\nIt is also in the office, under Help.`);
      openBrowser(file);
      return 0;
    }
    case 'explain': {
      const help = explain(text);
      if (!help) throw fail('PC101', `There is no code "${text}". Codes look like PC301.`);
      console.log(help);
      return 0;
    }
    case 'support': {
      console.log(`Written: ${await supportFile(dir)}\nIt has no code, no goal, no chat and no keys. Read it before you send it to somebody.`);
      return 0;
    }
    case 'setup': return await setup();
    case 'follow': return await follow(dir);
    case 'key': if (text && text !== 'openrouter') await saveServiceKey(text); else await askKey(); return 0;
    case 'connect': await connectAi(text, o); return 0;
    case 'access': await giveAccess(dir, o); return 0;
    case 'live': await live(dir); return 0;
    case 'try': return await tryModel(o);
    case 'skill': installSkill(); return 0;
    case 'update': return await update(text, o);
    case '_run': return (await new Runner(dir, requireState(dir)).run()) === 'done' ? 0 : 1;
    case '_office': await serveOffice(dir, { start: () => start(dir, {}), open: openOffice, create: newProject, answer: (id, text) => answerNeed(dir, id, text), back: (n) => back(dir, String(n)), isLobby: dir === lobby(),
      accept: () => start(dir, { accept: true }), check: healthInfo, watchApp: (url) => watchApp(dir, url, ''), report: () => reportText(dir),
      // The test asks an AI and can take minutes, so it is a program of its own.
      test: () => spawn(process.execPath, [fileURLToPath(new URL('../bin/proofcrew.js', import.meta.url)), 'try'], { cwd: os.tmpdir(), stdio: ['ignore', 'pipe', 'pipe'] }),
      support: async () => { const file = await supportFile(dir); try { return fs.readFileSync(file, 'utf8'); } finally { fs.rmSync(file, { force: true }); } },
    }); return 0;
    case '_watch': await watch(dir); return 0;
    default: throw fail('PC101', `Unknown command "${cmd}". See: proofcrew help`);
  }
}
