// The top bar's Add games menu: adding a folder's games straight away, and what happens when the
// folder holds ROMs, nothing new, or you close the folder picker.
import assert from 'node:assert';
import { page, done, OUT, calls } from './lib.mjs';

const toasts = (p) => p.evaluate(() => [...document.querySelectorAll('.toast')].map((t) => t.textContent));

// three games Rack is sure of and one it isn't
let p = await page('n=20&menu=folder&addfolder=3,1&slow=700');
assert.strictEqual(await p.$eval('.top [data-act="addMenu"]', (b) => b.getAttribute('aria-haspopup')), 'menu');
await p.click('.top [data-act="addMenu"]'); await p.waitForTimeout(300);
// while it works, the dock says so and can stop it
const dock = await p.evaluate(() => document.querySelector('#dock').textContent.replace(/\s+/g, ' ').trim());
assert.ok(/Adding games from Stuff/.test(dock), dock);
await p.screenshot({ path: `${OUT}/addfolder-working.png` });
await p.click('[data-act="addFolderStop"]'); await p.waitForTimeout(100);
assert.strictEqual((await calls(p, 'addFolderStop')).length, 1);
await p.waitForTimeout(900);
let t = await toasts(p);
assert.ok(t.some((x) => /^Added 3 games from Stuff\. 1 more might be games: they’re waiting in New games found\. Covers are on the way\.$/.test(x)), t.join(' | '));
assert.strictEqual(await p.evaluate(() => document.querySelector('#dock').textContent.trim()), '', 'the dock is clear again');
assert.ok(/1 new game found/.test(await p.textContent('.banner')), 'the one Rack isn’t sure of waits for review');
assert.strictEqual((await calls(p, 'addFolder')).length, 1);
await p.close();

// a folder of ROMs: Rack offers the Add ROMs screen, already looking through that folder
p = await page('n=20&menu=folder&addfolder=roms');
await p.click('.top [data-act="addMenu"]'); await p.waitForTimeout(400);
assert.strictEqual(await p.textContent('#m-title'), '120 ROMs in Stuff');
await p.screenshot({ path: `${OUT}/addfolder-roms.png` });
await p.click('.modal [data-act="modalOk"]'); await p.waitForTimeout(500);
assert.strictEqual(await p.evaluate(() => document.querySelector('#view h1').textContent), 'Add ROMs');
assert.strictEqual((await calls(p, 'romsScan'))[0][0].path, 'E:\\Stuff');
await p.close();

// closing the folder picker does nothing; the empty library offers the same ways in
p = await page('n=0&addfolder=cancel');
const ways = await p.evaluate(() => [...document.querySelectorAll('.hero.welcome .actions .btn')].map((b) => b.textContent.trim()));
assert.deepStrictEqual(ways, ['Scan for games', 'Add a folder of games', 'Add ROMs']);
await p.click('.hero.welcome [data-act="addFolder"]'); await p.waitForTimeout(400);
assert.deepStrictEqual(await toasts(p), []);
await p.click('.hero.welcome [data-act="go"][data-view="roms"]'); await p.waitForTimeout(300);
assert.strictEqual(await p.evaluate(() => document.querySelector('#view h1').textContent), 'Add ROMs');
await p.close();

// the menu's other two items
p = await page('n=20&menu=manual');
await p.click('.top [data-act="addMenu"]'); await p.waitForTimeout(300);
assert.strictEqual((await calls(p, 'addManual')).length, 1);
await p.close();
await done('ADDFOLDER');
