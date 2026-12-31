// Runs inside the locked room, next to the product. The room has no way out, so this small helper passes
// requests from one file socket to the port of the product. It is copied into the room and needs no other file.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';

const [, , socket, command] = process.argv;
if (!socket || !command) { process.stderr.write('room.mjs needs a socket and a command\n'); process.exit(2); }

const WANTED = Number(process.env.PORT) || 4300;
const said = new Set();
const child = spawn('sh', ['-c', command], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, PORT: String(WANTED), HOST: '127.0.0.1', BROWSER: 'none' } });
const listen = (from, to) => from.on('data', (data) => {
  to.write(data);
  for (const m of String(data).matchAll(/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1?\]|port)\D{0,3}(\d{2,5})\b/gi)) said.add(Number(m[1]));
});
listen(child.stdout, process.stdout);
listen(child.stderr, process.stderr);
child.on('exit', (code) => { process.stderr.write(`The product ended with code ${code}\n`); process.exit(code ?? 1); });

// On Linux the room has its own network, so every open port in this list belongs to the product.
function open() {
  const ports = [];
  for (const file of ['/proc/net/tcp', '/proc/net/tcp6']) {
    let text = '';
    try { text = fs.readFileSync(file, 'utf8'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    for (const line of text.split('\n').slice(1)) { const [, local, , state] = line.trim().split(/\s+/); if (state === '0A') ports.push(parseInt(local.split(':')[1], 16)); }
  }
  return ports;
}
const tryPort = (port, host) => new Promise((done) => {
  const c = net.connect({ port, host });
  c.once('connect', () => done(c));
  c.once('error', () => done(null));
});
async function connect() {
  const own = process.env.ROOM_OWN_NETWORK === '1' ? open() : [];
  const ports = [...new Set([...[...said].filter((p) => !own.length || own.includes(p)), ...(own.includes(WANTED) || !own.length ? [WANTED] : []), ...own])];
  for (const port of ports) for (const host of ['127.0.0.1', '::1']) { const c = await tryPort(port, host); if (c) return c; }
  return null;
}

const server = net.createServer({ pauseOnConnect: true }, async (from) => {
  from.on('error', () => from.destroy());
  const to = await connect();
  if (!to) { from.destroy(); return; }
  to.on('error', () => from.destroy());
  from.on('close', () => to.destroy());
  to.on('close', () => from.destroy());
  from.pipe(to).pipe(from);
});
server.listen(socket);
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => { child.kill('SIGTERM'); setTimeout(() => process.exit(0), 1500).unref(); });
