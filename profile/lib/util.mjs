import { createHash } from 'node:crypto';

export const PALETTE = {
  light: {
    card: '#FBF3EC', border: '#EAD3CC', t1: '#1E0B0C', t2: '#7A5E5A',
    ramp: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
    sweep: '#FFF1EC',
  },
  dark: {
    card: '#140A0B', border: '#2E1A1C', t1: '#FBF3EC', t2: '#A98F8B',
    ramp: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
    sweep: '#FFD6D6',
  },
};

const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgb2hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

/** n shades sampled evenly along the 5-stop ramp */
export function shades(ramp, n) {
  const stops = ramp.map(hex2rgb);
  return Array.from({ length: n }, (_, k) => {
    const t = (k / (n - 1)) * (stops.length - 1);
    const i = Math.min(Math.floor(t), stops.length - 2);
    const f = t - i;
    return rgb2hex(stops[i].map((v, j) => v + (stops[i + 1][j] - v) * f));
  });
}

export function rng(seed) {
  let h = 1779033703 ^ String(seed).length;
  for (const ch of String(seed)) { h = Math.imul(h ^ ch.charCodeAt(0), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const sha7 = (s) => createHash('sha1').update(s).digest('hex').slice(0, 7);
export const n2 = (v) => +Number(v).toFixed(2);
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function compact(v) {
  if (v >= 1e6) return +(v / 1e6).toFixed(1) + 'M';
  if (v >= 1e3) return +(v / 1e3).toFixed(1) + 'k';
  return String(v);
}

export function wrap(str, max) {
  const lines = [];
  let line = '';
  for (const word of str.split(' ')) {
    if ((line + ' ' + word).trim().length > max) { lines.push(line); line = word; }
    else line = (line + ' ' + word).trim();
  }
  if (line) lines.push(line);
  return lines;
}

export function fmtDate(iso, withYear = true) {
  return new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', ...(withYear ? { year: 'numeric' } : {}), timeZone: 'UTC',
  });
}
