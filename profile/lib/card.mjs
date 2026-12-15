import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';
import { PALETTE, shades, esc, n2 } from './util.mjs';

const require = createRequire(import.meta.url);
const fontDir = require.resolve('@fontsource/jetbrains-mono/package.json').replace(/package\.json$/, 'files/');
const fontFiles = {
  400: await readFile(fontDir + 'jetbrains-mono-latin-400-normal.woff'),
  700: await readFile(fontDir + 'jetbrains-mono-latin-700-normal.woff'),
};
const fontCache = new Map();
async function embeddedFont(chars) {
  const key = [...new Set(chars)].sort().join('');
  if (!fontCache.has(key)) {
    const faces = [];
    for (const w of [400, 700]) {
      const buf = await subsetFont(fontFiles[w], key, { targetFormat: 'woff2' });
      faces.push(`@font-face{font-family:'JB';font-weight:${w};src:url(data:font/woff2;base64,${buf.toString('base64')}) format('woff2')}`);
    }
    fontCache.set(key, faces.join(''));
  }
  return fontCache.get(key);
}

// One shared timeline: build (0-6%), hold (to 88%), clear (88-94%), idle, loop.
const KEYFRAMES = `
@keyframes pop{0%{opacity:0;transform:scale(.2)}3.5%{opacity:1;transform:scale(1.18)}6%{opacity:1;transform:scale(1)}88%{opacity:1;transform:scale(1)}94%,100%{opacity:0;transform:scale(.2)}}
@keyframes fade{0%{opacity:0}4%{opacity:1}88%{opacity:1}94%,100%{opacity:0}}
@keyframes drop{0%{opacity:0;transform:translateY(-28px)}5%{opacity:1;transform:translateY(0)}88%{opacity:1;transform:translateY(0)}94%,100%{opacity:0;transform:translateY(-28px)}}
@keyframes flip{0%{opacity:0;transform:scaleX(0)}5%{opacity:1;transform:scaleX(1)}88%{opacity:1;transform:scaleX(1)}94%,100%{opacity:0;transform:scaleX(0)}}
@keyframes grow{0%{transform:scaleY(0)}9%{transform:scaleY(1)}88%{transform:scaleY(1)}94%,100%{transform:scaleY(0)}}
@keyframes lit{0%,15%{opacity:0;transform:scale(.4)}19%{opacity:1;transform:scale(1.3)}22%{opacity:1;transform:scale(1)}88%{opacity:1;transform:scale(1)}94%,100%{opacity:0;transform:scale(.4)}}
@keyframes sweep{0%,26%{opacity:0}30%{opacity:.6}36%,100%{opacity:0}}
@keyframes fill{0%{transform:scaleX(0)}10%{transform:scaleX(1)}88%{transform:scaleX(1)}94%,100%{transform:scaleX(0)}}`;

export class Card {
  constructor(w, h, mode, { period = 12, label = '' } = {}) {
    this.w = w; this.h = h; this.mode = mode; this.period = period; this.label = label;
    this.pal = PALETTE[mode];
    this.parts = []; this.texts = ''; this.delays = new Set(); this.sample = false;
  }
  d(sec) { const k = Math.max(0, Math.round(sec * 20)); this.delays.add(k); return 'd' + k; }
  anim(anim, delay) { return anim ? ` a ${anim} ${this.d(delay ?? 0)}` : ''; }
  raw(s) { this.parts.push(s); return this; }
  bg() { return this.raw(`<rect class="bg" x=".5" y=".5" width="${this.w - 1}" height="${this.h - 1}" rx="12"/>`); }
  rect(x, y, w, h, { cls = 'g0', rx = 2, anim, delay, extra = '' } = {}) {
    return this.raw(`<rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}" rx="${rx}" class="${cls}${this.anim(anim, delay)}"${extra}/>`);
  }
  text(x, y, str, { size = 16, cls = 't1', weight = 400, anchor = 'start', anim, delay } = {}) {
    this.texts += str;
    return this.raw(`<text x="${n2(x)}" y="${n2(y)}" class="${cls}${this.anim(anim, delay)}" font-size="${size}"${weight !== 400 ? ` font-weight="${weight}"` : ''}${anchor !== 'start' ? ` text-anchor="${anchor}"` : ''}>${esc(str)}</text>`);
  }
  /** "Sample data" tag, only drawn when the card was built from sample numbers */
  sampleTag(x, y, anchor = 'end') { if (this.sample) this.text(x, y, 'Sample data', { size: 12, cls: 't2', anchor }); return this; }
  async finish() {
    const { pal } = this;
    const g = shades(pal.ramp, 7);
    const css = [
      `.bg{fill:${pal.card};stroke:${pal.border}}`,
      `.t1{fill:${pal.t1}}.t2{fill:${pal.t2}}.sw{fill:${pal.sweep};opacity:0}`,
      pal.ramp.map((c, i) => `.g${i}{fill:${c}}`).join(''),
      g.map((c, i) => `.p${i}{fill:${c}}`).join(''),
      `.ln{stroke:${pal.ramp[3]};fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}`,
      `.ac{fill:${pal.ramp[3]}}.ol{stroke:${pal.t1};stroke-width:1}.bd{stroke:${pal.border};stroke-width:1}`,
      `text{font-family:'JB',ui-monospace,Menlo,Consolas,monospace}`,
      `.a{animation-duration:${this.period}s;animation-iteration-count:infinite;animation-timing-function:ease-out;animation-fill-mode:backwards;transform-box:fill-box;transform-origin:center}`,
      `.pop{animation-name:pop}.fade{animation-name:fade}.drop{animation-name:drop}.flip{animation-name:flip}.lit{animation-name:lit}.sweep{animation-name:sweep}`,
      `.grow{animation-name:grow;transform-origin:50% 0}.fill{animation-name:fill;transform-origin:0 50%}`,
      KEYFRAMES,
      [...this.delays].sort((a, b) => a - b).map((k) => `.d${k}{animation-delay:${k / 20}s}`).join(''),
      `@media (prefers-reduced-motion:reduce){.a{animation:none!important}}`,
    ].join('\n');
    const font = await embeddedFont(this.texts || ' ');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${this.w}" height="${this.h}" viewBox="0 0 ${this.w} ${this.h}" role="img" aria-label="${esc(this.label)}">
<title>${esc(this.label)}</title>
<style>${font}
${css}</style>
${this.parts.join('\n')}
</svg>
`;
  }
}
