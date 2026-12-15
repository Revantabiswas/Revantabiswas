// Validates every card SVG and the README against GitHub's image rules.
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, 'cards');
const files = (await readdir(dir)).filter((f) => f.endsWith('.svg')).sort();
let bad = 0;
const fail = (f, msg) => { bad++; console.log(`FAIL ${f}: ${msg}`); };

for (const f of files) {
  const svg = await readFile(join(dir, f), 'utf8');
  try { await sharp(Buffer.from(svg)).png().toBuffer(); } // libxml2 is strict: malformed XML throws
  catch (e) { fail(f, 'does not parse/rasterize: ' + e.message); continue; }
  if (!svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')) fail(f, 'missing svg root/xmlns');
  if (/<script|\son\w+=|<foreignObject|<image|<use/i.test(svg)) fail(f, 'contains script/handler/foreignObject/image/use');
  if (/(href|src)=["'](?!data:)/i.test(svg.replace(/<a\s/g, '')) || /url\((?!['"]?data:)/.test(svg) || /@import/.test(svg)) fail(f, 'references an outside file');
  if (/:hover|:active/.test(svg)) fail(f, 'uses hover/active');
  if (!/@font-face\{font-family:'JB'[^}]*base64,/.test(svg)) fail(f, 'no embedded base64 font');
  if (!/@keyframes pop/.test(svg) || !/prefers-reduced-motion:reduce/.test(svg)) fail(f, 'missing keyframes or reduced-motion rule');
  const period = +/animation-duration:([\d.]+)s/.exec(svg)?.[1];
  if (!(period >= 10 && period <= 14)) fail(f, `loop ${period}s is outside 10-14s`);
  if (!/role="img" aria-label="[^"]+"/.test(svg)) fail(f, 'no accessible label');
  const kb = Buffer.byteLength(svg) / 1024;
  if (kb > 400) fail(f, `${kb.toFixed(0)} KB is large`);
}

const readme = await readFile(join(here, '..', 'README.md'), 'utf8');
const imgs = [...readme.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
const pics = (readme.match(/<picture>/g) || []).length;
if (imgs.length !== pics) fail('README.md', `${imgs.length} <img> vs ${pics} <picture>`);
for (const i of imgs) if (!/alt="[^"]+"/.test(i)) fail('README.md', 'image without alt: ' + i);
for (const m of readme.matchAll(/(?:srcset|src)="(profile\/cards\/[^"]+)"/g)) if (!files.includes(m[1].split('/').pop())) fail('README.md', 'missing file ' + m[1]);

console.log(`${files.length} SVGs, ${imgs.length} README images checked: ${bad ? bad + ' problem(s)' : 'all valid'}.`);
process.exit(bad ? 1 : 0);
