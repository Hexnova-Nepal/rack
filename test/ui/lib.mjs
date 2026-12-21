// Shared by the interface tests: serves the interface with a stand-in for the main process
// (mock.js) and opens it in Chromium.
//
//   npm run test:ui                 all of them
//   node test/ui/smoke.test.mjs     one
//
// Chromium: CHROME_PATH, or the one Playwright installed. Screenshots go to test/ui/shots.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const UI = path.join(ROOT, 'src', 'renderer');
export const OUT = process.env.SHOTS || path.join(HERE, 'shots');
fs.mkdirSync(OUT, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.json': 'application/json' };

// stand-in pictures: covers c0..c23, wide art h0..h3, in colours that tell them apart
const hsl = (h, s, l) => `hsl(${Math.round(h * 360)} ${s}% ${l}%)`;
function picture(kind, n) {
  if (kind === 'heroes') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="620"><rect width="1920" height="620" fill="${hsl(n / 4 + 0.05, 60, 35)}"/><circle cx="1400" cy="300" r="260" fill="rgba(255,255,255,.2)"/></svg>`;
  }
  const h = (n % 24) / 24;
  // w0..w23: box art wider than tall, like most cartridge boxes
  if (kind === 'wide') return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="448"><rect width="640" height="448" fill="${hsl(h, 50, 38)}"/><rect x="24" y="24" width="592" height="70" fill="rgba(0,0,0,.35)"/><circle cx="${200 + n * 11}" cy="260" r="120" fill="rgba(255,255,255,.2)"/><text x="40" y="410" font-family="sans-serif" font-size="80" font-weight="700" fill="rgba(255,255,255,.85)">W${n + 1}</text></svg>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hsl(h, 55, 42)}"/><stop offset="1" stop-color="${hsl((h + 0.12) % 1, 60, 20)}"/></linearGradient></defs><rect width="600" height="900" fill="url(#g)"/><circle cx="${150 + n * 13}" cy="${300 + ((n * 17) % 400)}" r="${90 + n * 5}" fill="rgba(255,255,255,.18)"/><text x="40" y="820" font-family="sans-serif" font-size="120" font-weight="700" fill="rgba(255,255,255,.85)">${n + 1}</text></svg>`;
}

function harness(file, before) {
  // the page as the app loads it, without its content security policy and with the stand-in first
  return fs.readFileSync(path.join(UI, file), 'utf8')
    .replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '')
    .replace(before, `<script src="__mock.js"></script>${before}`);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = decodeURIComponent(url.pathname);
  const send = (code, type, body) => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); res.end(body); };
  try {
    if (p === '/harness.html') return send(200, 'text/html', harness('index.html', '<script src="vendor/hairline-kernel.js"></script>'));
    if (p === '/quick-harness.html') return send(200, 'text/html', harness('quick.html', '<script type="module" src="quick.js"></script>'));
    if (p === '/__mock.js') return send(200, 'text/javascript', fs.readFileSync(path.join(HERE, 'mock.js')));
    const pic = p.match(/^\/(covers|thumb|heroes|boxart)\/([a-z]*?)(\d+)\.(svg|png|jpg)$/);
    if (pic) return send(200, 'image/svg+xml', picture(pic[2] === 'w' ? 'wide' : pic[1], Number(pic[3])));
    const f = path.join(UI, path.normalize(p).replace(/^([/\\])+/, ''));
    if (!f.startsWith(UI) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return send(404, 'text/plain', 'not found');
    return send(200, TYPES[path.extname(f)] || 'application/octet-stream', fs.readFileSync(f));
  } catch (e) { return send(500, 'text/plain', String(e)); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
export const BASE = `http://127.0.0.1:${server.address().port}`;

export const errs = [];
export const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });

/** Opens the interface. q: query for mock.js (n=, set=, found=, folders=, …). */
export async function page(q = '', { w = 1440, h = 900, scheme = 'dark', file = 'harness.html', wait = 900, scale = 1 } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, deviceScaleFactor: scale });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(`[${q}] ${e.stack || e}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load/.test(m.text())) errs.push(`[${q}] ${m.text()}`); });
  await p.goto(`${BASE}/${file}?${q}`);
  await p.waitForTimeout(wait);
  return p;
}
export const enc = (o) => encodeURIComponent(JSON.stringify(o));
/** Clicks a sidebar entry. */
export const go = (p, v, arg = '') => p.evaluate(([v, a]) => (document.querySelector(`#rail [data-act="go"][data-view="${v}"]${a ? `[data-arg="${a}"]` : ''}`) || document.querySelector(`[data-act="go"][data-view="${v}"]`)).click(), [v, arg]);
/** What the page asked the main process to do: [[args…], …] for one call name. */
export const calls = (p, name) => p.evaluate((n) => window.__log.filter((l) => l[0] === n).map((l) => l.slice(1)), name);

export async function done(name) {
  await browser.close();
  server.close();
  const list = [...new Set(errs)];
  console.log(list.length ? `ERRORS:\n${list.join('\n')}` : 'no page errors');
  console.log(`${name} ${list.length ? 'FAIL' : 'PASS'}`);
  process.exit(list.length ? 1 : 0);
}
