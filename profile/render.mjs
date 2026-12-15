// Draws every card twice (light + dark) into profile/cards/ and writes README.md
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadData } from './lib/data.mjs';
import { loadPhoto } from './lib/cards.mjs';
import { layout } from './lib/layout.mjs';
import { esc } from './lib/util.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const cfg = JSON.parse(await readFile(join(here, 'config.json'), 'utf8'));
const data = await loadData();
const photoRgb = await loadPhoto(join(root, cfg.photo), cfg.photoCrop);

const outDir = join(here, 'cards');
await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

const rows = layout(cfg);
let count = 0;
for (const row of rows) for (const card of row) {
  for (const mode of ['light', 'dark']) {
    const svg = await card.build({ cfg, data, mode, photoRgb });
    await writeFile(join(outDir, `${card.id}-${mode}.svg`), svg);
    count++;
  }
}

const pic = (card) => {
  const img = `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${card.id}-dark.svg">
  <img alt="${esc(card.alt)}" src="profile/cards/${card.id}-light.svg" width="${card.width}">
</picture>`;
  return card.href ? `<a href="${esc(card.href)}">${img}</a>` : img;
};
const readme = rows.map((row) => `<p>\n${row.map(pic).join('\n')}\n</p>`).join('\n\n') + '\n';
await writeFile(join(root, 'README.md'), readme);
console.log(`Rendered ${count} SVGs and README.md (${data.sample ? 'SAMPLE data' : 'data fetched ' + data.fetchedAt}).`);
