// @ts-check
// Every variable of the environment that ProofCrew reads. They are checked at the start, so a typing mistake stops
// the program with a clear message and does not cause a strange problem hours later. The docs list comes from here.
import { fail } from './errors.js';

/**
 * @typedef {object} EnvInfo
 * @property {'number' | 'url' | 'host' | 'path' | 'program'} kind
 * @property {string} fallback The value when it is not set, in words.
 * @property {string} text
 * @property {number} [min]
 * @property {number} [max]
 */

/** @type {Readonly<Record<string, EnvInfo>>} */
export const ENV = Object.freeze({
  PROOFCREW_HOME: { kind: 'path', fallback: '`~/.proofcrew`', text: 'Folder for the key, your default settings and the list of projects. It must be a full path.' },
  PROOFCREW_WAIT_MS: { kind: 'number', min: 1, max: 86_400_000, fallback: '`600000` (10 minutes)', text: 'Pause before a model at its limit is asked again, in milliseconds.' },
  PROOFCREW_WATCH_MS: { kind: 'number', min: 1, max: 86_400_000, fallback: '`30000` (30 seconds)', text: 'Time between two checks of a live app, in milliseconds.' },
  PROOFCREW_OPENROUTER_URL: { kind: 'url', fallback: '`https://openrouter.ai/api`', text: 'Address of OpenRouter or of a company gateway that speaks the same language. Your key is sent there, so it must begin with `https://`. Only this computer may use `http://`.' },
  PROOFCREW_CLAUDE_BIN: { kind: 'program', fallback: '`claude`', text: 'Another place for the Claude Code program.' },
  PROOFCREW_ANTIGRAVITY_BIN: { kind: 'program', fallback: '`agy`', text: 'Another place for the Antigravity program.' },
  PROOFCREW_CORTEX_BIN: { kind: 'program', fallback: '`cortex`', text: 'Another place for the Cortex Code program.' },
  PROOFCREW_CODEX_BIN: { kind: 'program', fallback: '`codex`', text: 'Another place for the Codex program.' },
  PROOFCREW_CURSOR_BIN: { kind: 'program', fallback: '`cursor-agent`', text: 'Another place for the Cursor program.' },
  PROOFCREW_PROJECTS: { kind: 'path', fallback: '`~/proofcrew-projects`', text: 'Folder for projects that you begin in the office. It must be a full path.' },
  PROOFCREW_BROWSER: { kind: 'program', fallback: 'Chrome, Chromium or Edge', text: 'The browser that takes pictures of the screens. `none` switches it off.' },
  OLLAMA_HOST: { kind: 'host', fallback: '`127.0.0.1:11434`', text: 'Address of Ollama. It is the same variable that Ollama itself uses.' },
  OLLAMA_CONTEXT_LENGTH: { kind: 'number', min: 4096, fallback: '`65536`', text: 'How much text a local model can hold. Set the same value for Ollama itself.' },
});

const LOCAL = ['127.0.0.1', 'localhost', '[::1]'];

/** @param {string} name @param {EnvInfo} info @param {string} value */
function problem(name, info, value) {
  if (info.kind === 'number') {
    const n = Number(value);
    const min = info.min ?? 0, max = info.max ?? Number.MAX_SAFE_INTEGER; // a timer with a larger number would not wait at all
    return /^\d+$/.test(value.trim()) && n >= min && n <= max ? '' : `${name} must be a whole number of at least ${min}${info.max ? ` and at most ${max}` : ''}, but it is "${value}".`;
  }
  if (info.kind === 'path') return value.startsWith('/') ? '' : `${name} must be a full path that starts with "/".`;
  if (info.kind === 'program') return /[\0\n\r]/.test(value) ? `${name} is not the path of a program.` : '';
  const text = info.kind === 'host' && !/^https?:\/\//.test(value) ? `http://${value}` : value;
  /** @type {URL} */
  let url;
  try { url = new URL(text); } catch { return `${name} is not an address.`; }
  if (!['http:', 'https:'].includes(url.protocol)) return `${name} must begin with https://`;
  if (info.kind === 'url' && url.protocol === 'http:' && !LOCAL.includes(url.hostname)) return `${name} must begin with https://, because your key is sent there.`;
  return '';
}

/** Throws when a variable has a value that cannot work. @param {Readonly<Record<string, string | undefined>>} [env] */
export function checkEnv(env = process.env) {
  const list = Object.entries(ENV).map(([name, info]) => (env[name] ? problem(name, info, env[name]) : '')).filter(Boolean);
  for (const name of Object.keys(env)) if (name.startsWith('PROOFCREW_') && !Object.hasOwn(ENV, name)) list.push(`${name} is not known. The names are ${Object.keys(ENV).filter((k) => k.startsWith('PROOFCREW_')).join(', ')}.`);
  if (list.length) throw fail('PC107', list.join('\n       '));
}
