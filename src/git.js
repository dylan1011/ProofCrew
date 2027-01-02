import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fail } from './errors.js';

export const BRANCH = 'proofcrew/build';
export const ATTACK_DIR = 'proofcrew-tests';

// Hooks and fsmonitor are off, so files written by an agent cannot make git run programs.
const SAFE = ['-c', 'core.hooksPath=/dev/null', '-c', 'core.fsmonitor=false', '-c', 'commit.gpgsign=false', '-c', 'protocol.ext.allow=never', '-c', 'core.quotePath=false'];
// Variables such as GIT_DIR, left in a terminal, would send the work into another project. And git must never wait for a password.
const gitEnv = () => ({ ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_') || k === 'GIT_CONFIG_GLOBAL' || k === 'GIT_CONFIG_NOSYSTEM')), GIT_TERMINAL_PROMPT: '0' });
const LIMIT_MS = 300_000;
// The own folder of ProofCrew holds the office key and the answers of the user. A .gitignore of the project cannot bring it in.
const NOT_OURS = [':/', ':(top,exclude).proofcrew'];

function git(dir, args, { allowFail = false } = {}) {
  const r = spawnSync('git', [...SAFE, ...args], { cwd: dir, env: gitEnv(), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: LIMIT_MS });
  if (r.status !== 0 && !allowFail) throw fail('PC312', `git ${args[0]} failed: ${(r.stderr || r.error?.message || '').trim()}`);
  return { ok: r.status === 0, out: (r.stdout ?? '').trim() };
}

const ME = ['-c', 'user.name=ProofCrew', '-c', 'user.email=proofcrew@localhost'];

// Kept out of git, also when the project has no .gitignore yet. An example file such as .env.example is wanted.
const LEFT_OUT = ['.proofcrew/', '.env', '.env.*', '!.env.example', '!.env.sample', '!.env.template', '!.env.test', 'proofcrew-check.mjs'];

export function prepareRepo(dir) {
  if (!fs.existsSync(path.join(dir, '.git'))) {
    if (git(dir, ['rev-parse', '--show-toplevel'], { allowFail: true }).ok)
      throw fail('PC310', 'This folder is inside another git project. Use the top folder of that project or a new folder.');
    git(dir, ['init', '-q']);
  }
  const exclude = path.resolve(dir, git(dir, ['rev-parse', '--git-path', 'info/exclude']).out);
  const text = fs.existsSync(exclude) ? fs.readFileSync(exclude, 'utf8') : '', lines = text.split(/\r?\n/);
  const missing = LEFT_OUT.filter((l) => !lines.includes(l));
  if (missing.length) {
    fs.mkdirSync(path.dirname(exclude), { recursive: true });
    fs.writeFileSync(exclude, `${text}${text && !text.endsWith('\n') ? '\n' : ''}${missing.join('\n')}\n`);
  }
}

// An agent that runs "git init" or "git clone" inside the project makes a second git project there. Git would save only its
// number and not its files. So its history is put aside, and the files belong to the project. Real submodules stay as they are.
function freeInnerProjects(dir) {
  const known = git(dir, ['ls-files', '-z', '--stage']).out.split('\0').filter(Boolean).map((l) => ({ link: l.startsWith('160000'), file: l.slice(l.indexOf('\t') + 1) }));
  const links = new Set(known.filter((k) => k.link).map((k) => k.file)), folders = new Set();
  for (const { link, file } of known) if (!link) for (let d = path.dirname(file); d !== '.' && !folders.has(d); d = path.dirname(d)) folders.add(d);
  for (const f of git(dir, ['ls-files', '-z', '--others', '--exclude-standard']).out.split('\0')) if (f.endsWith('/')) folders.add(f.slice(0, -1));
  let found = 0;
  for (const f of folders) {
    const inner = path.join(dir, f, '.git');
    if (links.has(f) || !fs.lstatSync(inner, { throwIfNoEntry: false })) continue;
    const own = path.join(dir, '.proofcrew');
    if (fs.existsSync(own)) { const kept = path.join(own, 'inner-git', `${Date.now()}-${found}-${f.replaceAll('/', '_').slice(0, 80)}`); fs.mkdirSync(path.dirname(kept), { recursive: true }); fs.renameSync(inner, kept); } else fs.rmSync(inner, { recursive: true, force: true });
    found += 1;
  }
  // Behind the first one there can be another one.
  if (found) freeInnerProjects(dir);
}
function addAll(dir) {
  freeInnerProjects(dir);
  git(dir, ['add', '-A']);
  git(dir, ['rm', '-r', '-q', '--cached', '--ignore-unmatch', '--', ':(top).proofcrew']);
}

// Every file of the project that git knows or would add.
export const files = (dir) => git(dir, ['ls-files', '-z', '--cached', '--others', '--exclude-standard']).out.split('\0').filter((f) => f && !f.startsWith('.proofcrew/'));
// The work of the crew: one line for each step, newest first.
export function steps(dir, since) {
  const range = since && git(dir, ['merge-base', '--is-ancestor', since, 'HEAD'], { allowFail: true }).ok ? [`${since}..HEAD`] : ['HEAD'];
  return git(dir, ['log', '-n', '200', '--shortstat', '--format=%x1e%H%x1f%cI%x1f%s%x1f', ...range], { allowFail: true }).out.split('\x1e').slice(1).map((part) => {
    const [id, at, text, stat = ''] = part.split('\x1f');
    const n = (word) => Number(new RegExp(`(\\d+) ${word}`).exec(stat)?.[1] ?? 0);
    return { id, at, text, files: n('file'), added: n('insertion'), removed: n('deletion') };
  });
}
// The changes of one step as text. The id is checked, so it can never become an option of git.
export function changesOf(dir, id) {
  if (!/^[0-9a-f]{40}$/.test(id) || !git(dir, ['merge-base', '--is-ancestor', id, 'HEAD'], { allowFail: true }).ok) throw fail('PC316', 'This step does not belong to the project.');
  const text = git(dir, ['show', '--no-color', '--no-ext-diff', '--no-textconv', '--format=', '--patch', '--stat', id]).out;
  return text.length > 300_000 ? `${text.slice(0, 300_000)}\n... The rest is too long. See: git show ${id.slice(0, 10)}` : text;
}
// A file as it was at a commit, or ''. Used for the rules of the user, so a later change by an agent does not count.
export const fileAt = (dir, commit, file) => (/^(?:HEAD|[0-9a-f]{40})$/.test(commit) ? git(dir, ['show', `${commit}:${file}`], { allowFail: true }) : { ok: false }).out ?? '';
export function keepBranch(dir, name) { git(dir, ['branch', name]); return name; }
export function moveTo(dir, commit) {
  if (branch(dir) !== BRANCH) throw fail('PC309', `Switch back to the build branch first: git checkout ${BRANCH}`);
  git(dir, ['reset', '-q', '--hard', commit]);
}
export const isClean = (dir) => git(dir, ['status', '--porcelain', '--ignore-submodules=dirty', '--', ...NOT_OURS]).out === '';
export const branch = (dir) => git(dir, ['symbolic-ref', '--short', 'HEAD'], { allowFail: true }).out;
export const head = (dir) => git(dir, ['rev-parse', 'HEAD']).out;

export function openBranch(dir) {
  if (!git(dir, ['rev-parse', '--verify', '-q', 'HEAD'], { allowFail: true }).ok) {
    addAll(dir);
    git(dir, [...ME, 'commit', '-q', '--allow-empty', '-m', 'Start of project']);
  }
  if (branch(dir) === BRANCH) return;
  const exists = git(dir, ['rev-parse', '--verify', '-q', `refs/heads/${BRANCH}`], { allowFail: true }).ok;
  if (exists) throw fail('PC311', `The branch ${BRANCH} already exists from an earlier build. Merge, rename or delete it first.`);
  git(dir, ['checkout', '-q', '-b', BRANCH]);
}

export function commit(dir, message) {
  addAll(dir);
  if (git(dir, ['diff', '--cached', '--quiet'], { allowFail: true }).ok) return false;
  git(dir, [...ME, 'commit', '-q', '-m', message]);
  return true;
}

// If an agent made its own commits, keep the files but remove the commits,
// so the rules below always compare against the last commit made by the runner.
export function undoAgentCommits(dir, sha) {
  if (branch(dir) !== BRANCH) git(dir, ['symbolic-ref', 'HEAD', `refs/heads/${BRANCH}`]);
  if (head(dir) !== sha) git(dir, ['reset', '-q', '--soft', sha]);
}

// All changes in a copy since a commit, as a patch. Attack tests are left out.
export function patchFrom(room, sha) {
  addAll(room);
  const r = spawnSync('git', [...SAFE, 'diff', '--cached', '--binary', '--no-ext-diff', '--no-textconv', sha, '--', '.', `:(exclude)${ATTACK_DIR}`],
    { cwd: room, env: gitEnv(), maxBuffer: 256 * 1024 * 1024, timeout: LIMIT_MS });
  if (r.status !== 0) throw fail('PC312', `git diff failed: ${String(r.stderr).trim()}`);
  return r.stdout;
}

// Adds a patch to the project. It is all or nothing: if two people changed the same lines, nothing is changed.
export function applyPatch(dir, patch) {
  if (!patch.length) return true;
  return spawnSync('git', [...SAFE, 'apply', '--index', '--whitespace=nowarn', '-'], { cwd: dir, env: gitEnv(), input: patch, timeout: LIMIT_MS }).status === 0;
}

// Developers may not touch attack tests. Their changes go to git stash, so nothing is lost.
export function revertForbidden(dir) {
  const changed = git(dir, ['status', '--porcelain', '--untracked-files=all', '--', ATTACK_DIR]).out;
  if (!changed) return [];
  git(dir, [...ME, 'stash', 'push', '-q', '--include-untracked', '-m', 'ProofCrew: change that was not allowed', '--', ATTACK_DIR]);
  return changed.split('\n').map((l) => l.trim().replace(/^\S+\s+/, ''));
}

// Every line that the crew added since a commit, also when a later step took it away again. For the search for keys.
export function addedLines(dir, since) {
  if (!/^[0-9a-f]{40}$/.test(since ?? '')) return [];
  const r = git(dir, ['log', '--no-color', '--no-ext-diff', '--no-textconv', '--no-renames', '-U0', '--format=%x1e%H', `${since}..HEAD`], { allowFail: true });
  if (!r.ok) return null; // too large, or the start is gone
  return r.out.split('\x1e').slice(1).flatMap((part) => {
    const id = part.slice(0, 40), list = [];
    let file = '', body = false;
    for (const l of part.split('\n')) {
      if (l.startsWith('diff --git ')) body = false;
      else if (l.startsWith('@@')) body = true;
      else if (!body && l.startsWith('+++ b/')) file = l.slice(6);
      else if (body && l.startsWith('+')) list.push({ id, file, text: l.slice(1) });
    }
    return list;
  });
}

// Files that the crew made or changed. Older files of the user are not judged.
export function changedFiles(dir, since) {
  const all = files(dir);
  if (!/^[0-9a-f]{40}$/.test(since ?? '')) return all;
  const r = git(dir, ['diff', '--name-only', '-z', '--no-renames', since, 'HEAD'], { allowFail: true });
  if (!r.ok) return all;
  const mine = new Set(r.out.split('\0').filter(Boolean));
  return all.filter((f) => mine.has(f));
}
