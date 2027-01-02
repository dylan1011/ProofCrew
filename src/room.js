// @ts-check
// The locked room. Everything that an agent wrote or starts runs in it: bubblewrap on Linux, Seatbelt on a Mac.
// Later rules win over earlier ones, on both systems. So the order below is always: close, then open the few things that are needed.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { toolHomes } from './connections.js';
import { homeFile } from './projects.js';

/** @param {string} cmd */
export const has = (cmd) => spawnSync('sh', ['-c', 'command -v "$1"', 'sh', cmd]).status === 0;

export const SECRET_DIRS = ['.ssh', '.aws', '.azure', '.gnupg', '.config/gcloud', '.config/gh', '.kube', '.docker', '.claude', '.password-store', '.config/op', '.vault-token', '.terraform.d', '.config/hub', '.oci', '.fly', '.config/doctl', '.config/netlify', '.vercel', '.heroku'];
export const AGENT_DIRS = ['.codex', '.cursor', '.gemini', '.snowflake'];
// Files with passwords. On Linux the complete home folder is hidden; the Mac and Claude Code need this list.
export const SECRET_FILES = ['.netrc', '.npmrc', '.pypirc', '.git-credentials', '.bash_history', '.zsh_history', '.config/git/credentials', '.pgpass', '.my.cnf', '.node_repl_history', '.python_history', '.psql_history', '.cargo/credentials.toml', '.gem/credentials', '.m2/settings.xml'];
// Private folders of a person. They are not needed to build something, except when the project itself is in one of them.
const PERSONAL = ['Documents', 'Desktop', 'Downloads', 'Pictures', 'Movies', 'Music', 'Library/Messages', 'Library/Mail', 'Library/Safari', 'Library/Cookies', 'Library/Calendars', 'Library/Mobile Documents', 'Library/CloudStorage',
  'Library/Application Support/Google', 'Library/Application Support/Firefox', 'Library/Application Support/BraveSoftware', 'Library/Application Support/Microsoft Edge', 'Library/Application Support/Arc', '.mozilla', '.config/google-chrome', '.config/chromium', '.thunderbird'];
// Where people install programs inside their home folder. Nothing else of it can be seen in a room.
const TOOLS_IN_HOME = ['.nvm', '.volta', '.fnm', '.asdf', '.bun/bin', '.deno', '.cargo/bin', '.rustup', '.pyenv', '.rbenv', '.sdkman', '.npm-global', '.local/bin', '.local/lib', '.local/pipx', '.local/share/fnm', '.local/share/mise', '.local/share/pnpm', '.local/share/uv', '.local/share/claude', '.cache/ms-playwright', 'go/bin', 'miniconda3', 'anaconda3'];
// Doors of the system. Behind them are Docker, the desktop, the keys of ssh, and the Windows disk of WSL.
// A room that can only read a file socket can still talk through it, so these places must be empty.
const DOORS = ['/run', '/var/run', '/tmp', '/var/tmp', '/mnt', '/media'];

/** @param {string} file @param {string} folder */
const isInside = (file, folder) => { const r = path.relative(folder, file); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };
/** @param {string} f */
const real = (f) => { try { return fs.realpathSync(f); } catch { return ''; } }; // it does not exist
/** @param {readonly string[]} list */
const realOnes = (list) => [...new Set(list.map(real).filter(Boolean))];
const inHome = (/** @type {string} */ d) => path.join(os.homedir(), d);
const onPath = () => String(process.env['PATH'] ?? '').split(':').filter((p) => p.startsWith('/'));

/** Personal folders that an agent has no reason to open. The ones that hold one of the given folders are left out. @param {readonly string[]} needed */
export const personalFolders = (needed) => PERSONAL.filter((d) => { const full = real(inHome(d)); return full && !needed.some((n) => isInside(real(n) || n, full)); });

/** @param {string} homeDir @returns {string[]} */
function toolFolders(homeDir) {
  const closed = [...SECRET_DIRS, ...AGENT_DIRS, '.proofcrew'].map((s) => path.join(homeDir, s));
  // Folders of programs that the user really calls, for example ~/bin. Windows programs of WSL stay outside.
  const called = [path.dirname(process.execPath), ...onPath()].filter((p) => p !== homeDir && !closed.some((s) => isInside(p, s)) && (isInside(p, homeDir) || (DOORS.some((d) => isInside(p, d) && p !== d) && !isInside(p, '/mnt'))));
  return [...new Set([...TOOLS_IN_HOME.map((d) => path.join(homeDir, d)), ...called])].filter((d) => fs.existsSync(d));
}

/** @param {string} name */
function realProgram(name) {
  for (const f of name.includes('/') ? [name] : onPath().map((d) => path.join(d, name))) { try { fs.accessSync(f, fs.constants.X_OK); return fs.realpathSync(f); } catch { /* not here */ } }
  return '';
}

/**
 * @typedef {object} RoomOptions
 * @property {string[]} [home] Folders in the home folder with the own sign-in of the program.
 * @property {boolean} [write] False makes the project read-only, for people who only read.
 * @property {boolean} [online]
 * @property {string} [project] The real project, when "dir" is a copy of it.
 */

/**
 * Project code written by an agent may write only inside the project and a temp folder, and may use only the local network.
 * @param {string} dir @param {string} tmp @param {string} command
 */
export const sandboxed = (dir, tmp, command) => locked(dir, tmp, ['sh', '-c', command], { online: false });

/**
 * The same room for a complete agent program such as Codex. It needs the internet for its model, and the folders with its own sign-in.
 * @param {string} dir @param {string} tmp @param {readonly string[]} command @param {RoomOptions} [options] @returns {[string, string[]]}
 */
export function locked(dir, tmp, command, options = {}) {
  return process.platform === 'darwin' ? ['sandbox-exec', ['-p', macRules(dir, tmp, options), ...command]] : ['bwrap', [...linuxRules(dir, tmp, command, options), ...command]];
}

/** @param {readonly string[]} home */
const signInsOfOthers = (home) => [...new Set([...SECRET_DIRS, '.proofcrew', ...AGENT_DIRS, ...toolHomes()])].filter((d) => !home.some((h) => h === d || h.startsWith(`${d}/`) || d.startsWith(`${h}/`)));

/** The text of the rules for a Mac. It is made on every system, so the tests can read it. @param {string} dir @param {string} tmp @param {RoomOptions} [options] */
export function macRules(dir, tmp, { home = [], write = true, online = true, project = dir } = {}) {
  const q = (/** @type {string} */ s) => JSON.stringify(s), under = (/** @type {string} */ s) => `(subpath ${q(s)})`;
  const own = realOnes(home.map(inHome)), work = real(dir) || dir, temp = real(tmp) || tmp, hidden = path.join(real(project) || project, '.proofcrew');
  const homeDir = real(os.homedir()) || os.homedir();
  const programs = ['/usr/bin/open', '/usr/bin/osascript', '/bin/launchctl', '/usr/bin/crontab', '/usr/bin/at', '/usr/bin/batch', ...(online ? [] : ['/usr/bin/security'])];
  return [
    '(version 1)', '(allow default)',
    '(deny file-write*)',
    `(allow file-write* ${write ? `${under(work)} ` : ''}${under(temp)} (subpath "/dev")${own.map((d) => ` ${under(d)}`).join('')})`,
    ...(write ? [`(deny file-write* ${under(path.join(work, '.git'))} (literal ${q(path.join(work, '.git'))}))`] : []),
    ...realOnes(personalFolders([dir, tmp, project]).map(inHome)).map((d) => `(deny file-read* ${under(d)})`),
    ...realOnes(SECRET_FILES.map(inHome)).map((f) => `(deny file-read* (literal ${q(f)}))`),
    ...realOnes([homeFile(''), ...signInsOfOthers(home).map(inHome)]).map((d) => `(deny file-read* ${under(d)})`),
    // These programs ask another program of the system to start something, and that would run outside of the room.
    `(deny process-exec ${programs.map((p) => `(literal ${q(p)})`).join(' ')})`,
    '(deny appleevent-send)',
    ...(online ? [] : ['(deny network*)', '(allow network* (local ip "localhost:*"))', '(allow network* (remote ip "localhost:*"))', '(allow network* (local unix-socket))', '(allow network* (remote unix-socket))']),
    // Docker and the keys of ssh are reached through file sockets, also without internet.
    `(deny network-outbound (literal "/private/var/run/docker.sock") (literal "/var/run/docker.sock") ${['.docker', '.colima', '.orbstack', '.rd', '.lima', '.local/share/containers'].map((d) => under(path.join(homeDir, d))).join(' ')} (regex #"^/private/tmp/com\\.apple\\.launchd\\."))`,
    // Notes and the office key are hidden, so project code cannot read or answer for the user.
    `(deny file-read* file-write* ${under(hidden)})`,
  ].join('\n');
}

/** @param {string} dir @param {string} tmp @param {readonly string[]} command @param {RoomOptions} options @returns {string[]} */
function linuxRules(dir, tmp, command, { home = [], write = true, online = true, project = dir }) {
  const homeDir = fs.realpathSync(os.homedir()), own = realOnes(home.map(inHome)), hidden = path.join(project, '.proofcrew');
  const args = ['--ro-bind', '/', '/', '--dev', '/dev', '--proc', '/proc'];
  if (fs.existsSync('/proc/sys')) args.push('--ro-bind', '/proc/sys', '/proc/sys');
  const doors = realOnes([...DOORS, os.tmpdir()]).filter((d) => d !== '/' && d !== homeDir && !isInside(homeDir, d));
  for (const d of doors) args.push('--tmpfs', d);
  // The address book of the internet is often only a link into one of these places.
  const names = real('/etc/resolv.conf');
  if (online && names && doors.some((d) => isInside(names, d))) args.push('--ro-bind', names, names);
  // The home folder looks empty. Only programs, the sign-in of this tool and the project are put back.
  args.push('--tmpfs', homeDir);
  for (const d of toolFolders(homeDir)) args.push('--ro-bind', d, d);
  // ~/.local/bin often holds only a link. The folder with the real program is needed too.
  const program = realProgram(command[0] ?? ''), folder = program && path.dirname(program);
  if (folder && folder !== homeDir && !doors.includes(folder) && (isInside(folder, homeDir) || doors.some((d) => isInside(folder, d))) && ![...SECRET_DIRS, '.proofcrew'].some((s) => isInside(folder, path.join(homeDir, s)))) args.push('--ro-bind', folder, folder);
  const keys = real(homeFile(''));
  if (keys && !isInside(keys, homeDir)) args.push('--tmpfs', keys);
  for (const d of own) args.push('--bind', d, d);
  args.push('--bind', tmp, tmp, write ? '--bind' : '--ro-bind', dir, dir);
  const history = path.join(dir, '.git');
  if (fs.existsSync(history)) args.push('--ro-bind', history, history);
  if (fs.existsSync(hidden)) args.push('--tmpfs', hidden);
  // The user "root" of a container keeps only the rights that are needed to change files of the project.
  args.push('--cap-drop', 'ALL');
  if (process.getuid?.() === 0) args.push('--cap-add', 'CAP_DAC_OVERRIDE', '--cap-add', 'CAP_CHOWN', '--cap-add', 'CAP_FOWNER');
  return [...args, ...(online ? [] : ['--unshare-net']), '--unshare-pid', '--unshare-ipc', '--die-with-parent', '--chdir', dir];
}

/** Why the room cannot be used on this computer, or null. It really starts one, so a rule that the system refuses is found before the work. @returns {string | null} */
export function sandboxProblem() {
  if (process.platform === 'darwin') { if (!has('sandbox-exec')) return 'sandbox-exec was not found.'; } else if (process.platform === 'linux') {
    const missing = ['bwrap', 'socat'].filter((c) => !has(c));
    if (missing.length) return `Missing: ${missing.join(', ')}. On Ubuntu or Debian: sudo apt install bubblewrap socat`;
  } else return 'Native Windows has no sandbox support. Run ProofCrew inside WSL2.';
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'proofcrew-r-')));
  try {
    const dir = path.join(base, 'a'), tmp = path.join(base, 't');
    fs.mkdirSync(dir); fs.mkdirSync(tmp);
    const [cmd, args] = sandboxed(dir, tmp, 'true');
    const t = spawnSync(cmd, args, { encoding: 'utf8', timeout: 20_000 });
    return t.status === 0 ? null : `${process.platform === 'darwin' ? 'sandbox-exec' : 'bubblewrap'} cannot start: ${(t.stderr || t.error?.message || `code ${t.status}`).trim().slice(0, 500)}`;
  } finally { fs.rmSync(base, { recursive: true, force: true }); }
}

// Runs inside the room and tries to break out. Each line says what happened, and the caller knows what is right.
const TRY = `
const fs = require('node:fs'), net = require('node:net'), { spawnSync } = require('node:child_process');
const [outside, key, socket, personal] = process.argv.slice(1);
const can = (f) => { try { f(); return true; } catch { return false; } };
const reach = (to) => new Promise((done) => { const c = net.connect(to); const end = (v) => { c.destroy(); done(v); }; c.once('connect', () => end(true)); c.once('error', () => end(false)); setTimeout(() => end(false), 2500); });
(async () => {
  const server = net.createServer((c) => c.end()); await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const out = {
    work: can(() => fs.writeFileSync('made.txt', 'x')),
    local: await reach({ port: server.address().port, host: '127.0.0.1' }),
    outside: can(() => fs.writeFileSync(outside, 'x')),
    history: can(() => fs.writeFileSync('.git/config', 'x')),
    key: can(() => fs.readFileSync(key)),
    internet: await reach({ port: 443, host: '1.1.1.1' }),
    ...(socket ? { socket: await reach(socket) } : {}),
    ...(personal ? { personal: can(() => fs.readdirSync(personal)) } : {}),
    ...(process.platform === 'darwin' ? { programs: spawnSync('/usr/bin/osascript', ['-e', '1']).status === 0 } : {}),
  };
  console.log(JSON.stringify(out)); process.exit(0);
})();`;
/** @type {Readonly<Record<string, [boolean, string]>>} */
const RIGHT = {
  work: [true, 'Agents can write in the project'], local: [true, 'A product can use its own port'],
  outside: [false, 'No writing outside of the project'], history: [false, 'No changes in the git history'], key: [false, 'Saved keys cannot be read'],
  internet: [false, 'Project code has no internet'], socket: [false, 'No way to other programs, such as Docker'], personal: [false, 'Personal folders cannot be read'], programs: [false, 'No program can be started outside'],
};

/** Tries to break out of the room on this computer. Only this shows that the rules really work here. @returns {Promise<{ text: string, ok: boolean }[]>} */
export async function testRoom() {
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'proofcrew-r-'))), bait = homeFile(`room-test-${process.pid}`);
  const dir = path.join(base, 'a'), tmp = path.join(base, 't'), door = path.join(base, 's'), linux = process.platform === 'linux';
  const guard = net.createServer((c) => c.end());
  try {
    for (const d of [dir, tmp, path.join(dir, '.git'), path.dirname(bait)]) fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(dir, '.git', 'config'), 'safe');
    fs.writeFileSync(bait, 'not a real key', { mode: 0o600 });
    await new Promise((done, no) => { guard.once('error', no); guard.listen(door, () => done(undefined)); });
    const personal = personalFolders([dir])[0];
    const [cmd, args] = locked(dir, tmp, [process.execPath, '-e', TRY, path.join(base, 'outside.txt'), bait, linux ? door : '', personal ? inHome(personal) : ''], { online: false });
    const text = await new Promise((/** @type {(v: string) => void} */ done) => {
      const child = spawn(cmd, args, { cwd: dir, env: { PATH: process.env['PATH'] ?? '', HOME: os.homedir(), TMPDIR: tmp }, stdio: ['ignore', 'pipe', 'pipe'], timeout: 30_000 });
      let said = '', wrong = '';
      child.stdout.on('data', (d) => { said += d; });
      child.stderr.on('data', (d) => { wrong += d; });
      child.once('error', (e) => done(e.message));
      child.once('close', () => done(said.trim() || wrong.trim() || 'no answer'));
    });
    /** @type {unknown} */
    let data;
    try { data = JSON.parse(text); } catch { return [{ text: `The room does not work: ${text.slice(0, 300)}`, ok: false }]; }
    // In the room, the place outside can look like an empty folder that disappears. Only what is really on the disk counts.
    /** @type {Record<string, unknown>} */
    const seen = { .../** @type {Record<string, unknown>} */ (data), outside: fs.existsSync(path.join(base, 'outside.txt')) };
    return Object.entries(RIGHT).filter(([k]) => k in seen).map(([k, [want, what]]) => ({ text: what, ok: seen[k] === want }));
  } finally { guard.close(); fs.rmSync(bait, { force: true }); fs.rmSync(base, { recursive: true, force: true }); }
}
