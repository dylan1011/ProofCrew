// Tables that come from the program itself. They are made as Markdown, so the website, the offline page and the
// Markdown for AI tools all get the same text.
import path from 'node:path';
import { AGENT_TOOLS, SERVICES } from '../../src/catalog.js';
import { CAPABILITIES, FIELDS_OF_WORK } from '../../src/capabilities.js';
import { LEVELS, STAGES, total, usualJobs } from '../../src/stages.js';
import { COMMANDS, OPTION_INFO } from '../../src/commands.js';
import { FREE_CREW, GROUPS, split, TOOLS } from '../../src/crew.js';
import { ENV } from '../../src/env.js';
import { ERRORS } from '../../src/errors.js';
import { AREAS } from '../../src/quality.js';
import { settingsInfo } from '../../src/settings.js';
import { paths } from '../../src/state.js';
import { PEOPLE, TEAMS } from '../../src/teams.js';
import { DocsError } from './problem.ts';

const cell = (text: string): string => text.replaceAll('|', '\\|').replaceAll('\n', ' ');
const table = (head: readonly string[], rows: readonly (readonly string[])[]): string =>
  [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n');

function commands(): string {
  const groups = [...new Set(COMMANDS.map((c) => c.group))];
  const title: Record<string, string> = { Build: 'Build a project', Talk: 'Talk with the crew', 'Live app': 'Watch a live app', Setup: 'Setup and help' };
  return groups.map((group) => `## ${title[group] ?? group}\n\n${COMMANDS.filter((c) => c.group === group).map((c) => {
    const options = c.options.length ? `\n\nOptions: ${c.options.map((o) => `[\`--${o}\`](options.md)`).join(', ')}` : '';
    return `### proofcrew ${c.name} {#${c.name}}\n\n${c.text}. ${c.more}\n\n\`\`\`sh\n${c.example}\n\`\`\`${options}`;
  }).join('\n\n')}`).join('\n\n');
}

function options(): string {
  const users = (name: string): string => COMMANDS.filter((c) => c.options.includes(name)).map((c) => `[${c.name}](commands.md#${c.name})`).join(', ') || 'every command';
  return table(['Option', 'What it does', 'Works with'], Object.entries(OPTION_INFO).map(([name, o]) => [`\`--${name}${o.value ? ` ${o.value}` : ''}\`${o.short ? ` or \`-${o.short}\`` : ''}`, o.text, users(name)]));
}

const settings = (): string => table(['Setting', 'Allowed', 'Default'], settingsInfo().map((s) => [s.name, s.allowed, s.key.endsWith('Ai') ? `\`${s.fallback}\`` : String(s.fallback)]));
const env = (): string => table(['Variable', 'Default', 'What it does'], Object.entries(ENV).map(([name, e]) => [`\`${name}\``, e.fallback, e.text]));

function errors(): string {
  const groups: readonly [string, string, string][] = [
    ['PC1', 'Wrong input', 'Exit code 2. Nothing was changed. Correct the command and run it again.'],
    ['PC2', 'The computer or the AI is not ready', 'Exit code 3. `proofcrew doctor` shows all problems of this kind together.'],
    ['PC3', 'The project is in another state', 'Exit code 4. Nothing was changed.'],
    ['PC4', 'The work stopped', 'The progress is saved. `proofcrew start` continues after the problem is solved.'],
    ['PC5', 'ProofCrew or the office', 'Problems of the program itself.'],
  ];
  const missing = Object.keys(ERRORS).filter((code) => !groups.some(([start]) => code.startsWith(start)));
  if (missing.length) throw new DocsError(missing.map((code) => `${code} belongs to no group of the error page`));
  return groups.map(([start, title, text]) => `## ${title}\n\n${text}\n\n${Object.entries(ERRORS).filter(([code]) => code.startsWith(start)).map(([code, e]) => `### ${code}: ${e.title} {#${code.toLowerCase()}}\n\n**Why:** ${e.why}\n\n**What to do:** ${e.fix}`).join('\n\n')}`).join('\n\n');
}

const crew = (): string => Object.entries(TEAMS).map(([team, title]) => `## ${title}\n\n${table(['Name', 'Role', 'Job', 'Thinks with'], Object.values(PEOPLE).filter((p) => p.team === team).map((p) => [p.name, p.role, p.job, p.ai ? 'AI' : 'Plain code, free']))}`).join('\n\n');

function groups(): string {
  const job: Record<string, string> = { plan: 'Plan, design, meetings', build: 'Code, fixes, operations', test: 'Attack the product and prove bugs', review: 'Use the product and grade it' };
  const option: Record<string, string> = { plan: '--plan-ai', build: '--build-ai', test: '--test-ai', review: '--review-ai' };
  return table(['Group', 'Its job', 'Option', 'Default'], Object.entries(GROUPS).map(([key, name]) => {
    const ai = FREE_CREW[key as keyof typeof FREE_CREW];
    return [name, job[key] ?? '', `\`${option[key] ?? ''}\``, `\`${split(ai).model}\``];
  }));
}

const tools = (): string => table(['AI', 'Write it as', 'Good to know'], Object.entries(TOOLS).map(([key, t]) => [t.name, `\`${key}${t.model ? `:${t.model}` : ''}\``, t.code]));

const FILES: Readonly<Record<string, string>> = {
  state: 'The complete progress: goal, plan, bugs, chat, cost', log: 'The log for people', lock: 'Shows that the crew works. It stops a second one', children: 'Running agents, so they can be stopped after a crash',
  inbox: 'Messages that wait for the crew', worklog: 'Notes by Ingrid', office: 'Private link of the office. Only you can read it', watch: 'Result of watching the live app', watchLock: 'Shows that the Watcher works',
  pictures: 'Pictures of the screens', checkpoints: 'Points that you can go back to',
  watchStop: 'Asks the Watcher to stop', stop: 'Asks the crew to stop', report: 'The report',
};
function files(): string {
  const known = paths('/x');
  const problems = [...Object.keys(known).filter((k) => k !== 'base' && !FILES[k]).map((k) => `the file "${k}" of a project is not described`), ...Object.keys(FILES).filter((k) => !(k in known)).map((k) => `the described file "${k}" does not exist`)];
  if (problems.length) throw new DocsError(problems);
  const rows = Object.entries(known).filter(([k]) => k !== 'base').map(([k, file]) => [`\`${path.basename(file)}\``, FILES[k] ?? '']);
  return `### In the folder .proofcrew of a project {#project-files}\n\n${table(['File', 'What it is'], [...rows, ['`events.jsonl`', 'The log for tools, see [Logs and monitoring](monitoring.md)'], ['`proofcrew-support-*.json`', 'Files that you made with `proofcrew support`']])}\n\n### In your home folder {#home-files}\n\n${table(['File in `~/.proofcrew`', 'What it is'], [['`openrouter.key`', 'Your OpenRouter key. Only your user can read it'], ['`settings.json`', 'Your defaults for new projects'], ['`access/`', 'Keys and passwords for your finished products. Only your user can read them'], ['`keys/`', 'Keys of AI services that you connected'], ['`projects.json`', 'Folder names of your projects'], ['`docs.html`', 'These docs, for reading offline']])}`;
}

const areas = (): string => table(['Area', 'What the plan must say'], Object.entries(AREAS).map(([name, text]) => [(name[0] ?? '').toUpperCase() + name.slice(1), text]));
const lab = (): string => table(['Test', 'By', 'What is attacked'], Object.values(PEOPLE).filter((p) => p.team === 'testers').map((p) => [p.role, p.name, p.job]));

const services = (): string => table(['Service', 'Name', 'Address'], Object.entries(SERVICES).map(([id, s]) => [s.key ? `[${s.name}](${s.key})` : `${s.name}, on your computer`, `\`${id}\``, `\`${s.url}\``]));
const agents = (): string => table(['Tool', 'Name', 'Good to know'], Object.entries(AGENT_TOOLS).map(([id, t]) => [`[${t.name}](${t.install})`, `\`${id}\``, `Sign in: \`${t.signIn}\`. ${t.note ?? ''}`.trim()]));

const levels = (): string => {
  const usual = usualJobs();
  return table(['Level', 'Option', 'What you get', 'AI jobs, about'], Object.entries(LEVELS).map(([id, l]) => {
    const all = l.simple ? usual.small : l.enterprise ? usual.enterprise : usual.full;
    return [`**${l.name}**`, `\`--level ${id}\``, `${l.text}.`, String(total(Object.fromEntries(Object.entries(all).filter(([k]) => k === 'build' || l.on.includes(k)))))];
  }));
};
const stages = (): string => table(['Stage', 'Name for the options', 'What it does', 'Without it', 'In the levels'], Object.entries(STAGES).map(([id, s]) => [`**${s.name}**`, `\`${id}\``, `${s.text}.`, `${s.without}.`, Object.values(LEVELS).filter((l) => l.on.includes(id)).map((l) => l.name).join(', ')]));
const capabilities = (): string => Object.entries(FIELDS_OF_WORK).map(([area, title]) => `### ${title} {#part-${area}}\n\n${table(['Part', 'What it is', 'Built by', 'In Complete'], Object.values(CAPABILITIES).filter((c) => c.area === area).map((c) => [`**${c.name}**`, `${c.text}.`, PEOPLE[c.owner as keyof typeof PEOPLE].name, c.base ? 'Yes' : 'Only Enterprise']))}`).join('\n\n');

const MAKERS: Readonly<Record<string, () => string>> = { commands, options, settings, env, errors, crew, groups, tools, services, agents, levels, stages, capabilities, files, areas, lab };

/** Replaces {{name}} with a table from the program. */
export function expand(slug: string, source: string, version: string): string {
  return source.replace(/\{\{([a-z]+)\}\}/g, (_, name: string) => {
    if (name === 'version') return version;
    const make = MAKERS[name];
    if (!make) throw new DocsError([`${slug}.md uses {{${name}}}, which does not exist`]);
    return make();
  });
}
