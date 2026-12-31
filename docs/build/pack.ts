import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { DocsError } from './problem.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

export interface Package { readonly file: string; readonly data: Buffer; readonly version: string }

/** The same file that npm would publish. */
export function pack(): Package {
  const room = fs.mkdtempSync(path.join(os.tmpdir(), 'proofcrew-pack-'));
  try {
    const answer = z.array(z.object({ filename: z.string().regex(/^[\w.-]+\.tgz$/), version: z.string() })).min(1).parse(JSON.parse(execFileSync('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', room], { cwd: ROOT, encoding: 'utf8' })));
    const made = answer[0];
    if (!made) throw new DocsError(['npm made no package']);
    return { file: made.filename, version: made.version, data: fs.readFileSync(path.join(room, made.filename)) };
  } finally { fs.rmSync(room, { recursive: true, force: true }); }
}
