// @ts-check
// The guided setup. It asks one question at a time, shows every command before it runs, and can be started again at any
// time: a step that is already done is skipped. It knows nothing about the terminal, so it can be tested.

/** @typedef {{ tool: string, name: string, cost: string, model: string, program: string, install: string[], signIn: string[] }} Choice */

/** The first one is what most people should take. @type {readonly Choice[]} */
export const CHOICES = Object.freeze([
  { tool: 'openrouter', name: 'Free online models', cost: 'costs nothing, 50 requests a day. Your code is sent to other companies', model: '', program: 'claude', install: ['npm', 'install', '-g', '@anthropic-ai/claude-code'], signIn: [] },
  { tool: 'claude', name: 'Claude Code', cost: 'uses your Claude plan', model: '', program: 'claude', install: ['npm', 'install', '-g', '@anthropic-ai/claude-code'], signIn: ['claude'] },
  { tool: 'codex', name: 'OpenAI Codex', cost: 'uses your ChatGPT plan', model: '', program: 'codex', install: ['npm', 'install', '-g', '@openai/codex'], signIn: ['codex', 'login', '--device-auth'] },
  { tool: 'ollama', name: 'Ollama', cost: 'costs nothing and is private, but needs 24 GB of memory', model: 'qwen3.8:27b', program: 'claude', install: ['npm', 'install', '-g', '@anthropic-ai/claude-code'], signIn: [] },
]);

/**
 * @typedef {object} Computer Everything the setup needs from the outside.
 * @property {(text: string) => void} say
 * @property {(question: string) => Promise<string>} ask
 * @property {(command: string[]) => Promise<boolean>} run Runs a command in the terminal of the user. True when it worked.
 * @property {(program: string) => boolean} has
 * @property {() => string | null} roomProblem Why the locked room does not work, or null.
 * @property {boolean} throwaway This is a container or a cloud computer, not the computer of a person.
 * @property {boolean} canApt
 * @property {boolean} isRoot
 * @property {() => boolean} npmNeedsAdmin The global folder of npm belongs to the system, so npm needs sudo.
 * @property {() => boolean} roomIsOff
 * @property {(off: boolean) => void} setRoomOff
 * @property {() => Promise<boolean>} keyWorks
 * @property {() => Promise<void>} askKey Throws when the key is wrong.
 * @property {(tool: string, model: string) => void} saveCrew
 * @property {(tool: string, model: string) => Promise<string>} aiProblem
 * @property {() => Promise<boolean>} tryModels
 * @property {() => Promise<void>} openOffice
 */

/** Enter means yes, but not when the answer makes the computer less safe. @param {Computer} c @param {string} question @param {boolean} [typed] */
async function yes(c, question, typed = false) {
  for (;;) {
    const a = (await c.ask(`${question} (yes or no) `)).trim().toLowerCase();
    if ((a === '' && !typed) || (a === 'y' && !typed) || a === 'yes') return true;
    if (a === 'n' || a === 'no') return false;
    c.say(typed ? 'Please write the whole word yes, or no.' : 'Please write yes or no.');
  }
}

/** Shows a command and runs it only after a yes. @param {Computer} c @param {string} why @param {string[]} command */
async function offer(c, why, command) {
  if (command[0] === 'npm' && !c.isRoot && c.npmNeedsAdmin()) command = ['sudo', ...command];
  c.say(`${why}\n\n  ${command.join(' ')}\n`);
  if (!(await yes(c, 'Run this now?'))) return false;
  const good = await c.run(command);
  if (!good) c.say('The command did not work. Its own words are above.');
  return good;
}

/** @param {Computer} c */
async function prepareRoom(c) {
  c.say('\nStep 1 of 4: the computer');
  if (!c.has('git')) { c.say('Git is missing. Install it, then run "proofcrew setup" again.'); return false; }
  const missing = ['bwrap', 'socat'].filter((p) => !c.has(p));
  if (missing.length && c.canApt) {
    const sudo = c.isRoot ? [] : ['sudo'];
    c.say('The locked room for the agents needs two small programs.');
    if (await yes(c, `Install them now with "${[...sudo, 'apt-get', 'install', 'bubblewrap', 'socat'].join(' ')}"?`)) {
      // An old package list is the usual reason for a failure, so it is renewed first.
      if (await c.run([...sudo, 'apt-get', 'update'])) await c.run([...sudo, 'apt-get', 'install', '-y', 'bubblewrap', 'socat']);
    }
  }
  const problem = c.roomProblem();
  if (!problem) { c.setRoomOff(false); c.say('Good: agents work in a locked room.'); return true; }
  c.say(`The locked room does not work here. ${problem}`);
  if (!c.throwaway) { c.say('Without it, an agent could change every file on your computer, so ProofCrew stops here. Repair this, then run "proofcrew setup" again.'); return false; }
  if (c.roomIsOff()) { c.say('You already agreed to work without it on this cloud computer.'); return true; }
  c.say('This is a cloud computer or a container, not your own computer. Without the room, agents can change everything in it, and they can read your AI key.\nThat is acceptable only when nothing else is in it, and when the key has a credit limit.');
  if (!(await yes(c, 'Work without the locked room on this computer?', true))) return false;
  c.setRoomOff(true);
  return true;
}

/** @param {Computer} c @returns {Promise<Choice>} */
async function chooseAi(c) {
  c.say('\nStep 2 of 4: the AI\n');
  CHOICES.forEach((x, i) => c.say(`  ${i + 1}. ${x.name}: ${x.cost}`));
  c.say('\nEvery other model or agent tool works too. Stop with Ctrl+C and run: proofcrew connect');
  for (;;) {
    const a = (await c.ask('Write a number. Enter takes 1: ')).trim() || '1';
    const choice = /^\d$/.test(a) ? CHOICES[Number(a) - 1] : undefined;
    if (choice) return choice;
    c.say(`Please write a number from 1 to ${CHOICES.length}.`);
  }
}

/** @param {Computer} c @param {Choice} choice */
async function connect(c, choice) {
  c.say(`\nStep 3 of 4: connect ${choice.name}`);
  if (!c.has(choice.program)) {
    const why = choice.tool === 'openrouter' || choice.tool === 'ollama' ? 'Claude Code reads and writes the files for these models. You need no Claude account for it.' : `${choice.name} is not on this computer.`;
    if (!(await offer(c, why, choice.install)) || !c.has(choice.program)) { c.say('Without this program it cannot go on. Install it, then run "proofcrew setup" again.'); return false; }
  }
  if (choice.tool === 'openrouter' && !(await c.keyWorks())) {
    c.say('Make a key at https://openrouter.ai/keys. Use it only for ProofCrew and give it a credit limit, for example $1.');
    for (let n = 1; ; n += 1) {
      try { await c.askKey(); break; } catch (e) {
        c.say(e instanceof Error ? e.message : String(e));
        if (n >= 3) { c.say('Run "proofcrew setup" again when you have a working key.'); return false; }
      }
    }
  }
  if (choice.signIn.length) {
    c.say('Sign in one time with your account.' + (choice.tool === 'claude' ? ' When it is ready for work, leave it with /exit.' : ''));
    if (await yes(c, `Open "${choice.signIn.join(' ')}" now? Write no when you are already signed in.`)) await c.run(choice.signIn);
  }
  const problem = await c.aiProblem(choice.tool, choice.model);
  if (problem) { c.say(problem); return false; }
  c.saveCrew(choice.tool, choice.model);
  c.say('Good: new projects use this AI.');
  return true;
}

/** Returns true when a project can begin. @param {Computer} c */
export async function runSetup(c) {
  c.say('Welcome to ProofCrew. This takes about 5 minutes. You can stop with Ctrl+C and start again at any time.');
  if (!(await prepareRoom(c))) return false;
  if (!(await connect(c, await chooseAi(c)))) return false;
  c.say('\nStep 4 of 4: a small test');
  c.say('The AI gets a tiny job, and plain code checks the result.');
  if (!(await c.tryModels())) { c.say('Choose another AI with "proofcrew setup", or try again later. Do not start a project before this test passes.'); return false; }
  c.say('\nEverything is ready.');
  if (await yes(c, 'Open the office now?')) await c.openOffice();
  else c.say('Open it later with: proofcrew office');
  return true;
}
