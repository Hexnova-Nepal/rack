// 1.4 turned two settings on for new copies: the artwork wallpaper and starting with Windows.
// A copy from before is asked once, on Home.
import assert from 'node:assert';
import { page, done, OUT, enc } from './lib.mjs';

const banner = (p) => p.evaluate(() => { const b = document.querySelector('.banner.offer'); return b ? { text: b.querySelector('span:not(.spacer)').textContent, yes: b.querySelector('[data-act="offerYes"]').textContent } : null; });
const pending = enc({ offers: { defaults14: 'pending' } });

let p = await page(`n=30&set=${pending}`);
let b = await banner(p);
assert.ok(b, 'the offer shows on Home');
assert.ok(/artwork behind Rack’s screens, and Rack starting with Windows/.test(b.text), b.text);
assert.strictEqual(b.yes, 'Turn both on');
await p.screenshot({ path: `${OUT}/offer.png` });
await p.click('[data-act="offerYes"]'); await p.waitForTimeout(400);
const s = await p.evaluate(() => window.__S.settings);
assert.deepStrictEqual([s.wallpaper.source, s.startWithWindows, s.offers.defaults14], ['art', true, 'done']);
assert.strictEqual(await banner(p), null, 'asked once');
await p.close();

// Not now: nothing changes, and it doesn't ask again
p = await page(`n=30&set=${pending}`);
await p.click('[data-act="offerNo"]'); await p.waitForTimeout(400);
const s2 = await p.evaluate(() => window.__S.settings);
assert.deepStrictEqual([s2.wallpaper.source, s2.startWithWindows, s2.offers.defaults14], ['off', false, 'done']);
assert.strictEqual(await banner(p), null);
await p.close();

// the portable copy doesn't start with Windows by default, so it is offered the wallpaper alone
p = await page(`n=30&portable=1&set=${pending}`);
b = await banner(p);
assert.ok(/^New in Rack 1\.4: your games’ artwork behind Rack’s screens\./.test(b.text), b.text);
assert.strictEqual(b.yes, 'Turn it on');
await p.close();

// already has both: nothing to offer
p = await page(`n=30&set=${enc({ offers: { defaults14: 'pending' }, startWithWindows: true, wallpaper: { source: 'art', folder: '', every: 15, byTime: false, times: {}, follow: true, dim: 60, blur: 8, where: 'all' } })}`);
assert.strictEqual(await banner(p), null);
await p.close();

// a new copy's first screen says Rack starts with Windows
p = await page(`n=0&set=${enc({ setupDone: false, startWithWindows: true })}`);
assert.ok(/starts with Windows and waits in the tray/.test(await p.textContent('.setup .note')));
assert.ok(await p.$('.setup [data-act="setupRoms"]'), 'Add ROMs from the first screen');
await p.close();
await done('OFFER');
