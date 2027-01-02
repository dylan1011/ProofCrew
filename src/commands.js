// @ts-check
// Every command and every option, described one time. The help text of the terminal and the docs are both made from
// this list, so they cannot say different things.

/**
 * @typedef {object} Command
 * @property {string} name
 * @property {string} args   What comes after the name.
 * @property {'Build' | 'Talk' | 'Live app' | 'Setup'} group
 * @property {string} text   One line for the help.
 * @property {string} more   Details for the docs, as Markdown.
 * @property {string} example
 * @property {string[]} options
 */

const LIMITS = ['budget', 'hours', 'every', 'parallel', 'webhook'];
const CREW = ['ai', 'plan-ai', 'build-ai', 'test-ai', 'review-ai'];
const QUALITY = ['level', 'mode', 'step-ai', 'no-extras', 'no-kit', 'skip', 'with', 'tools', 'simple', 'no-panel', 'no-exam', 'brutal'];
const REACH = ['allow-host', 'no-sandbox'];

/** @type {readonly Command[]} */
export const COMMANDS = Object.freeze([
  { name: 'build', args: '"goal"', group: 'Build', text: 'Plan and build it in the background, without questions', more: 'Checks the computer and starts the crew in the background. You can close the terminal after the link to the office appears, and watch the research and the planning there. With `--ask`, the plan is made in the terminal and waits for your yes. Without the sandbox, it always shows the plan first and waits for your yes.', example: 'proofcrew build "A booking page for a hair salon" --ask --budget 5', options: ['ask', ...LIMITS, ...CREW, ...QUALITY, ...REACH] },
  { name: 'plan', args: '"goal"', group: 'Build', text: 'Only make the plan and show it', more: 'Nothing is built. The plan is saved, and you can change it or start it later. Planning uses the AI, so it can cost money.', example: 'proofcrew plan "A booking page for a hair salon"', options: [...LIMITS, ...CREW, ...QUALITY, ...REACH] },
  { name: 'change', args: '"text"', group: 'Build', text: 'Change the plan before the build begins', more: 'Works only while the project waits for your yes. After that, use `proofcrew ticket`.', example: 'proofcrew change "Use SQLite and not PostgreSQL"', options: [] },
  { name: 'start', args: '', group: 'Build', text: 'Begin a saved plan, or continue after a stop, a limit or a restart', more: 'New limits replace the old ones. `--accept` ignores the project tests that block the work, and the report lists them as ignored.', example: 'proofcrew start --budget 40', options: ['accept', ...LIMITS, ...CREW, ...QUALITY, ...REACH] },
  { name: 'stop', args: '', group: 'Build', text: 'Stop safely', more: 'Running agents are stopped and the progress is saved. A job that was not finished begins again after the next start.', example: 'proofcrew stop', options: [] },
  { name: 'office', args: '', group: 'Build', text: 'Open the office screen', more: 'Prints a private link and opens it in your browser. Outside of a project, it opens the list of all your projects, and you can begin a new one there. The office closes itself after 30 minutes without use, when the crew is not working.', example: 'proofcrew office', options: [] },
  { name: 'status', args: '', group: 'Build', text: 'What is happening now', more: 'Shows the phase, the bugs, the cost and who is working. When the crew stopped with a problem, it also shows the error code.', example: 'proofcrew status', options: [] },
  { name: 'follow', args: '', group: 'Build', text: 'Show every new step in the terminal until the crew is finished', more: 'It only shows, so you can leave it with Ctrl+C at any time. In a Codespace, its output keeps the computer awake. The exit code is 1 when the crew stopped with a problem.', example: 'proofcrew follow', options: [] },
  { name: 'report', args: '', group: 'Build', text: 'Result, bugs found and cost', more: 'The report is written after every phase and at the end of a run.', example: 'proofcrew report', options: [] },
  { name: 'trace', args: '', group: 'Build', text: 'From wish to proof: every point with its test, and the open risks', more: 'Shows each requirement, danger and privacy rule with its number, the test that proves it, what each department finished, and what can still go wrong. Plain code makes it, so it costs nothing.', example: 'proofcrew trace', options: [] },
  { name: 'worklog', args: '', group: 'Build', text: 'Notes by Ingrid, the Clerk, after every interval', more: 'Plain code writes these notes, so they are exact and cost nothing. Change the interval with `--every`.', example: 'proofcrew worklog', options: [] },
  { name: 'preview', args: '', group: 'Build', text: 'Start the product in a safe copy and open it', more: 'The product runs in a throwaway copy in the locked room, so it has no internet and cannot change your project. What you enter there is gone when you stop it with Ctrl+C. It works for products with a web page.', example: 'proofcrew preview', options: [] },
  { name: 'access', args: '', group: 'Build', text: 'Give the crew what only you can give: answers, keys, databases', more: 'The plan lists it. Answers go to the crew. Keys and passwords stay hidden while you type, are saved outside of the project, and no AI ever sees them. Until then, the crew works with stand-ins. `--change` asks for everything again, and `--remove` deletes the saved keys.', example: 'proofcrew access', options: ['change', 'remove'] },
  { name: 'live', args: '', group: 'Build', text: 'Start the product with internet and your real access', more: 'Uses the keys from `proofcrew access`. It asks for your yes, because code that an AI wrote can then change data in the systems that you connected. Use test accounts.', example: 'proofcrew live', options: [] },
  { name: 'changes', args: '[NUMBER]', group: 'Build', text: 'Every step of the crew, or the changes of one step', more: 'Without a number, it lists the last steps, newest first. With a number from that list, it shows what was changed. Nothing is written.', example: 'proofcrew changes 1', options: [] },
  { name: 'checkpoints', args: '', group: 'Build', text: 'Points that you can go back to', more: 'A checkpoint is saved after every phase, ticket and finishing step. The last 60 are kept.', example: 'proofcrew checkpoints', options: [] },
  { name: 'back', args: 'NUMBER', group: 'Build', text: 'Go back to a checkpoint', more: 'Puts the code and the progress back together. Nothing is thrown away: the newer code stays on its own branch, and its name is shown. The money that was spent stays counted. Stop the crew first.', example: 'proofcrew back 3', options: [] },
  { name: 'log', args: '', group: 'Build', text: 'The full log', more: 'Every step with its time. Read the last lines first when something is wrong.', example: 'proofcrew log', options: [] },
  { name: 'say', args: '"text"', group: 'Talk', text: 'Write in the chat', more: 'Marcus answers while the crew goes on. A wish becomes a rule for everybody. Each message is one AI job.', example: 'proofcrew say "Prices are always in euros"', options: [] },
  { name: 'ticket', args: '"text"', group: 'Talk', text: 'Report a problem or ask for a change', more: 'Tickets are done after the phases. This also works when the project is finished: write the ticket, then run `proofcrew start`.', example: 'proofcrew ticket "The date is wrong after midnight"', options: [] },
  { name: 'rules', args: '["text"]', group: 'Talk', text: 'Show or add a rule for all your projects', more: 'House rules are saved in `~/.proofcrew/rules.md`. Every agent gets them in every project. For one project, use `AGENTS.md` in the project or `proofcrew say`.', example: 'proofcrew rules "Write all texts for users in simple English"', options: [] },
  { name: 'good', args: '["text"]', group: 'Talk', text: 'Say that the finished product is good', more: 'ProofCrew remembers it on this computer. It does not change the product.', example: 'proofcrew good "The table is easy to read"', options: [] },
  { name: 'bad', args: '"text"', group: 'Talk', text: 'Say what is not good, so the next products avoid it', more: 'The UI judge looks for it in all later projects. To repair it in this project, use `proofcrew ticket`.', example: 'proofcrew bad "Too many colors on one page"', options: [] },
  { name: 'lessons', args: '[NAME]', group: 'Talk', text: 'Show what the crew learned from its mistakes, or remove one rule', more: 'A mistake that comes back in three projects becomes a short rule for the developers. Plain code counts, and the words of the rules are fixed. With the name of a rule, it is removed and does not come back.', example: 'proofcrew lessons "dead button"', options: [] },
  { name: 'watch', args: 'URL', group: 'Live app', text: 'Check a live app every 30 seconds', more: 'After three failed checks in a row, an incident opens and Clara looks for the cause one time. `proofcrew watch stop` ends it. With `--log`, five new error lines between two checks also count as a failed check.', example: 'proofcrew watch http://localhost:3000/health --log app.log', options: ['log'] },
  { name: 'setup', args: '', group: 'Setup', text: 'Guided setup: computer, AI, key and a small test', more: 'Asks one question at a time and shows every command before it runs. You can start it again at any time. In a Codespace or container where the locked room cannot start, it asks if you want to work without it.', example: 'proofcrew setup', options: [] },
  { name: 'doctor', args: '', group: 'Setup', text: 'Check this computer', more: 'Lists the AI tools that you can use, the crew for new projects, and every problem. The exit code is 1 when there is a problem.', example: 'proofcrew doctor', options: [] },
  { name: 'connect', args: '[NAME]', group: 'Setup', text: 'Connect any other AI model or agent tool', more: 'Without a name, it shows what is connected and what needs only a name. A known name such as `openai` or `opencode` fills in the rest. For everything else, give `--url` for a model service or `--command` for an agent tool. It asks for what is missing. The key is tried before it is saved. With `--remove`, the connection and its key are deleted from this computer.', example: 'proofcrew connect my-model --url https://api.example.com/v1 --model my-model-1', options: ['url', 'model', 'format', 'key-header', 'no-key', 'context', 'price', 'command', 'stdin', 'folder', 'pass-env', 'title', 'remove'] },
  { name: 'key', args: '[NAME]', group: 'Setup', text: 'Save your OpenRouter key on this computer, or the key of a connected service', more: 'With a name, it changes the key of a service that you connected. The key stays hidden while you paste it. It is checked with OpenRouter before it is saved. A script can send the key through the standard input.', example: 'proofcrew key', options: [] },
  { name: 'try', args: '', group: 'Setup', text: 'Give your models tiny jobs, to see if they are good enough', more: 'Free models get one job, because their requests are limited. Other models get three. Plain code checks the result. The exit code is 1 when a job failed.', example: 'proofcrew try --ai ollama:qwen3.8:27b', options: [...CREW, 'no-sandbox'] },
  { name: 'docs', args: '', group: 'Setup', text: 'Open these docs. They also work offline', more: 'Writes the docs to `~/.proofcrew/docs.html` and opens the file.', example: 'proofcrew docs', options: [] },
  { name: 'update', args: '[on|off]', group: 'Setup', text: 'Install the newest version', more: 'Shows what is new and asks for your yes. It does not work while a crew is working. The file is checked, and the old version comes back when the new one does not start. Your projects, keys and settings stay. `off` stops the daily look of the office for a new version, and `on` starts it again.', example: 'proofcrew update', options: ['yes'] },
  { name: 'explain', args: 'CODE', group: 'Setup', text: 'Explain an error code, for example PC301', more: 'Shows the cause and what to do, without internet.', example: 'proofcrew explain PC301', options: [] },
  { name: 'support', args: '', group: 'Setup', text: 'Write a file for support, without your code and without keys', more: 'The file has versions, settings, error codes and the last 200 events. It has no code, goal, chat or plan. Nothing is sent. You decide who gets it.', example: 'proofcrew support', options: [] },
  { name: 'skill', args: '', group: 'Setup', text: 'Add the /proofcrew command to Claude Code', more: 'Copies one file to `~/.claude/skills/proofcrew`. To remove it, delete that folder.', example: 'proofcrew skill', options: [] },
]);

/**
 * @typedef {object} Option
 * @property {'string' | 'boolean'} type
 * @property {string} value   Example or form of the value.
 * @property {string} text
 * @property {string} [short]
 * @property {boolean} [multiple]
 */

/** @type {Readonly<Record<string, Option>>} */
export const OPTION_INFO = Object.freeze({
  budget: { type: 'string', value: '20', text: 'Cost limit in US dollars for the whole project' },
  hours: { type: 'string', value: '12', text: 'Longest time for one run' },
  every: { type: 'string', value: '30', text: 'Minutes between work log notes' },
  parallel: { type: 'string', value: '3', text: 'Agents that work at the same time, at most 8' },
  ask: { type: 'boolean', value: '', text: 'Show the plan and wait for your yes before building' },
  accept: { type: 'boolean', value: '', text: 'With start: ignore the project tests that block the work' },
  level: { type: 'string', value: 'basic', text: 'How much is done: basic, standard, complete or enterprise. Without it, complete' },
  mode: { type: 'string', value: 'balanced', text: 'Which models work with Claude Code: fast, balanced, best or own. Without it, balanced' },
  'step-ai': { type: 'string', value: 'STEP=TOOL:MODEL', text: 'The model for one step: plan, design, hard, code, repair, test, judge, review, exam or small. You can use it several times', multiple: true },
  'no-extras': { type: 'boolean', value: '', text: 'Basic and Standard: only what you asked for, without the features that people expect' },
  'no-kit': { type: 'boolean', value: '', text: 'Start without the design kit' },
  skip: { type: 'string', value: 'panel,compare', text: 'Stages to leave out: research, product, architecture, threats, design, attack, panel, compare, code, screens, safety, kit, guides, exam' },
  with: { type: 'string', value: 'exam', text: 'Stages to add to the level, with the same names' },
  tools: { type: 'string', value: 'grafana,jira', text: 'Tools that you already work with. The crew fits the product to them' },
  change: { type: 'boolean', value: '', text: 'With access: ask for everything again' },
  simple: { type: 'boolean', value: '', text: 'A small plan with only what you asked for. No product brief, architecture, security plan, comparison, code review, safety check or guides' },
  'no-panel': { type: 'boolean', value: '', text: 'Skip the User lab, which reviews flow and screens (saves money)' },
  'no-exam': { type: 'boolean', value: '', text: 'Skip the final exam by Edith (saves money)' },
  brutal: { type: 'boolean', value: '', text: 'The full test lab in every phase, and a second attack after the fixes' },
  ai: { type: 'string', value: 'TOOL:MODEL', text: 'Who thinks for everybody, for example ollama:qwen3.8:27b or claude' },
  'plan-ai': { type: 'string', value: 'TOOL:MODEL', text: 'The same, only for the managers' },
  'build-ai': { type: 'string', value: 'TOOL:MODEL', text: 'The same, only for the developers' },
  'test-ai': { type: 'string', value: 'TOOL:MODEL', text: 'The same, only for the test lab' },
  'review-ai': { type: 'string', value: 'TOOL:MODEL', text: 'The same, only for the User lab and Edith' },
  'allow-host': { type: 'string', value: 'HOST', text: 'Let agents reach one more website while building. You can use it several times', multiple: true },
  url: { type: 'string', value: 'URL', text: 'With connect: the address of the model service' },
  model: { type: 'string', value: 'MODEL', text: 'With connect: the model to use when you write only the short name' },
  format: { type: 'string', value: 'openai', text: 'With connect: the language of the service, openai or anthropic. Most services speak openai' },
  'key-header': { type: 'string', value: 'api-key', text: 'With connect: how the key is sent, bearer, api-key or x-api-key. The usual one is bearer' },
  'no-key': { type: 'boolean', value: '', text: 'With connect: the service needs no key' },
  context: { type: 'string', value: '128000', text: 'With connect: how many tokens the model can hold' },
  price: { type: 'string', value: 'IN,OUT', text: 'With connect: dollars for one million tokens in and out, so the cost can be counted and limited' },
  command: { type: 'string', value: '"PROGRAM {prompt}"', text: 'With connect: the command that gives an agent tool one job' },
  stdin: { type: 'boolean', value: '', text: 'With connect: the tool reads the job from the standard input, so the command has no {prompt}' },
  folder: { type: 'string', value: 'FOLDER', text: 'With connect: a folder in your home folder where the tool keeps its sign-in. You can use it several times', multiple: true },
  'pass-env': { type: 'string', value: 'NAME', text: 'With connect: a variable that the tool may see, for example its key. You can use it several times', multiple: true },
  title: { type: 'string', value: 'TEXT', text: 'With connect: the name that people see' },
  remove: { type: 'boolean', value: '', text: 'With connect or access: delete the saved connection or keys from this computer' },
  log: { type: 'string', value: 'FILE', text: 'With watch: read the log file of the app' },
  webhook: { type: 'string', value: 'URL', text: 'Also send news to Slack, Discord or ntfy.sh, for example to your phone' },
  'no-sandbox': { type: 'boolean', value: '', text: 'Turn off protection. Only inside a container or a virtual machine' },
  yes: { type: 'boolean', value: '', text: 'With update: do not ask, for scripts' },
  help: { type: 'boolean', value: '', text: 'Show the help', short: 'h' },
  version: { type: 'boolean', value: '', text: 'Show the version', short: 'v' },
});

/** @typedef {{ type: 'string' | 'boolean', short?: string, multiple?: boolean }} ParseOption */
/** @type {Record<string, ParseOption>} */
export const OPTIONS = Object.fromEntries(Object.entries(OPTION_INFO).map(([name, { type, short, multiple }]) => [name, { type, ...(short && { short }), ...(multiple && { multiple }) }]));

const GROUP_TITLES = { Build: 'Build a project:', Talk: 'Talk with the team (never needed, the team decides by itself):', 'Live app': 'Watch a live app:', Setup: 'Setup and help:' };

export function helpText() {
  const rows = Object.entries(GROUP_TITLES).map(([group, title]) => `${title}\n${COMMANDS.filter((c) => c.group === group).map((c) => `  ${`proofcrew ${c.name} ${c.args}`.trim().padEnd(28)} ${c.text}`).join('\n')}`);
  const options = Object.entries(OPTION_INFO).map(([name, o]) => `  ${`--${name} ${o.value}`.trim().padEnd(28)} ${o.text}`);
  return `ProofCrew: an office of AI agents that plans, builds, attacks and watches your project.\n\n${rows.join('\n\n')}\n\nOptions:\n${options.join('\n')}\n`;
}
