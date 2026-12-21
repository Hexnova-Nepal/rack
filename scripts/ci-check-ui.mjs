// CI check on real Windows: the built Rack opens its window, the interface loads, and the
// native Windows helper works inside the packaged app.
// Start Rack with --remote-debugging-port=9333 first, then: node scripts/ci-check-ui.mjs out.png
// Needs Node 22 or later (built-in fetch and WebSocket), nothing else.
import fs from 'node:fs';

const PORT = process.env.RACK_DEBUG_PORT || 9333;
const OUT = process.argv[2] || 'rack-window.png';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fail = (msg) => { console.error(msg); process.exit(1); };

let target;
for (let i = 0; i < 90 && !target; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    target = list.find((t) => t.type === 'page' && /renderer\/index\.html/.test(t.url));
  } catch { /* not up yet */ }
  if (!target) await sleep(1000);
}
if (!target) fail('Rack’s window never loaded its page');

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('could not connect to the page')); });
let seq = 0;
const waiting = new Map();
const errors = [];
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id); }
  if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
  if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map((a) => a.value ?? a.description).join(' '));
};
const send = (method, params = {}) => new Promise((res) => { const id = ++seq; waiting.set(id, res); ws.send(JSON.stringify({ id, method, params })); });
const run = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text);
  return r.result?.result?.value;
};
await send('Runtime.enable');

let ui;
for (let i = 0; i < 30; i++) {
  ui = await run(`({ bridge: typeof window.rack, rail: document.querySelectorAll('#rail button').length, heading: (document.querySelector('#view h1') || {}).textContent || '', font: [...document.fonts].some((f) => f.family.replace(/["']/g, '') === 'Geist' && f.status === 'loaded') })`);
  if (ui.rail && ui.heading) break;
  await sleep(1000);
}
console.log('interface:', JSON.stringify(ui));
const app = await run('window.rack.state().then((s) => s.app)');
console.log('app:', JSON.stringify(app));
// 1.4's defaults for a new copy, and the emulator search on a real Windows PC (its drives, its installed programs)
const defaults = await run('window.rack.state().then((s) => ({ boot: s.settings.startWithWindows, wall: s.settings.wallpaper.source, offer: s.settings.offers.defaults14 }))');
console.log('defaults:', JSON.stringify(defaults));
const t0 = Date.now();
const emu = await run('window.rack.emuRefresh()');
console.log('emulator search:', JSON.stringify(emu), `${((Date.now() - t0) / 1000).toFixed(1)} s`);
await run(`window.rack.state().then(() => document.querySelector('#rail [data-act="go"][data-view="scan"]').click())`);
await sleep(800);
await run(`document.querySelector('#view [data-act="go"][data-view="roms"]').click()`);
await sleep(800);
const roms = await run(`(document.querySelector('#view h1') || {}).textContent || ''`);
console.log('Add ROMs screen:', roms);

// Play stats draws, and the quick-launch window opens with its shortcut registered
await run(`document.querySelector('#rail [data-act="go"][data-view="stats"]').click()`);
await sleep(1500);
const stats = await run(`(document.querySelector('#view h1') || {}).textContent || ''`);
console.log('stats screen:', stats);
await run(`document.querySelector('#rail [data-act="go"][data-view="home"]').click()`);
await run('window.rack.quickShow()');
let quick = null;
for (let i = 0; i < 20 && !quick; i++) {
  await sleep(500);
  try { quick = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === 'page' && /renderer\/quick\.html/.test(t.url)); } catch { /* try again */ }
}
let quickText = '';
if (quick) {
  const qs = new WebSocket(quick.webSocketDebuggerUrl);
  await new Promise((res, rej) => { qs.onopen = res; qs.onerror = () => rej(new Error('could not connect to the quick-launch window')); });
  await sleep(1200);
  quickText = await new Promise((res) => {
    qs.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id === 1) res(d.result?.result?.value || ''); };
    qs.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: `document.querySelector('#qbox') ? (document.querySelector('.qrow, .qempty') || {}).textContent || '' : ''`, returnByValue: true } }));
  });
  qs.close();
  console.log('quick launch:', JSON.stringify(quickText.trim().slice(0, 80)));
}
await run('window.rack.quickHide()');

const shot = await send('Page.captureScreenshot', { format: 'png' });
if (shot.result?.data) fs.writeFileSync(OUT, Buffer.from(shot.result.data, 'base64'));
ws.close();

if (ui.bridge !== 'object') fail('The bridge to the main process is missing');
if (!ui.rail || !ui.heading) fail('The interface did not draw');
if (!ui.font) fail('The bundled fonts did not load');
if (!app.packaged) fail('Expected the packaged app');
if (app.windows && !app.native) fail(`The native Windows helper did not load: ${app.nativeError}`);
if (stats !== 'Play stats') fail('The Play stats screen did not draw');
if (!quick) fail('The quick-launch window did not open');
if (!quickText.trim()) fail('The quick-launch window opened but drew nothing');
if (app.windows && app.quickKeyOk === false) fail('Windows refused the quick-launch shortcut');
if (!defaults.boot || defaults.wall !== 'art' || defaults.offer !== 'done') fail(`A new copy should start with Windows and show games’ artwork: ${JSON.stringify(defaults)}`);
if (!emu || emu.error || !emu.ok) fail(`The emulator search failed: ${JSON.stringify(emu)}`);
if (roms !== 'Add ROMs') fail('The Add ROMs screen did not draw');
if (errors.length) fail('Errors in the page:\n' + errors.join('\n'));
console.log('Rack’s window and interface work');
