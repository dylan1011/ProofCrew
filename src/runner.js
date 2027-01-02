// The runner is plain code, not an AI. It decides what happens next and what counts as passed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { callAgent, canWrite, toolProblem } from './agents.js';
import { brainOf, moneyOf, stepOf } from './brains.js';
import { aiName, crewOf, groupOf, onThisComputer, split } from './crew.js';
import { examplePictures, hasOwnLook, installKit, KIT_DIR, kitCss, STYLES } from './design.js';
import { fail } from './errors.js';
import { runProjectCommand, keepAwake, notify } from './exec.js';
import * as git from './git.js';
import { Logger } from './logger.js';
import { dislikes, learn, lessonRules } from './lessons.js';
import { JUDGE, LEVEL, ROLES, SCHEMAS } from './prompts.js';
import { CHECK_FILE, findingText, KINDS, selfCheck } from './selfcheck.js';
import { completeState, log, paths, readMessages, rememberChildren, removeMessages, saveState, stopLeftovers, stopRequested, takeLock } from './state.js';
import { applySettings, checkSettings } from './settings.js';
import { saveCheckpoint } from './checkpoints.js';
import { takePictures } from './pictures.js';
import { auditPackages, findSecrets, keysInHistory } from './safety.js';
import { tell } from './tell.js';
import { houseRules } from './settings.js';
import { LAST_STEPS, levelOf, panelFor, stageOn, STAGES, stagesOf, testersFor } from './stages.js';
import { cleanNeeds, needsForCrew, needStates } from './access.js';
import { asked, capabilityList, capabilityProblems, CAPABILITIES, kitProblems } from './capabilities.js';
import { AREAS, findLeftovers, GUIDES, missingGuides, planProblems } from './quality.js';
import { BUILDERS, PANEL, PEOPLE, TEAMS, full, inTeam } from './teams.js';
import { closedRisks } from './risks.js';
import { decisionFile, exitsOf, findProofs, mayWrite, recordsOf, risksOf, traceOf, uncovered, unprovedDangers, wishes } from './trace.js';

const MAX_FIXES = 3;
const MAX_EXAMS = 2;
const CLEAN_ROUNDS = 2;
const ROUNDS = { compare: 2, code: 2, screens: 3, // two repairs, and a last look
  safety: 2, kit: 2, guides: 2 }; // how often each finishing step may send work back
const MAX_TASKS = 6;
const MAX_PICTURES = 64;
const MIN_USD = 0.25;
const CHAT_USD = 2; // at most this is kept free, so the user gets an answer in the chat while others work
const WAIT_MS = Number(process.env.PROOFCREW_WAIT_MS) || 10 * 60_000;
const INTERPRETER = { '.mjs': 'node', '.js': 'node', '.py': 'python3', '.sh': 'bash' };
const BUG = 42;
// People who make or judge screens. The others do not get the design in every job.
const SCREEN_PEOPLE = new Set(['commander', 'designer', 'frontend', 'writer', 'backoffice', 'mobileapp', 'medic', 'scout', 'ui', 'accessibility', ...PANEL]);
const ROOM = path.join(os.tmpdir(), 'proofcrew-room-');

class Halt extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}

// The file that other AI tools read too. The text of an agent cannot get in here: only the version of the user counts.
function projectRules(dir, base) {
  for (const file of ['AGENTS.md', 'CLAUDE.md']) {
    const text = git.fileAt(dir, base ?? 'HEAD', file);
    if (text) return { file, text: text.slice(0, 8000) };
  }
  return null;
}

export class Runner {
  constructor(dir, state) {
    this.dir = dir;
    this.state = state;
    completeState(state); // projects from older versions do not have every part
    this.reserved = 0; // money promised to agents that are working now
    this.children = new Set();
    this.events = new Logger(dir);
    this.stop = () => stopRequested(dir);
    this.hooks = {
      shouldStop: this.stop,
      onStart: (pid) => { this.children.add(pid); rememberChildren(dir, this.children); },
      onEnd: (pid) => { this.children.delete(pid); rememberChildren(dir, this.children); },
    };
  }

  save() { saveState(this.dir, this.state); }

  // Every line in the log says who did it, so the office screen can show it.
  say(who, message) {
    const s = this.state;
    s.now = message;
    s.journal.push({ at: new Date().toISOString(), who, text: message });
    s.journal = s.journal.slice(-300);
    log(this.dir, `[${full(who)}] ${message}`);
    this.save();
  }

  // One person brings something to another: a task, a bug, a question. The office screen shows the walk.
  talk(from, to, text) {
    this.state.talks.push({ id: (this.state.talks.at(-1)?.id ?? 0) + 1, at: new Date().toISOString(), from, to, text: text.slice(0, 200) });
    this.state.talks = this.state.talks.slice(-80);
    this.save();
  }

  // The news goes to the place that the user chose. A problem there never stops the work.
  tell(text) {
    const { webhook } = this.state.config;
    if (webhook) tell(webhook, text).then((problem) => { if (problem) log(this.dir, `A message could not be delivered: ${problem}`); });
  }

  // When a model does not work, the model of another group takes over. A night is too long to wait for a person.
  substitute(used, otherTool) {
    const next = [...new Set(Object.values(crewOf(this.state.config)))].find((ai) => !used.has(ai) && !(otherTool && [...used].some((u) => split(u).tool === split(ai).tool)) && !toolProblem(split(ai).tool));
    return next ?? null;
  }

  // Pictures of the real screens, made by plain code. Without a browser, the work goes on without them.
  async photograph(where) {
    const s = this.state;
    if (!s.plan.has_ui || !s.plan.run_command || s.photos?.where === where) return;
    this.say('clerk', `${where}: taking pictures of the screens`);
    const { pictures, problem } = await takePictures(this.dir, { command: s.plan.run_command, sandbox: s.config.sandbox, screens: s.design?.screens ?? [], where, target: paths(this.dir).pictures });
    const all = [...(s.pictures ?? []), ...pictures];
    for (const old of all.slice(0, -MAX_PICTURES)) fs.rmSync(path.join(paths(this.dir).pictures, old.file), { force: true });
    s.pictures = all.slice(-MAX_PICTURES);
    s.photos = { where, problem };
    this.say('clerk', pictures.length ? `${where}: ${pictures.length} picture(s) are ready` : `${where}: no pictures. ${problem.split('\n')[0]}`);
  }

  // Puts the newest pictures into the copy of a reviewer and says what they show.
  showPictures(room) {
    const s = this.state, now = (s.pictures ?? []).filter((p) => p.where === s.photos?.where);
    if (!now.length) return s.photos?.problem ? `\n\n# Pictures of the screens\nNone could be taken: ${s.photos.problem.slice(0, 1500)}` : '';
    fs.mkdirSync(path.join(room, 'proofcrew-pictures'), { recursive: true });
    for (const p of now) fs.copyFileSync(path.join(paths(this.dir).pictures, p.file), path.join(room, 'proofcrew-pictures', p.file));
    return `\n\n# Pictures of the screens\nA real browser took these a moment ago. Open them and look carefully at every one:\n${now.map((p) => `- proofcrew-pictures/${p.file}: ${p.screen}, ${p.size}`).join('\n')}`;
  }

  busy(who, text) { this.state.active[who] = text; this.state.since[who] = new Date().toISOString(); this.save(); }
  free(who) { delete this.state.active[who]; this.save(); }

  checkLimits() {
    if (this.stop()) throw new Halt('stopped', 'PC407', 'Stopped by you.');
    const { config, spent, deadline } = this.state;
    if (config.budget - spent < MIN_USD) throw new Halt('paused', 'PC401', `The spending limit of $${config.budget} was reached. Continue with: proofcrew start --budget ${config.budget * 2}`);
    if (deadline && Date.now() > deadline) throw new Halt('paused', 'PC402', `The time limit of ${config.hours} hours was reached. Continue with: proofcrew start`);
  }

  async wait(ms) {
    const until = Date.now() + ms;
    while (Date.now() < until) {
      this.checkLimits();
      await new Promise((r) => setTimeout(r, Math.min(1000, Math.max(1, until - Date.now()))));
    }
  }

  // Calls one agent. Waits through usage limits, retries short failures, and enforces file rules.
  async agent(role, prompt, { dir = this.dir, share = 1, as = role, doing = '', ai, group = groupOf(as), hard = false } = {}) {
    const guard = canWrite(role) && dir === this.dir;
    const base = guard ? git.head(dir) : null;
    this.busy(as, doing || this.state.now);
    // The same checks that run after the job, as a file that the developer can start.
    // An old one is deleted first, because an agent could have left a link there that leads out of the project.
    if (BUILDERS.includes(role) || role === 'medic') { fs.rmSync(path.join(dir, CHECK_FILE), { recursive: true, force: true }); fs.copyFileSync(new URL('./selfcheck.js', import.meta.url), path.join(dir, CHECK_FILE), fs.constants.COPYFILE_EXCL); }
    try {
      const used = new Set();
      for (let failures = 0, limit = 3, waiting = false, hint = ''; ;) {
        this.checkLimits();
        const left = this.state.config.budget - this.state.spent;
        const kept = role === 'chair' ? 0 : Math.min(CHAT_USD, left * 0.05);
        const maxUsd = Math.min(left / share, left - this.reserved - kept);
        if (maxUsd < MIN_USD / 2) { await this.wait(500); continue; } // the others hold the rest, wait for them
        this.reserved += maxUsd;
        const began = Date.now();
        const r = await callAgent({
          dir, role, rolePrompt: `${ROLES[role]}\n- Your name is ${PEOPLE[as].name}. Colleagues: ${Object.keys(PEOPLE).map((k) => `${k} = ${full(k)}`).join(', ')}.`, schema: SCHEMAS[role], prompt: hint ? `${prompt}\n\n# Your last try failed\n${hint}\nWork in small steps, and finish by giving the report in the asked form.` : prompt, config: this.state.config, maxUsd, as, ai: ai ?? brainOf(this.state.config, stepOf(role, hard), crewOf(this.state.config)[group]), project: this.dir, ...this.hooks,
        }).finally(() => { this.reserved -= maxUsd; });
        this.state.spent += r.cost;
        this.state.costs[as] = (this.state.costs[as] ?? 0) + r.cost;
        this.state.calls += 1;
        this.count(as, r);
        this.events.write(r.ok ? 'info' : 'warn', 'agent.finished', { who: as, role, model: r.ai, result: r.ok ? 'ok' : r.kind, ms: Date.now() - began, usd: r.cost, phase: this.state.phase + 1 });
        this.save();
        if (guard) {
          git.undoAgentCommits(dir, base);
          const reverted = git.revertForbidden(dir);
          if (reverted.length) this.say('clerk', `Put back ${reverted.length} file(s) that ${full(as)} was not allowed to change (saved in git stash)`);
        }
        if (r.ok) return r.data;
        if (r.kind === 'stopped') throw new Halt('stopped', 'PC407', 'Stopped by you.');
        used.add(r.ai);
        // A model from a ready choice that this account does not have. The normal model of the tool does the job.
        const wish = crewOf(this.state.config)[group];
        if (r.kind === 'auth' && !ai && r.ai !== wish && !Object.values(this.state.config.steps ?? {}).includes(r.ai)) {
          this.state.config.noModel = [...new Set([...(this.state.config.noModel ?? []), split(r.ai).model])];
          this.say('clerk', `${aiName(r.ai)} cannot be used with your account, so ${aiName(wish)} does these steps. ${r.message.slice(0, 120)}`);
          continue;
        }
        if (r.kind === 'auth') {
          const next = this.substitute(used, true);
          if (next) { this.say('clerk', `${aiName(r.ai)} cannot be used now, so ${aiName(next)} does this job. ${r.message.slice(0, 160)}`); ai = next; continue; }
        }
        if (r.kind === 'auth') throw new Halt('paused', 'PC403', `The AI model cannot be used: ${r.message}`);
        if (r.kind === 'budget') {
          // A tester used its share. Try once more with everything that is left, then stop.
          if (share === 1 && (this.state.config.provider ?? 'claude') === 'claude') this.state.spent = Math.max(this.state.spent, this.state.config.budget);
          share = 1;
          continue;
        }
        if (r.kind === 'limit') {
          if (!waiting) this.say('clerk', `The AI model is at its usage limit. Waiting and trying again. (${r.message.slice(0, 120)})`);
          waiting = true;
          // A daily limit of free models ends at midnight UTC. Asking again before that only uses up the next day. This time does not count as work.
          const ms = /per.?day|daily/i.test(r.message) && !process.env.PROOFCREW_WAIT_MS ? 86_400_000 - (Date.now() % 86_400_000) + 5 * 60_000 : WAIT_MS;
          if (ms > WAIT_MS) { if (this.state.deadline) this.state.deadline += ms; this.say('clerk', `The free requests of today are used up. The team goes on in ${Math.ceil(ms / 3600_000)} hour(s).`); }
          await this.wait(ms);
          continue;
        }
        if (r.kind === 'timeout') log(this.dir, `${full(as)} took too long and was stopped. Its cost is not known and is not counted.`);
        failures += 1;
        // Said to the agent, so the next try is not the same mistake again. This helps open models most.
        hint = r.kind === 'timeout' ? 'It took too long.' : r.report ? r.message : '';
        log(this.dir, `${full(as)} failed (${failures} of ${limit}): ${r.message}`);
        if (failures === 2) {
          const next = this.substitute(used, false);
          if (next) { this.say('clerk', `${aiName(r.ai)} failed two times, so ${aiName(next)} tries this job for ${full(as)}`); ai = next; limit = 4; }
        }
        if (failures >= limit) throw new Halt('paused', 'PC404', `${full(as)} failed ${failures} times. Last problem: ${r.message}`);
        await this.wait(Math.min(WAIT_MS, 15_000 * failures));
      }
    } finally { this.free(as); }
  }

  // Shows later which model was worth its money.
  count(who, r) {
    const { models } = this.state;
    const m = models[r.ai] ??= { jobs: 0, failed: 0, cost: 0, bugs: 0 };
    m.jobs += 1;
    m.cost += r.cost;
    if (r.kind === 'error' || r.kind === 'timeout') m.failed += 1;
    if (r.note && !this.state.journal.some((j) => j.text === r.note)) this.say('clerk', r.note);
    this.state.lastAi ??= {};
    this.state.lastAi[who] = r.ai;
  }

  // What a colleague wants the next person to know. Models from different companies share only the code and these notes.
  remember(who, title, r) {
    const s = this.state;
    if (r.notes?.trim()) s.handover = [...s.handover, { who, title, text: r.notes.trim().slice(0, 900) }].slice(-40);
    for (const d of r.decisions ?? []) {
      const text = d.trim().slice(0, 300);
      if (text && !s.decisions.some((x) => x.text.toLowerCase() === text.toLowerCase())) s.decisions = [...s.decisions, { who, text, about: title }].slice(-60);
    }
    this.save();
  }

  // "who" reads it. A model on the user's own computer gets a shorter plan: other phases only by name.
  brief(who = 'commander') {
    const { design, idea, guidance, job, decisions, handover, phase } = this.state;
    const small = onThisComputer(split(crewOf(this.state.config)[groupOf(who)]).tool);
    // Everybody gets the present phase in full. Of the others, only what they promise: it saves much money in a large plan.
    const whole = this.state.plan;
    // The points of this phase, and every danger for the people who attack.
    const now = new Set(whole?.phases[phase]?.tasks.flatMap((t) => t.covers ?? [])), all = ['security', 'recovery', 'commander', 'referee'].includes(who);
    const points = whole ? wishes(this.state).filter((w) => now.has(w.id) || (all && w.kind !== 'requirement')) : [];
    const plan = whole && { ...whole, needs: undefined, choices: BUILDERS.includes(who) || who === 'commander' ? whole.choices : undefined, phases: whole.phases.map((p, i) => (i === phase ? p : small ? { title: p.title, goal: p.goal } : { title: p.title, goal: p.goal, acceptance: p.acceptance })) };
    const house = houseRules(), own = projectRules(this.dir, this.state.base);
    const notes = handover.slice(small ? -3 : -5), screens = SCREEN_PEOPLE.has(who), learned = BUILDERS.includes(who) ? lessonRules(screens) : [];
    return [`# Idea\n${idea}`, plan ? `# Approved plan\n${JSON.stringify(plan)}` : '# Plan\nIt is being written now.',
      this.state.architecture?.structure && whole && `# Structure of the system, by Anton (Architect)\n${this.state.architecture.structure}`,
      points.length && `# Numbered points that count now\n${points.map((w) => `- ${w.id}${w.must ? ' (important)' : ''}: ${w.text}${w.kind === 'danger' ? `. Defence: ${w.more}` : ''}. Proof: ${w.check}`).join('\n')}`,
      design && screens && `# Design\n${JSON.stringify(design)}`,
      this.state.kitStyle && screens && `# Design kit\nThis product uses the design kit "${STYLES[this.state.kitStyle].name}" in the folder ${KIT_DIR}/. Read ${KIT_DIR}/README.md before you touch a screen. The colors, sizes and parts in it are decided.`,
      learned.length && `# Mistakes that came back in the last projects of this user\n${learned.map((l) => `- ${l}`).join('\n')}`,
      guidance.length && `# Rules by the user (newest last, these win over the plan)\n${guidance.map((g) => `- ${g}`).join('\n')}`,
      this.state.config.tools?.length && `# Tools that the user already works with. Fit to them where it makes sense\n${this.state.config.tools.join(', ')}`,
      whole?.needs?.length && `# From the user\n${needsForCrew(this.dir, whole.needs)}`,
      house && `# House rules of the user, for every project\n${house}`,
      own && `# Rules of this project, from ${own.file}\n${own.text}`,
      decisions.length && `# Decisions of the team (follow them, the rules by the user win)\n${decisions.map((d) => `- ${d.text}`).join('\n')}`,
      notes.length && `# Notes from colleagues, newest last\n${notes.map((n) => `- ${full(n.who)} after "${n.title}": ${n.text}`).join('\n')}`,
      job && `# Now\n${job.label}: ${job.title}`].filter(Boolean).join('\n\n');
  }

  async exec(command) {
    const r = await runProjectCommand(this.dir, command, {
      sandbox: this.state.config.sandbox, timeoutMs: this.state.config.checkMinutes * 60_000, ...this.hooks,
    });
    if (r.ended === 'stopped') throw new Halt('stopped', 'PC407', 'Stopped by you.');
    return r;
  }

  runTest(file) { return this.exec(`${INTERPRETER[path.extname(file)]} "${file}"`); }

  // Runs every check and every attack test found so far. Returns what failed.
  async verify() {
    const failed = [];
    const tail = (r) => (r.ended === 'timeout' ? 'It did not finish in time.\n' : '') + `${r.stdout}\n${r.stderr}`.trim().slice(-4000);
    for (const c of this.state.plan.checks) {
      if (this.state.accepted.includes(c.command)) continue;
      const r = await this.exec(c.command);
      if (r.code !== 0) failed.push({ check: c, what: `check "${c.name}" (${c.command})`, output: tail(r) });
    }
    for (const b of this.state.bugs.filter((x) => ['open', 'fixed'].includes(x.status))) {
      const r = await this.runTest(b.test_file);
      if (r.code !== 0) {
        b.status = 'open';
        failed.push({ bug: b, what: `${b.id} ${b.title} (${b.test_file})`, output: `${b.explanation}\n${tail(r)}` });
      } else b.status = 'fixed';
    }
    this.save();
    return failed;
  }

  // Test, fix, test again. Only exit codes or a decision by the user can end this loop.
  async heal(label) {
    const s = this.state;
    for (;;) {
      this.checkLimits();
      this.say('clerk', `${label}: testing the complete project`);
      const failed = await this.verify();
      if (!failed.length) {
        git.commit(this.dir, `${label}: all checks pass`);
        s.fixes = 0;
        s.advice = null;
        s.met = false;
        this.say('clerk', `${label}: passed`);
        return;
      }
      if (s.fixes >= MAX_FIXES) {
        if (failed.every((f) => f.bug && ['medium', 'low'].includes(f.bug.severity))) {
          this.accept(failed);
          this.say('clerk', `${label}: ${failed.length} small bug(s) could not be fixed and are listed in the report`);
        } else {
          // A serious problem goes to the meeting room once. The managers choose a new approach and the Medic gets 3 more tries.
          if (!s.met) {
            s.met = true;
            s.advice = await this.teamTalk(failed, true);
            s.fixes = 0;
            continue;
          }
          if (failed.some((f) => f.check)) throw new Halt('blocked', 'PC405', `The project's own tests still fail after a meeting and ${MAX_FIXES * 2} fixes: ${failed.map((f) => f.what).join('; ')}. The team does not build on a broken base. Write a hint in the chat, or ignore these tests with: proofcrew start --accept`);
          this.accept(failed);
          this.say('commander', `${label}: ${failed.length} serious bug(s) could not be fixed. The work goes on, but the product is not ready for release`);
        }
        s.fixes = 0;
        s.advice = null;
        s.met = false;
        continue;
      }
      // The first fix did not work: talk before trying again.
      if (s.fixes === 1 && !s.advice) s.advice = await this.teamTalk(failed);
      s.fixes += 1;
      this.say('medic', `${label}: fixing ${failed.length} problem(s), try ${s.fixes} of ${MAX_FIXES}`);
      const fix = await this.agent('medic', `${this.brief('medic')}\n\n# Failing now\n${failed.map((f) => `## ${f.what}\n${f.output}`).join('\n\n')}${s.advice ? `\n\n# Agreed in the team talk\n${s.advice}` : ''}`,
        { doing: `Fixing ${failed.map((f) => (f.bug ? `${f.bug.id} ${f.bug.title}` : `the check "${f.check.name}"`)).join(', ')}. Try ${s.fixes} of ${MAX_FIXES}`.slice(0, 300) });
      this.remember('medic', `fix for ${failed.map((f) => f.bug?.id ?? f.check.name).join(', ')}`, fix);
      git.commit(this.dir, `${label}: fix ${s.fixes}`);
      for (const d of fix.disputed) await this.dispute(d);
      this.save();
    }
  }

  // A real talk between separate agents: each one reads the code from its own side, then Marcus decides.
  async teamTalk(failed, meeting = false) {
    const s = this.state;
    const finder = failed.find((f) => f.bug)?.bug.found_by ?? 'integration';
    const builder = s.lastBuilders?.[0] ?? 'backend';
    const people = [...new Set(['commander', 'medic', builder, finder, ...(meeting ? ['designer', 'sre'] : [])])].slice(0, 5);
    const lines = [];
    const problems = failed.map((f) => `## ${f.what}\n${f.output}`).join('\n\n');
    const tried = meeting ? `${MAX_FIXES} fixes` : 'The first fix';
    s.huddle = { place: meeting ? 'meeting' : 'board', topic: `${tried} did not work: ${failed.map((f) => f.bug?.title ?? f.check.name).join(', ')}`.slice(0, 200), people, lines };
    this.say('commander', `${meeting ? 'Meeting' : 'Team talk'} with ${people.slice(1).map(full).join(', ')}: ${s.huddle.topic}`);
    const speak = (who, text) => { lines.push({ who, text }); this.say(who, `In the ${meeting ? 'meeting' : 'team talk'}: ${text}`); };
    try {
      const voices = people.slice(1);
      const heard = [];
      const results = await Promise.allSettled(voices.map(async (who) => {
        const r = await this.agent('adviser', `${this.brief(who)}\n\n# Still failing. ${tried} did not work\n${problems}\n\n# You are\n${full(who)}. ${PEOPLE[who].job}`, { as: who, share: voices.length, doing: `In a ${meeting ? 'meeting' : 'team talk'} about the failed fix` });
        speak(who, r.say);
        heard.push(`${full(who)}: ${r.say} Cause: ${r.cause}`);
      }));
      const problem = results.find((r) => r.status === 'rejected');
      if (problem) throw problem.reason;
      const d = await this.agent('lead', `${this.brief()}\n\n# Still failing. ${tried} did not work\n${problems}\n\n# What the team said\n${heard.join('\n')}`, { as: 'commander', doing: `Leading the ${meeting ? 'meeting' : 'team talk'}` });
      speak('commander', d.say);
      s.meetings.push({ id: s.meetings.length + 1, at: new Date().toISOString(), place: s.huddle.place, topic: s.huddle.topic, people, messages: lines, decision: d.approach });
      return d.approach;
    } finally { s.huddle = null; this.save(); }
  }

  accept(failed) {
    for (const f of failed) {
      if (f.bug) f.bug.status = 'known issue';
      else this.state.accepted.push(f.check.command);
    }
  }

  async dispute({ test_file, reason }) {
    const bug = this.state.bugs.find((b) => b.test_file === path.posix.normalize(test_file) && b.status === 'open' && !b.referee);
    if (!bug) return;
    this.talk('medic', 'referee', `${bug.id}: I think this test is wrong`);
    this.say('referee', `Checking a disputed test: ${bug.id}`);
    const v = await this.agent('referee', `${this.brief()}\n\n# Attack test\nFile: ${bug.test_file}\nThe tester says: ${bug.explanation}\n\n# Medic says the test is wrong\n${reason}`);
    bug.referee = v.reason;
    if (!v.valid) bug.status = 'rejected';
    this.say('referee', `${bug.id} is ${v.valid ? 'a real bug' : 'not a bug'}. ${v.reason}`);
  }

  // Several people work at the same time, each in a copy of the project, so they cannot disturb each other.
  async inCopies(people, work) {
    const queue = [...people];
    const share = Math.max(1, Math.min(this.state.config.parallel, queue.length));
    const worker = async () => {
      for (let who; (who = queue.shift());) {
        const room = fs.realpathSync(fs.mkdtempSync(ROOM));
        try {
          await fs.promises.cp(this.dir, room, { recursive: true, verbatimSymlinks: true, mode: fs.constants.COPYFILE_FICLONE,
            filter: (src) => src !== path.join(this.dir, '.proofcrew') });
          await work(who, room, share);
        } finally { fs.rmSync(room, { recursive: true, force: true }); }
      }
    };
    const results = await Promise.allSettled(Array.from({ length: share }, worker));
    return results.find((r) => r.status === 'rejected')?.reason;
  }

  // The User lab uses the product and says what is hard. These are opinions, not proof,
  // so they never block a phase. The Designer picks the few changes that are worth doing now.
  async review(panel, promised) {
    const s = this.state;
    const { job } = s;
    job.reviews ??= [];
    await this.photograph(job.label);
    const waiting = panel.filter((p) => !job.reviews.some((r) => r.who === p));
    const problem = await this.inCopies(waiting, async (who, room, share) => {
      this.say(who, `${job.label}: using the product`);
      const r = await this.agent(who, `${this.brief(who)}\n\n# Start command\n${s.plan.run_command}\n\n# Promised now\n${promised.map((a) => `- ${a}`).join('\n') || '- See the plan'}\n\nLater phases are not built yet. Do not report what is planned for them.${this.showPictures(room)}\n\n# Ideas already waiting for the user (do not repeat)\n${s.ideas.map((i) => `- ${i.title}`).join('\n') || 'none'}`,
        { dir: room, share, doing: `Using the product after ${job.label}. ${PEOPLE[who].job}` });
      job.reviews.push({ who, where: job.label, finished: r.finished, saw: r.saw, summary: r.summary, findings: r.findings.slice(0, 5) });
      if (r.findings.length) this.talk(who, 'designer', r.findings[0].title);
      this.say(who, `${r.finished ? 'Finished the main job' : 'Could not finish the main job'}. ${r.findings.length} finding(s)`);
    });
    if (problem) throw problem;
    let result = { changes: [], ideas: [] };
    if (job.reviews.some((r) => r.findings.length)) {
      this.say('designer', `${job.label}: reading what the User lab found`);
      result = await this.agent('editor', `${this.brief()}\n\n# What the User lab found\n${JSON.stringify(job.reviews, null, 2)}`, { as: 'designer' });
    }
    s.reviews.push(...job.reviews);
    s.ideas.push(...result.ideas.map((i) => ({ ...i, where: job.label })));
    job.changes = result.changes.slice(0, 4);
    for (const c of job.changes) this.talk('designer', c.owner, `Please build: ${c.title}`);
    this.say('designer', `${job.label}: ${job.changes.length} improvement(s) to build now, ${result.ideas.length} idea(s) for you`);
  }

  // Testers attack in copies. Proofs run one by one on the real project, not on a copy the tester could have changed.
  async attack(testers, promised) {
    const s = this.state;
    const known = s.bugs.map((b) => `- ${b.id} [${b.status}] ${b.title}`).join('\n') || 'none';
    const before = s.bugs.length;
    let proof = Promise.resolve();
    const problem = await this.inCopies(testers.filter((t) => !s.job.tested.includes(t)), async (who, room, share) => {
      this.say(who, `${s.job.label}: testing the complete project`);
      const found = await this.agent(who, `${this.brief(who)}\n\n# Promised now\n${promised.map((a) => `- ${a}`).join('\n') || '- See the plan'}\n\nAttack this first, then everything built before it.\n\n# Bugs already recorded (do not repeat)\n${known}`,
        { dir: room, share, doing: `${s.job.label}: ${PEOPLE[who].job}` });
      proof = proof.then(() => this.record(who, room, found.bugs));
      await proof;
      s.job.tested.push(who);
      this.save();
    });
    git.commit(this.dir, `${s.job.label}: attack tests`);
    if (problem) throw problem;
    return s.bugs.length - before;
  }

  async record(who, room, bugs) {
    let real = 0;
    for (const b of bugs) {
      const file = await this.prove(who, room, path.posix.normalize(b.test_file));
      if (file.problem) { log(this.dir, `Ignored a report without proof from ${full(who)}: ${b.title} (${file.problem})`); continue; }
      real += 1;
      const m = this.state.models[this.state.lastAi?.[who]];
      if (m) m.bugs += 1;
      this.state.bugs.push({ ...b, test_file: file.name, found_by: who, ai: this.state.lastAi?.[who], id: `BUG-${this.state.bugs.length + 1}`, where: this.state.job.label, status: 'open' });
    }
    if (real) this.talk(who, 'medic', `I proved ${real} bug(s): ${this.state.bugs.slice(-real).map((b) => b.title).join(', ')}`);
    this.say(who, real ? `Proved ${real} bug(s)${bugs.length > real ? `, ${bugs.length - real} report(s) had no proof` : ''}` : 'Found nothing that can be proved');
  }

  // A bug counts only when its own test shows it twice in a row.
  async prove(who, room, file) {
    if (!/^proofcrew-tests\/[\w.-]+$/.test(file) || !INTERPRETER[path.extname(file)]) return { problem: 'the test file has a wrong name or place' };
    const from = path.join(room, file);
    // Neither the file nor its folder may be a link, because it would lead out of the room.
    if (!fs.lstatSync(from, { throwIfNoEntry: false })?.isFile() || !fs.lstatSync(path.dirname(from)).isDirectory()) return { problem: 'the test file does not exist' };
    const folder = fs.lstatSync(path.join(this.dir, git.ATTACK_DIR), { throwIfNoEntry: false });
    if (folder && !folder.isDirectory()) return { problem: `the folder ${git.ATTACK_DIR} is not a normal folder` };
    const base = path.basename(file);
    let name = `${git.ATTACK_DIR}/${who}-${base}`;
    for (let i = 2; fs.existsSync(path.join(this.dir, name)); i++) name = `${git.ATTACK_DIR}/${who}-${i}-${base}`;
    const to = path.join(this.dir, name);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
    let problem = null;
    try {
      for (let i = 0; i < 2 && !problem; i++) {
        const r = await this.runTest(name);
        if (r.ended) problem = 'the test did not finish';
        else if (r.code !== BUG) problem = `the test ended with code ${r.code} and not ${BUG}`;
      }
    } catch (e) { fs.rmSync(to, { force: true }); throw e; }
    if (problem) fs.rmSync(to, { force: true });
    return { name, problem };
  }

  // Tasks that the plan marked as "together" and that have different owners are built at the same time.
  nextTasks(tasks) {
    const first = this.state.job.task;
    const group = [tasks[first]];
    // The very first task creates the tests that everybody needs, so it is always built alone.
    if (this.state.phase === 0 && first === 0) return group;
    for (let i = first + 1; tasks[i]?.together && group.length < this.state.config.parallel; i++) {
      if (group.some((t) => t.owner === tasks[i].owner)) break;
      group.push(tasks[i]);
    }
    return group;
  }

  taskPrompt(task, more = '') {
    return `${this.brief(task.owner)}\n\n# Your task\n${task.title}\n${task.details}${task.covers?.length ? `\n\nThis task builds: ${task.covers.join(', ')}. Write the number at the start of the name of each test that shows it.` : ''}${more}\n\nThe folder may already hold part of this task from an interrupted run. Check first.`;
  }

  async buildAlone(task, name) {
    this.say(task.owner, `${name}: building "${task.title}"`);
    this.remember(task.owner, task.title, await this.agent(task.owner, this.taskPrompt(task), { hard: task.hard === true, doing: `Building "${task.title}"` }));
    git.commit(this.dir, `${name}: ${task.title}`);
  }

  // Each developer works in a copy. The parts are joined at the end. If two people changed the same lines,
  // the second part is built again on top of the first, so nothing is lost or mixed up.
  async buildTogether(group, name) {
    const s = this.state;
    const base = git.head(this.dir);
    const parts = new Map();
    s.together = group.map((t) => t.owner);
    this.say('commander', `${name}: ${s.together.map(full).join(' and ')} are building together`);
    try {
      const problem = await this.inCopies(s.together, async (who, room, share) => {
        const task = group.find((t) => t.owner === who);
        const others = group.filter((t) => t !== task).map((t) => `- ${full(t.owner)}: ${t.title}\n${t.details}`).join('\n');
        this.say(who, `${name}: building "${task.title}"`);
        const r = await this.agent(who, this.taskPrompt(task, `\n\n# Colleagues who are building at the same moment\n${others}\n\nDo not build their parts and do not install packages. Keep to the shared names in the plan, so the parts fit together.`),
          { dir: room, share, hard: task.hard === true, doing: `Building "${task.title}" together with ${s.together.filter((x) => x !== who).map(full).join(' and ')}` });
        this.remember(who, task.title, r);
        parts.set(who, git.patchFrom(room, base));
      });
      if (problem) throw problem;
    } finally { s.together = []; this.save(); }
    for (const task of group) {
      if (git.applyPatch(this.dir, parts.get(task.owner))) { git.commit(this.dir, `${name}: ${task.title}`); continue; }
      this.talk(task.owner, group[0].owner, 'We changed the same lines. I will build my part on top of yours');
      this.say('clerk', `${name}: two parts did not fit, so ${full(task.owner)} builds "${task.title}" again on top of the other one`);
      await this.buildAlone(task, name);
    }
  }

  // Builds a list of tasks. The project must pass all tests after each step.
  async buildTasks(tasks, label, word) {
    const s = this.state;
    const { job } = s;
    while (job.task < tasks.length) {
      const group = this.nextTasks(tasks);
      const name = `${label}, ${word} ${job.task + 1}${group.length > 1 ? ` to ${job.task + group.length}` : ''}`;
      if (!job.built) {
        if (word === 'task') for (const t of group) this.talk('commander', t.owner, `Your next task: ${t.title}`);
        s.lastBuilders = group.map((t) => t.owner);
        if (group.length > 1) await this.buildTogether(group, name);
        else await this.buildAlone(group[0], name);
        job.built = true;
        this.save();
      }
      await this.heal(name);
      job.built = false;
      job.task += group.length;
      this.save();
    }
    job.task = 0;
  }

  // Build, review, attack and fix one phase or one ticket. Every step is saved, so it can continue later.
  async deliver(key, { label, title, tasks, panel = [], testers, promised }) {
    const s = this.state;
    if (!stageOn(s.config, 'attack')) testers = [];
    if (s.job?.key !== key) s.job = { key, label, title, task: 0, built: false, stage: 'build', tested: [], round: 1 };
    const job = s.job;
    if (job.stage === 'build') {
      await this.buildTasks(tasks, label, 'task');
      job.stage = 'proof';
      this.save();
    }
    // A point without a test goes back one time, to the person who built it.
    if (job.stage === 'proof') {
      if (!job.proof) { job.proof = this.missingProof(tasks); this.save(); }
      await this.buildTasks(job.proof, label, 'proof');
      job.stage = 'clean';
      this.save();
    }
    // Plain code looks for careless work. Only what it finds costs a job, and only two times.
    if (job.stage === 'clean') {
      for (job.looks ??= /^(?:phase-|TICKET)/.test(key) ? 0 : CLEAN_ROUNDS; job.looks < CLEAN_ROUNDS;) {
        if (!job.clean) { job.clean = this.cleanTasks(tasks, job.looks === 0 && key.startsWith('phase-')); this.save(); }
        if (!job.clean.length) break;
        await this.buildTasks(job.clean, label, 'clean up');
        job.clean = null;
        job.looks += 1;
        this.save();
      }
      job.stage = panel.length ? 'panel' : 'attack';
      this.save();
    }
    // The panel comes before the testers, so its improvements are attacked too.
    if (job.stage === 'panel') {
      if (!job.changes) { await this.review(panel, promised); this.save(); }
      await this.buildTasks(job.changes, label, 'improvement');
      job.stage = 'attack';
      this.save();
    }
    for (;;) {
      const found = await this.attack(testers, promised);
      await this.heal(`${label} after attack`);
      if (!found || job.round >= s.config.rounds) break;
      job.round += 1;
      job.tested = [];
    }
    this.lookForProof();
    s.job = null;
    this.save();
    writeReport(this.dir, s);
  }

  // Which tests carry the number of a point. Plain code reads the names, so nobody can only say that it is tested.
  lookForProof() {
    const s = this.state;
    if (wishes(s).length) s.proofs = findProofs(git.files(this.dir), (f) => { const full = path.join(this.dir, f), stat = fs.lstatSync(full, { throwIfNoEntry: false }); return stat?.isFile() && stat.size < 500_000 ? fs.readFileSync(full, 'utf8') : ''; });
  }

  // The kit must stay as it is, or every screen could look different again. Putting it back needs no agent.
  keepKit() {
    const s = this.state, file = path.join(this.dir, KIT_DIR, 'kit.css');
    if (!s.kitStyle || (fs.lstatSync(file, { throwIfNoEntry: false })?.isFile() && fs.readFileSync(file, 'utf8') === kitCss(s.kitStyle))) return;
    if (installKit(this.dir, s.kitStyle, true)) { git.commit(this.dir, 'Design kit put back'); this.say('clerk', 'Put the design kit back, because somebody changed it'); }
  }

  // The same checks as in proofcrew-check.mjs, made by our own copy. Files that the user had before are not judged.
  lookAtCode() {
    this.keepKit();
    const r = selfCheck(this.dir, git.changedFiles(this.dir, this.state.base)), started = [this.state.plan.run_command, ...this.state.plan.checks.map((c) => c.command)].join(' ');
    r.findings = r.findings.filter((f) => f.kind !== 'unused file' || !started.includes(path.basename(f.file))); // the file that starts the product
    this.state.check = { at: new Date().toISOString(), version: git.head(this.dir), findings: r.findings.slice(0, 60), kept: r.kept.slice(0, 60) };
    return r.findings;
  }

  cleanTasks(tasks, first) {
    const s = this.state, found = this.lookAtCode();
    if (first) s.firstTry = [...s.firstTry, { phase: s.phase + 1, kinds: [...new Set(found.map((f) => f.kind))] }];
    if (!found.length) { if (first) this.say('clerk', 'The code check is good on the first try'); return []; }
    // One or two small places are not worth a job. They stay in the report, and the code review sees them.
    const before = s.job.found ?? Infinity, worth = found.some((f) => KINDS[f.kind]?.hard || f.kind === 'kit not used') || found.length >= 3;
    s.job.found = found.length;
    if (!worth || found.length >= before) { this.say('clerk', `The code check shows ${found.length} place(s). ${worth ? 'The repair did not help, so nobody tries it again' : 'They are small, so they wait for the code review'}`); return []; }
    const screens = found.filter((f) => KINDS[f.kind]?.who === 'screen').length, builders = tasks.map((t) => t.owner);
    const owner = screens * 2 >= found.length ? builders.find((b) => b === 'frontend') ?? 'frontend' : builders[0] ?? 'backend';
    this.say('clerk', `The code check found ${found.length} place(s): ${[...new Set(found.map((f) => f.kind))].join(', ')}. ${full(owner)} repairs them`);
    return [{ title: 'Repair what the code check found', owner, together: false, hard: false, details: `A program found these places:\n${findingText(found.slice(0, 40))}\n\nOpen only these files. Keep the behaviour as it is. When a place is right as it is, write the comment "proofcrew-ok: " with the reason in the line before. The user reads every such reason.` }];
  }

  missingProof(tasks) {
    this.lookForProof();
    const s = this.state, ids = new Set(tasks.flatMap((t) => t.covers ?? []));
    const missing = wishes(s).filter((w) => ids.has(w.id) && w.must && w.by === 'test' && !s.proofs?.[w.id]?.length);
    if (!missing.length) return [];
    const { owner } = tasks.find((t) => t.covers?.includes(missing[0].id));
    this.say('clerk', `${missing.length} important point(s) have no test yet: ${missing.map((w) => w.id).join(', ')}. The work goes back`);
    this.talk('clerk', owner, `Please show it with a test: ${missing[0].id}`);
    return [{ title: 'Prove the missing points', owner, together: false, covers: missing.map((w) => w.id), details: `A program found no test for these points:\n${missing.map((w) => `- ${w.id}: ${w.text}. Proof: ${w.check}`).join('\n')}\n\nCheck that each one really works, repair it when it does not, and write a real test with the number at the start of its name.` }];
  }

  // A new product with screens starts with the design kit. A project that already has a look keeps it.
  giveKit() {
    const s = this.state;
    if (s.kitStyle || !s.plan.has_ui || s.config.designKit === false || hasOwnLook(git.files(this.dir))) return;
    const style = Object.hasOwn(STYLES, s.plan.style ?? '') ? s.plan.style : 'clear';
    if (!installKit(this.dir, style)) { this.say('clerk', `The folder ${KIT_DIR} is already in use, so the design kit stays out`); return; }
    s.kitStyle = style;
    git.commit(this.dir, `Design kit: ${STYLES[style].name}`);
    this.say('designer', `The product gets the design kit "${STYLES[style].name}": ${STYLES[style].text}`);
  }

  async build() {
    const s = this.state;
    const { phases } = s.plan;
    if (stageOn(s.config, 'exam') && !s.exam) await this.writeExam();
    if (s.phase === 0 && !s.job) { await this.checkHandover(); this.giveKit(); }
    while (s.phase < phases.length) {
      const phase = phases[s.phase];
      const testers = testersFor(s.config, s.plan, s.phase), panel = panelFor(s.config, s.plan, s.phase);
      // Kick-off: everybody who works in this phase meets at the board. It only shows the plan, so it costs nothing.
      if (!s.job) {
        const people = [...new Set(['commander', ...phase.tasks.map((t) => t.owner), ...testers])].slice(0, 8);
        s.kickoff = { id: (s.kickoff?.id ?? 0) + 1, at: new Date().toISOString(), people, text: `Phase ${s.phase + 1}: ${phase.title}. ${phase.goal}` };
        this.say('commander', `Kick-off for phase ${s.phase + 1}: ${phase.goal}`);
      }
      await this.deliver(`phase-${s.phase}`, { label: `Phase ${s.phase + 1}`, title: phase.title, tasks: phase.tasks, panel, testers, promised: phase.acceptance });
      s.phase += 1;
      this.say('clerk', `Phase ${s.phase} of ${phases.length} is finished`);
      saveCheckpoint(this.dir, s, `Phase ${s.phase}: ${phase.title}`);
      await this.photograph(`Phase ${s.phase} finished`); // so the user sees the product grow, also without the User lab
      this.alert(`Phase ${s.phase} of ${phases.length} is finished.`);
    }
    if (LAST_STEPS.some((x) => stageOn(s.config, x))) await this.polish();
    for (let round = 1; ; round++) {
      await this.workTickets();
      // Nothing changed since the last exam, or the team already had its second chance.
      if (!stageOn(s.config, 'exam') || round > MAX_EXAMS || s.grade?.version === git.head(this.dir)) return;
      if (!s.exam) await this.writeExam(); // the exam was switched on during the work
      await this.takeExam();
      const failed = s.grade.results.filter((r) => r.must && r.result === 'fail');
      if (round === MAX_EXAMS) continue;
      for (const f of failed) this.addTicket(`The final exam failed: ${f.text} ${f.evidence}`);
    }
  }

  // No code starts before the departments that come first have finished their part. Plain code looks at it.
  async checkHandover() {
    const s = this.state;
    if (stageOn(s.config, 'threats') && !s.threats) { await this.planSafety(); this.coverTheRest(s.plan); } // switched on after the plan
    const early = exitsOf(s, stagesOf(s.config)).filter((e) => e.early && e.result !== 'note');
    if (!early.length) return;
    const bad = early.filter((e) => e.result !== 'pass');
    this.say('clerk', `Handover before the code: ${early.length - bad.length} of ${early.length} departments are complete${bad.length ? `. Open: ${bad.map((e) => `${e.name} (${e.proof})`).join('; ')}` : ''}`.slice(0, 600));
  }

  // The dangers and the rules for personal data. The Privacy specialist joins only when there is personal data.
  async planSafety() {
    const s = this.state, base = `# Idea\n${s.idea}\n\n# Finished means\n${JSON.stringify(s.brief?.requirements ?? s.research?.expected ?? [])}\n\n# Architecture\n${s.architecture ? JSON.stringify({ structure: s.architecture.structure, decisions: s.architecture.decisions }) : 'Not decided yet'}`;
    this.say('protection', 'Listing the dangers before the first line of code');
    const ask = () => this.agent('threats', base, { as: 'protection', group: 'test', doing: 'Listing how somebody could attack the product' });
    let r = await ask();
    if (!r.threats?.length) r = await ask();
    if (!r.threats?.length) throw new Halt('paused', 'PC408', 'The security engineer gave no list of dangers, so no code was started.');
    s.threats = r.threats.slice(0, 15).map((t, n) => ({ id: `SEC-${n + 1}`, ...t }));
    if (!r.personal_data) { s.privacy = []; return; }
    this.say('privacy', 'Setting the rules for personal data');
    const d = await this.agent('privacyplan', `${base}\n\n# Dangers\n${JSON.stringify(s.threats)}`, { as: 'privacy', group: 'test', doing: 'Setting the rules for personal data' });
    s.privacy = d.duties.slice(0, 15).map((x, n) => ({ id: `PRIV-${n + 1}`, ...x }));
  }

  // A serious danger that the plan forgot gets a task by plain code, so it cannot be lost.
  coverTheRest(plan) {
    const open = uncovered(plan, wishes(this.state)).filter((w) => w.kind !== 'requirement');
    if (!open.length) return;
    this.say('clerk', `The plan has no task for ${open.map((w) => w.id).join(', ')}, so Yara gets one in phase 1`);
    plan.phases[0].tasks.push({ title: 'Protect what the plan forgot', owner: 'protection', together: false, covers: open.map((w) => w.id), details: open.map((w) => `- ${w.id}: ${w.text}. ${w.more}. Proof: ${w.check}`).join('\n') });
  }

  // When everything is built, the company looks at its own product as a stranger would: is it as good as the products
  // that people already use, is the code clean, and can a person use and run it? Problems go back to the developers.
  async polish() {
    const s = this.state;
    s.finish ??= { step: 'compare', round: 1, tasks: null };
    const f = s.finish;
    const steps = { compare: ['Comparison', () => this.compare()], code: ['Code review', () => this.reviewCode()], screens: ['UI judge', () => this.judgeScreens()], safety: ['Safety check', () => this.checkSafety()], kit: ['Tool files', () => this.checkKit()], guides: ['Instructions', () => this.writeGuides()] };
    // A step can be switched off or on during the work, so the finished ones are remembered.
    f.done ??= f.step === 'done' ? [...LAST_STEPS] : LAST_STEPS.slice(0, LAST_STEPS.indexOf(f.step));
    const next = () => LAST_STEPS.find((x) => !f.done.includes(x) && stageOn(s.config, x)) ?? 'done';
    if (f.done.includes(f.step) || !steps[f.step] || !stageOn(s.config, f.step)) Object.assign(f, { step: next(), round: 1, tasks: null });
    while (steps[f.step]) {
      const [title, look] = steps[f.step];
      if (!f.tasks) { f.tasks = await look(); this.save(); }
      const label = `${title} ${f.round}`;
      if (f.tasks.length) {
        const testers = f.step === 'compare' ? ['integration', 'security', ...(s.plan.has_ui ? ['ui'] : [])] : ['guides', 'kit', 'screens'].includes(f.step) ? [] : ['integration'];
        await this.deliver(`${f.step}-${f.round}`, { label: `${title} ${f.round}`, title, tasks: f.tasks, testers, promised: f.tasks.map((t) => t.title) });
      }
      const again = f.tasks.length > 0 && f.round < ROUNDS[f.step];
      if (again) f.round += 1; else { f.done.push(f.step); Object.assign(f, { step: next(), round: 1 }); }
      f.tasks = null;
      this.save();
      saveCheckpoint(this.dir, s, label);
    }
    if (stageOn(s.config, 'safety')) this.lookForKeys();
    if (stageOn(s.config, 'code')) s.leftovers = findLeftovers(this.dir, git.files(this.dir));
    if (stageOn(s.config, 'kit')) s.kit = kitProblems(this.dir, git.files(this.dir), s.plan);
    if (stageOn(s.config, 'guides')) s.noGuides = missingGuides(this.dir);
    this.save();
  }

  toTasks(items, start) {
    return items.slice(0, MAX_TASKS).map((i) => ({ title: i.title, details: `${i.problem}\n\n${start} ${i.change}`, owner: i.owner, together: false }));
  }

  // Amara knows the other products from her research. She uses ours in a copy and says honestly where it is behind.
  async compare() {
    const s = this.state;
    let r;
    await this.photograph(`Comparison ${s.finish.round}`);
    const problem = await this.inCopies(['scout'], async (who, room) => {
      this.say(who, `Comparing the product with ${s.research?.products?.map((p) => p.name).join(', ') || 'other products of this kind'}`);
      r = await this.agent('analyst', `${this.brief()}\n\n# Research from the beginning\n${JSON.stringify(s.research)}\n\n# Areas\n${JSON.stringify(AREAS, null, 2)}\n\n# Start command\n${s.plan.run_command}\n\n# Gaps found before (check if they are closed)\n${JSON.stringify(s.comparison?.gaps ?? [])}${this.showPictures(room)}`,
        { dir: room, as: 'scout', group: 'review', doing: 'Comparing the product with professional ones' });
    });
    if (problem) throw problem;
    const must = r.gaps.filter((g) => g.weight === 'must');
    s.comparison = { at: new Date().toISOString(), round: s.finish.round, summary: r.summary, areas: r.areas, gaps: r.gaps };
    s.ideas.push(...r.gaps.filter((g) => g.weight === 'idea' && !s.ideas.some((i) => i.title === g.title)).slice(0, 5).map((g) => ({ title: g.title, why: `${g.problem} Seen in: ${g.seen_in}`, where: 'Comparison' })));
    this.say('scout', must.length ? `We are behind other products in ${must.length} important point(s): ${must.map((g) => g.title).join(', ')}` : 'Our product has everything important that the others have');
    if (must.length) this.talk('scout', 'commander', `Not at their level yet: ${must[0].title}`);
    return this.toTasks(must, 'Build this completely:');
  }

  // Another model than the one of the developers reads the code. Plain code looks for careless leftovers first.
  async reviewCode() {
    const s = this.state;
    const leftovers = findLeftovers(this.dir, git.files(this.dir));
    this.say('referee', `Reading the code${leftovers.length ? `. ${leftovers.length} suspicious place(s) were found before` : ''}`);
    const r = await this.agent('codereviewer', `${this.brief()}\n\n# Suspicious places, found by a program\n${leftovers.slice(0, 60).map((l) => `- ${l.file}:${l.line} (${l.kind}) ${l.text}`).join('\n') || 'none'}`, { as: 'referee', group: 'test', doing: 'Reviewing the code' });
    s.codeReview = { at: new Date().toISOString(), round: s.finish.round, summary: r.summary, findings: r.findings };
    const now = r.findings.filter((f) => f.weight === 'high');
    this.say('referee', `${r.findings.length} finding(s) in the code, ${now.length} must be repaired now`);
    if (now.length) this.talk('referee', now[0].owner, `Please clean this: ${now[0].title}`);
    return this.toTasks(now.map((f) => ({ ...f, title: `Clean up: ${f.title}`, problem: `${f.file}: ${f.problem}` })), 'Keep the behaviour exactly as it is.');
  }

  // One look at the real screens, next to a finished example. The questions are exact, every answer needs a picture, and
  // plain code counts. After two repairs the third look only decides.
  async judgeScreens() {
    const s = this.state, round = s.finish.round;
    if (!s.plan.has_ui) return [];
    await this.photograph(`UI judge ${round}`);
    const now = (s.pictures ?? []).filter((p) => p.where === s.photos?.where);
    if (!now.length) { s.looks = { at: new Date().toISOString(), round, checked: false, problem: s.photos?.problem || 'There are no pictures.', answers: [] }; this.say('look', `Nobody could judge the screens. ${s.looks.problem.split('\n')[0]}`); return []; }
    const examples = examplePictures(s.kitStyle ?? 'clear').map((f) => ({ from: f, name: `example-${path.basename(f.pathname)}` })), before = dislikes();
    let r;
    const problem = await this.inCopies(['look'], async (who, room) => {
      const list = this.showPictures(room);
      for (const e of examples) fs.copyFileSync(e.from, path.join(room, 'proofcrew-pictures', e.name));
      this.say(who, `UI judge, look ${round}: ${now.length} picture(s)`);
      r = await this.agent('judge', `# What the user asked for\n${s.idea}${list}\n\n# Pictures of a finished example, for the level of quality\n${examples.map((e) => `- proofcrew-pictures/${e.name}`).join('\n')}\n\n# Questions\n${Object.entries(JUDGE).map(([id, q]) => `- ${id}: ${q}`).join('\n')}${before.length ? `\n\n# This user did not like these things in earlier products. Look for them\n${before.map((d) => `- ${d}`).join('\n')}` : ''}${round > 1 ? `\n\n# Said in the last look. Check if it is gone\n${s.looks.answers.filter((a) => a.result === 'fail').map((a) => `- ${a.id}: ${a.problem} (${a.place})`).join('\n')}` : ''}`, { dir: room, as: who, doing: 'Judging the screens' });
    });
    if (problem) throw problem;
    const files = new Set(now.map((p) => p.file));
    // No picture, no answer. So nobody can pass or fail a screen that was never looked at.
    const answers = Object.keys(JUDGE).map((id) => { const a = r.answers.find((x) => x.id === id), seen = a && files.has(path.basename(a.picture)) && a.problem.trim(); return seen ? { ...a, question: JUDGE[id], picture: path.basename(a.picture) } : { id, question: JUDGE[id], result: 'unsure', serious: false, picture: '', place: '', problem: 'The judge showed no picture for this answer.', change: '' }; });
    const failed = answers.filter((a) => a.result === 'fail');
    // Many small mistakes together are as bad as one large one.
    const weak = r.better === 'example' && failed.length >= 4;
    s.looks = { at: new Date().toISOString(), version: git.head(this.dir), round, checked: true, problem: '', answers, better: r.better, why: r.why, worst: r.worst.slice(0, 3), bad: weak || failed.some((a) => a.serious) };
    this.say('look', `${answers.filter((a) => a.result === 'pass').length} of ${answers.length} questions passed. ${s.looks.bad ? 'These screens are not good enough yet' : 'The screens are good enough'}`);
    if (!s.looks.bad || round >= ROUNDS.screens) return [];
    const repair = weak ? failed : failed.filter((a) => a.serious);
    this.talk('look', 'frontend', repair[0].problem);
    return [{ title: 'Repair what the UI judge saw', owner: 'frontend', together: false, hard: false, details: `The judge looked at pictures of the real screens:\n${repair.map((a) => `- ${a.place}: ${a.problem} Change: ${a.change}`).join('\n')}\n\nChange only the screens. All functions stay as they are. Check the phone size too.` }];
  }

  // The code of now, and what earlier steps added and took away again.
  lookForKeys() {
    const s = this.state, added = git.addedLines(this.dir, s.base);
    s.secrets = findSecrets(this.dir, git.files(this.dir));
    s.oldSecrets = added ? keysInHistory(added, s.secrets) : [];
    s.historyUnread = !added;
  }

  // Keys in the code and packages with known holes. Facts, not opinions, so they can close the release.
  async checkSafety() {
    const s = this.state;
    this.say('clerk', 'Checking the code for keys and the packages for known security holes');
    this.lookForKeys();
    const { holes, problem, none } = await auditPackages(this.dir);
    s.audit = { at: new Date().toISOString(), holes, problem, none: none === true };
    this.say('clerk', `${s.secrets.length} key(s) in the code, ${holes.length} dangerous package(s)${problem ? `. ${problem}` : ''}`);
    return [
      ...(s.secrets.length ? [{ title: 'Take keys out of the code', owner: 'platform', together: false, details: `These places look like real keys or passwords:\n${s.secrets.slice(0, 20).map((x) => `- ${x.file}:${x.line} (${x.kind})`).join('\n')}\n\nRead them from the environment, check them at the start, and give an example file with empty values. If a place is only an example, make it clearly not real.` }] : []),
      ...(holes.length ? [{ title: 'Replace packages with security holes', owner: 'platform', together: false, details: `${holes.slice(0, 20).map((h) => `- ${h.name} (${h.severity}): ${h.title}. ${h.fix}`).join('\n')}\n\nUpdate or replace them and keep the lock file in step. All tests must still pass.` }] : []),
    ];
  }

  // Files for Prometheus, Grafana, Docker, CI and others. Plain code reads them; nothing is started here.
  async checkKit() {
    const problems = this.state.kit = kitProblems(this.dir, git.files(this.dir), this.state.plan);
    this.say('monitoring', problems.length ? `${problems.length} problem(s) in the files for other tools` : 'The files for other tools are complete');
    const of = (own) => problems.filter((x) => /grafana|prometheus|dashboard|alert|metric/i.test(x) === own);
    return [['monitoring', of(true)], ['delivery', of(false)]].filter(([, list]) => list.length).map(([owner, list]) => ({ title: 'Repair the files for other tools', owner, together: false, details: `A program found these problems:\n${list.map((x) => `- ${x}`).join('\n')}\n\nWrite real files that fit this product. Never invent a number that the code does not make: add it to the code, or remove it from the file.` }));
  }

  // The decisions with their reasons go into the product, for the next developer. A file by the user is never changed.
  writeDecisions() {
    if (!recordsOf(this.state).length) return;
    const file = path.join(this.dir, 'docs/DECISIONS.md'), stat = fs.lstatSync(file, { throwIfNoEntry: false }), folder = fs.lstatSync(path.dirname(file), { throwIfNoEntry: false });
    if ((stat && !stat.isFile()) || (folder && !folder.isDirectory()) || !mayWrite(stat ? fs.readFileSync(file, 'utf8') : null)) return;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, decisionFile(this.state, full));
    git.commit(this.dir, 'Decisions with their reasons');
  }

  async writeGuides() {
    const missing = missingGuides(this.dir);
    if (!missing.length && this.state.finish.round > 1) return [];
    this.writeDecisions();
    return [{ title: 'Write the instructions', owner: 'writer', together: false, details: `Write these files, or correct them so they match the finished product:\n${Object.entries(GUIDES).map(([f, g]) => `- ${f}: ${g.text}`).join('\n')}\n${missing.length ? `\nNot good enough yet:\n${missing.map((m) => `- ${m}`).join('\n')}\n` : ''}\nTry every command in a clean folder before you write it down. Plain words and short sentences. Do not promise anything that does not exist.` }];
  }

  // The exam is written from the user's words only, in an empty folder, before the work starts.
  // It is never part of a prompt for the team, so nobody can build only for the exam.
  async writeExam() {
    const s = this.state;
    this.say('evaluator', 'Writing the final exam from your goal. The team cannot see it');
    const room = fs.realpathSync(fs.mkdtempSync(ROOM));
    try {
      const r = await this.agent('examiner', `# What the user asked for\n${s.idea}`, { dir: room, as: 'evaluator', doing: 'Writing the secret final exam' });
      s.exam = r.items.slice(0, 14).map((i, n) => ({ id: `E${n + 1}`, ...i }));
      if (!s.exam.some((i) => i.must)) s.exam[0].must = true;
    } finally { fs.rmSync(room, { recursive: true, force: true }); }
    this.say('evaluator', `The exam is ready: ${s.exam.length} question(s), ${s.exam.filter((i) => i.must).length} of them must pass`);
  }

  // The Evaluator says what happened. This code counts the result, so a kind summary cannot change the grade.
  async takeExam() {
    const s = this.state;
    const version = git.head(this.dir);
    const items = [...s.exam, ...s.guidance.map((text, n) => ({ id: `R${n + 1}`, text, how: 'A rule the user gave during the work. Use "unsure" if it is not about the product.', must: true }))];
    const problem = await this.inCopies(['evaluator'], async (who, room) => {
      this.say(who, 'Final exam: using the finished product');
      const r = await this.agent(who, `# What the user asked for\n${s.idea}\n\n# Start command\n${s.plan.run_command}\n\n# Your exam\n${JSON.stringify(items, null, 2)}${this.showPictures(room)}`, { dir: room, doing: 'Grading the finished product with the secret exam' });
      const results = items.map((i) => {
        const a = r.results.find((x) => x.id === i.id);
        return { id: i.id, text: i.text, must: i.must, result: a?.evidence?.trim() ? a.result : 'unsure', evidence: a?.evidence?.trim() || 'The Evaluator gave no proof for this question.' };
      });
      s.grade = { at: new Date().toISOString(), version, results, weak: r.weak.slice(0, 3), summary: r.summary };
    });
    if (problem) throw problem;
    const { results } = s.grade;
    const n = (x) => results.filter((i) => i.result === x).length;
    this.say('evaluator', `Final exam: ${n('pass')} of ${results.length} passed, ${n('fail')} failed, ${n('unsure')} could not be checked`);
    const failed = results.filter((i) => i.must && i.result === 'fail');
    this.talk('evaluator', 'commander', failed.length ? `Not good enough yet: ${failed[0].text}` : 'The product passed my exam');
  }

  async workTickets() {
    const s = this.state;
    for (;;) {
      this.readChat();
      await this.chatting;
      const t = s.tickets.find((x) => x.status !== 'closed');
      if (!t) return;
      if (!t.task) {
        this.say('support', `Reading ticket ${t.id}`);
        const a = await this.agent('support', `${this.brief()}\n\n# Reported problem\n${t.text}`);
        Object.assign(t, { status: 'in work', cause: a.cause, task: { title: `Fix ${t.id}`, details: `${t.text}\n\nLikely cause: ${a.cause}\n\n${a.task}`, owner: a.owner } });
        this.talk('support', a.owner, `${t.id}: ${a.message}`);
        this.say('support', `${t.id}: ${a.message}`);
      }
      await this.deliver(t.id, { label: t.id, title: t.text.slice(0, 80), tasks: [t.task], testers: ['integration'], promised: [`This problem is gone: ${t.text}`] });
      t.status = 'closed';
      this.say('support', `${t.id} is closed`);
      saveCheckpoint(this.dir, s, `${t.id}: ${t.text.slice(0, 60)}`);
      this.alert(`${t.id} is closed.`);
    }
  }

  // Reads what the user sent from the office screen or the command line. A message is removed only after its result is
  // saved, and its name is remembered. So a crash can neither lose it nor use it two times.
  takeInbox() {
    const s = this.state, waiting = readMessages(this.dir), texts = [];
    if (!waiting.length) return '';
    for (const { name, item } of waiting) {
      if (s.handled.includes(name)) continue;
      s.handled = [...s.handled, name].slice(-100);
      const text = typeof item.text === 'string' ? item.text.trim().slice(0, 4000) : '';
      if (item.type === 'settings') this.change(item.values);
      else if (item.type === 'ticket' && text) this.addTicket(text);
      else if (item.type === 'message' && text) { texts.push(text); s.chat.push({ at: new Date().toISOString(), who: 'you', text }); }
      else log(this.dir, `A message without a use was removed: ${String(item.type).slice(0, 40)}`);
    }
    this.save();
    removeMessages(this.dir, waiting.map((m) => m.name));
    return texts.join('\n');
  }

  // New settings hold from the next step on.
  change(values) {
    let text;
    try { text = applySettings(this.state, checkSettings(values)); } catch (e) { log(this.dir, `Settings were not changed: ${e.message}`); return; }
    if (!text) return;
    if ('every' in values && this.noteTimer) this.planNotes();
    this.say('clerk', `You changed the settings. ${text}`);
  }

  planNotes() {
    clearInterval(this.noteTimer);
    this.noteTimer = setInterval(() => { if (this.state.status === 'running') this.alert(this.worklog()); }, this.state.config.every * 60_000);
  }

  // The chat with the user. It runs beside the work, so nobody waits for the user and the user can write at any time.
  readChat() {
    if (this.chatting) return;
    const text = this.takeInbox();
    if (!text) return;
    this.chatting = this.answer(text).catch((e) => log(this.dir, `Chat: ${e.message}`)).finally(() => { this.chatting = null; });
  }

  async answer(text) {
    const s = this.state;
    const add = (message) => { s.chat.push({ at: new Date().toISOString(), who: 'commander', text: message }); s.chat = s.chat.slice(-100); this.save(); };
    let r;
    try {
      const now = Object.entries(s.active).map(([who, what]) => `- ${full(who)}: ${what}`).join('\n') || '- Nobody';
      const open = s.bugs.filter((b) => b.status === 'open').map((b) => `- ${b.id} (${b.severity}) ${b.title}`).join('\n') || '- None';
      r = await this.agent('chair', `${this.brief()}\n\n# Working now\n${now}\n\n# Open bugs\n${open}\n\n# Chat so far\n${s.chat.slice(-12).map((m) => `${m.who === 'you' ? 'user' : full(m.who)}: ${m.text}`).join('\n')}\n\n# Answer this\n${text}`,
        { as: 'commander', share: 4, doing: 'Answering you in the chat' });
    } catch (e) { add(`I cannot answer now. ${e.message}`); return; }
    if (r.action === 'rule' && r.task.trim()) { s.guidance.push(r.task.trim()); this.say('commander', `New rule from the user: ${r.task}`); }
    if (r.action === 'ticket' && r.task.trim()) this.addTicket(r.task.trim());
    add(r.reply);
  }

  addTicket(text) {
    const s = this.state;
    s.tickets.push({ id: `TICKET-${s.tickets.length + 1}`, text, status: 'open' });
    this.say('support', `New ticket: ${text.slice(0, 100)}`);
  }

  // The release decision is made by plain rules, so nobody can talk a broken product into release.
  release() {
    const s = this.state;
    const serious = s.bugs.filter((b) => b.status === 'known issue' && ['critical', 'high'].includes(b.severity));
    const g = stageOn(s.config, 'exam') ? s.grade : null;
    const failed = g ? g.results.filter((r) => r.must && r.result === 'fail') : [];
    const unsure = g ? g.results.filter((r) => r.must && r.result === 'unsure').length : 0;
    const secrets = s.secrets ?? [], critical = (s.audit?.holes ?? []).filter((h) => h.severity === 'critical');
    const naked = unprovedDangers(s, closedRisks(this.dir)), points = traceOf(s).filter((l) => l.must), shown = points.filter((l) => ['proved', 'seen'].includes(l.state)).length;
    // Work that is plainly unfinished keeps the release closed. Smaller places are only reported.
    const half = (s.check?.findings ?? []).filter((f) => KINDS[f.kind]?.hard), judged = stageOn(s.config, 'screens') && s.plan.has_ui ? s.looks : null;
    s.ready = !half.length && !judged?.bad && !naked.length && !serious.length && !s.accepted.length && !failed.length && !secrets.length && !critical.length;
    const waiting = needStates(this.dir, s.plan.needs ?? []).filter((n) => !n.done);
    const notes = [g && `Final exam: ${g.results.filter((r) => r.result === 'pass').length} of ${g.results.length} passed.`,
      points.length && `${shown} of ${points.length} important points have a proof.`,
      judged?.checked && `UI judge: ${judged.answers.filter((a) => a.result === 'pass').length} of ${judged.answers.length} questions passed.`,
      judged && !judged.checked && 'Nobody judged the screens, because there are no pictures. Please look at them yourself.',
      s.check?.findings.length > half.length && `The code check still shows ${s.check.findings.length - half.length} small place(s).`,
      unsure && `Please check ${unsure} important point(s) yourself, see the report.`,
      s.comparison && `Compared with other products: ${s.comparison.gaps.filter((x) => x.weight === 'must').length} important gap(s) in the last look.`,
      s.leftovers?.length && `${s.leftovers.length} suspicious place(s) are left in the code.`,
      s.oldSecrets?.length && `${s.oldSecrets.length} key(s) are still in earlier steps of git, see the report before you push.`,
      s.kit?.length && `${s.kit.length} problem(s) are left in the files for other tools.`,
      waiting.length && `You still have to give: ${waiting.map((n) => n.name).join(', ')}. See: proofcrew access.`,
      s.noGuides?.length && `Instructions are missing: ${s.noGuides.map((x) => x.split(':')[0]).join(', ')}.`,
      g && g.version !== git.head(this.dir) && 'The product changed after the exam.'].filter(Boolean).map((x) => ` ${x}`).join('');
    // What the user switched off is said again here, so nobody believes that it was checked.
    const off = ['threats', 'attack', 'panel', 'screens', 'code', 'safety', 'exam'].filter((x) => !stageOn(s.config, x) && (x !== 'screens' || s.plan.has_ui)).map((x) => STAGES[x].name);
    if (s.ready) return `${stageOn(s.config, 'attack') ? 'Every phase is built and tested.' : 'Every phase is built, and the tests of the project pass.'} The product is ready for your review.${notes}${off.length ? ` Not done, as you chose: ${off.join(', ')}.` : ''}`;
    return `Every phase is built, but the product is NOT ready for release: ${[...serious.map((b) => `${b.id} ${b.title}`), ...s.accepted.map((c) => `ignored check "${c}"`), ...failed.map((f) => `exam ${f.id} ${f.text}`), ...naked.map((x) => `${x.id} is a critical danger without a test`), ...secrets.slice(0, 5).map((x) => `${x.kind} in ${x.file}`), ...critical.map((h) => `package ${h.name} has a critical security hole`), ...(judged?.bad ? judged.answers.filter((a) => a.result === 'fail').slice(0, 3).map((a) => `screen: ${a.problem}`) : []), ...half.slice(0, 5).map((f) => `${f.kind} in ${f.file}:${f.line}`)].join(', ')}.${notes}`;
  }

  alert(text) {
    const news = `${this.state.plan?.name ?? 'New project'}: ${text}`.slice(0, 400);
    if (this.state.config.notify !== false) notify(news.slice(0, 200));
    this.tell(news);
  }

  // The Clerk is plain code: exact numbers, no cost, and it cannot make the work sound better than it is.
  worklog() {
    const s = this.state;
    const last = s.lastNote ?? { at: s.started, bugs: 0, fixed: 0, spent: 0, calls: 0 };
    const fixed = s.bugs.filter((b) => b.status === 'fixed').length;
    const open = s.bugs.filter((b) => b.status === 'open');
    const lines = s.journal.filter((j) => j.at > last.at).map((j) => `- ${full(j.who)}: ${j.text}`);
    const note = { at: new Date().toISOString(), bugs: s.bugs.length, fixed, spent: s.spent, calls: s.calls };
    const summary = `Phase ${Math.min(s.phase + 1, s.plan.phases.length)} of ${s.plan.phases.length}. ${s.bugs.length - last.bugs} new bug(s), ${fixed} fixed in total, ${open.length} open. $${(s.spent - last.spent).toFixed(2)} used since the last note.`;
    s.lastNote = note;
    s.notes = [...s.notes, { at: note.at, summary }].slice(-50);
    fs.appendFileSync(paths(this.dir).worklog, `\n## ${new Date().toLocaleString()}\n\n${summary}\n\n${lines.join('\n') || '- No new events'}\n${open.length ? `\nOpen now:\n${open.map((b) => `- ${b.id} (${b.severity}): ${b.title}`).join('\n')}\n` : ''}`);
    this.save();
    return summary;
  }

  async run() {
    const release = takeLock(this.dir);
    const s = this.state;
    this.awake = keepAwake();
    s.runAt = Date.now();
    try {
      stopLeftovers(this.dir);
      fs.rmSync(paths(this.dir).stop, { force: true });
      if (!s.plan || s.change) {
        Object.assign(s, { status: 'planning', reason: '', code: null, active: {}, deadline: Date.now() + s.config.hours * 3600_000 });
        this.save();
        const { change } = s;
        await this.makePlan(change);
        s.change = null;
        if (s.config.ask) { s.status = 'planned'; s.reason = 'The plan is ready and waits for your yes'; return s.status; }
      }
      this.planNotes();
      git.prepareRepo(this.dir);
      git.openBranch(this.dir);
      s.base ??= git.head(this.dir);
      this.events.info('run.started', { phase: s.phase + 1, budget: s.config.budget, hours: s.config.hours, sandbox: s.config.sandbox });
      Object.assign(s, { status: 'running', reason: '', code: null, active: {}, huddle: null, together: [], started: s.started ?? new Date().toISOString(), deadline: Date.now() + s.config.hours * 3600_000 });
      this.say('clerk', 'The office is open');
      this.chatTimer = setInterval(() => this.readChat(), 1000);
      await this.build();
      s.status = 'done';
      this.lookForProof();
      this.lookAtCode();
      s.reason = this.release();
      for (const rule of learn(`${this.dir} ${s.base}`, s.firstTry.flatMap((t) => t.kinds))) this.say('clerk', `New rule for the next projects, because this mistake came back three times: ${rule}`);
    } catch (e) {
      s.status = e instanceof Halt ? e.status : 'paused';
      s.code = e.code && /^PC\d+$/.test(e.code) ? e.code : 'PC500';
      s.reason = e.message;
      if (!(e instanceof Halt)) { log(this.dir, e.stack); this.events.error('run.failed', { message: e.message }); }
    } finally {
      clearInterval(this.noteTimer);
      clearInterval(this.chatTimer);
      await this.chatting;
      Object.assign(s, { active: {}, huddle: null, together: [] });
      this.say('clerk', `${s.status}: ${s.reason}`);
      this.events.write(s.status === 'done' ? 'info' : 'warn', 'run.finished', { status: s.status, code: s.code, phase: s.phase, jobs: s.calls, usd: s.spent });
      s.worked = workedMs(s);
      s.runAt = null;
      if (s.plan) { this.worklog(); writeReport(this.dir, s); }
      this.save();
      this.awake();
      fs.rmSync(path.join(this.dir, CHECK_FILE), { recursive: true, force: true });
      fs.rmSync(paths(this.dir).stop, { force: true });
      fs.rmSync(paths(this.dir).children, { force: true });
      release();
      if (s.status !== 'stopped') this.alert(s.status === 'planned' ? s.reason : `${s.status}. ${s.reason}`);
    }
    return s.status;
  }

  async makePlan(change) {
    const r = this, { state } = this, extras = state.config.simple && state.config.extras !== false, size = !state.config.simple ? 'product' : `${levelOf(state.config) === 'basic' || (extras && !stageOn(state.config, 'design')) ? 'basic' : 'simple'}${extras ? 'plus' : ''}`;
    if (!stageOn(state.config, 'research')) state.research ??= { skipped: true, products: [], expected: [] };
    else if (!state.research || state.research.skipped) {
      r.say('scout', 'Researching the options');
      state.research = await r.agent('scout', `# Idea\n${state.idea}\n\n# Level\n${LEVEL[size].scout}`);
      state.research.expected = (state.research.expected ?? []).slice(0, 30).map((e, n) => ({ id: `F${n + 1}`, ...e }));
    }
    const known = `# Idea\n${state.idea}\n\n# Research\n${state.research.skipped ? 'Not done' : JSON.stringify(state.research)}${change ? `\n\n# The user wants this change\n${change}` : ''}`;
    if (!stageOn(state.config, 'product')) state.brief = null;
    else if (!state.brief || change) {
      r.say('product', 'Writing what "finished" means');
      const b = await r.agent('brief', `${known}${change ? `\n\n# Your last list\n${JSON.stringify(state.brief)}` : ''}`, { as: 'product', doing: 'Writing what "finished" means' });
      state.brief = { ...b, requirements: b.requirements.slice(0, 30).map((x, n) => ({ id: `REQ-${n + 1}`, ...x })) };
      r.talk('product', 'commander', `${state.brief.requirements.filter((x) => x.must).length} things must work before we may say "finished"`);
    }
    if (!stageOn(state.config, 'architecture')) state.architecture = null;
    else if (!state.architecture || change) {
      r.say('architect', 'Deciding the structure of the system');
      state.architecture = await r.agent('architect', `${known}\n\n# Finished means\n${JSON.stringify(state.brief?.requirements ?? state.research.expected ?? [])}${change ? `\n\n# Your last decisions\n${JSON.stringify(state.architecture)}` : ''}${state.config.tools?.length ? `\n\n# Tools that the user already works with\n${state.config.tools.join(', ')}` : ''}`, { doing: 'Deciding the structure of the system' });
      state.risks = (state.architecture.risks ?? []).slice(0, 8).map((x) => ({ ...x, who: 'architect' }));
    }
    if (!stageOn(state.config, 'threats')) Object.assign(state, { threats: null, privacy: null });
    else if (!state.threats || change) await this.planSafety();
    r.say('commander', 'Writing the plan');
    const points = asked(state.config);
    const old = change ? `\n\n# Earlier plan\n${JSON.stringify(state.plan)}\n\n# The user wants this change\n${change}` : '';
    const ask = `# Idea\n${state.idea}\n\n# Level\n${LEVEL[size].commander}\n\n# Research\n${state.research.skipped ? 'Not done, to save cost. Choose well-known and simple technology yourself.' : JSON.stringify(state.research)}${state.brief ? `\n\n# Finished means, by Sofia (Product manager)\n${JSON.stringify(state.brief)}` : ''}${state.architecture ? `\n\n# Architecture, by Anton (Architect)\n${JSON.stringify({ structure: state.architecture.structure, decisions: state.architecture.decisions, blueprint: state.architecture.blueprint })}` : ''}${state.threats?.length ? `\n\n# Dangers, by Yara (Security engineer)\n${JSON.stringify(state.threats)}` : ''}${state.privacy?.length ? `\n\n# Rules for personal data, by Paul (Privacy)\n${JSON.stringify(state.privacy)}` : ''}${points.length ? `\n\n# Capabilities\n${capabilityList(points)}` : ''}${state.config.tools?.length ? `\n\n# Tools that the user already works with\n${state.config.tools.join(', ')}` : ''}${change && state.plan?.needs?.length ? `\n\n# Answers of the user\n${needsForCrew(this.dir, state.plan.needs)}` : ''}${old}`;
    const all = wishes(state), expected = state.brief?.requirements ?? state.research.expected ?? [];
    const few = { basicplus: 3, simpleplus: 8 }[size] ?? 0;
    const lacks = (p) => [...((p.features?.length ?? 0) < few ? [`"features" has ${p.features?.length ?? 0} extra feature(s), and this level needs at least ${few}`] : []), ...(state.config.simple ? [] : [...planProblems(p, expected), ...capabilityProblems(p, points)]), ...uncovered(p, all).map((w) => `No task has ${w.id} in "covers": ${w.text}`)];
    // The architecture is decided, so the planner cannot change it by leaving something out.
    const join = (p) => { const ids = new Set(all.map((w) => w.id)); for (const f of p.phases) for (const t of f.tasks) t.covers = [...new Set(t.covers ?? [])].filter((x) => ids.has(x)); return state.architecture ? { ...p, blueprint: state.architecture.blueprint, choices: [...state.architecture.decisions.map((d) => ({ ...d, who: 'architect' })), ...p.choices] } : p; };
    let plan = join(await r.agent('commander', ask));
    // Plain code compares the plan with the research. A feature that everybody expects cannot be forgotten silently.
    for (let n = 0; n < 2; n++) {
      const missing = lacks(plan);
      if (!missing.length) break;
      r.say('clerk', `The plan is not complete: ${missing.length} point(s) are missing. Marcus corrects it`);
      plan = join(await r.agent('commander', `${ask}\n\n# Your last plan\n${JSON.stringify(plan)}\n\n# It is not complete\n${missing.map((m) => `- ${m}`).join('\n')}\n\nGive the complete corrected plan.`));
    }
    r.coverTheRest(plan);
    const open = lacks(plan);
    plan.needs = cleanNeeds(plan.needs);
    if (extras) plan.features = (plan.features ?? []).slice(0, 14).map((f, n) => ({ id: `X${n + 1}`, name: f.name, phase: Math.min(plan.phases.length, Math.max(1, f.phase)), extra: true }));
    // Unknown ids and points that nobody asked for are left out, so the office shows only what is real.
    plan.capabilities = (plan.capabilities ?? []).filter((x) => points.includes(x.id));
    if (open.length) r.say('clerk', `Still open in the plan, the comparison at the end looks at it again: ${open.join('; ')}`.slice(0, 600));
    let design = null;
    if (plan.has_ui && stageOn(state.config, 'design')) {
      r.say('designer', 'Designing the screens');
      design = await r.agent('designer', `# Idea\n${state.idea}\n\n# Plan\n${JSON.stringify(plan)}${state.config.designKit !== false && !hasOwnLook(git.files(this.dir)) ? `\n\n# Design kit\nThe product uses the kit "${STYLES[plan.style]?.name ?? 'Clear'}" (${STYLES[plan.style]?.text ?? STYLES.clear.text}). It has: page with bar and navigation, panels, buttons, forms with errors, tables, lists, tags, numbers, bars, empty states, messages, a short message with undo, dialogs.` : ''}${change ? `\n\n# Earlier design\n${JSON.stringify(state.design)}\n\n# Change\n${change}` : ''}`);
    }
    Object.assign(state, { plan, design, proofs: null, ...(state.status === 'planning' ? {} : { status: 'planned' }) });
    if (change) state.idea += `\nChange: ${change}`;
    r.say('commander', 'The plan is ready');
    const wanted = needStates(this.dir, plan.needs).filter((n) => !n.done);
    if (wanted.length) this.alert(`The crew needs ${wanted.length} thing(s) from you: ${wanted.map((n) => n.name).join(', ')}. It works with stand-ins until then.`);
  }
}

export function newState(idea, config) {
  return { version: 2, idea, config, status: 'planning', reason: '', now: '', spent: 0, calls: 0, phase: 0, job: null, fixes: 0,
    bugs: [], accepted: [], exam: null, grade: null, tickets: [], meetings: [], guidance: [], reviews: [], ideas: [], journal: [], notes: [], active: {}, plan: null, design: null };
}

// In the terminal, a problem while planning is an error of the command.
export async function makePlan(dir, state, change) {
  try { await new Runner(dir, state).makePlan(change); } catch (e) { throw e instanceof Halt ? fail(e.code, e.message, e) : e; }
}

// Only the time in which the crew worked, without the hours between two runs.
const workedMs = (s) => (s.worked ?? 0) + (s.runAt ? Math.max(0, Date.now() - s.runAt) : 0);
const duration = (ms) => { const m = Math.round(ms / 60_000); return m < 1 ? 'less than 1 minute' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };

export function writeReport(dir, s) {
  s.reviews ??= [];
  s.ideas ??= [];
  s.firstTry ??= [];
  s.config.simple ??= false;
  const by = (status) => s.bugs.filter((b) => b.status === status);
  const rows = (items) => items.map((b) => `- **${b.id}** (${b.severity}, ${b.where}, found by ${full(b.found_by)}): ${b.title}`).join('\n') || '- None';
  const lab = inTeam('testers').map((t) => [t, s.bugs.filter((b) => b.found_by === t).length]).filter(([, n]) => n);
  fs.writeFileSync(paths(dir).report, `# ${s.plan.name}

**Status:** ${s.status}. ${s.reason}${s.code ? ` (${s.code}, see: proofcrew explain ${s.code})` : ''}

- Phases finished: ${s.phase} of ${s.plan.phases.length}
- Working time: ${duration(workedMs(s))}
- Agent runs: ${s.calls}
- Cost: about $${s.spent.toFixed(2)} (limit $${s.config.budget}). ${moneyOf(s.config, crewOf(s.config)).text}
- Work by model: ${Object.entries(s.models ?? {}).map(([ai, m]) => `${aiName(ai)}: ${m.jobs} job(s), ${m.failed} failed, ${m.bugs} proved bug(s), $${m.cost.toFixed(2)}`).join('; ') || 'none'}
- Bugs by tester: ${lab.map(([t, n]) => `${full(t)} ${n}`).join(', ') || 'none'}
- Meetings: ${s.meetings.length}. Tickets: ${s.tickets.length}
- Code: branch \`${git.BRANCH}\`
- Start the app: \`${s.plan.run_command}\`. To try it in a safe copy: \`proofcrew preview\`
- Go back to an earlier point: \`proofcrew checkpoints\`

## Final exam by Edith (Evaluator)
${s.grade ? `She wrote it from your goal before the work began, and the team never saw it. She is AI too, so try the product yourself.\n\n${s.grade.summary}\n\n${s.grade.results.map((r) => `- **${r.result.toUpperCase()}**${r.must ? ' (must)' : ''} ${r.text} ${r.evidence}`).join('\n')}${s.grade.weak.map((w) => `\n- Weak point: ${w}`).join('')}` : !stageOn(s.config, 'exam') ? '- Switched off' : '- Not taken yet'}

## UI judge
${!stageOn(s.config, 'screens') ? '- Switched off' : !s.plan.has_ui ? '- This product has no screens' : !s.looks ? '- Not done yet' : !s.looks.checked ? `- **Not checked.** ${s.looks.problem.split('\n')[0]} Look at the screens yourself` : `Henrik (Look) is AI. He saw only pictures, so look at the screens yourself too.\n\n${s.looks.answers.map((a) => `- **${a.result.toUpperCase()}**${a.result === 'fail' && a.serious ? ' (serious)' : ''} ${a.question} ${a.problem}${a.place ? ` (${a.place})` : ''}`).join('\n')}\n- Next to the example of the design kit: ${{ ours: 'better', equal: 'equal', example: 'weaker' }[s.looks.better]}. ${s.looks.why}\n- The weakest things: ${s.looks.worst.join('; ')}`}

## Features added for you
${(s.plan.features ?? []).filter((f) => f.extra).map((f) => `- ${f.name} (phase ${f.phase})`).join('\n') || '- None'}

## Code check
A program looked for dead buttons, own colors, unfinished work, repeated code and unused files.
- Good on the first try: ${s.firstTry.filter((t) => !t.kinds.length).length} of ${s.firstTry.length} phase(s)
${(s.check?.findings ?? []).slice(0, 20).map((f) => `- Still there: ${f.kind} in ${f.file}:${f.line}`).join('\n') || '- Nothing is left'}${(s.check?.kept ?? []).map((f) => `\n- Kept by a developer with a reason: ${f.kind} in ${f.file}:${f.line}`).join('')}

## From wish to proof
${traceOf(s).map((l) => `- **${l.id}**${l.must ? ' (must)' : ''} ${l.text}. ${{ proved: `Proved by ${l.tests.slice(0, 3).join(', ')}`, seen: 'Seen by the User lab', unproved: '**No proof**', open: `Planned for phase ${l.phase}`, left: 'Not in the plan' }[l.state]}`).join('\n') || '- No numbered list at this level'}
${wishes(s).length ? '\nA program looks for the number in the names of the tests, and the tests pass. It cannot see if a test is a good one.\n' : ''}${s.brief?.out?.length ? `\nRefused by the Product manager:\n${s.brief.out.map((x) => `- ${x.wish}: ${x.reason}`).join('\n')}\n` : ''}
## What each department finished
${exitsOf(s, stagesOf(s.config)).map((e) => `- **${TEAMS[e.team]}:** ${{ pass: 'complete', fail: '**not complete**', wait: 'not finished yet', note: 'switched off' }[e.result]}${e.result === 'note' ? `. Not checked: ${e.name[0].toLowerCase()}${e.name.slice(1)}` : `. ${e.name}${e.result === 'wait' ? '' : ` (${e.proof})`}`}`).join('\n')}

## Risks
${risksOf(s, closedRisks(dir)).map((r) => `- ${r.closed ? 'Closed by you' : `**Open, ${r.harm}**`}: ${r.text}. ${r.closed ? `Your reason: ${r.closed}` : r.plan}`).join('\n') || (stageOn(s.config, 'threats') ? '- None are known' : '- Not checked, because the security plan is switched off')}

## How to use your product
${!stageOn(s.config, 'guides') ? `- Start it: \`${s.plan.run_command}\`` : Object.entries(GUIDES).map(([f, x]) => `- \`${f}\`${s.noGuides?.some((m) => m.startsWith(f)) ? ' **is missing**' : ''}: ${x.text}`).join('\n')}

## Compared with professional products
${!stageOn(s.config, 'compare') ? '- Switched off' : s.comparison ? `Compared with: ${s.research?.products?.map((x) => `${x.name} (${x.source})`).join(', ') || 'what is usual'}. This is the opinion of an AI.\n\n${s.comparison.summary}\n\n${s.comparison.areas.map((a) => `- **${a.area}**: ${a.level}. ${a.reason}`).join('\n')}\n\nImportant gaps in the last look:\n${s.comparison.gaps.filter((x) => x.weight === 'must').map((x) => `- ${x.title}: ${x.problem}`).join('\n') || '- None'}\n\nThe last look was before the last improvements were built.` : '- Not done yet'}

## Code review
${!stageOn(s.config, 'code') ? '- Switched off' : s.codeReview ? `${s.codeReview.summary}\n\n${s.codeReview.findings.map((x) => `- (${x.weight}) ${x.title}, ${x.file}`).join('\n') || '- Nothing found'}\n${(s.leftovers ?? []).slice(0, 20).map((l) => `- Still there: ${l.kind} in ${l.file}:${l.line}`).join('\n')}` : '- Not done yet'}

## Safety check
${!stageOn(s.config, 'safety') ? '- Switched off' : s.audit ? `- Keys in the code: ${(s.secrets ?? []).map((x) => `${x.kind} in ${x.file}:${x.line}`).join(', ') || 'none found'}${(s.oldSecrets ?? []).map((x) => `\n- **Still in the git history:** ${x.kind} in ${x.file}, step ${x.step}. Make a new key at its service. To push without the old steps, use \`git merge --squash ${git.BRANCH}\` on your own branch`).join('')}${s.historyUnread ? '\n- The earlier steps of git could not be searched for keys' : ''}\n- Packages: ${s.audit.none ? 'the product uses none' : s.audit.problem || s.audit.holes.map((h) => `${h.name} has a serious hole (${h.severity})`).join(', ') || 'no serious holes are known'}` : '- Not done yet'}

## What the product needs from you
${needStates(dir, s.plan.needs ?? []).map((n) => `- ${n.done ? 'Given' : '**Still open**'}: ${n.name}${n.env ? ` (\`${n.env}\`)` : ''}. ${n.done ? '' : `Where: ${n.where} Until then: ${n.until}`}`).join('\n') || '- Nothing'}
${s.plan.needs?.some((n) => n.kind === 'secret') ? '\nThe product was tested only with stand-ins, never with your real accounts. Give the access with `proofcrew access`, then try it with `proofcrew live`.\n' : ''}
## Parts of a professional system
${(s.plan.capabilities ?? []).map((x) => `- ${x.build ? `**${CAPABILITIES[x.id].name}** (phase ${x.phase})` : `Left out: ${CAPABILITIES[x.id].name}`}: ${x.how}`).join('\n') || '- Not planned at this level'}
${s.kit?.length ? `\nProblems left in the files for other tools:\n${s.kit.map((x) => `- ${x}`).join('\n')}\n` : ''}
## Bugs proved and fixed
${rows(by('fixed'))}

## Open bugs
${rows(by('open'))}

## Known issues (not fixed)
${rows(by('known issue'))}
${s.accepted.map((c) => `- Ignored check: \`${c}\``).join('\n')}

## Rejected by the Referee
${rows(by('rejected'))}

## User lab
These reviewers are AI, not real people. Show the product to a few real users too.
${s.reviews.map((r) => `- **${full(r.who)}** (${r.where}, looked at ${r.saw}): ${r.finished ? 'finished' : 'could not finish'} the main job. ${r.summary}`).join('\n') || '- No review yet'}

## Ideas that need your decision
${s.ideas.map((i) => `- ${i.title}: ${i.why}`).join('\n') || '- None'}

## Decisions, with their reasons
${recordsOf(s).filter((r) => r.who !== 'you').map((r) => `- **${r.topic}:** ${r.chosen}. ${r.why}${r.instead ? `. Not chosen: ${r.instead}` : ''} (${full(r.who)})`).join('\n') || '- None'}

## Your rules from the chat
${s.guidance.map((g) => `- ${g}`).join('\n') || '- None'}

## What was not done
${Object.entries(STAGES).filter(([k]) => !stageOn(s.config, k)).map(([, x]) => `- ${x.name}, as you chose. ${x.without}.\n`).join('')}- Nothing was pushed, published or deployed. You decide that.
- Tools such as Prometheus, Grafana and Docker were not started here. Their files were only read by a program.
- Passing tests lower the risk of bugs. They do not prove that there are none. Read the code before real users depend on it.
`);
}
