// @ts-check
// Protection of the office server: a limit for the number of requests, a safe form for error answers, and a check of what comes in.
import { fail, ProofCrewError } from './errors.js';
import { levelSettings, stageList } from './stages.js';
import { checkMode } from './brains.js';

/** Lets short bursts through and slows down everything above a steady rate. */
export class RateLimit {
  /** @param {{ burst: number, perSecond: number, now?: () => number }} options */
  constructor({ burst, perSecond, now = Date.now }) { this.burst = burst; this.perSecond = perSecond; this.now = now; this.left = burst; this.at = now(); }
  /** Returns 0 when the request may pass, or the seconds to wait. */
  take() {
    const now = this.now();
    this.left = Math.min(this.burst, this.left + ((now - this.at) / 1000) * this.perSecond);
    this.at = now;
    if (this.left < 1) return Math.max(1, Math.ceil((1 - this.left) / this.perSecond));
    this.left -= 1;
    return 0;
  }
}

/** @type {Readonly<Record<string, number>>} */
const STATUS = Object.freeze({ PC502: 404, PC315: 404, PC316: 404, PC102: 422, PC503: 400, PC103: 400, PC105: 422, PC106: 422, PC109: 422, PC110: 422, PC305: 409, PC307: 409, PC308: 409, PC309: 409, PC201: 503, PC202: 503 });

/**
 * What a browser may know about a problem. The words of an unexpected error can hold paths or code, so they stay in the log.
 * @param {unknown} error @param {string} requestId
 */
export function publicError(error, requestId) {
  if (error instanceof ProofCrewError) return { status: STATUS[error.code] ?? 409, body: { error: error.message, code: error.code, requestId } };
  return { status: 500, body: { error: `Something unexpected went wrong. The details are in: proofcrew log (request ${requestId})`, code: 'PC500', requestId } };
}

const MAX_TEXT = 8000;

/**
 * @typedef {{ type: 'new', goal: string, name: string, budget: string, hours: string, level?: string, tools?: string, skip?: string, with?: string, mode?: string, parallel?: string, skipExtras?: boolean, ask: boolean } | { type: 'preview', on: boolean } | { type: 'back', n: number } | { type: 'change', text: string }} NewRequest
 * @typedef {NewRequest | { type: 'start' } | { type: 'stop' } | { type: 'accept' } | { type: 'try' } | { type: 'watch', url: string } | { type: 'open', dir: string } | { type: 'answer', id: string, text: string } | { type: 'risk', id: string, text: string } | { type: 'opinion', good: boolean, text: string } | { type: 'forget', kind: string } | { type: 'message' | 'ticket' | 'rule', text: string } | { type: 'settings', values: Record<string, unknown>, defaults: boolean }} OfficeRequest
 */

/** Accepts only the known requests, with exactly the fields that they need. @param {string} body @returns {OfficeRequest} */
export function readRequest(body) {
  /** @type {unknown} */
  let data;
  try { data = JSON.parse(body); } catch (error) { throw fail('PC503', 'The request is not JSON.', error); }
  if (typeof data !== 'object' || data === null || Array.isArray(data) || !('type' in data)) throw fail('PC503', 'The request has no type.');
  const m = /** @type {Record<string, unknown>} */ (data);
  switch (m['type']) {
    case 'opinion': return { type: 'opinion', good: m['good'] === true, text: typeof m['text'] === 'string' ? m['text'].slice(0, 1000) : '' };
    case 'forget': if (typeof m['kind'] !== 'string') throw fail('PC106', 'This rule does not exist.'); return { type: 'forget', kind: m['kind'].slice(0, 40) };
    case 'start': case 'stop': case 'accept': case 'try': return { type: m['type'] };
    case 'watch': {
      const url = typeof m['url'] === 'string' ? m['url'].trim() : '';
      if (url !== 'stop' && !(url.length <= 500 && /^https?:\/\/[^\s/]+\S*$/.test(url))) throw fail('PC104', 'Give the address of the app. It begins with https:// or http://');
      return { type: 'watch', url };
    }
    case 'open':
      if (typeof m['dir'] !== 'string') throw fail('PC502', 'This project is not on the list.');
      return { type: 'open', dir: m['dir'] };
    case 'answer':
      if (typeof m['id'] !== 'string' || !/^N\d{1,2}$/.test(m['id']) || typeof m['text'] !== 'string') throw fail('PC109', 'Write your answer.');
      return { type: 'answer', id: m['id'], text: m['text'].slice(0, MAX_TEXT) };
    case 'risk':
      if (typeof m['id'] !== 'string' || !/^[A-Z]{3,5}-\d{1,3}$/.test(m['id']) || typeof m['text'] !== 'string') throw fail('PC110', 'This risk does not exist anymore.');
      return { type: 'risk', id: m['id'], text: m['text'].slice(0, MAX_TEXT) };
    case 'preview': return { type: 'preview', on: m['on'] === true };
    case 'back':
      if (typeof m['n'] !== 'number' || !Number.isInteger(m['n']) || m['n'] < 1) throw fail('PC315', 'This checkpoint does not exist.');
      return { type: 'back', n: m['n'] };
    case 'new': {
      const word = (/** @type {string} */ k, /** @type {number} */ max) => String(typeof m[k] === 'string' || typeof m[k] === 'number' ? m[k] : '').trim().slice(0, max);
      const goal = word('goal', MAX_TEXT);
      if (goal.length < 8) throw fail('PC103', 'Write what the crew should build, in one sentence or more.');
      const level = word('level', 20), skip = word('skip', 200), more = word('with', 200), tools = word('tools', 600);
      const mode = word('mode', 20), parallel = word('parallel', 2);
      if (mode) checkMode(mode);
      if (level) levelSettings(level); // throws when it is wrong
      if (skip) stageList(skip, 'skip');
      if (more) stageList(more, 'with');
      return { type: 'new', goal, name: word('name', 60), budget: word('budget', 8) || '20', hours: word('hours', 8) || '12', ...(level && { level }), ...(mode && { mode }), ...(parallel && { parallel }), ...(m['extras'] === false && { skipExtras: true }), ...(tools && { tools }), ...(skip && { skip }), ...(more && { with: more }), ask: m['ask'] === true };
    }
    case 'message': case 'ticket': case 'change': case 'rule': {
      const text = typeof m['text'] === 'string' ? m['text'].trim() : '';
      if (!text) throw fail('PC103', 'Write your message.');
      if (text.length > MAX_TEXT) throw fail('PC103', `The message is too long. At most ${MAX_TEXT} characters are possible.`);
      return { type: m['type'], text };
    }
    case 'settings': {
      const values = m['values'];
      if (typeof values !== 'object' || values === null || Array.isArray(values)) throw fail('PC106', 'The settings are missing.');
      return { type: 'settings', values: /** @type {Record<string, unknown>} */ (values), defaults: m['defaults'] === true };
    }
    default: throw fail('PC503', 'The office does not know this request.');
  }
}
