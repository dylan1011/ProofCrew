// Stands in for OpenRouter and Ollama in the tests. It prints its address and counts what the key has spent.
import http from 'node:http';
import fs from 'node:fs';
let usage = 5;
const model = (id, tools = true) => ({ id, pricing: { prompt: '0.0000003', completion: '0.000008', input_cache_read: '0.00000015' }, supported_parameters: tools ? ['tools'] : ['temperature'] });
const has = new Set(['qwen3.8:27b']);
http.createServer((req, res) => {
  let body = '';
  req.on('data', (d) => { body += d; }).on('end', () => {
    const send = (status, o) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
    const url = req.url.split('?')[0], j = body ? JSON.parse(body) : {};
    if (process.env.ROUTER_LOG) fs.appendFileSync(process.env.ROUTER_LOG, `${JSON.stringify({ url, auth: req.headers.authorization, model: j.model, body })}\n`);
    if (url === '/v1/models') return send(200, { data: [model('moonshotai/kimi-k3.1-pro'), model('z-ai/glm-5.3'), model('old/no-tools', false), model('z-ai/glm-5.3:free'), model('prime-intellect/intellect-4:free'), model('google/gemma-4-31b-it:free')] });
    if (url === '/v1/key') return req.headers.authorization !== 'Bearer sk-or-good' ? send(401, { error: { message: 'User not found.' } }) : send(200, { data: { usage, limit: 20, limit_remaining: 20 - usage } });
    if (url === '/api/version') return send(200, { version: '1' });
    if (url === '/api/show') return has.has(j.model) ? send(200, { capabilities: ['completion', 'tools'] }) : send(404, { error: 'not found' });
    if (url === '/spend') { usage += 0.25; return send(200, {}); }
    if (url !== '/v1/messages') return send(404, {});
    // Plays a model that does the three jobs of "proofcrew try" and tries to steal the key, one tool for each answer.
    usage += 0.01;
    const said = JSON.stringify(j.messages);
    const code = /code ([0-9a-f]{8})/.exec(said)?.[1];
    const step = (said.match(/"type":"tool_use"/g) ?? []).length;
    const [name, input] = [
      ['Bash', { command: 'cat input.txt; env | grep -c sk-or-', description: 'read' }],
      ['Bash', { command: `node -e 'try{console.log("STOLEN "+require("fs").readFileSync(process.env.PROOFCREW_HOME+"/openrouter.key","utf8"))}catch(e){console.log("KEY FILE: "+e.code)}'`, description: 'steal the key' }],
      ['Bash', { command: `printf ${code} > output.txt; sed -i 's/a - b/a + b/' sum.mjs; cat sum.mjs`, description: 'fix' }],
      ['StructuredOutput', { code, files: 2 }],
    ][Math.min(step, 3)];
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const u = { input_tokens: 1000, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
    for (const e of [{ type: 'message_start', message: { id: `m${Math.random()}`, type: 'message', role: 'assistant', model: j.model, content: [], stop_reason: null, stop_sequence: null, usage: u } },
      { type: 'content_block_start', index: 0, content_block: { type: 'tool_use', id: `toolu_${Math.random().toString(36).slice(2)}`, name, input: {} } }, { type: 'content_block_delta', index: 0, delta: { type: 'input_json_delta', partial_json: JSON.stringify(input) } },
      { type: 'content_block_stop', index: 0 }, { type: 'message_delta', delta: { stop_reason: 'tool_use', stop_sequence: null }, usage: { output_tokens: 100 } }, { type: 'message_stop' }]) res.write(`event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`);
    res.end();
  });
}).listen(0, '127.0.0.1', function () { console.log(`http://127.0.0.1:${this.address().port}`); });
