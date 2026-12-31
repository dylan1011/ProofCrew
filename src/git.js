import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fail } from './errors.js';

export const BRANCH = 'proofcrew/build';
export const ATTACK_DIR = 'proofcrew-tests';

function git(dir, args, { allowFail = false } = {}) {
  // Hooks and fsmonitor are off, so files written by an agent cannot make git run programs.
  const r = spawnSync('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'core.fsmonitor=false', '-c', 'commit.gpgsign=false', ...args],
    { cwd: dir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0 && !allowFail) throw fail('PC312', `git ${args[0]} failed: ${(r.stderr || r.error?.message || '').trim()}`);
  return { ok: r.status === 0, out: (r.stdout ?? '').trim() };
}

const ME = ['-c', 'user.name=ProofCrew', '-c', 'user.email=proofcrew@localhost'];

export function prepareRepo(dir) {
  if (!fs.existsSync(path.join(dir, '.git'))) {
    if (git(dir, ['rev-parse', '--show-toplevel'], { allowFail: true }).ok)
      throw fail('PC310', 'This folder is inside another git project. Use the top folder of that project or a new folder.');
    git(dir, ['init', '-q']);
  }
  const exclude = path.resolve(dir, git(dir, ['rev-parse', '--git-path', 'info/exclude']).out);
  const text = fs.existsSync(exclude) ? fs.readFileSync(exclude, 'utf8') : '';
  if (!text.includes('.proofcrew/')) {
    fs.mkdirSync(path.dirname(exclude), { recursive: true });
    fs.writeFileSync(exclude, `${text}\n.proofcrew/\n`);
  }
}

// Every file of the project that git knows or would add.
export const files = (dir) => git(dir, ['ls-files', '-z', '--cached', '--others', '--exclude-standard']).out.split('\0').filter(Boolean);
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
export const isClean = (dir) => git(dir, ['status', '--porcelain']).out === '';
export const branch = (dir) => git(dir, ['symbolic-ref', '--short', 'HEAD'], { allowFail: true }).out;
export const head = (dir) => git(dir, ['rev-parse', 'HEAD']).out;

export function openBranch(dir) {
  if (!git(dir, ['rev-parse', '--verify', '-q', 'HEAD'], { allowFail: true }).ok) {
    git(dir, ['add', '-A']);
    git(dir, [...ME, 'commit', '-q', '--allow-empty', '-m', 'Start of project']);
  }
  if (branch(dir) === BRANCH) return;
  const exists = git(dir, ['rev-parse', '--verify', '-q', `refs/heads/${BRANCH}`], { allowFail: true }).ok;
  if (exists) throw fail('PC311', `The branch ${BRANCH} already exists from an earlier build. Merge, rename or delete it first.`);
  git(dir, ['checkout', '-q', '-b', BRANCH]);
}

export function commit(dir, message) {
  git(dir, ['add', '-A']);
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
  git(room, ['add', '-A']);
  const r = spawnSync('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'core.fsmonitor=false', 'diff', '--cached', '--binary', '--no-ext-diff', '--no-textconv', sha, '--', '.', `:(exclude)${ATTACK_DIR}`],
    { cwd: room, maxBuffer: 256 * 1024 * 1024 });
  if (r.status !== 0) throw fail('PC312', `git diff failed: ${String(r.stderr).trim()}`);
  return r.stdout;
}

// Adds a patch to the project. It is all or nothing: if two people changed the same lines, nothing is changed.
export function applyPatch(dir, patch) {
  if (!patch.length) return true;
  return spawnSync('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'core.fsmonitor=false', 'apply', '--index', '--whitespace=nowarn', '-'], { cwd: dir, input: patch }).status === 0;
}

// Developers may not touch attack tests. Their changes go to git stash, so nothing is lost.
export function revertForbidden(dir) {
  const changed = git(dir, ['status', '--porcelain', '--untracked-files=all', '--', ATTACK_DIR]).out;
  if (!changed) return [];
  git(dir, [...ME, 'stash', 'push', '-q', '--include-untracked', '-m', 'ProofCrew: change that was not allowed', '--', ATTACK_DIR]);
  return changed.split('\n').map((l) => l.trim().replace(/^\S+\s+/, ''));
}
