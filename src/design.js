// @ts-check
// The design kit. Every new product with screens starts with finished colors, sizes, buttons, forms and states, so an
// agent does not invent them again. The planner only chooses one of the styles, and that costs no extra job.
import fs from 'node:fs';
import path from 'node:path';

const SANS = 'ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif';
const CODE = 'ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace';
const SCALE = { '--space-1': '.25rem', '--space-2': '.5rem', '--space-3': '.75rem', '--space-4': '1rem', '--space-5': '1.5rem', '--space-6': '2rem', '--space-7': '3rem', '--space-8': '5rem', '--text-s': '.875rem', '--text-m': '1rem', '--text-l': '1.1875rem', '--text-xl': '1.5rem', '--text-xxl': '2rem', '--text-xxxl': '2.75rem', '--width': '68rem', '--row': '.75rem', '--radius-s': '4px', '--radius': '8px', '--radius-l': '12px', '--radius-tag': '99px', '--font': SANS, '--font-title': SANS, '--font-number': SANS, '--font-code': CODE, '--weight-title': '650', '--track-title': '-.015em' };

/** @typedef {Readonly<Record<string, string>>} Values */
/** @typedef {{ name: string, text: string, own: Values, light: Values, dark: Values }} Style */
/** @param {string} list Values in a fixed order. @returns {Values} */
const colors = (list) => Object.fromEntries(['page', 'surface', 'bar', 'bar-text', 'field', 'soft', 'hover', 'line', 'line-strong', 'text', 'muted', 'link', 'accent', 'accent-strong', 'on-accent', 'accent-soft', 'focus', 'good', 'good-soft', 'warn', 'warn-soft', 'bad', 'bad-soft'].map((k, i) => [`--${k}`, list.split(' ')[i] ?? '']));
const LIGHT = { '--shadow': '0 1px 2px rgb(20 30 40/.06)', '--shadow-l': '0 12px 32px rgb(20 30 40/.18)', '--veil': 'rgb(20 30 40/.45)' };
const DARK = { '--shadow': 'none', '--shadow-l': '0 16px 40px rgb(0 0 0/.5)', '--veil': 'rgb(0 0 0/.6)' };

/** @type {Readonly<Record<string, Style>>} */
export const STYLES = Object.freeze({
  clear: { name: 'Clear', text: 'calm and friendly, for everyday tools and apps', own: {},
    light: { ...LIGHT, ...colors('#f3f5f8 #ffffff #ffffff #18212d #ffffff #e9edf3 #f5f7fa #dce2ea #aab5c3 #18212d #566375 #1d55b8 #2360cf #1a4ca8 #ffffff #e4ecfb #7ba4ef #16693f #dff3e7 #845100 #fdeecf #b3261e #fbe5e3') },
    dark: { ...DARK, ...colors('#11161d #1a212a #1a212a #e9eef5 #141a22 #27313d #202934 #2d3845 #536274 #e9eef5 #a3b0c0 #93b9ff #8ab2fb #a9c7ff #0d1a30 #203150 #5f8fe6 #7fd6a4 #183625 #f1c26b #3b2d10 #ff9d94 #44201d') } },
  ledger: { name: 'Ledger', text: 'dense and exact, for business, money, tables and admin work', own: { '--radius-s': '2px', '--radius': '4px', '--radius-l': '4px', '--radius-tag': '3px', '--row': '.55rem', '--width': '78rem', '--text-m': '.9375rem', '--text-s': '.8125rem', '--text-xxl': '1.625rem', '--text-xl': '1.375rem', '--text-xxxl': '2.25rem', '--font': `"Avenir Next","Segoe UI",${SANS}`, '--font-title': `"Avenir Next","Segoe UI",${SANS}`, '--track-title': '0' },
    light: { ...LIGHT, '--shadow': 'none', ...colors('#eef2f0 #ffffff #14392f #f0f7f4 #ffffff #e3eae7 #f4f8f6 #d0dad6 #94a69f #13231e #4f625b #0d654b #0d6e52 #09543e #ffffff #dcefe8 #63b598 #0d654b #dcefe8 #7a5200 #faeccb #a92c1f #f9e3e0') },
    dark: { ...DARK, ...colors('#0e1614 #16211e #0b2a22 #e6f1ed #111a17 #23312d #1c2925 #2a3a35 #4f665e #e5eeeb #9db0a9 #7bd3b4 #6fcaab #93dcc3 #08231b #173a30 #4aa586 #7bd3b4 #173a30 #ecc06c #3a2d12 #ff9f91 #43221d') } },
  studio: { name: 'Studio', text: 'quiet with serif titles, for reading, culture, shops and personal products', own: { '--radius-s': '3px', '--radius': '6px', '--radius-l': '3px', '--width': '64rem', '--row': '1rem', '--font-title': '"Iowan Old Style","Palatino Linotype",Palatino,Charter,Georgia,serif', '--weight-title': '600', '--track-title': '-.01em', '--text-xxl': '2.5rem', '--text-xl': '1.75rem', '--text-l': '1.3125rem', '--text-xxxl': '3.25rem' },
    light: { ...LIGHT, '--shadow': 'none', ...colors('#ffffff #ffffff #ffffff #1e1a22 #ffffff #f1eef3 #f8f6f9 #dfdae3 #a89fb0 #1e1a22 #645b6c #7d2456 #87285d #691c47 #ffffff #f6e6ef #cf82aa #2b6635 #e3f1e4 #7c4f00 #f9ebcd #ab2a1f #f9e4e1') },
    dark: { ...DARK, ...colors('#171419 #1e1a21 #171419 #f1ecf3 #191620 #2d2732 #26212a #362f3b #655a6d #f1ecf3 #b3a8ba #f2a3c9 #ee97c1 #f6b6d5 #3a0d26 #432338 #c56a98 #93d39b #1f3823 #efc274 #3d2e13 #ffa196 #47221e') } },
  night: { name: 'Night', text: 'dark and technical, for developer tools, monitoring and games', own: { '--radius-s': '3px', '--radius': '6px', '--radius-l': '8px', '--radius-tag': '4px', '--width': '76rem', '--row': '.65rem', '--font-number': CODE, '--weight-title': '600' },
    light: { ...LIGHT, ...colors('#eceef1 #ffffff #1a1e25 #eef1f5 #ffffff #e2e6eb #f5f6f8 #d2d8df #98a3b1 #191d24 #55606e #6a4b00 #f0bd3a #e0a917 #221a04 #fbeecb #c8911a #1a6840 #dcf2e5 #7d4e00 #fdeccc #b1291f #fbe4e1') },
    dark: { ...DARK, ...colors('#12151a #1a1e25 #0e1115 #eceff3 #14181e #282e37 #21262e #2e353f #56616f #eceff3 #a2adbb #f5ca57 #f0bd3a #f8d06a #221a04 #38301a #b78d2c #79d6a2 #173325 #f2b661 #3c2b12 #ff9b90 #43211e') } },
});
export const STYLE_NAMES = Object.freeze(Object.keys(STYLES));
/** The night style is dark for everybody. The others follow the computer of the user. @param {string} style */
const darkFirst = (style) => style === 'night';

const MARK = 'ProofCrew design kit';
export const KIT_DIR = 'design';
const source = (/** @type {string} */ file) => fs.readFileSync(new URL(`./kit/${file}`, import.meta.url), 'utf8');
/** @param {Values} v */
const block = (v) => Object.entries(v).map(([k, x]) => `${k}:${x}`).join(';');

/** The complete style sheet of one style. @param {string} style */
export function kitCss(style) {
  const s = /** @type {Style} */ (STYLES[style] ?? STYLES['clear']);
  const dark = darkFirst(style);
  return `/* ${MARK}, style "${s.name}". Do not change this file: a program compares it. */
:root{color-scheme:light dark;${block({ ...SCALE, ...s.own })}}
:root{${block(dark ? s.dark : s.light)}}
${dark ? '' : `@media(prefers-color-scheme:dark){:root{${block(s.dark)}}}\n`}:root[data-theme=light]{color-scheme:light;${block(s.light)}}
:root[data-theme=dark]{color-scheme:dark;${block(s.dark)}}
${source('base.css')}`;
}

/** The files that a new product gets. @param {string} style @returns {Record<string, string>} */
export const kitFiles = (style) => ({ 'kit.css': kitCss(style), 'example.html': source('example.html'), 'example.js': source('example.js'), 'README.md': source('README.md') });

/** A project that already has a look of its own keeps it. @param {readonly string[]} files */
export const hasOwnLook = (files) => files.some((f) => /\.(?:css|scss|sass|less)$|(?:^|\/)tailwind\.config\./.test(f) && !f.startsWith(`${KIT_DIR}/`));

/** Puts the kit into the project. Gives back false when the folder is already used for something else. @param {string} dir @param {string} style @param {boolean} [again] The kit was there before, so the folder is ours. */
export function installKit(dir, style, again = false) {
  const target = path.join(dir, KIT_DIR), stat = fs.lstatSync(target, { throwIfNoEntry: false });
  if (stat && (!stat.isDirectory() || !(again || fs.existsSync(path.join(target, 'kit.css')) && fs.readFileSync(path.join(target, 'kit.css'), 'utf8').includes(MARK)))) return false;
  fs.mkdirSync(target, { recursive: true });
  for (const [name, text] of Object.entries(kitFiles(style))) { const f = path.join(target, name); fs.rmSync(f, { recursive: true, force: true }); fs.writeFileSync(f, text, { flag: 'wx' }); } // a link is deleted and never followed
  return true;
}

/** Pictures of the finished example in this style. The judge compares with them. @param {string} style */
export const examplePictures = (style) => ['computer', 'phone'].map((size) => new URL(`./kit/${Object.hasOwn(STYLES, style) ? style : 'clear'}-${size}.png`, import.meta.url)).filter((f) => fs.existsSync(f));
