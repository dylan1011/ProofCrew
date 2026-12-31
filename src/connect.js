// @ts-check
// The command "proofcrew connect": adds any model service or any agent tool. It asks only for what is missing.
// It knows nothing about the terminal, so it can be tested.
import { AGENT_TOOLS, SERVICES } from './catalog.js';
import { checkConnection, checkId, connections, keyFileOf, modelNameProblem, parseCommand, placeOf, readKeyOf, removeConnection, saveConnection, saveKeyOf, shortcut } from './connections.js';
import { fail } from './errors.js';
import fs from 'node:fs';

/** @typedef {import('./connections.js').ModelConnection} ModelConnection */
/**
 * @typedef {object} Desk Everything it needs from the outside.
 * @property {(text: string) => void} say
 * @property {((question: string) => Promise<string>) | null} ask Null when nobody can answer, for example in a script.
 * @property {(name: string) => Promise<string>} askKey Hidden while typing.
 * @property {(program: string) => boolean} has
 * @property {(c: ModelConnection, key: string) => Promise<string[] | null>} listModels
 * @property {(id: string) => void} useForAll Makes it the AI of every group in new projects.
 */
/** @typedef {{ url?: string, model?: string, format?: string, context?: string, price?: string, 'key-header'?: string, 'no-key'?: boolean, command?: string, stdin?: boolean, folder?: string[], 'pass-env'?: string[], title?: string, remove?: boolean }} Flags */

/** @param {string} why @returns {never} */
const bad = (why) => { throw fail('PC108', why); };

/** What is connected, and what can be connected with only a name. @param {(program: string) => boolean} has */
export function overview(has) {
  const mine = Object.entries(connections());
  const row = (/** @type {string} */ id, /** @type {string} */ text) => `  ${id.padEnd(13)} ${text}`;
  const free = (/** @type {string} */ id) => !mine.some(([x]) => x === id);
  return [
    mine.length ? 'Connected by you:' : 'Nothing is connected by you yet.',
    ...mine.map(([id, c]) => row(id, c.kind === 'model' ? `${c.name}, ${c.model || 'no fixed model'} at ${placeOf(c)}${c.needsKey && !fs.existsSync(keyFileOf(id)) ? '. THE KEY IS MISSING' : ''}` : `${c.name}, runs: ${c.command}`)),
    '\nModel services that need only a name:', ...Object.entries(SERVICES).filter(([id]) => free(id)).map(([id, s]) => row(id, s.name)),
    '\nAgent tools that need only a name:', ...Object.entries(AGENT_TOOLS).filter(([id]) => free(id)).map(([id, t]) => row(id, `${t.name}${has(parseCommand(t.command)[0]?.text ?? '') ? ' (found on this computer)' : ''}`)),
    '\nConnect one of them:      proofcrew connect openai',
    'Any other model service:  proofcrew connect my-model --url https://api.example.com/v1 --model NAME',
    'Any other agent tool:     proofcrew connect my-tool --command "mytool run {prompt}"',
  ].join('\n');
}

/** "0.5,2" are the dollars for one million tokens in and out. @param {string | undefined} text */
function priceOf(text) {
  if (text === undefined) return undefined;
  const m = /^\s*(\d+(?:\.\d+)?)\s*[,/ ]\s*(\d+(?:\.\d+)?)\s*$/.exec(text);
  return m ? { input: Number(m[1]), output: Number(m[2]) } : bad('Write the price as two numbers, for example --price 0.5,2. They are the dollars for one million tokens in and out.');
}

/** @param {Desk} d @param {ModelConnection} c @param {string[] | null} models */
async function chooseModel(d, c, models) {
  if (!d.ask) return bad('Say which model to use, with --model NAME.');
  if (models?.length) {
    const shown = models.slice(0, 40);
    d.say(`\n${c.name} has ${models.length === 1 ? 'one model' : `${models.length} models`}:\n${shown.map((m, i) => `  ${String(i + 1).padStart(2)}. ${m}`).join('\n')}${models.length > 40 ? '\n  ... The full list is on its website.' : ''}\nChoose one that is made for code and can use tools.`);
  } else d.say(`${c.name} gives no list of its models. Copy the exact name from its website.`);
  for (;;) {
    const a = (await d.ask(models?.length ? 'A number or a model name: ' : 'Model name: ')).trim();
    const picked = models && /^\d{1,2}$/.test(a) ? models.slice(0, 40)[Number(a) - 1] : a;
    if (picked && !modelNameProblem(picked)) return picked;
    d.say('That is not in the list and not a model name.');
  }
}

/** Returns what was done: "added", "removed" or "shown". @param {Desk} d @param {string} id @param {Flags} o */
export async function connect(d, id, o) {
  if (!id) { d.say(overview(d.has)); return 'shown'; }
  checkId(id);
  if (o.remove) { removeConnection(id); d.say(`"${id}" and its key were removed from this computer. The key itself still works at the service, so delete it there too.`); return 'removed'; }
  if (o.url && o.command) bad('Use --url for a model service, or --command for an agent tool, but not both.');
  const old = connections()[id];
  /** @type {Record<string, unknown>} */
  let draft = { ...(old ?? shortcut(id) ?? {}) };
  if (o.url) draft = { ...(draft['kind'] === 'model' ? draft : { name: id }), kind: 'model', url: o.url };
  if (o.command) draft = { ...(draft['kind'] === 'tool' ? draft : { name: id }), kind: 'tool', command: o.command, stdin: false };
  if (!draft['kind']) {
    if (!d.ask) bad(`"${id}" is not in the list of known services and tools. Add --url ADDRESS for a model service, or --command "PROGRAM {prompt}" for an agent tool.`);
    else {
      d.say(`"${id}" is new. What is it?\n  1. A model service with an address (API)\n  2. An agent tool that runs in the terminal`);
      const kind = (await d.ask('1 or 2: ')).trim();
      if (kind === '1') draft = { kind: 'model', name: id, url: (await d.ask('Its address, for example https://api.example.com/v1: ')).trim() };
      else if (kind === '2') { d.say('Write the command that gives it one job and then ends. Put {prompt} at the place of the job, and {model} where a model name belongs.'); draft = { kind: 'tool', name: id, command: (await d.ask('Command: ')).trim() }; } else bad('Write 1 or 2.');
    }
  }
  if (o.title) draft['name'] = o.title;
  if (o.model !== undefined) draft['model'] = o.model;

  if (draft['kind'] === 'tool') {
    if (o.stdin) draft['stdin'] = true;
    if (o.folder) draft['home'] = o.folder;
    if (o['pass-env']) draft['keys'] = o['pass-env'];
    const c = saveConnection(id, draft);
    if (c.kind !== 'tool') return 'added';
    const program = parseCommand(c.command)[0]?.text ?? '', known = Object.hasOwn(AGENT_TOOLS, id) ? AGENT_TOOLS[id] : undefined;
    d.say(`${c.name} is connected. It runs: ${c.command}`);
    if (!d.has(program)) d.say(`The program "${program}" is not on this computer yet.${known ? ` How to install it: ${known.install}` : ''}`);
    if (known) d.say(`Sign in one time, if you did not do it yet: ${known.signIn}`);
    if (known?.note) d.say(known.note);
    if (!c.home.length) d.say('In the locked room it cannot see its sign-in. Open the folder where it keeps it, for example: --folder .config/mytool');
    d.say('Its cost is not counted by ProofCrew, because only the tool knows it.');
  } else {
    if (o.format !== undefined) { if (!['openai', 'anthropic'].includes(o.format)) bad('--format is openai or anthropic.'); draft['speaks'] = o.format; }
    if (o['key-header'] !== undefined) { if (!['bearer', 'api-key', 'x-api-key'].includes(o['key-header'])) bad('--key-header is bearer, api-key or x-api-key.'); draft['header'] = o['key-header']; }
    if (o.context !== undefined) draft['context'] = o.context;
    if (o.price !== undefined) draft['price'] = priceOf(o.price);
    if (o['no-key']) draft['needsKey'] = false;
    const c = checkConnection(draft);
    if (c.kind !== 'model') return 'added';
    // The key is tried before anything is saved. A saved key is used again only for the same address.
    let key = old?.kind === 'model' && new URL(old.url).origin === new URL(c.url).origin ? readKeyOf(id) : '', fresh = false;
    if (c.needsKey && !key) {
      const known = Object.hasOwn(SERVICES, id) ? SERVICES[id] : undefined;
      if (known?.key) d.say(`Make a key here: ${known.key}\nUse it only for ProofCrew, and set a spending limit at the service.`);
      key = await d.askKey(c.name);
      fresh = true;
    }
    const models = await d.listModels(c, key).catch((/** @type {unknown} */ e) => {
      const status = typeof e === 'object' && e !== null && 'status' in e ? e.status : 0, why = e instanceof Error ? e.message : String(e);
      return bad(status === 401 || status === 403 ? `${c.name} does not accept this key. Nothing was saved. ${why}` : `${c.name} could not be reached, so nothing was saved. ${why}`);
    });
    if (!c.model) c.model = await chooseModel(d, c, models);
    saveConnection(id, { ...c });
    if (fresh) saveKeyOf(id, key);
    d.say(`${c.name} is connected with the model ${c.model}. ${c.needsKey ? 'The key is saved only on this computer.' : 'It needs no key.'}`);
    if (models && !models.includes(c.model)) d.say(`Attention: "${c.model}" is not in the list of ${c.name}. Check the name.`);
    d.say(c.price ? `Price: $${c.price.input} in and $${c.price.output} out for one million tokens.` : 'No price is known, so its cost is NOT counted and your cost limit does not stop it. Set a limit at the service, or add the price: --price IN,OUT');
  }
  if (d.ask && /^y(es)?$/i.test((await d.ask('Use it for all groups in new projects? (yes or no) ')).trim())) { d.useForAll(id); d.say('Good: new projects use it.'); }
  d.say(`\nTest it before a real project: proofcrew try --ai ${id}\nThen use it: proofcrew build "your goal" --ai ${id}`);
  return 'added';
}
