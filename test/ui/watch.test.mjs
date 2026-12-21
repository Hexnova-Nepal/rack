// The "Add new games by itself" switch on the Scan screen.
import assert from 'node:assert';
import { page, go, done, OUT, calls } from './lib.mjs';

const p = await page('n=30&folders=watch');
await p.evaluate(() => { const f = window.__S.folders; f[0].live = true; f[0].drive = false; f[1].drive = false; f[1].live = false; window.__push(); });
await go(p, 'scan'); await p.waitForTimeout(400);
const rows = () => p.evaluate(() => [...document.querySelectorAll('.folder')].map((f) => ({ on: f.querySelector('[data-act="folderWatch"]').getAttribute('aria-checked'), how: f.querySelector('.fwatch small').textContent })));
let r = await rows();
assert.strictEqual(r.length, 2);
assert.strictEqual(r[0].on, 'true'); assert.ok(/as soon as they finish/.test(r[0].how), r[0].how);
assert.strictEqual(r[1].on, 'false'); assert.ok(/wait in/.test(r[1].how), r[1].how);
await p.click('.folder:nth-of-type(2) [data-act="folderWatch"]'); await p.waitForTimeout(300);
assert.deepStrictEqual(await calls(p, 'folderWatch'), [['f2', true]]);
assert.strictEqual((await rows())[1].on, 'true');
await p.click('.folder:nth-of-type(2) .fwatch span'); await p.waitForTimeout(300);
assert.strictEqual((await rows())[1].on, 'false');
await p.evaluate(() => { const f = window.__S.folders[1]; f.watch = true; f.drive = true; f.path = 'E:\\'; window.__push(); }); await p.waitForTimeout(300);
assert.ok(/whole drive is too busy/.test((await rows())[1].how));
await p.setViewportSize({ width: 1100, height: 760 }); await p.waitForTimeout(300);
const spill = await p.evaluate(() => [...document.querySelectorAll('.folder')].map((f) => f.scrollWidth - f.clientWidth));
assert.ok(spill.every((x) => x <= 1), `folder rows fit: ${spill}`);
await p.screenshot({ path: `${OUT}/scan-watch.png` });
await p.close();
await done('WATCH');
