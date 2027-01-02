// Runs commands with a time limit, a clean environment and (for project code) a sandbox.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { has, sandboxed } from './room.js';

export { AGENT_DIRS, has, locked, sandboxed, sandboxProblem, SECRET_DIRS, SECRET_FILES, testRoom } from './room.js';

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
