// Local preview: serves light and dark versions of the README at GitHub's content width.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { layout } from './lib/layout.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const cfg = JSON.parse(await readFile(join(here, 'config.json'), 'utf8'));
const port = +process.env.PORT || 4173;

function column(mode) {
  const body = layout(cfg).map((row) => `<p>${row.map((c) => {
    const img = `<img alt="${c.alt.replace(/"/g, '&quot;')}" src="/profile/cards/${c.id}-${mode}.svg" width="${c.width}">`;
    return c.href ? `<a href="${c.href}">${img}</a>` : img;
  }).join('\n')}</p>`).join('\n');
  return `<section class="${mode}"><h2>${mode} theme</h2><article class="md">${body}</article></section>`;
}

const page = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Profile README preview</title>
<style>
  body{margin:0;font:14px system-ui,sans-serif;background:#e8eaed;color:#222}
  main{display:flex;flex-wrap:wrap;gap:24px;justify-content:center;padding:24px}
  section{padding:0 0 24px;border-radius:8px;border:1px solid #d0d7de}
  section.light{background:#fff}section.dark{background:#0d1117;border-color:#30363d;color:#e6edf3}
  h2{margin:0;padding:12px 32px;font-size:12px;text-transform:uppercase;letter-spacing:.1em;opacity:.6}
  .md{width:830px;padding:0 32px;box-sizing:content-box}
  .md p{margin:0 0 16px;font-size:16px;line-height:0}
  .md img{vertical-align:top}
</style>
<body><main>${column('light')}${column('dark')}</main></body></html>`;

const types = { '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png' };
createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x').pathname;
  if (url === '/' || url === '/preview') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end(page); }
  if (url.startsWith('/profile/cards/') && !url.includes('..')) {
    try { const b = await readFile(join(here, '..', url)); res.writeHead(200, { 'Content-Type': types[extname(url)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' }); return res.end(b); } catch { /* fall through */ }
  }
  res.writeHead(404); res.end('not found');
}).listen(port, () => console.log(`Preview: http://localhost:${port}/`));
