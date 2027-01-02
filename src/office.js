// The office screen. It listens on this computer only and every request needs the secret key from the link.
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import { closedRisks, closeRisk } from './risks.js';
import { notNeeded } from './teams.js';
import { exitsOf, recordsOf, risksOf, traceOf } from './trace.js';
import path from 'node:path';
import { loadState, lockPid, log, paths, post, runnerPid, saveState } from './state.js';
import { isProject, listProjects, realStatus } from './projects.js';
import { binOf, toolProblem } from './agents.js';
import { needStates } from './access.js';
import { CAPABILITIES, FIELDS_OF_WORK } from './capabilities.js';
import { levelOf, stageInfo, stagesOf } from './stages.js';
import { connections, keyFileOf, placeOf } from './connections.js';
import { crewOf, FREE_CREW, TOOLS } from './crew.js';
import { MODES, moneyOf, STEPS } from './brains.js';
import { addOpinion, dropLesson, lessonList } from './lessons.js';
import { findBrowser } from './pictures.js';
import { STYLES } from './design.js';
import { checkpoints } from './checkpoints.js';
import { changesOf, steps } from './git.js';
import { openProduct } from './preview.js';
import { has } from './exec.js';
import { readKey } from './providers.js';
import { publicError, RateLimit, readRequest } from './guard.js';
import { fail } from './errors.js';
import { Logger } from './logger.js';
import { addHouseRule, applySettings, checkSettings, defaultSettings, houseRules, readSettings, saveDefaults } from './settings.js';
import { newerKnown } from './update.js';
import { readWatch } from './watch.js';

const IDLE_MS = 30 * 60_000;
const MAX_BODY = 40_000;

export function officeInfo(dir) {
  try {
    const o = JSON.parse(fs.readFileSync(paths(dir).office, 'utf8'));
    process.kill(o.pid, 0);
    return o;
  } catch { return null; }
}

// What the user connected. The screen gets names and states, never a key.
function linksHere() {
  try {
    return Object.entries(connections()).map(([id, c]) => ({ id, name: c.name, model: c.model, kind: c.kind, counted: c.kind === 'model' && c.price !== null, key: c.kind !== 'model' || !c.needsKey || fs.existsSync(keyFileOf(id)), text: c.kind === 'model' ? `Your connection to ${placeOf(c)}.` : 'Your own agent tool.' }));
  } catch { return []; }
}

// Looked up again every minute, because the office asks for its data every second.
let found = null, foundAt = 0;
function toolsHere() {
  if (Date.now() - foundAt > 60_000) { found = [...Object.keys(TOOLS), ...linksHere().map((l) => l.id)].filter((t) => has(binOf(t)) && !toolProblem(t)); foundAt = Date.now(); }
  return found;
}

// For the tips. The computer does not change while the office is open.
const VERSION = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
let computer = null;
const computerHere = () => (computer ??= { memoryGb: Math.round(os.totalmem() / 1e8) / 10, browser: Boolean(findBrowser()) });

const EMPTY = { status: 'lobby', bugs: [], tickets: [], meetings: [], notes: [], journal: [], accepted: [], guidance: [], active: {}, spent: 0, calls: 0, phase: 0, reason: '', updated: '', idea: '', plan: null };
const crewDefaults = () => ({ budget: 20, hours: 12, sandbox: true, hosts: [], ...Object.fromEntries(Object.entries(FREE_CREW).map(([g, ai]) => [`${g}Ai`, ai])) });
const NO_PLAN = { name: '', summary: '', stack: '', phases: [], checks: [], choices: [], run_command: '' };

export function view(dir, lobby = false) {
  // Without a project, the office is only the entrance: the list of projects and a form for a new one.
  const s = loadState(dir) ?? (lobby ? { ...EMPTY, config: { ...crewDefaults(), ...defaultSettings() }, now: 'Choose a project, or begin a new one' } : null);
  if (!s) return null;
  const live = Boolean(runnerPid(dir));
  const w = readWatch(dir);
  const plan = s.plan ?? { ...NO_PLAN, name: lobby ? 'ProofCrew' : 'New project', summary: s.idea };
  const { bugs, tickets, meetings, notes, reviews = [], ideas = [], since = {}, talks = [], together = [], huddle = null, active, spent, phase, config, reason, now } = s;
  return {
    name: plan.name, summary: plan.summary, status: realStatus(dir, s),
    live, reason, code: s.code ?? null, now, phase, phases: plan.phases.map((p) => p.title), spent, budget: config.budget,
    active: live ? active : {}, bugs: bugs.map(({ id, title, severity, status, found_by }) => ({ id, title, severity, status, found_by })),
    tickets: tickets.map(({ id, text, status }) => ({ id, text, status })), chat: s.chat ?? [], kickoff: s.kickoff ?? null, ready: s.ready ?? null, exam: s.exam ?? null, grade: s.grade ?? null, on: stagesOf(config), level: levelOf(config), choice: { ...stageInfo(), start: { level: levelOf(defaultSettings()), on: stagesOf(defaultSettings()), simple: defaultSettings().simple === true, mode: defaultSettings().mode ?? 'balanced', extras: defaultSettings().extras !== false, parallel: defaultSettings().parallel ?? 3 } },
    looks: s.looks ?? null, check: s.check ?? null, firstTry: s.firstTry ?? [], kitStyle: s.kitStyle ? STYLES[s.kitStyle]?.name ?? '' : '', modes: MODES, steps: STEPS, noModel: config.noModel ?? [], money: moneyOf(config, crewOf(config)), lessons: lessonList(), newer: newerKnown(VERSION), computer: computerHere(),
    needs: needStates(dir, plan.needs ?? []), capabilities: (plan.capabilities ?? []).map((c) => ({ ...c, name: CAPABILITIES[c.id].name, area: FIELDS_OF_WORK[CAPABILITIES[c.id].area] })), kit: s.kit ?? null,
    // Where the running job stands, for the board. Only titles and owners leave the engine.
    job: s.job ? { phase: s.job.key.startsWith('phase-'), label: s.job.label, stage: s.job.stage, task: s.job.task, extra: ((s.job.stage === 'proof' ? s.job.proof : s.job.key.startsWith('phase-') ? s.job.changes : s.finish?.tasks) ?? []).map(({ title, owner }) => ({ title, owner })) } : null,
    screens: plan.has_ui !== false,
    dir, run: plan.run_command, checks: plan.checks.map((c) => c.name), ignored: plan.checks.filter((c) => s.accepted.includes(c.command)).map((c) => c.name),
    costs: s.costs ?? {}, calls: s.calls, rules: s.guidance, hours: config.hours, started: s.started ?? null, deadline: live ? s.deadline ?? null : null, sandbox: config.sandbox, settings: readSettings(config), hasKey: !!readKey(), tools: toolsHere(), links: linksHere(), models: s.models ?? {}, decisions: s.decisions ?? [],
    trace: traceOf(s), exits: s.plan ? exitsOf(s, stagesOf(config)) : [], risks: s.plan ? risksOf(s, closedRisks(dir)) : [], records: recordsOf(s), refused: s.brief?.out ?? [], away: notNeeded(s.plan),
    lobby, planned: Boolean(s.plan), idea: s.idea, plan: s.plan && { stack: plan.stack, choices: plan.choices, phases: plan.phases.map((p) => ({ title: p.title, goal: p.goal, tasks: p.tasks.map((t) => ({ title: t.title, owner: t.owner, covers: t.covers ?? [] })) })) }, design: s.design && { look: s.design.look, screens: s.design.screens.map((x) => x.name) },
    pictures: s.pictures ?? [], photos: s.photos ?? null, secrets: s.secrets ?? null, audit: s.audit ?? null, webhook: Boolean(config.webhook), preview: previewInfo(dir),
    products: s.research?.products ?? [], features: plan.features ?? [], blueprint: plan.blueprint ?? [], comparison: s.comparison ?? null, codeReview: s.codeReview ?? null, leftovers: s.leftovers ?? null, noGuides: s.noGuides ?? null, finish: s.finish?.step ?? null,
    house: houseRules().split('\n').map((l) => l.replace(/^[-*]\s*/, '').trim()).filter((l) => l && !l.startsWith('#')).slice(0, 60), trial,
    meetings: meetings.slice(-20),
    reviews, ideas, since, talks: talks.slice(-40), together: live ? together : [], huddle: live ? huddle : null,
    journal: [...s.journal, ...(w?.events ?? [])].sort((a, b) => a.at.localeCompare(b.at)).slice(-120), notes,
    watch: w && { url: w.url, live: Boolean(lockPid(paths(dir).watchLock)), busy: w.busy, checks: w.checks, good: w.good, recent: w.recent, incidents: w.incidents.slice(-10) },
  };
}

// One logo for the office and the docs. As a picture in the page it needs no request.
const logo = () => fs.readFileSync(new URL('./logo.svg', import.meta.url), 'utf8').trim();
export const withLogo = (html) => html.replaceAll('<!--LOGO-->', () => logo().replace('<svg ', '<svg class="mark" aria-hidden="true" ')).replace('/*ICON*/', () => `data:image/svg+xml,${encodeURIComponent(logo())}`);
// The same advice as plain code in the page, without "export".
export const tipsCode = () => `const tipsFor=(()=>{${fs.readFileSync(new URL('./tips.js', import.meta.url), 'utf8').replace(/^export /gm, '')};return tips})();`;
const inline = (name, type) => `data:${type};base64,${fs.readFileSync(new URL(`./${name}`, import.meta.url), 'base64')}`;
// The docs are one page without any outside files, so they also work offline and as a page on a website.
export const docsPage = () => fs.readFileSync(new URL('./docs.html', import.meta.url), 'utf8').replace('/*FONT*/', () => inline('hanken.woff2', 'font/woff2')).replace('/*PHOTO*/', () => inline('floor.webp', 'image/webp'));

// In GitHub Codespaces the browser is not on the same computer. GitHub gives each port its own private address.
export function officeUrl(port, token, env = process.env) {
  const cloud = env.CODESPACES === 'true' && env.CODESPACE_NAME ? `${env.CODESPACE_NAME}-${port}.${env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN || 'app.github.dev'}` : '';
  return { url: `${cloud ? `https://${cloud}` : `http://127.0.0.1:${port}`}/#${token}`, hosts: [`127.0.0.1:${port}`, `localhost:${port}`, ...(cloud ? [cloud] : [])] };
}

export const previewUrl = (port, env = process.env) => officeUrl(port, '', env).url.replace(/#$/, '');

// One product at a time can be tried from the office. It lives as long as the office.
/** @type {{ state: string, url: string, problem: string, product: import('./preview.js').Product | null }} */
const trying = { state: 'off', url: '', problem: '', product: null };
const previewInfo = () => ({ state: trying.state, url: trying.url, problem: trying.problem });
async function tryProduct(dir) {
  if (trying.state !== 'off') return;
  const s = loadState(dir);
  if (!s?.plan) throw fail('PC317', 'The plan is not ready yet.');
  Object.assign(trying, { state: 'starting', url: '', problem: '' });
  try {
    const product = await openProduct(dir, { command: s.plan.run_command, sandbox: s.config.sandbox });
    Object.assign(trying, { state: 'on', url: previewUrl(product.port), product });
    product.ended.then(() => Object.assign(trying, { state: 'off', url: '', product: null }));
  } catch (e) { Object.assign(trying, { state: 'off', problem: e.message, product: null }); }
}

// The small test of the models runs beside the office. Its words are kept until the next test.
/** @type {{ state: 'off' | 'running' | 'good' | 'bad', text: string }} */
const trial = { state: 'off', text: '' };
function tryModels(test) {
  if (trial.state === 'running') throw fail('PC305', 'The test is already running.');
  Object.assign(trial, { state: 'running', text: '' });
  const child = test();
  const add = (d) => { trial.text = `${trial.text}${d}`.slice(-6000); };
  child.stdout.on('data', add);
  child.stderr.on('data', add);
  child.once('error', (e) => Object.assign(trial, { state: 'bad', text: e.message }));
  child.once('close', (code) => { trial.state = code === 0 ? 'good' : 'bad'; });
}

export function serveOffice(dir, { start, open, create, answer, back, accept, check, test, watchApp, report, support, isLobby = false }) {
  const token = crypto.randomBytes(24).toString('hex');
  const html = withLogo(fs.readFileSync(new URL('./office.html', import.meta.url), 'utf8'))
    .replace('/*LIVE*/false', 'true')
    .replace('/*SCENE*/', () => fs.readFileSync(new URL('./scene.js', import.meta.url), 'utf8')).replace('/*TIPS*/', tipsCode)
    .replace('/*FONT*/', () => inline('hanken.woff2', 'font/woff2')).replace('/*HEAD*/', () => inline('gabarito.woff2', 'font/woff2')).replace('/*MONO*/', () => inline('jetbrains.woff2', 'font/woff2'));
  let last = Date.now();
  const events = new Logger(dir);
  // The page asks one time per second. Guessing the secret key is slowed down much more.
  const normal = new RateLimit({ burst: 60, perSecond: 20 });
  const strangers = new RateLimit({ burst: 10, perSecond: 1 });
  const server = http.createServer({ requestTimeout: 15_000, headersTimeout: 10_000 }, (req, res) => {
    const requestId = crypto.randomUUID();
    const send = (code, body, type = 'application/json', more = {}) => {
      if (res.headersSent) return;
      res.writeHead(code, { ...more, 'x-request-id': requestId, 'content-type': type.startsWith('image/') ? type : `${type}; charset=utf-8`, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer',
        'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; script-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'" });
      res.end(type === 'application/json' ? JSON.stringify(body) : body);
    };
    // The host check stops other websites from reaching this page through a fake name.
    if (!officeUrl(server.address().port, token).hosts.includes(req.headers.host)) return send(403, { error: 'Wrong address', requestId });
    const { origin } = req.headers;
    if (origin && !officeUrl(server.address().port, token).hosts.some((h) => origin === `http://${h}` || origin === `https://${h}`)) return send(403, { error: 'Wrong origin', requestId });
    if (req.method === 'GET' && req.url === '/') return send(200, html, 'text/html');
    if (req.method === 'GET' && req.url === '/docs') return send(200, docsPage(), 'text/html'); // no secrets in it
    const key = Buffer.from(String(req.headers['x-proofcrew-key'] ?? ''));
    const good = key.length === token.length && crypto.timingSafeEqual(key, Buffer.from(token));
    const wait = (good ? normal : strangers).take();
    if (wait) return send(429, { error: `Too many requests. Try again in ${wait} second(s).`, requestId }, 'application/json', { 'retry-after': String(wait) });
    if (!good) return send(401, { error: 'Open the link printed by "proofcrew office"', requestId });
    last = Date.now();
    const problem = (e) => {
      const { status, body } = publicError(e, requestId);
      events[status >= 500 ? 'error' : 'warn']('office.request_failed', { requestId, code: body.code, status });
      if (status >= 500) log(dir, `The office had a problem (request ${requestId}): ${e?.stack ?? e}`);
      send(status, body);
    };
    try {
    if (req.method === 'GET' && req.url === '/api/state') { const v = view(dir, isLobby); return send(200, v && { ...v, projects: listProjects(dir) }); }
    if (req.method === 'GET' && req.url === '/api/history') {
      const s = loadState(dir);
      return send(200, s?.plan && s.status !== 'planned' ? { steps: steps(dir, s.base), points: checkpoints(dir).reverse() } : { steps: [], points: [] });
    }
    const [route, name = ''] = String(req.url).split('?');
    if (req.method === 'GET' && route === '/api/change') return send(200, { text: changesOf(dir, name) });
    if (req.method === 'GET' && route === '/api/picture') {
      // Only a name from the list of this project is read, never a path.
      if (!(loadState(dir)?.pictures ?? []).some((p) => p.file === name)) return send(404, { error: 'Not found', requestId });
      const file = path.join(paths(dir).pictures, name);
      if (!fs.existsSync(file)) return send(404, { error: 'Not found', requestId });
      return send(200, fs.readFileSync(file), 'image/png');
    }
    if (req.method === 'GET' && req.url === '/api/report' && !isLobby) return send(200, { text: report() });
    if (req.method === 'GET' && (req.url === '/api/health' || req.url === '/api/support')) {
      void (req.url === '/api/health' ? check() : support().then((text) => ({ text }))).then((body) => send(200, body)).catch(problem);
      return;
    }
    if (req.method === 'GET' && req.url === '/api/log') return send(200, { text: [paths(dir).worklog, paths(dir).log].filter((f) => fs.existsSync(f)).map((f) => fs.readFileSync(f, 'utf8')).join('\n\n') });
    } catch (e) { return problem(e); }
    if (req.method !== 'POST' || req.url !== '/api/send') return send(404, { error: 'Not found', requestId });
    const parts = [];
    let size = 0;
    req.on('error', (e) => events.warn('office.request_broken', { requestId, message: e.message }));
    req.on('data', (d) => {
      size += d.length;
      if (size <= MAX_BODY) parts.push(d);
      else { send(413, { error: 'The request is too big.', requestId }, 'application/json', { connection: 'close' }); req.pause(); }
    });
    req.on('end', async () => {
      if (size > MAX_BODY) return;
      try {
        const m = readRequest(Buffer.concat(parts).toString('utf8'));
        if (m.type === 'new') return send(200, { ok: true, url: await create(m) });
        if (isLobby && !['open', 'settings', 'rule', 'try', 'forget'].includes(m.type)) throw fail('PC301', 'Open a project first.');
        if (m.type === 'start') start();
        else if (m.type === 'accept') {
          if (loadState(dir)?.status !== 'blocked') throw fail('PC104', 'This is only possible when failing project tests stopped the crew.');
          accept();
        }
        else if (m.type === 'answer') answer(m.id, m.text);
        else if (m.type === 'risk') { const s = loadState(dir); if (!s) throw fail('PC301', 'Open a project first.'); closeRisk(dir, s, m.id, m.text); }
        else if (m.type === 'rule') addHouseRule(m.text);
        else if (m.type === 'opinion') addOpinion(m.good, m.text);
        else if (m.type === 'forget') dropLesson(m.kind);
        else if (m.type === 'try') tryModels(test);
        else if (m.type === 'watch') await watchApp(m.url);
        else if (m.type === 'preview') { if (m.on) void tryProduct(dir); else await trying.product?.stop(); }
        else if (m.type === 'back') back(m.n);
        else if (m.type === 'change') {
          const s = loadState(dir);
          if (s?.status !== 'planned') throw fail('PC313', 'The plan can only be changed before the build begins.');
          s.change = m.text;
          s.config.ask = true;
          saveState(dir, s);
          start();
        }
        else if (m.type === 'open') {
          // Only folders from the list of projects can be opened, never a path that somebody typed.
          if (!isProject(m.dir)) throw fail('PC502', 'This project is not on the list.');
          return send(200, { ok: true, url: await open(m.dir) });
        } else if (m.type === 'settings') {
          const values = checkSettings(m.values);
          const s = loadState(dir);
          if (isLobby) { saveDefaults({ ...readSettings({ ...crewDefaults(), ...defaultSettings() }), ...values }); return send(200, { ok: true }); }
          // The runner holds the state while it works, so it makes the change itself.
          if (runnerPid(dir) || ['starting', 'planning'].includes(s.status)) post(dir, { type: 'settings', values });
          else { const text = applySettings(s, values); if (text) { s.journal.push({ at: new Date().toISOString(), who: 'clerk', text: `You changed the settings. ${text}` }); log(dir, `You changed the settings. ${text}`); saveState(dir, s); } }
          if (m.defaults) saveDefaults({ ...readSettings(s.config), ...values });
        } else if (m.type === 'stop') fs.writeFileSync(paths(dir).stop, '');
        else {
          post(dir, { type: m.type, text: m.text });
          // Writing to a finished or stopped team brings it back to work.
          if (!runnerPid(dir) && !['planned', 'planning', 'starting'].includes(loadState(dir)?.status)) start();
        }
        send(200, { ok: true });
      } catch (e) { problem(e); }
    });
  });
  return new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', () => {
    const info = { pid: process.pid, url: officeUrl(server.address().port, token).url };
    fs.writeFileSync(paths(dir).office, JSON.stringify(info), { mode: 0o600 });
    const timer = setInterval(() => {
      if (runnerPid(dir) || Date.now() - last < IDLE_MS) return;
      trying.product?.stop().catch((e) => log(dir, `The product could not be stopped: ${e.message}`));
      clearInterval(timer);
      server.close();
      server.closeAllConnections();
      fs.rmSync(paths(dir).office, { force: true });
      resolve();
    }, 60_000);
  }));
}
