// @ts-check
// Takes pictures of the real screens with a browser of this computer. Plain code does it, so nobody can describe a
// screen that does not exist. Reviewers get the pictures, and the user sees them in the office.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openProduct } from './preview.js';

/** @typedef {{ name: string, path?: string }} Screen */
/** @typedef {{ file: string, screen: string, size: string, where: string, at: string }} Picture */

const SIZES = /** @type {const} */ ({ computer: '1280,800', phone: '390,844' });
const MAX_SCREENS = 8;
const PROGRAMS = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'brave-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'];

/** Path of a browser that can take pictures, or ''. */
export function findBrowser() {
  const own = process.env['PROOFCREW_BROWSER'];
  if (own === 'none') return '';
  return [...(own ? [own] : []), ...PROGRAMS].find((p) => (p.startsWith('/') ? fs.existsSync(p) : spawnSync('sh', ['-c', 'command -v "$1"', 'sh', p]).status === 0)) ?? '';
}

/** Only a path inside the product is opened, never an address that an agent invented. @param {string | undefined} text */
export function screenPath(text) {
  const p = String(text ?? '/').trim() || '/';
  return /^\/(?!\/)[\w\-./~%?=&#]*$/.test(p) && !p.includes('..') ? p : '';
}

/** @param {string} browser @param {string[]} args @param {number} ms @returns {Promise<boolean>} */
const runBrowser = (browser, args, ms) => new Promise((done) => {
  const child = spawn(browser, args, { stdio: 'ignore', detached: true });
  const stop = () => { if (child.pid) { try { process.kill(-child.pid, 'SIGKILL'); } catch (e) { if (/** @type {NodeJS.ErrnoException} */ (e).code !== 'ESRCH') throw e; } } };
  const timer = setTimeout(stop, ms);
  child.once('error', () => { clearTimeout(timer); done(false); });
  child.once('exit', (code) => { clearTimeout(timer); stop(); done(code === 0); });
});

/**
 * Starts the product and photographs its screens on a computer and on a phone.
 * @param {string} dir
 * @param {{ command: string, sandbox: boolean, screens: readonly Screen[], where: string, target: string, now?: Date }} options
 * @returns {Promise<{ pictures: Picture[], problem: string }>}
 */
export async function takePictures(dir, { command, sandbox, screens, where, target, now = new Date() }) {
  const browser = findBrowser();
  if (!browser) return { pictures: [], problem: 'There is no Chrome, Chromium or Edge on this computer, so no pictures were taken.' };
  const pages = [...new Map([{ name: 'Start', path: '/' }, ...screens].map((s) => [screenPath(s.path), s.name])).entries()].filter(([p]) => p).slice(0, MAX_SCREENS);
  /** @type {import('./preview.js').Product} */
  let product;
  try { product = await openProduct(dir, { command, sandbox }); } catch (e) { return { pictures: [], problem: e instanceof Error ? e.message : String(e) }; }
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'proofcrew-b-'));
  /** @type {Picture[]} */
  const pictures = [];
  try {
    fs.mkdirSync(target, { recursive: true });
    const stamp = now.toISOString().replace(/\D/g, '').slice(0, 14);
    for (const [i, [page, name]] of pages.entries()) {
      for (const [size, window] of Object.entries(SIZES)) {
        const file = `${stamp}-${i + 1}-${size}.png`;
        const full = path.join(target, file);
        await runBrowser(browser, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--mute-audio', `--user-data-dir=${profile}`,
          // The page may only talk to the product, not to the internet.
          '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []),
          `--window-size=${window}`, '--virtual-time-budget=5000', `--screenshot=${full}`, new URL(page, product.url).href], 40_000);
        if (fs.existsSync(full)) pictures.push({ file, screen: name, size, where, at: now.toISOString() });
      }
    }
  } finally {
    await product.stop();
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
  }
  return { pictures, problem: pictures.length ? '' : 'The browser could not take pictures.' };
}
