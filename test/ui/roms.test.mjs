// ROMs: consoles in the sidebar, wide box art, a ROM game's emulator, Settings › Emulators, and the
// Add ROMs screen from the top bar's Add games menu.
import assert from 'node:assert';
import { page, go, done, OUT, calls } from './lib.mjs';

/* the library side: consoles, box art, a game's page */
let p = await page('n=20&roms=1');
const consoles = await p.evaluate(() => {
  const nav = [...document.querySelectorAll('#rail .nav')].find((n) => (n.querySelector('h3') || {}).textContent === 'Consoles');
  return nav ? [...nav.querySelectorAll('button')].map((b) => [b.querySelector('span').textContent, b.querySelector('.num').textContent]) : null;
});
assert.deepStrictEqual(consoles, [['SNES', '14'], ['GBA', '9'], ['PS1', '4'], ['GameCube', '3']]);
await go(p, 'games', 'y:snes'); await p.waitForTimeout(400);
assert.strictEqual(await p.textContent('.gridhead h1'), 'Super Nintendo');
const wide = await p.evaluate(() => {
  const c = document.querySelector('#vgrid .cover.wide');
  if (!c) return null;
  const imgs = c.querySelectorAll('img');
  return { n: imgs.length, back: imgs[0].className, fit: getComputedStyle(imgs[1]).objectFit, backFit: getComputedStyle(imgs[0]).objectFit };
});
assert.deepStrictEqual(wide, { n: 2, back: 'bk', fit: 'contain', backFit: 'cover' }, 'wide box art shows whole, over a soft copy');
await p.screenshot({ path: `${OUT}/roms-snes.png` });
// a console filter where the list has several
await go(p, 'games', 's:emulator'); await p.waitForTimeout(400);
assert.ok(await p.$('select[data-key="system"]'), 'a Console filter for the Emulators list');
await p.selectOption('select[data-key="system"]', 'psx'); await p.waitForTimeout(300);
assert.ok(/^4 of 30/.test(await p.textContent('.gridhead span')), await p.textContent('.gridhead span'));

// a ROM game's page: its console, what it opens with, no save backups (Ludusavi doesn't know ROMs)
await p.evaluate(() => document.querySelector('[data-act="open"][data-id="r23"]') ? document.querySelector('[data-act="open"][data-id="r23"]').click() : null);
await p.evaluate(() => { window.__emit('go', { view: 'detail', arg: 'r23' }); }); await p.waitForTimeout(400);
const page1 = await p.evaluate(() => ({
  tag: document.querySelector('.page .tag').textContent,
  opens: [...document.querySelectorAll('#f-emu option')].map((o) => o.textContent),
  saves: [...document.querySelectorAll('.panel h2')].some((h) => h.textContent === 'Saves'),
}));
assert.strictEqual(page1.tag, 'PlayStation game');
assert.deepStrictEqual(page1.opens, ['Same as other PS1 games: DuckStation', 'DuckStation', 'RetroArch · SwanStation', 'Choose program…']);
assert.strictEqual(page1.saves, false);
await p.selectOption('#f-emu', { label: 'RetroArch · SwanStation' }); await p.waitForTimeout(300);
assert.deepStrictEqual((await calls(p, 'emuGame'))[0], ['r23', 'retroarch|C:\\RetroArch-Win64\\retroarch.exe|swanstation']);
assert.strictEqual(await p.$eval('#f-emu', (s) => s.selectedOptions[0].textContent), 'RetroArch · SwanStation');
assert.ok(/BIOS set up in RetroArch\./.test(await p.textContent('.emupick')), 'the note names the emulator this game opens with');
await p.screenshot({ path: `${OUT}/roms-game.png` });

/* Settings › Emulators */
await go(p, 'settings'); await p.waitForTimeout(400);
const panel = await p.evaluate(() => {
  const el = [...document.querySelectorAll('.panel')].find((x) => x.querySelector('h2').textContent === 'Emulators');
  el.scrollIntoView();
  return { rows: [...el.querySelectorAll('.sysrow')].map((r) => [r.querySelector('b').textContent, (r.querySelector('select') || {}).value ?? null, r.querySelector('.warntext') ? r.querySelector('.warntext').textContent : '', (r.querySelector('.sysemu small') || {}).textContent || '']),
    get: [...el.querySelectorAll('[data-act="openSite"]')].map((b) => b.textContent), found: [...el.querySelectorAll('.chips .tag')].map((t) => t.textContent) };
});
assert.deepStrictEqual(panel.rows.map((r) => r[0]), ['Super Nintendo', 'Game Boy Advance', 'PlayStation', 'GameCube']);
assert.strictEqual(panel.rows[3][2], 'No emulator found');
assert.deepStrictEqual(panel.get, ['Get Dolphin']);
assert.ok(/BIOS set up in DuckStation/.test(panel.rows[2][3]), panel.rows[2][3]);
assert.deepStrictEqual(panel.found, ['RetroArch · 3 cores', 'mGBA', 'DuckStation']);
await p.screenshot({ path: `${OUT}/roms-settings.png` });
await p.selectOption('select[data-act="setEmu"][data-sys="psx"]', { label: 'RetroArch · SwanStation' }); await p.waitForTimeout(400);
assert.deepStrictEqual((await calls(p, 'emuSet'))[0], ['psx', 'retroarch|C:\\RetroArch-Win64\\retroarch.exe|swanstation']);
assert.strictEqual(await p.$eval('select[data-act="setEmu"][data-sys="psx"]', (s) => s.selectedOptions[0].textContent), 'RetroArch · SwanStation');
// a program Rack doesn't know: it gets a line for its options
await p.selectOption('select[data-act="setEmu"][data-sys="gba"]', 'pick'); await p.waitForTimeout(400);
assert.ok(await p.$('input[data-emuargs="gba"]'), 'an options line for a program Rack doesn’t know');
await p.fill('input[data-emuargs="gba"]', '-f "{rom}"');
await p.click('[data-act="saveEmuArgs"][data-sys="gba"]'); await p.waitForTimeout(300);
assert.deepStrictEqual((await calls(p, 'emuArgs'))[0], ['gba', '-f "{rom}"']);
// the download link opens the emulator's own site
await p.click('[data-act="openSite"]'); await p.waitForTimeout(200);
assert.deepStrictEqual((await calls(p, 'openUrl')).pop(), ['https://dolphin-emu.org/download/']);
await p.close();

/* Add ROMs, from the top bar */
p = await page('n=20&roms=1&menu=roms');
await p.click('.top [data-act="addMenu"]'); await p.waitForTimeout(400);
assert.strictEqual(await p.evaluate(() => document.querySelector('#view h1').textContent), 'Add ROMs');
assert.ok((await calls(p, 'addMenu'))[0][0].y > 30, 'the menu opens under the button');
await p.screenshot({ path: `${OUT}/roms-add-empty.png` });
await p.click('[data-act="romsPick"]'); await p.waitForTimeout(500);
const scan = () => p.evaluate(() => ({
  rows: [...document.querySelectorAll('.syslist .sysrow')].map((r) => [r.querySelector('b').textContent, r.querySelector('.check').getAttribute('aria-checked'), (r.querySelector('select') || {}).value ?? null, r.querySelector('.warntext') ? 'none' : 'ok']),
  unknown: [...document.querySelectorAll('select[data-act="romsAssign"]')].map((s) => s.dataset.dir),
  button: document.querySelector('[data-act="romsAdd"]').textContent,
  disabled: document.querySelector('[data-act="romsAdd"]').disabled,
}));
let s = await scan();
assert.deepStrictEqual(s.rows, [['Super Nintendo', 'true', '', 'ok'], ['PlayStation', 'true', '', 'ok'], ['Nintendo 64', 'true', null, 'none']]);
assert.deepStrictEqual(s.unknown, ['D:\\ROMs\\CD Images']);
assert.strictEqual(s.button, 'Add 266 games');
await p.screenshot({ path: `${OUT}/roms-add-found.png`, fullPage: true });
// place the folder of discs: Rack looks again, and Saturn appears
await p.selectOption('select[data-act="romsAssign"]', 'saturn'); await p.waitForTimeout(500);
s = await scan();
assert.deepStrictEqual(s.rows.map((r) => r[0]), ['Super Nintendo', 'PlayStation', 'Nintendo 64', 'Sega Saturn']);
assert.strictEqual(s.button, 'Add 269 games');
assert.deepStrictEqual((await calls(p, 'romsScan')).pop()[0].assign, { 'D:\\ROMs\\CD Images': 'saturn' });
assert.ok(await p.$('[data-act="romsUnassign"]'), 'a placed folder can be undone');
// leave Nintendo 64 out
await p.click('.sysrow [data-act="romsSys"][data-sys="n64"]'); await p.waitForTimeout(200);
s = await scan();
assert.strictEqual(s.rows[2][1], 'false');
assert.strictEqual(s.button, 'Add 257 games');
// a console's emulator, from here
await p.selectOption('select[data-act="romsEmu"][data-sys="psx"]', { label: 'RetroArch · SwanStation' }); await p.waitForTimeout(400);
assert.strictEqual((await calls(p, 'emuInfo')).length, 1, 'the rows are told how each console opens now');
assert.strictEqual(await p.$eval('select[data-act="romsEmu"][data-sys="psx"]', (x) => x.selectedOptions[0].textContent), 'RetroArch · SwanStation');
// watching is on unless you turn it off
assert.strictEqual(await p.$eval('[data-act="romsWatchToggle"]', (b) => b.getAttribute('aria-checked')), 'true');
await p.screenshot({ path: `${OUT}/roms-add-ready.png`, fullPage: true });
await p.click('[data-act="romsAdd"]'); await p.waitForTimeout(500);
const add = (await calls(p, 'romsAdd'))[0][0];
assert.deepStrictEqual(add, { path: 'F:\\Emulation\\roms', assign: { 'D:\\ROMs\\CD Images': 'saturn' }, skip: ['n64'], watch: true });
assert.strictEqual(await p.textContent('.gridhead h1'), 'Emulators');
assert.ok(await p.evaluate(() => [...document.querySelectorAll('.toast')].some((t) => /Added 9 games/.test(t.textContent))));
await p.close();

/* the Scan screen lists ROM folders, and its old form is still there for other emulators */
p = await page('n=20&roms=1');
await go(p, 'scan'); await p.waitForTimeout(400);
const rf = await p.evaluate(() => {
  const el = [...document.querySelectorAll('.panel')].find((x) => x.querySelector('h2').textContent === 'ROMs');
  return { rows: [...el.querySelectorAll('.romfolder')].map((r) => [r.querySelector('b').textContent, r.querySelector('small').textContent, r.querySelector('.toggle').getAttribute('aria-checked')]), other: !!el.querySelector('[data-act="romNew"]') };
});
assert.strictEqual(rf.rows.length, 1);
assert.ok(/30 games: SNES 14, GBA 9, PS1 4, GameCube 3/.test(rf.rows[0][1]), rf.rows[0][1]);
assert.strictEqual(rf.rows[0][2], 'true');
assert.ok(rf.other);
await p.click('[data-act="romsWatch"]'); await p.waitForTimeout(300);
assert.deepStrictEqual(await calls(p, 'romsWatch'), [['rf1', false]]);
await p.click('[data-act="romsOpen"]'); await p.waitForTimeout(500);
assert.strictEqual(await p.evaluate(() => document.querySelector('#view h1').textContent), 'Add ROMs');
assert.strictEqual((await calls(p, 'romsScan'))[0][0].path, 'D:\\ROMs');
assert.strictEqual(await p.$eval('[data-act="romsAdd"]', (b) => b.textContent.trim()), 'Add 248 games', 'games already in the library aren’t counted again');
await p.close();

/* narrow window: the console rows still fit */
p = await page('n=20&roms=1&menu=roms', { w: 1100, h: 760 });
await p.click('.top [data-act="addMenu"]'); await p.waitForTimeout(300);
await p.click('[data-act="romsPick"]'); await p.waitForTimeout(500);
const spill = await p.evaluate(() => [...document.querySelectorAll('.sysrow')].map((r) => r.scrollWidth - r.clientWidth));
assert.ok(spill.every((x) => x <= 1), `rows fit: ${spill}`);
await p.screenshot({ path: `${OUT}/roms-add-narrow.png`, fullPage: true });
await p.close();
await done('ROMS');
