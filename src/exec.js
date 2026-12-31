// Runs commands with a time limit, a clean environment and (for project code) a sandbox.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { toolHomes } from './connections.js';
import { homeFile } from './projects.js';

export function has(cmd) {
  return spawnSync('sh', ['-c', `command -v "$1"`, 'sh', cmd]).status === 0;
}

const KEEP = 400_000;

/**
 * @param {string} cmd @param {string[]} args
 * @param {{ cwd?: string, env?: Record<string, string | undefined>, input?: string, timeoutMs?: number, shouldStop?: () => boolean, onStart?: (pid: number) => void, onEnd?: (pid: number) => void }} [options]
 * @returns {Promise<{ code: number, stdout: string, stderr: string, ended: string | null }>}
 */
export function run(cmd, args, { cwd, env, input, timeoutMs = 600_000, shouldStop, onStart, onEnd } = {}) {
  return new Promise((resolve) => {
    // detached puts the command in its own group, so servers it starts can be stopped too.
    const child = spawn(cmd, args, { cwd, env, detached: true, stdio: ['pipe', 'pipe', 'pipe'] });
    if (child.pid) onStart?.(child.pid);
    let stdout = '', stderr = '', ended = null, done = false;
    const kill = (sig) => { try { process.kill(-child.pid, sig); } catch { /* already gone */ } };
    const end = (why) => {
      if (ended) return;
      ended = why;
      kill('SIGTERM');
      setTimeout(() => kill('SIGKILL'), 5000).unref();
    };
    const timer = setTimeout(() => end('timeout'), timeoutMs);
    const poll = shouldStop && setInterval(() => { if (shouldStop()) end('stopped'); }, 1000);
    const finish = (code) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      clearInterval(poll);
      if (child.pid) onEnd?.(child.pid);
      kill('SIGKILL');
      resolve({ code, stdout, stderr, ended });
    };
    child.stdout.on('data', (d) => { stdout = (stdout + d).slice(-KEEP); });
    child.stderr.on('data', (d) => { stderr = (stderr + d).slice(-KEEP); });
    child.stdin.on('error', () => {});
    child.stdin.end(input ?? '');
    child.on('error', (e) => { stderr += e.message; finish(127); });
    // "exit" and not "close": a forgotten background server would keep "close" waiting forever.
    child.on('exit', (code) => setTimeout(() => finish(code ?? 1), 100));
  });
}

export function sandboxProblem() {
  if (process.platform === 'darwin') return has('sandbox-exec') ? null : 'sandbox-exec was not found.';
  if (process.platform === 'linux') {
    const missing = ['bwrap', 'socat'].filter((c) => !has(c));
    if (missing.length) return `Missing: ${missing.join(', ')}. On Ubuntu or Debian: sudo apt install bubblewrap socat`;
    const t = spawnSync('bwrap', ['--ro-bind', '/', '/', '--dev', '/dev', '--unshare-net', '--unshare-pid', 'true']);
    return t.status === 0 ? null : `bubblewrap cannot start: ${String(t.stderr).trim()}`;
  }
  return 'Native Windows has no sandbox support. Run ProofCrew inside WSL2.';
}

export const SECRET_DIRS = ['.ssh', '.aws', '.azure', '.gnupg', '.config/gcloud', '.config/gh', '.kube', '.docker', '.claude'];
export const AGENT_DIRS = ['.codex', '.cursor', '.gemini', '.snowflake'];

// Files with passwords. On Linux the complete home folder is hidden; the Mac and Claude Code need this list.
export const SECRET_FILES = ['.netrc', '.npmrc', '.pypirc', '.git-credentials', '.bash_history', '.zsh_history', '.config/git/credentials'];
// Where people install programs inside their home folder. Nothing else of it can be seen in a room.
const TOOLS_IN_HOME = ['.nvm', '.volta', '.fnm', '.asdf', '.bun/bin', '.deno', '.cargo/bin', '.rustup', '.pyenv', '.rbenv', '.sdkman', '.npm-global', '.local/bin', '.local/lib', '.local/pipx', '.local/share/fnm', '.local/share/mise', '.local/share/pnpm', '.local/share/uv', '.local/share/claude', '.cache/ms-playwright', 'go/bin', 'miniconda3', 'anaconda3'];
const isInside = (file, folder) => { const r = path.relative(folder, file); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };
function toolFolders(homeDir) {
  // Folders of programs that the user really calls, for example ~/bin.
  const called = [path.dirname(process.execPath), ...String(process.env.PATH ?? '').split(':')].filter((p) => p.startsWith('/') && isInside(p, homeDir) && p !== homeDir && ![...SECRET_DIRS, ...AGENT_DIRS, '.proofcrew'].some((s) => isInside(p, path.join(homeDir, s))));
  return [...new Set([...TOOLS_IN_HOME.map((d) => path.join(homeDir, d)), ...called])].filter((d) => fs.existsSync(d));
}

function realProgram(name) {
  for (const f of name.includes('/') ? [name] : String(process.env.PATH ?? '').split(':').map((d) => path.join(d, name))) { try { fs.accessSync(f, fs.constants.X_OK); return fs.realpathSync(f); } catch { /* not here */ } }
  return '';
}

// Project code written by an agent may write only inside the project and a temp folder,
// and may use only the local network.
export const sandboxed = (dir, tmp, command) => locked(dir, tmp, ['sh', '-c', command], { online: false });

// The same room for a complete agent program such as Codex. It needs the internet for its model, and the folders with its
// own sign-in. "write: false" makes the project read-only, for people who only read.
/** @returns {[string, string[]]} */
export function locked(dir, tmp, command, { home = [], write = true, online = true, project = dir } = {}) {
  const own = home.map((d) => path.join(os.homedir(), d)).filter((d) => fs.existsSync(d));
  const secrets = [...SECRET_DIRS, '.proofcrew', ...AGENT_DIRS, ...toolHomes()].filter((d) => !home.some((h) => h === d || h.startsWith(`${d}/`) || d.startsWith(`${h}/`))).map((d) => path.join(os.homedir(), d)).filter((d) => fs.existsSync(d));
  const guarded = ['.git'].map((d) => path.join(dir, d)).filter((d) => fs.existsSync(d));
  // Notes and the office key are hidden, so project code cannot read or answer for the user.
  const hidden = path.join(project, '.proofcrew');
  if (process.platform === 'darwin') {
    const q = (s) => JSON.stringify(s);
    const profile = [
      '(version 1)', '(allow default)',
      '(deny file-write*)',
      `(allow file-write* ${write ? `(subpath ${q(fs.realpathSync(dir))}) ` : ''}(subpath ${q(fs.realpathSync(tmp))}) (subpath "/dev")${own.map((d) => ` (subpath ${q(fs.realpathSync(d))})`).join('')})`,
      ...guarded.map((g) => `(deny file-write* (subpath ${q(fs.realpathSync(g))}))`),
      ...SECRET_FILES.map((f) => path.join(os.homedir(), f)).filter((f) => fs.existsSync(f)).map((f) => `(deny file-read* (literal ${q(fs.realpathSync(f))}))`),
      ...(fs.existsSync(homeFile('')) ? [`(deny file-read* (subpath ${q(fs.realpathSync(homeFile('')))}))`] : []),
      ...secrets.map((s) => `(deny file-read* (subpath ${q(fs.realpathSync(s))}))`),
      ...(fs.existsSync(hidden) ? [`(deny file-read* file-write* (subpath ${q(fs.realpathSync(hidden))}))`] : []),
      ...(online ? [] : ['(deny network*)', '(allow network* (local ip "localhost:*"))', '(allow network* (remote ip "localhost:*"))', '(allow network* (local unix-socket))', '(allow network* (remote unix-socket))']),
    ].join('\n');
    return ['sandbox-exec', ['-p', profile, ...command]];
  }
  const args = ['--ro-bind', '/', '/', '--dev', '/dev', '--proc', '/proc'];
  // The home folder looks empty. Only programs, the sign-in of this tool and the project are put back.
  const homeDir = fs.realpathSync(os.homedir());
  args.push('--tmpfs', homeDir);
  for (const d of toolFolders(homeDir)) args.push('--ro-bind', d, d);
  // ~/.local/bin often holds only a link. The folder with the real program is needed too.
  const program = realProgram(command[0]), folder = program && path.dirname(program);
  if (folder && folder !== homeDir && isInside(folder, homeDir) && ![...SECRET_DIRS, '.proofcrew'].some((s) => isInside(folder, path.join(homeDir, s)))) args.push('--ro-bind', folder, folder);
  const keys = homeFile('');
  if (!isInside(keys, homeDir) && fs.existsSync(keys)) args.push('--tmpfs', fs.realpathSync(keys));
  for (const d of own) args.push('--bind', d, d);
  args.push('--bind', tmp, tmp, write ? '--bind' : '--ro-bind', dir, dir);
  for (const g of guarded) args.push('--ro-bind', g, g);
  if (fs.existsSync(hidden)) args.push('--tmpfs', hidden);
  args.push(...(online ? [] : ['--unshare-net']), '--unshare-pid', '--unshare-ipc', '--die-with-parent', '--chdir', dir, ...command);
  return ['bwrap', args];
}

export async function runProjectCommand(dir, command, { sandbox, timeoutMs, shouldStop, onStart, onEnd }) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'proofcrew-'));
  // Tokens and keys in the user's environment are not passed to project code.
  const env = { CI: '1', TMPDIR: tmp, npm_config_cache: path.join(tmp, 'npm') };
  for (const k of ['PATH', 'HOME', 'LANG', 'LC_ALL', 'TERM', 'USER', 'SHELL']) if (process.env[k]) env[k] = process.env[k];
  try {
    const [cmd, args] = sandbox ? sandboxed(dir, tmp, command) : ['sh', ['-c', command]];
    return await run(cmd, args, { cwd: dir, env, timeoutMs, shouldStop, onStart, onEnd });
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

export function keepAwake() {
  let child = null;
  const opts = { stdio: 'ignore' };
  if (process.platform === 'darwin') child = spawn('caffeinate', ['-i', '-w', String(process.pid)], opts);
  else if (has('systemd-inhibit')) {
    child = spawn('systemd-inhibit', ['--what=idle:sleep', '--who=ProofCrew', '--why=Building a project',
      'tail', '-f', '/dev/null', `--pid=${process.pid}`], opts);
  }
  child?.on('error', () => {});
  child?.unref();
  return () => { try { child?.kill(); } catch { /* fine */ } };
}

export function notify(message) {
  const [cmd, args] = process.platform === 'darwin'
    ? ['osascript', ['-e', 'on run a', '-e', 'display notification (item 1 of a) with title "ProofCrew"', '-e', 'end run', message]]
    : ['notify-send', ['ProofCrew', message]];
  const c = spawn(cmd, args, { stdio: 'ignore', detached: true });
  c.on('error', () => {});
  c.unref();
}
