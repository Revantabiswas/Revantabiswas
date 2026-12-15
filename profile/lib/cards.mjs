import sharp from 'sharp';
import { Card } from './card.mjs';
import { icon } from './icons.mjs';
import { pixelText } from './pixfont.mjs';
import { streaks } from './data.mjs';
import { rng, sha7, compact, wrap, fmtDate, n2 } from './util.mjs';

const CW = 7.2; // JetBrains Mono advance = 0.6em; 12px text -> 7.2px
const tw = (s, size) => s.length * size * 0.6;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- 1. Header ---------- */

/** Crop to the face and reduce to a 40x40 RGB buffer. */
export async function loadPhoto(path, crop) {
  const { data } = await sharp(path)
    .extract({ left: crop.left, top: crop.top, width: crop.size, height: crop.size })
    .resize(40, 40, { kernel: 'lanczos3' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return data;
}

/** 40x40 levels 0..6 (0 = plain background). Shades flip between light and dark so the face always reads. */
export function photoLevels(rgb, mode) {
  const N = 40;
  const px = (i) => [rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]];
  const lum = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
  const corners = [];
  for (const [cx, cy] of [[0, 0], [N - 4, 0]]) for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) corners.push(px((cy + y) * N + cx + x));
  const bg = [0, 1, 2].map((k) => corners.map((c) => c[k]).sort((a, b) => a - b)[corners.length >> 1]);
  const cells = Array.from({ length: N * N }, (_, i) => {
    const c = px(i);
    const dist = Math.hypot(c[0] - bg[0], c[1] - bg[1], c[2] - bg[2]);
    return { l: lum(c), a: clamp((dist - 20) / 30, 0, 1) };
  });
  const fg = cells.filter((c) => c.a > 0.5).map((c) => c.l).sort((a, b) => a - b);
  const lo = fg[Math.floor(fg.length * 0.04)], hi = fg[Math.floor(fg.length * 0.96)];
  return cells.map((c) => {
    if (c.a < 0.45) return 0;
    const t = clamp((c.l - lo) / (hi - lo || 1), 0, 1);
    return 1 + Math.min(5, Math.floor((mode === 'light' ? 1 - t : t) * 6));
  });
}

export async function header({ cfg, mode, photoRgb }) {
  const c = new Card(1280, 420, mode, { period: 13, label: `${cfg.shortName}: ${cfg.role}, ${cfg.location}` });
  c.bg();
  // Photo: 40x40 grid of rounded squares
  const levels = photoLevels(photoRgb, mode);
  const pitch = 9.5, px0 = 20, py0 = 20;
  levels.forEach((lv, i) => {
    const x = i % 40, y = Math.floor(i / 40);
    c.rect(px0 + x * pitch, py0 + y * pitch, 8.1, 8.1, { cls: 'p' + lv, rx: 2.2, anim: 'pop', delay: (x + y) * 0.03 });
  });
  // Name: 5x7 pixel font on a contribution-graph grid
  const COLS = 47, ROWS = 11, P = 17, gx = 450, gy = 46;
  const r = rng(cfg.username);
  const weights = [0.5, 0.3, 0.2]; // quiet background so the name stands out
  const rand = () => { let v = r(), l = 0; while (l < 2 && v > weights[l]) { v -= weights[l]; l++; } return l; };
  for (let col = 0; col < COLS; col++) for (let row = 0; row < ROWS; row++) {
    c.rect(gx + col * P, gy + row * P, 14, 14, { cls: 'g' + rand(), rx: 3, anim: 'pop', delay: col * 0.03 + row * 0.01 });
  }
  const { cells, cols } = pixelText(cfg.shortName);
  const off = Math.floor((COLS - cols) / 2);
  const sorted = [...cells].sort((a, b) => a[0] - b[0]);
  for (const [cx, cy] of sorted) {
    c.rect(gx + (off + cx) * P, gy + (2 + cy) * P, 14, 14, { cls: 'g3', rx: 3, anim: 'fade', delay: 1.2 + (off + cx) * 0.045 });
  }
  for (const [cx, cy] of sorted) {
    c.raw(`<rect x="${gx + (off + cx) * P}" y="${gy + (2 + cy) * P}" width="14" height="14" rx="3" class="sw a sweep ${c.d((off + cx) * 0.05)}"/>`);
  }
  // Role + location
  const ty = gy + ROWS * P + 50;
  c.text(gx, ty, cfg.role, { size: Math.min(24, Math.floor(790 / (cfg.role.length * 0.6))), weight: 700, anim: 'fade', delay: 1.4 });
  c.rect(gx, ty + 34, 12, 12, { cls: 'g3', rx: 3, anim: 'pop', delay: 1.6 });
  c.text(gx + 24, ty + 45, cfg.location, { size: 18, cls: 't2', anim: 'fade', delay: 1.7 });
  return c.finish();
}

/* ---------- 2. About: git log --graph ---------- */

export async function about({ cfg, mode }) {
  const n = cfg.about.length, rowH = 58, top = 104;
  const c = new Card(1280, top + n * rowH + 10, mode, { period: 12, label: 'About me as a git log graph: ' + cfg.about.map((a) => `${a.message} (${a.date})`).join('; ') });
  c.bg();
  c.text(40, 54, '$', { size: 20, cls: 'ac', weight: 700 });
  c.text(66, 54, 'git log --graph --date=short', { size: 20, cls: 't2', anim: 'fade', delay: 0 });
  const lx = 47;
  c.rect(lx - 1.5, top - 6, 3, (n - 1) * rowH, { cls: 'g2', rx: 1.5, anim: 'grow', delay: 0.3, extra: '' });
  cfg.about.forEach((a, i) => {
    const y = top + i * rowH, d = 0.3 + i * 0.5;
    c.rect(lx - 8, y - 14, 16, 16, { cls: i === 0 ? 'g3' : 'g2', rx: 4, anim: 'pop', delay: d });
    c.text(80, y, sha7(a.message), { size: 20, cls: 'ac', anim: 'fade', delay: d });
    let mx = 80 + 7 * 12 + 18;
    if (i === 0) {
      c.text(mx, y, '(HEAD -> main)', { size: 20, weight: 700, cls: 'ac', anim: 'fade', delay: d });
      mx += 14 * 12 + 18;
    }
    c.text(mx, y, a.message, { size: 20, anim: 'fade', delay: d + 0.1 });
    c.text(1240, y, a.date, { size: 18, cls: 't2', anchor: 'end', anim: 'fade', delay: d + 0.1 });
  });
  return c.finish();
}

/* ---------- 3. Stack ---------- */

export async function stack({ cfg, mode }) {
  const perRow = 8, tw_ = 134, th = 118, gap = 16;
  const rows = Math.ceil(cfg.stack.length / perRow);
  const padX = (1280 - (perRow * tw_ + (perRow - 1) * gap)) / 2;
  const c = new Card(1280, 84 + rows * (th + gap) + 14, mode, { period: 12, label: 'Tech stack: ' + cfg.stack.map((s) => s.name).join(', ') });
  c.bg();
  c.text(padX, 50, '$', { size: 20, cls: 'ac', weight: 700 });
  c.text(padX + 26, 50, 'ls stack/', { size: 20, cls: 't2', anim: 'fade', delay: 0 });
  cfg.stack.forEach((s, i) => {
    const x = padX + (i % perRow) * (tw_ + gap), y = 78 + Math.floor(i / perRow) * (th + gap);
    c.raw(`<g class="a flip ${c.d(0.2 + i * 0.14)}">`);
    c.raw(`<rect x="${x}" y="${y}" width="${tw_}" height="${th}" rx="10" class="g0 bd"/>`);
    c.raw(icon(s.icon, x + tw_ / 2 - 22, y + 20, 44));
    c.text(x + tw_ / 2, y + 90, s.name, { size: 15, weight: 700, anchor: 'middle' });
    c.raw('</g>');
  });
  return c.finish();
}

/* ---------- 4. Stats towers ---------- */

export async function stats({ data, mode }) {
  const c = new Card(630, 360, mode, { period: 12, label: `Activity towers on a log scale: ${data.commits} commits, ${data.prs} pull requests, ${data.issues} issues in the last 12 months; ${data.stars} stars; ${data.repos} public repositories` });
  c.sample = !!data.sample;
  c.bg();
  c.text(28, 42, '$', { size: 18, cls: 'ac', weight: 700 });
  c.text(50, 42, 'stats --log', { size: 18, cls: 't2', anim: 'fade', delay: 0 });
  c.sampleTag(602, 42);
  const items = [['commits', data.commits], ['PRs', data.prs], ['issues', data.issues], ['stars', data.stars], ['repos', data.repos]];
  const maxV = Math.max(...items.map((i) => i[1]), 1), MAXB = 13, bh = 14, bg = 3, base = 296;
  items.forEach(([label, v], i) => {
    const x = 35 + i * 112 + 26;
    const nb = v <= 0 ? 0 : Math.max(1, Math.round((MAXB * Math.log10(1 + v)) / Math.log10(1 + maxV)));
    for (let k = 0; k < nb; k++) {
      const cls = k === nb - 1 ? 'g4' : 'g' + (1 + Math.floor((k / Math.max(1, nb - 1)) * 3));
      c.rect(x, base - (k + 1) * (bh + bg) + bg, 60, bh, { cls, rx: 3, anim: 'drop', delay: i * 0.3 + k * 0.07 });
    }
    c.text(x + 30, base - nb * (bh + bg) - 6, compact(v), { size: 20, weight: 700, anchor: 'middle', anim: 'fade', delay: i * 0.3 + nb * 0.07 + 0.1 });
    c.text(x + 30, base + 24, label, { size: 14, cls: 't2', anchor: 'middle', anim: 'fade', delay: i * 0.3 });
  });
  c.text(315, 346, 'commits, PRs, issues: last 12 months', { size: 11, cls: 't2', anchor: 'middle' });
  return c.finish();
}

/* ---------- 5. Languages 10x10 ---------- */

export function allocate(languages, slots = 100, top = 5) {
  const total = languages.reduce((s, l) => s + l.size, 0) || 1;
  let list = languages.slice(0, top).map((l) => ({ name: l.name, share: (l.size / total) * 100 }));
  const rest = languages.slice(top).reduce((s, l) => s + l.size, 0);
  if (rest > 0) list.push({ name: 'Other', share: (rest / total) * 100 });
  list.forEach((l) => { l.n = Math.floor(l.share); l.rem = l.share - l.n; });
  let left = slots - list.reduce((s, l) => s + l.n, 0);
  [...list].sort((a, b) => b.rem - a.rem).forEach((l) => { if (left-- > 0) l.n++; });
  return list;
}

export async function languages({ data, mode }) {
  const c = new Card(630, 360, mode, { period: 12, label: 'Top languages as a 10 by 10 grid: ' });
  const list = allocate(data.languages);
  c.label += list.map((l) => `${l.name} ${l.n}%`).join(', ');
  c.sample = !!data.sample;
  c.bg();
  c.text(28, 42, '$', { size: 18, cls: 'ac', weight: 700 });
  c.text(50, 42, 'languages --grid', { size: 18, cls: 't2', anim: 'fade', delay: 0 });
  c.sampleTag(602, 42);
  const shadeFor = (i, last) => (list[i].name === 'Other' && last ? 'p1' : 'p' + (6 - i));
  let idx = 0;
  list.forEach((l, li) => {
    for (let k = 0; k < l.n; k++, idx++) {
      const x = idx % 10, y = Math.floor(idx / 10);
      c.rect(36 + x * 27, 72 + y * 27, 23, 23, { cls: shadeFor(li, true), rx: 4, anim: 'pop', delay: idx * 0.025 });
    }
  });
  list.forEach((l, li) => {
    const y = 106 + li * 38;
    c.rect(344, y - 15, 18, 18, { cls: shadeFor(li, true), rx: 4, anim: 'pop', delay: 0.4 + li * 0.2 });
    c.text(374, y, l.name.slice(0, 16), { size: 16, weight: 700, anim: 'fade', delay: 0.4 + li * 0.2 });
    c.text(602, y, `${l.n}%`, { size: 16, cls: 't2', anchor: 'end', anim: 'fade', delay: 0.4 + li * 0.2 });
  });
  c.text(36, 346, '1 square = 1% of code in public repos', { size: 11, cls: 't2' });
  return c.finish();
}

/* ---------- 6. Streak ---------- */

export async function streak({ data, mode }) {
  const days = data.calendar.days;
  const { longest, current } = streaks(days);
  const c = new Card(1280, 300, mode, { period: 13, label: `Contribution graph for the last year: ${data.calendar.total} contributions, current streak ${current.len} days, longest streak ${longest.len} days` });
  c.sample = !!data.sample;
  c.bg();
  c.text(40, 46, '$', { size: 20, cls: 'ac', weight: 700 });
  c.text(66, 46, 'git log --since="1 year ago"', { size: 20, cls: 't2', anim: 'fade', delay: 0 });
  c.sampleTag(1240, 46);
  const off = new Date(days[0].date + 'T00:00:00Z').getUTCDay();
  const max = Math.max(...days.map((d) => d.count), 1);
  const gx = 40, gy = 92, P = 16;
  const pos = (i) => ({ col: Math.floor((i + off) / 7), row: (i + off) % 7 });
  let lastMonth = -1;
  days.forEach((d, i) => {
    const { col, row } = pos(i);
    if (row === 0 || i === 0) {
      const m = new Date(d.date + 'T00:00:00Z').getUTCMonth();
      if (m !== lastMonth) { lastMonth = m; c.text(gx + col * P, gy - 10, fmtDate(d.date, false).split(' ')[0], { size: 11, cls: 't2', anim: 'fade', delay: col * 0.03 }); }
    }
    const lv = d.count === 0 ? 0 : clamp(Math.ceil((4 * d.count) / max), 1, 4);
    c.rect(gx + col * P, gy + row * P, 13, 13, { cls: 'g' + lv, rx: 3, anim: 'pop', delay: col * 0.035 });
  });
  const step = Math.min(0.1, 2.4 / Math.max(1, longest.len));
  for (let i = longest.start, k = 0; i <= longest.end; i++, k++) {
    const { col, row } = pos(i);
    c.raw(`<rect x="${gx + col * P}" y="${gy + row * P}" width="13" height="13" rx="3" class="g4 ol a lit ${c.d(k * step)}"/>`);
  }
  // legend
  const ly = gy + 7 * P + 20;
  c.text(gx, ly + 10, 'less', { size: 12, cls: 't2' });
  for (let k = 0; k < 5; k++) c.rect(gx + 40 + k * 18, ly, 13, 13, { cls: 'g' + k, rx: 3 });
  c.text(gx + 40 + 5 * 18 + 6, ly + 10, 'more', { size: 12, cls: 't2' });
  c.text(gx + 200, ly + 10, 'outlined squares: longest streak', { size: 12, cls: 't2' });
  // stats
  const sx = 950;
  const dr = (a, b) => `${fmtDate(a, a.slice(0, 4) !== b.slice(0, 4))} - ${fmtDate(b)}`;
  const blocks = [
    [data.calendar.total.toLocaleString('en-US'), 'total contributions', dr(days[0].date, days.at(-1).date)],
    [`${current.len} ${current.len === 1 ? 'day' : 'days'}`, 'current streak', current.len ? dr(days[current.start].date, days[current.end].date) : 'no active streak'],
    [`${longest.len} ${longest.len === 1 ? 'day' : 'days'}`, 'longest streak', longest.len ? dr(days[longest.start].date, days[longest.end].date) : 'none yet'],
  ];
  blocks.forEach(([big, label, sub], i) => {
    const y = 96 + i * 72;
    c.text(sx, y, big, { size: 30, weight: 700, anim: 'fade', delay: 0.6 + i * 0.3 });
    c.text(sx, y + 20, label, { size: 14, weight: 700, cls: 'ac', anim: 'fade', delay: 0.7 + i * 0.3 });
    c.text(sx, y + 38, sub, { size: 12, cls: 't2', anim: 'fade', delay: 0.8 + i * 0.3 });
  });
  return c.finish();
}

/* ---------- 7. Projects ---------- */

export async function projectsHeading({ cfg, mode }) {
  const c = new Card(1280, 110, mode, { period: 10, label: 'Projects' });
  c.bg();
  c.text(40, 62, '$', { size: 26, cls: 'ac', weight: 700 });
  c.text(72, 62, 'ls projects/', { size: 26, weight: 700, anim: 'fade', delay: 0 });
  c.text(72, 90, `${cfg.projects.length} public repos`, { size: 15, cls: 't2', anim: 'fade', delay: 0.2 });
  const r = rng('projects');
  for (let col = 0; col < 14; col++) for (let row = 0; row < 3; row++) {
    const lv = r() < 0.3 ? 0 : 1 + Math.floor(r() * 4);
    c.rect(1240 - (14 - col) * 17 + 3, 30 + row * 17, 14, 14, { cls: 'g' + Math.min(4, lv), rx: 3, anim: 'pop', delay: col * 0.06 + row * 0.03 });
  }
  return c.finish();
}

export async function project({ cfg, mode, index }) {
  const p = cfg.projects[index];
  const c = new Card(630, 200, mode, { period: 12, label: `${p.name}: ${p.description} (${p.language}; ${p.tags.join(', ')})` });
  c.bg();
  const r = rng(p.name);
  for (let col = 0; col < 8; col++) for (let row = 0; row < 3; row++) {
    const lv = r() < 0.35 ? 0 : 1 + Math.floor(r() * 4);
    c.rect(630 - 28 - (8 - col) * 12 + 2, 26 + row * 12, 10, 10, { cls: 'g' + Math.min(4, lv), rx: 2.4, anim: 'pop', delay: col * 0.08 + row * 0.04 + index * 0.1 });
  }
  c.text(28, 56, p.name, { size: 22, weight: 700, anim: 'fade', delay: 0.1 + index * 0.1 });
  wrap(p.description, 52).slice(0, 3).forEach((l, i) => c.text(28, 92 + i * 22, l, { size: 15, cls: 't2', anim: 'fade', delay: 0.3 + i * 0.15 + index * 0.1 }));
  c.rect(28, 157, 12, 12, { cls: 'g3', rx: 3, anim: 'pop', delay: 0.9 });
  c.text(48, 168, p.language, { size: 14, anim: 'fade', delay: 0.9 });
  let x = 48 + tw(p.language, 14) + 24;
  p.tags.forEach((t, i) => {
    const w = tw(t, 12) + 18;
    c.rect(x, 152, w, 24, { cls: 'g0', rx: 5, anim: 'pop', delay: 1.0 + i * 0.15, extra: '' });
    c.text(x + w / 2, 168, t, { size: 12, cls: 't2', anchor: 'middle', anim: 'fade', delay: 1.0 + i * 0.15 });
    x += w + 8;
  });
  return c.finish();
}

/* ---------- 8. Links ---------- */

export async function link({ cfg, mode, index }) {
  const l = cfg.links[index];
  const c = new Card(300, 96, mode, { period: 10, label: `${l.label} link` });
  c.bg();
  c.raw(`<rect x="16" y="16" width="64" height="64" rx="12" class="g0 bd a pop ${c.d(index * 0.2)}"/>`);
  c.raw(`<g class="a pop ${c.d(index * 0.2 + 0.1)}">${icon(l.icon, 30, 30, 36)}</g>`);
  c.text(98, 54, l.label, { size: 22, weight: 700, anim: 'fade', delay: index * 0.2 + 0.2 });
  [1, 2, 3].forEach((lv, k) => c.rect(98 + k * 18, 66, 13, 13, { cls: 'g' + lv, rx: 3, anim: 'pop', delay: index * 0.2 + 0.4 + k * 0.15 }));
  return c.finish();
}

/* ---------- 9. Footer ---------- */

export async function footer({ mode }) {
  const c = new Card(1280, 150, mode, { period: 11, label: 'git push origin main: Everything up-to-date' });
  c.bg();
  c.text(40, 50, '$', { size: 22, cls: 'ac', weight: 700 });
  c.text(68, 50, 'git push origin main', { size: 22, weight: 700, anim: 'fade', delay: 0 });
  const N = 40, w = 1200 / N;
  for (let i = 0; i < N; i++) c.rect(40 + i * w, 70, w - 6, 20, { cls: i % 8 === 7 ? 'g4' : 'g3', rx: 4, anim: 'pop', delay: 0.4 + i * 0.045 });
  c.rect(40, 112, 14, 14, { cls: 'g3', rx: 3, anim: 'pop', delay: 2.4 });
  c.text(66, 125, 'Everything up-to-date', { size: 18, cls: 't2', anim: 'fade', delay: 2.4 });
  return c.finish();
}
