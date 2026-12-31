// @ts-check
// A small gateway on this computer, between Claude Code and a connected model service. It lives as long as one job.
//  - It holds the real key. The agent gets only a password that is made for this job and works nowhere else.
//  - It translates, because most services speak the language of OpenAI and Claude Code speaks the one of Anthropic.
//  - It counts the tokens and stops the job at its cost limit.
import crypto from 'node:crypto';
import http from 'node:http';

/** @typedef {Record<string, unknown>} Obj */
/** @typedef {import('./connections.js').ModelConnection} ModelConnection */
/** @typedef {{ input: number, cached: number, output: number }} Usage */

/** The service answered, but not with something that can be used. */
class ServiceError extends Error {}

const MAX_BODY = 60_000_000;
/** @param {unknown} v @returns {Obj} */
const obj = (v) => (typeof v === 'object' && v !== null && !Array.isArray(v) ? /** @type {Obj} */ (v) : {});
/** @param {unknown} v @returns {unknown[]} */
const list = (v) => (Array.isArray(v) ? v : []);
/** @param {unknown} v */
const str = (v) => (typeof v === 'string' ? v : '');
/** @param {unknown} v */
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
/** @param {unknown} text */
const parse = (text) => { try { return /** @type {unknown} */ (JSON.parse(String(text))); } catch { return null; } };

/** @param {ModelConnection} c @param {string} key @returns {Record<string, string>} */
export function keyHeaders(c, key) {
  if (!key) return {};
  return c.header === 'bearer' ? { authorization: `Bearer ${key}` } : { [c.header]: key };
}

// ---- Anthropic -> OpenAI

/** Text and pictures of a content list. @param {unknown} content */
function readable(content) {
  if (typeof content === 'string') return { text: content, pictures: [] };
  /** @type {string[]} */ const texts = [];
  /** @type {Obj[]} */ const pictures = [];
  for (const b of list(content).map(obj)) {
    if (b['type'] === 'text') texts.push(str(b['text']));
    if (b['type'] === 'image') { const s = obj(b['source']); pictures.push({ type: 'image_url', image_url: { url: s['type'] === 'url' ? str(s['url']) : `data:${str(s['media_type'])};base64,${str(s['data'])}` } }); }
    if (b['type'] === 'document') { const s = obj(b['source']); texts.push(s['type'] === 'text' ? str(s['data']) : '[This model cannot open this document.]'); }
  }
  return { text: texts.join('\n'), pictures };
}
/** @param {string} text @param {Obj[]} pictures */
const spoken = (text, pictures) => (pictures.length ? [...(text ? [{ type: 'text', text }] : []), ...pictures] : text);

/**
 * @param {Obj} body The request of Claude Code.
 * @param {string} model
 * @param {ReadonlyMap<string, Obj>} kept What the service said together with a tool call, and wants to see again.
 * @returns {Obj}
 */
export function toOpenAi(body, model, kept) {
  /** @type {Obj[]} */
  const messages = [];
  const system = readable(body['system']).text;
  if (system) messages.push({ role: 'system', content: system });
  for (const m of list(body['messages']).map(obj)) {
    const blocks = typeof m['content'] === 'string' ? [{ type: 'text', text: m['content'] }] : list(m['content']).map(obj);
    if (m['role'] === 'assistant') {
      const calls = blocks.filter((b) => b['type'] === 'tool_use');
      const text = readable(blocks).text, extra = calls.map((b) => kept.get(str(b['id']))).find((x) => x);
      if (!calls.length && !text) continue;
      messages.push({
        role: 'assistant', content: text || (calls.length ? null : ''), ...obj(extra?.['message']),
        ...(calls.length && { tool_calls: calls.map((b) => ({ id: str(b['id']), type: 'function', function: { name: str(b['name']), arguments: JSON.stringify(b['input'] ?? {}) }, ...obj(kept.get(str(b['id']))?.['call']) })) }),
      });
      continue;
    }
    // Answers of tools must come directly after the call, and they can only be text. Pictures follow in a message of the user.
    /** @type {Obj[]} */ const shown = [];
    for (const b of blocks.filter((x) => x['type'] === 'tool_result')) {
      const r = readable(b['content']);
      shown.push(...r.pictures);
      messages.push({ role: 'tool', tool_call_id: str(b['tool_use_id']), content: `${b['is_error'] === true ? 'ERROR: ' : ''}${r.text}` || (r.pictures.length ? 'The picture follows.' : 'Done, no output.') });
    }
    const r = readable(blocks);
    if (r.text || r.pictures.length || shown.length) messages.push({ role: m['role'] === 'system' ? 'system' : 'user', content: spoken(r.text, [...shown, ...r.pictures]) });
  }
  // Tools without a schema belong to the servers of Anthropic. No other service has them.
  const tools = list(body['tools']).map(obj).filter((t) => t['input_schema']).map((t) => {
    const { $schema: _, ...parameters } = obj(t['input_schema']);
    return { type: 'function', function: { name: str(t['name']), description: str(t['description']), parameters } };
  });
  const choice = obj(body['tool_choice']), kind = choice['type'];
  return {
    model, messages, stream: true, stream_options: { include_usage: true }, max_tokens: num(body['max_tokens']) || 8192,
    ...(tools.length && { tools, tool_choice: kind === 'any' ? 'required' : kind === 'none' ? 'none' : kind === 'tool' ? { type: 'function', function: { name: str(choice['name']) } } : 'auto' }),
    ...(list(body['stop_sequences']).length && { stop: list(body['stop_sequences']).slice(0, 4) }),
  };
}

/** Services do not agree on all fields. When one refuses a field, the same request goes out without it. @param {Obj} request @param {string} complaint @returns {Obj | null} */
export function simpler(request, complaint) {
  const { max_tokens, max_completion_tokens, stream_options, tool_choice, stop, ...rest } = request;
  /** @param {Obj} o */
  const known = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
  const same = { ...rest, ...known({ max_tokens, max_completion_tokens, stream_options, tool_choice, stop }) };
  if (/stream_options|include_usage/i.test(complaint) && stream_options) { const { stream_options: _, ...r } = same; return r; }
  if (/tool_choice/i.test(complaint) && tool_choice && tool_choice !== 'auto') return { ...same, tool_choice: 'auto' };
  if (/\bstop\b/i.test(complaint) && stop) { const { stop: _, ...r } = same; return r; }
  if (/max_(completion_)?tokens|max(imum)? (output|completion)|output tokens/i.test(complaint)) {
    if (max_tokens !== undefined && /max_completion_tokens/i.test(complaint)) { const { max_tokens: _, ...r } = same; return { ...r, max_completion_tokens: max_tokens }; }
    if (max_tokens !== undefined || max_completion_tokens !== undefined) { const { max_tokens: _, max_completion_tokens: __, ...r } = same; return r; }
  }
  return null;
}

// ---- OpenAI -> Anthropic

/**
 * Reads the parts of an answer and gives the events that Claude Code expects. Text goes on at once. A tool call goes on
 * when it is complete, because several calls can arrive mixed together.
 * @param {string} model @param {(event: Obj) => void} emit @param {(id: string, extra: Obj) => void} keep
 */
export function translator(model, emit, keep) {
  /** @type {Map<number, { id: string, name: string, args: string, extra: Obj }>} */
  const calls = new Map();
  /** @type {Usage} */
  const usage = { input: 0, cached: 0, output: 0 };
  let started = false, index = 0, textOpen = false, finish = '', thought = '', letters = 0, counted = false, field = '';
  const start = () => {
    if (started) return;
    started = true;
    emit({ type: 'message_start', message: { id: `msg_${crypto.randomBytes(12).toString('hex')}`, type: 'message', role: 'assistant', model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } } });
  };
  const closeText = () => { if (textOpen) { emit({ type: 'content_block_stop', index }); index += 1; textOpen = false; } };
  return {
    usage,
    /** @param {Obj} chunk */
    add(chunk) {
      const u = obj(chunk['usage']);
      if (u['prompt_tokens'] !== undefined) {
        counted = true;
        usage.cached = num(obj(u['prompt_tokens_details'])['cached_tokens'] ?? u['prompt_cache_hit_tokens']);
        usage.input = Math.max(0, num(u['prompt_tokens']) - usage.cached);
        usage.output = num(u['completion_tokens']);
      }
      const choice = obj(list(chunk['choices'])[0]), d = obj(choice['delta'] ?? choice['message']);
      if (choice['finish_reason']) finish = str(choice['finish_reason']);
      for (const k of ['reasoning_content', 'reasoning']) if (str(d[k]) && (!field || field === k)) { field = k; thought += str(d[k]); letters += str(d[k]).length; }
      const text = typeof d['content'] === 'string' ? d['content'] : readable(d['content']).text;
      if (text) {
        start();
        letters += text.length;
        if (!textOpen) { textOpen = true; emit({ type: 'content_block_start', index, content_block: { type: 'text', text: '' } }); }
        emit({ type: 'content_block_delta', index, delta: { type: 'text_delta', text } });
      }
      for (const [n, c] of list(d['tool_calls']).map(obj).entries()) {
        const f = obj(c['function']);
        // Some services number every call with 0 and only give a new id.
        let at = c['index'] === undefined ? n : num(c['index']);
        if (str(c['id']) && calls.has(at) && calls.get(at)?.id !== c['id']) at = calls.size;
        else if (!str(c['id']) && !calls.has(at) && calls.size) at = calls.size - 1;
        const call = calls.get(at) ?? { id: '', name: '', args: '', extra: {} };
        call.id ||= str(c['id']);
        call.name ||= str(f['name']);
        const more = typeof f['arguments'] === 'string' ? f['arguments'] : f['arguments'] ? JSON.stringify(f['arguments']) : '';
        call.args += more;
        letters += more.length;
        if (c['extra_content']) call.extra = { extra_content: c['extra_content'] };
        calls.set(at, call);
      }
    },
    /** @param {number} asked Letters of the request, for services that do not count the tokens. */
    end(asked) {
      start();
      closeText();
      for (const c of calls.values()) {
        const id = c.id || `call_${crypto.randomBytes(12).toString('hex')}`, args = parse(c.args || '{}');
        if (thought || Object.keys(c.extra).length) keep(id, { message: thought && field === 'reasoning_content' ? { reasoning_content: thought } : {}, call: c.extra });
        emit({ type: 'content_block_start', index, content_block: { type: 'tool_use', id, name: c.name, input: {} } });
        // Broken arguments go on as they are described here. Claude Code then tells the model that its call was wrong.
        emit({ type: 'content_block_delta', index, delta: { type: 'input_json_delta', partial_json: JSON.stringify(typeof args === 'object' && args !== null ? args : { not_valid_json: c.args.slice(0, 500) }) } });
        emit({ type: 'content_block_stop', index });
        index += 1;
      }
      if (!counted) { usage.input = Math.ceil(asked / 4); usage.output = Math.ceil(letters / 4); }
      const reason = calls.size ? 'tool_use' : finish === 'length' ? 'max_tokens' : finish === 'content_filter' ? 'refusal' : 'end_turn';
      emit({ type: 'message_delta', delta: { stop_reason: reason, stop_sequence: null }, usage: { input_tokens: usage.input, cache_read_input_tokens: usage.cached, cache_creation_input_tokens: 0, output_tokens: usage.output } });
      emit({ type: 'message_stop' });
    },
  };
}

/** Puts the events together again, for a request that did not ask for a stream. @param {Obj[]} events @returns {Obj} */
export function joined(events) {
  const message = { ...obj(obj(events.find((e) => e['type'] === 'message_start'))['message']) };
  /** @type {Obj[]} */ const content = [];
  for (const e of events) {
    const at = num(e['index']), block = content[at], d = obj(e['delta']);
    if (e['type'] === 'content_block_start') content[at] = { ...obj(e['content_block']) };
    if (block && d['type'] === 'text_delta') block['text'] = str(block['text']) + str(d['text']);
    if (block && d['type'] === 'input_json_delta') block['input'] = parse(d['partial_json']);
    if (e['type'] === 'message_delta') Object.assign(message, d, { usage: e['usage'] });
  }
  return { ...message, content };
}

/** The data lines of an event stream. @param {ReadableStream<Uint8Array>} body @param {() => void} alive @returns {AsyncGenerator<string>} */
async function* dataLines(body, alive) {
  const decoder = new TextDecoder();
  let rest = '';
  for await (const piece of /** @type {AsyncIterable<Uint8Array>} */ (/** @type {unknown} */ (body))) {
    alive();
    rest += decoder.decode(piece, { stream: true });
    const lines = rest.split(/\r?\n/);
    rest = lines.pop() ?? '';
    for (const l of lines) if (l.startsWith('data:')) yield l.slice(5).trim();
  }
  if (rest.startsWith('data:')) yield rest.slice(5).trim();
}

const TYPES = /** @type {Record<number, string>} */ ({ 400: 'invalid_request_error', 401: 'authentication_error', 402: 'billing_error', 403: 'permission_error', 404: 'not_found_error', 413: 'request_too_large', 429: 'rate_limit_error', 529: 'overloaded_error' });

/**
 * Opens the gateway for one job.
 * @param {{ connection: ModelConnection, key: string, model: string, maxUsd: number, quietMs?: number }} options
 * @returns {Promise<{ url: string, password: string, close: () => Promise<void>, spent: () => number, tokens: () => Usage, overLimit: () => boolean, problem: () => string }>}
 */
export async function openGateway({ connection: c, key, model, maxUsd, quietMs = 600_000 }) {
  const password = crypto.randomBytes(32).toString('hex');
  /** @type {Usage} */
  const total = { input: 0, cached: 0, output: 0 };
  /** @type {Map<string, Obj>} */
  const kept = new Map();
  /** What this service refused before. @type {string[]} */
  const complaints = [];
  let problem = '';
  const spent = () => (c.price ? ((total.input + total.cached) * c.price.input + total.output * c.price.output) / 1e6 : 0);
  const overLimit = () => c.price !== null && spent() >= maxUsd;
  /** The key must not be seen in any message. @param {string} text */
  const clean = (text) => (key ? text.replaceAll(key, '[key]') : text).slice(0, 600);
  /** @param {http.ServerResponse} res @param {number} status @param {string} message @param {string | null} [after] */
  const refuse = (res, status, message, after) => {
    if (res.headersSent) { res.end(`event: error\ndata: ${JSON.stringify({ type: 'error', error: { type: 'api_error', message: clean(message) } })}\n\n`); return; }
    res.writeHead(status, { 'content-type': 'application/json', ...(after && /^\d+$/.test(after) && { 'retry-after': after }) });
    res.end(JSON.stringify({ type: 'error', error: { type: TYPES[status] ?? 'api_error', message: clean(message) } }));
  };
  /** @param {http.IncomingMessage} req @returns {Promise<string>} */
  const read = async (req) => {
    /** @type {Buffer[]} */ const parts = [];
    let size = 0;
    for await (const p of req) { size += /** @type {Buffer} */ (p).length; if (size > MAX_BODY) throw new RangeError('The request is too large.'); parts.push(/** @type {Buffer} */ (p)); }
    return Buffer.concat(parts).toString('utf8');
  };
  /** @param {http.IncomingMessage} req */
  const allowed = (req) => {
    const given = String(req.headers['x-api-key'] ?? req.headers.authorization ?? '').replace(/^Bearer /i, '');
    return crypto.timingSafeEqual(crypto.createHash('sha256').update(given).digest(), crypto.createHash('sha256').update(password).digest());
  };

  /** @param {http.IncomingMessage} req @param {http.ServerResponse} res */
  async function answer(req, res) {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (req.method === 'HEAD') { res.writeHead(200).end(); return; }
    if (!allowed(req)) { refuse(res, 401, 'Wrong password for the gateway.'); return; }
    if (req.method !== 'POST' || !/^\/v1\/messages(\/count_tokens)?$/.test(url.pathname)) { refuse(res, 404, 'The gateway has only /v1/messages.'); return; }
    const raw = await read(req), body = parse(raw);
    if (typeof body !== 'object' || body === null || Array.isArray(body)) { refuse(res, 400, 'The request is not JSON.'); return; }
    if (url.pathname.endsWith('/count_tokens')) { res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ input_tokens: Math.ceil(raw.length / 4) })); return; }
    if (overLimit()) { refuse(res, 400, 'The cost limit of this job was reached.'); return; }

    const stop = new AbortController();
    let clock = setTimeout(() => stop.abort(new Error('silent')), quietMs);
    const alive = () => { clearTimeout(clock); clock = setTimeout(() => stop.abort(new Error('silent')), quietMs); };
    res.on('close', () => { if (!res.writableEnded) stop.abort(new Error('closed')); });
    try {
      if (c.speaks === 'anthropic') await pass(req, res, url.search, /** @type {Obj} */ (body), stop.signal, alive);
      else await translate(res, /** @type {Obj} */ (body), raw.length, stop.signal, alive);
    } finally { clearTimeout(clock); }
  }

  /** @param {string} address @param {Record<string, string>} headers @param {Obj} body @param {AbortSignal} signal */
  const send = (address, headers, body, signal) => fetch(address, {
    // "error": a service that sends us to another address must not get the key and the code there.
    method: 'POST', redirect: 'error', signal, headers: { 'content-type': 'application/json', ...headers, ...keyHeaders(c, key) }, body: JSON.stringify(body),
  });
  /** @param {string} text */
  const reasonOf = (text) => { const o = obj(parse(text)), e = o['error'] ?? obj(list(parse(text))[0])['error']; return str(obj(e)['message']) || str(e) || str(o['message']) || text.slice(0, 300); };
  /** @param {http.ServerResponse} res @param {Response} r @param {string} text */
  const failed = (res, r, text) => { problem = clean(`${c.name} answered ${r.status}. ${reasonOf(text)}`); refuse(res, r.status, problem, r.headers.get('retry-after')); };

  /** @param {http.IncomingMessage} req @param {http.ServerResponse} res @param {string} search @param {Obj} body @param {AbortSignal} signal @param {() => void} alive */
  async function pass(req, res, search, body, signal, alive) {
    /** @type {Record<string, string>} */
    const headers = { 'anthropic-version': String(req.headers['anthropic-version'] ?? '2023-06-01') };
    if (req.headers['anthropic-beta']) headers['anthropic-beta'] = String(req.headers['anthropic-beta']);
    const r = await send(`${c.url}/v1/messages${search}`, headers, { ...body, model }, signal);
    if (!r.ok || !r.body) { failed(res, r, await r.text()); return; }
    /** @param {Obj} u */
    const count = (u) => { total.input += num(u['input_tokens']) + num(u['cache_creation_input_tokens']); total.cached += num(u['cache_read_input_tokens']); };
    const type = r.headers.get('content-type') ?? '';
    if (!type.includes('event-stream')) {
      const text = await r.text(), u = obj(obj(parse(text))['usage']);
      count(u);
      total.output += num(u['output_tokens']);
      res.writeHead(200, { 'content-type': 'application/json' }).end(text);
      return;
    }
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
    let first = {}, last = {};
    for await (const d of dataLines(r.body, alive)) {
      const e = obj(parse(d));
      if (e['type'] === 'message_start') first = obj(obj(e['message'])['usage']);
      if (e['type'] === 'message_delta') last = obj(e['usage']);
      if (str(e['type'])) res.write(`event: ${str(e['type'])}\ndata: ${d}\n\n`);
    }
    const u = { ...first, ...last };
    count(u);
    total.output += num(obj(u)['output_tokens']);
    res.end();
  }

  /** @param {http.ServerResponse} res @param {Obj} body @param {number} asked @param {AbortSignal} signal @param {() => void} alive */
  async function translate(res, body, asked, signal, alive) {
    /** @type {Obj} */
    let request = toOpenAi(body, model, kept);
    for (const old of complaints) request = simpler(request, old) ?? request;
    let r = await send(`${c.url}/chat/completions`, {}, request, signal);
    for (let n = 0; n < 4 && (r.status === 400 || r.status === 422); n += 1) {
      const text = await r.text(), next = simpler(request, reasonOf(text));
      if (!next) { failed(res, r, text); return; }
      complaints.push(reasonOf(text));
      request = next;
      r = await send(`${c.url}/chat/completions`, {}, request, signal);
    }
    if (!r.ok || !r.body) { failed(res, r, await r.text()); return; }
    const stream = body['stream'] === true;
    /** @type {Obj[]} */ const events = [];
    // While a long tool call is written, nothing can be sent. The sign of life keeps Claude Code waiting.
    const ping = setInterval(() => { if (stream && res.headersSent) res.write('event: ping\ndata: {"type":"ping"}\n\n'); }, 10_000);
    try {
      if (stream) res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
      const t = translator(model, (e) => { if (stream) res.write(`event: ${str(e['type'])}\ndata: ${JSON.stringify(e)}\n\n`); else events.push(e); }, (id, extra) => kept.set(id, extra));
      let heard = false;
      /** @param {Obj} chunk */
      const take = (chunk) => { if (chunk['error']) throw new ServiceError(reasonOf(JSON.stringify(chunk))); heard ||= list(chunk['choices']).length > 0; t.add(chunk); };
      if ((r.headers.get('content-type') ?? '').includes('event-stream')) { for await (const d of dataLines(r.body, alive)) if (d && d !== '[DONE]') take(obj(parse(d))); } else take(obj(parse(await r.text())));
      if (!heard) throw new ServiceError('the answer was empty');
      t.end(asked);
      total.input += t.usage.input; total.cached += t.usage.cached; total.output += t.usage.output;
      if (stream) res.end(); else res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(joined(events)));
    } finally { clearInterval(ping); }
  }

  const server = http.createServer((req, res) => {
    answer(req, res).catch((/** @type {unknown} */ e) => {
      if (res.destroyed || res.writableEnded) return;
      if (e instanceof RangeError) { refuse(res, 413, e.message); return; }
      const cause = e instanceof Error && e.cause instanceof Error ? ` ${e.cause.message}` : '';
      problem = clean(`${c.name} did not answer: ${e instanceof Error ? e.message : String(e)}${cause}`);
      refuse(res, 502, problem);
    });
  });
  server.requestTimeout = 0;
  await new Promise((done, no) => { server.once('error', no); server.listen(0, '127.0.0.1', () => done(undefined)); });
  const address = server.address();
  const port = typeof address === 'object' && address !== null ? address.port : 0;
  return {
    url: `http://127.0.0.1:${port}`, password, spent, overLimit, tokens: () => ({ ...total }), problem: () => problem,
    close: () => new Promise((done) => { server.close(() => done()); server.closeAllConnections(); }),
  };
}
