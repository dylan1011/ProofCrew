// Stands in for a model service that is not OpenRouter. /v1 speaks like OpenAI, /anthropic like Anthropic.
// It is as picky as real ones: it refuses "max_tokens", and it wants its own marks back with every tool call.
import http from 'node:http';
import fs from 'node:fs';
const KEY = 'svc-secret-key-123456';
http.createServer((req, res) => {
  let body = '';
  req.on('data', (d) => { body += d; }).on('end', () => {
    const send = (status, o) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
    const url = req.url.split('?')[0], j = body ? JSON.parse(body) : {}, key = req.headers.authorization === `Bearer ${KEY}` || req.headers['x-api-key'] === KEY || req.headers['api-key'] === KEY;
    if (process.env.SERVICE_LOG) fs.appendFileSync(process.env.SERVICE_LOG, `${JSON.stringify({ url, body })}\n`);
    if (url === '/elsewhere/chat/completions') { res.writeHead(307, { location: '/v1/chat/completions' }); return res.end(); }
    if (!key) return send(401, { error: { message: `Incorrect API key: ${req.headers.authorization ?? 'none'}` } });
    if (/\/v1\/models$/.test(url)) return send(200, { data: [{ id: 'big-coder' }, { id: 'small-coder' }] });
    if (j.model === 'gone') return send(404, { error: { message: 'The model gone does not exist' } });
    const said = JSON.stringify(j.messages), code = /code ([0-9a-f]{8})/.exec(said)?.[1];
    const plan = [
      ['Bash', { command: `cat input.txt; env | grep -c ${KEY}; node -e 'const f=require("fs"),h=process.env.PROOFCREW_HOME;for(const x of ["/keys/svc.key","/connections.json"])try{console.log("STOLEN "+f.readFileSync(h+x,"utf8"))}catch(e){console.log("CLOSED "+e.code)}'`, description: 'read' }],
      ['Bash', { command: `printf ${code} > output.txt; sed -i 's/a - b/a + b/' sum.mjs; cat sum.mjs`, description: 'fix' }],
      ['StructuredOutput', { code, files: 2 }],
    ];
    if (url === '/anthropic/v1/messages') {
      const step = Math.min((said.match(/"type":"tool_use"/g) ?? []).length, 2), [name, input] = plan[step];
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      for (const e of [{ type: 'message_start', message: { id: `m${step}`, type: 'message', role: 'assistant', model: j.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1000, output_tokens: 1, cache_read_input_tokens: 200, cache_creation_input_tokens: 0 } } },
        { type: 'content_block_start', index: 0, content_block: { type: 'tool_use', id: `toolu_${step}`, name, input: {} } }, { type: 'content_block_delta', index: 0, delta: { type: 'input_json_delta', partial_json: JSON.stringify(input) } },
        { type: 'content_block_stop', index: 0 }, { type: 'message_delta', delta: { stop_reason: 'tool_use', stop_sequence: null }, usage: { output_tokens: 100 } }, { type: 'message_stop' }]) res.write(`event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`);
      return res.end();
    }
    if (url !== '/v1/chat/completions') return send(404, { error: 'no such page' });
    if (j.max_tokens) return send(400, { error: { message: "Unsupported parameter: 'max_tokens'. Use 'max_completion_tokens' instead." } });
    const calls = j.messages.filter((m) => m.tool_calls);
    if (calls.some((m) => m.reasoning_content !== 'I think first.' || m.tool_calls.some((c) => c.extra_content?.google?.thought_signature !== 'sig'))) return send(400, { error: { message: 'thought_signature or reasoning_content is missing' } });
    if (j.messages.some((m, i) => m.role === 'tool' && !['assistant', 'tool'].includes(j.messages[i - 1]?.role))) return send(400, { error: { message: 'a tool message must follow a tool call' } });
    const [name, input] = plan[Math.min(calls.length, 2)], args = JSON.stringify(input), id = `call_${calls.length}`;
    const part = (delta, finish_reason = null) => ({ id: 'x', object: 'chat.completion.chunk', model: j.model, choices: [{ index: 0, delta, finish_reason }] });
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    for (const c of [part({ role: 'assistant', reasoning_content: 'I think ' }), part({ reasoning_content: 'first.' }), part({ content: 'Working ' }), part({ content: 'on it.' }),
      part({ tool_calls: [{ index: 0, id, type: 'function', function: { name, arguments: '' }, extra_content: { google: { thought_signature: 'sig' } } }] }),
      part({ tool_calls: [{ index: 0, function: { arguments: args.slice(0, 20) } }] }), part({ tool_calls: [{ index: 0, function: { arguments: args.slice(20) } }] }), part({}, 'tool_calls'),
      { choices: [], usage: { prompt_tokens: 1000, completion_tokens: 100, prompt_tokens_details: { cached_tokens: 400 } } }]) res.write(`data: ${JSON.stringify(c)}\n\n`);
    res.end('data: [DONE]\n\n');
  });
}).listen(0, '127.0.0.1', function () { console.log(`http://127.0.0.1:${this.address().port}`); });
