// @ts-check
// Calls to other services: every call has a time limit, short problems are tried again with growing pauses,
// and a service that is down is left alone for a while instead of being asked all the time.

const RETRY_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);

export class HttpError extends Error {
  /** @param {string} message @param {number} status */
  constructor(message, status) { super(message); this.name = 'HttpError'; /** @type {number} */ this.status = status; }
}

/** Stops asking a service after several failures in a row, and tries one call again after a pause. */
export class Breaker {
  /** @param {{ limit?: number, pauseMs?: number, now?: () => number }} [options] */
  constructor({ limit = 5, pauseMs = 30_000, now = Date.now } = {}) { this.limit = limit; this.pauseMs = pauseMs; this.now = now; this.failures = 0; this.openUntil = 0; }
  get open() { return this.now() < this.openUntil; }
  good() { this.failures = 0; this.openUntil = 0; }
  bad() { this.failures += 1; if (this.failures >= this.limit) this.openUntil = this.now() + this.pauseMs; }
}

/** @type {Map<string, Breaker>} */
const breakers = new Map();
/** @param {number} ms @returns {Promise<void>} */
const pause = (ms) => new Promise((done) => { setTimeout(done, ms); });

/**
 * @typedef {object} CallOptions
 * @property {'GET' | 'POST'} [method]
 * @property {Record<string, string>} [headers]
 * @property {string} [body]
 * @property {number} [timeoutMs]
 * @property {number} [tries] Only calls that change nothing are made here, so trying again is always safe.
 * @property {number} [firstPauseMs]
 * @property {Breaker} [breaker]
 */

/** Returns the JSON of the answer. @param {string} url @param {CallOptions} [options] @returns {Promise<unknown>} */
export async function callJson(url, { method = 'GET', headers = {}, body, timeoutMs = 15_000, tries = 3, firstPauseMs = 300, breaker } = {}) {
  const { host } = new URL(url);
  let gate = breaker ?? breakers.get(host);
  if (!gate) { gate = new Breaker(); breakers.set(host, gate); }
  if (gate.open) throw new HttpError(`${host} did not answer several times. ProofCrew tries again in a moment.`, 503);
  /** @type {HttpError} */
  let last = new HttpError(`${host} did not answer`, 0);
  for (let n = 0; n < tries; n += 1) {
    if (n > 0) await pause(firstPauseMs * 2 ** (n - 1) * (0.5 + Math.random()));
    try {
      const response = await fetch(url, { method, headers, body, signal: AbortSignal.timeout(timeoutMs) });
      const text = await response.text();
      /** @type {unknown} */
      let data = {};
      if (text) { try { data = JSON.parse(text); } catch { last = new HttpError(`${host} did not answer with JSON`, response.status); } }
      if (response.ok && last.status !== response.status) { gate.good(); return data; }
      if (!response.ok) last = new HttpError(`${host} answered ${response.status}. ${reason(data)}`.trim(), response.status);
      if (!RETRY_STATUS.has(response.status)) { gate.good(); throw last; } // the service works, the request is wrong
    } catch (error) {
      if (error === last) throw error;
      last = new HttpError(`${host} did not answer: ${error instanceof Error ? error.message : String(error)}`, 0);
    }
  }
  gate.bad();
  throw last;
}

/** @param {unknown} data */
function reason(data) {
  if (typeof data !== 'object' || data === null || !('error' in data)) return '';
  const { error } = data;
  if (typeof error === 'string') return error.slice(0, 300);
  return typeof error === 'object' && error !== null && 'message' in error ? String(error.message).slice(0, 300) : '';
}
