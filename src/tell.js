// @ts-check
// Sends short news to a place that the user chose, for example a Slack or Discord channel or ntfy.sh on a phone.

/** @param {string} text @returns {string} '' or what is wrong. */
export function webhookProblem(text) {
  if (!text) return '';
  if (text.length > 500) return 'The address is too long.';
  /** @type {URL} */
  let url;
  try { url = new URL(text); } catch { return 'This is not an address.'; }
  if (url.protocol !== 'https:') return 'The address must begin with https://';
  return url.username || url.password ? 'The address must not hold a password.' : '';
}

/** @param {string} address @param {string} message @param {{ tries?: number, pauseMs?: number, send?: typeof fetch }} [options] @returns {Promise<string>} '' when it arrived, or the reason. */
export async function tell(address, message, { tries = 3, pauseMs = 800, send = fetch } = {}) {
  const plain = new URL(address).hostname === 'ntfy.sh';
  // Slack reads "text" and Discord reads "content". ntfy shows the words as they are.
  const body = plain ? message : JSON.stringify({ text: message, content: message });
  let last = '';
  for (let n = 0; n < tries; n += 1) {
    if (n) await new Promise((r) => { setTimeout(r, pauseMs * 2 ** (n - 1)); });
    try {
      const r = await send(address, { method: 'POST', headers: { 'content-type': plain ? 'text/plain; charset=utf-8' : 'application/json' }, body, signal: AbortSignal.timeout(10_000), redirect: 'error' });
      await r.body?.cancel();
      if (r.ok) return '';
      last = `it answered with status ${r.status}`;
      if (r.status < 500 && r.status !== 429) return last;
    } catch (e) { last = e instanceof Error ? e.message : String(e); }
  }
  return last;
}
