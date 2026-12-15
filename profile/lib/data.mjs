import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rng } from './util.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function sampleData() {
  const r = rng('sample');
  const end = new Date(); end.setUTCHours(0, 0, 0, 0);
  const days = [];
  for (let i = 370; i >= 0; i--) {
    const d = new Date(end - i * 864e5);
    const wk = d.getUTCDay();
    const busy = r() < 0.12 ? 0 : 1;
    const count = wk === 0 || wk === 6 ? (r() < 0.3 ? Math.ceil(r() * 4) : 0) : busy ? Math.ceil(r() * 9) : 0;
    days.push({ date: d.toISOString().slice(0, 10), count });
  }
  return {
    login: 'sample', sample: true,
    calendar: { total: days.reduce((s, d) => s + d.count, 0), days },
    commits: 842, prs: 64, issues: 23, stars: 31, repos: 18, followers: 12,
    languages: [{ name: 'Python', size: 52 }, { name: 'TypeScript', size: 24 }, { name: 'JavaScript', size: 12 }, { name: 'Jupyter Notebook', size: 7 }, { name: 'CSS', size: 3 }, { name: 'HTML', size: 2 }],
  };
}

export async function loadData() {
  try { return JSON.parse(await readFile(join(root, 'data', 'github.json'), 'utf8')); }
  catch { return sampleData(); }
}

/** Longest and current streaks from calendar days (count > 0). */
export function streaks(days) {
  let best = { len: 0, start: 0, end: -1 }, run = 0;
  days.forEach((d, i) => {
    run = d.count > 0 ? run + 1 : 0;
    if (run > best.len) best = { len: run, start: i - run + 1, end: i };
  });
  let end = days.length - 1;
  if (end >= 0 && days[end].count === 0) end--; // today may not have a contribution yet
  const cur = { len: 0, start: end + 1, end };
  while (end - cur.len >= 0 && days[end - cur.len].count > 0) cur.len++;
  cur.start = end - cur.len + 1;
  return { longest: best, current: cur };
}
