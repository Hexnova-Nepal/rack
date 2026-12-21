// The real app, main process and interface together, under Electron: a new copy's defaults, adding a
// folder of ROMs (consoles, emulators, discs), starting ROM games, the re-add bug, uninstalling a
// game of several files, adding a folder of PC games, and a library from before 1.4.
//
//   xvfb-run -a node test/app/e2e.mjs        (Linux; Electron needs a display)
//
// File dialogs are answered from a file (RACK_TEST_PICK, read only by the unpackaged app).
import assert from 'node:assert';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'test', 'ui', 'shots');
fs.mkdirSync(OUT, { recursive: true });
const ELECTRON = path.join(ROOT, 'node_modules', 'electron', 'dist', process.platform === 'win32' ? 'electron.exe' : 'electron');
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'rack-e2e-'));
const PICK = path.join(T, 'pick.txt');
const answer = (p) => fs.writeFileSync(PICK, p || '');
const w = (p, data = 'x') => { const f = path.join(T, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); return f; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- fixtures: ROMs, emulators, a PC game ---------- */
const rom = (n) => Buffer.alloc(n, 0x5a);
w('Emulation/roms/snes/Super Mario World (USA).sfc', rom(8192));
w('Emulation/roms/snes/Legend of Zelda, The - A Link to the Past (USA).sfc', rom(8192));
w('Emulation/roms/snes/saves/Super Mario World (USA).srm', rom(2048)); // a save, not a game
for (const d of [1, 2]) {
  w(`Emulation/roms/psx/Final Fantasy VII (USA) (Disc ${d}).bin`, rom(4704));
  w(`Emulation/roms/psx/Final Fantasy VII (USA) (Disc ${d}).cue`, `FILE "Final Fantasy VII (USA) (Disc ${d}).bin" BINARY\r\n  TRACK 01 MODE2/2352\r\n    INDEX 01 00:00:00\r\n`);
}
w('Emulation/roms/CD Images/Nights into Dreams (USA).chd', 'MComprHD');
w('Emulation/roms/readme.txt', 'my roms');
w('Emulation/emulators/RetroArch-Win64/retroarch.exe');
w('Emulation/emulators/RetroArch-Win64/cores/snes9x_libretro.dll');
w('Emulation/emulators/duckstation/duckstation-qt-x64-ReleaseLTCG.exe');
const ymir = w('Misc/x/ymir-sdl3.exe'); // somewhere Rack doesn't look: you choose it
const ROMS = path.join(T, 'Emulation', 'roms');
fs.mkdirSync(path.join(T, 'PCGames', 'Celeste'), { recursive: true });
fs.copyFileSync(path.join(ROOT, 'test', 'fixtures', 'bin', 'game_gfx.exe'), path.join(T, 'PCGames', 'Celeste', 'Celeste.exe'));
w('PCGames/Celeste/fmod.dll'); fs.mkdirSync(path.join(T, 'PCGames', 'Celeste', 'Content'));

/* ---------- running the app ---------- */
let child = null, browser = null;
const errors = [];
async function start(config) {
  const port = 9300 + Math.floor(Math.random() * 500);
  child = spawn(ELECTRON, [ROOT, '--no-sandbox', `--remote-debugging-port=${port}`], {
    env: { ...process.env, XDG_CONFIG_HOME: config, RACK_TEST_PICK: PICK, ELECTRON_DISABLE_SANDBOX: '1', ELECTRON_ENABLE_LOGGING: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  child.stdout.on('data', (d) => { log += d; });
  child.stderr.on('data', (d) => { log += d; });
  child.on('exit', (code) => { if (code && code !== 0 && !child.stopping) errors.push(`Electron quit with ${code}\n${log.slice(-2000)}`); });
  for (let i = 0; i < 60; i++) {
    try { browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`); break; } catch { await sleep(500); }
  }
  assert.ok(browser, `Electron didn't open its debugging port\n${log.slice(-2000)}`);
  let page = null;
  for (let i = 0; i < 60 && !page; i++) {
    page = browser.contexts().flatMap((c) => c.pages()).find((p) => /index\.html$/.test(p.url()));
    if (!page) await sleep(250);
  }
  assert.ok(page, 'the window opened');
  page.on('pageerror', (e) => errors.push(`page: ${e.stack || e}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push(`console: ${m.text()}`); });
  await page.waitForFunction(() => document.querySelector('#rail button'), null, { timeout: 20000 });
  return page;
}
async function stop() {
  try { await browser.close(); } catch { /* closed */ }
  if (child) { child.stopping = true; child.kill(); await new Promise((r) => (child.exitCode != null ? r() : child.once('exit', r))); }
}
const state = (p) => p.evaluate(() => window.rack.state());
const R = (p, name, ...args) => p.evaluate(([n, a]) => window.rack[n](...a), [name, args]);
const dataDir = (config) => path.join(config, 'Rack');

try {
  /* a new copy */
  const config = path.join(T, 'config');
  let p = await start(config);
  let s = await state(p);
  assert.strictEqual(s.settings.wallpaper.source, 'art', 'new copies show games’ artwork');
  assert.strictEqual(s.settings.startWithWindows, false, 'a developer’s copy doesn’t start with Windows');
  assert.strictEqual(s.settings.offers.defaults14, 'done', 'a new copy is not asked');
  assert.strictEqual(s.app.autoStart, false);
  assert.ok(await p.$('.setup'), 'first-run screen');
  assert.ok(await p.$('.setup [data-act="setupRoms"]'));

  /* Add ROMs, through the interface */
  await p.click('.setup [data-act="setupRoms"]');
  await p.waitForFunction(() => document.querySelector('#view h1') && document.querySelector('#view h1').textContent === 'Add ROMs');
  answer(ROMS);
  await p.click('[data-act="romsPick"]');
  await p.waitForFunction(() => document.querySelector('[data-act="romsAdd"]'), null, { timeout: 30000 });
  const rows = () => p.evaluate(() => [...document.querySelectorAll('.syslist .sysrow')].map((r) => [r.querySelector('b').textContent, (r.querySelector('select') || {}).selectedOptions?.[0]?.textContent || (r.querySelector('.warntext') || {}).textContent]));
  assert.deepStrictEqual(await rows(), [['PlayStation', 'Rack’s pick: DuckStation'], ['Super Nintendo', 'Rack’s pick: RetroArch · Snes9x']]);
  const unknown = await p.evaluate(() => [...document.querySelectorAll('select[data-act="romsAssign"]')].map((x) => [x.dataset.dir, [...x.options].map((o) => o.value).filter(Boolean)]));
  assert.strictEqual(unknown.length, 1);
  assert.strictEqual(path.basename(unknown[0][0]), 'CD Images');
  assert.ok(unknown[0][1].includes('saturn') && unknown[0][1].includes('psx'), unknown[0][1].join());
  await p.selectOption('select[data-act="romsAssign"]', 'saturn');
  await p.waitForFunction(() => [...document.querySelectorAll('.syslist .sysrow b')].some((b) => b.textContent === 'Sega Saturn'), null, { timeout: 30000 });
  assert.deepStrictEqual((await rows())[1], ['Sega Saturn', 'No emulator found']);
  assert.strictEqual((await p.textContent('[data-act="romsAdd"]')).trim(), 'Add 4 games');
  await p.screenshot({ path: path.join(OUT, 'e2e-roms.png') });
  await p.click('[data-act="romsAdd"]');
  await p.waitForFunction(() => document.querySelector('.gridhead h1') && document.querySelector('.gridhead h1').textContent === 'Emulators', null, { timeout: 20000 });
  s = await state(p);
  const games = s.games.filter((g) => g.source === 'emulator');
  assert.deepStrictEqual(games.map((g) => [g.system, g.name]).sort(), [['psx', 'Final Fantasy VII'], ['saturn', 'Nights into Dreams'], ['snes', 'Super Mario World'], ['snes', 'The Legend of Zelda: A Link to the Past']]);
  const ff = games.find((g) => g.system === 'psx');
  assert.strictEqual(ff.discs.length, 2);
  assert.strictEqual(ff.romFiles.length, 4);
  assert.strictEqual(s.romFolders.length, 1);
  assert.deepStrictEqual([s.romFolders[0].kind, s.romFolders[0].watch], ['auto', true]);
  assert.deepStrictEqual(s.systems.map((x) => [x.id, x.using]), [['psx', 'DuckStation'], ['saturn', null], ['snes', 'RetroArch · Snes9x']]);
  assert.ok(s.emulators.found.some((e) => e.id === 'retroarch' && e.cores === 1), 'RetroArch found next to the ROMs, with its core');

  /* box art from the libretro collection, when this machine can reach it */
  let art = null;
  for (let i = 0; i < 30 && !art; i++) { await sleep(500); art = (await state(p)).games.find((g) => g.source === 'emulator' && g.cover); }
  if (art) {
    assert.ok(art.coverRatio > 0, 'the cover’s shape is noted');
    console.log(`box art: ${art.name} ${art.cover} (${art.coverRatio})`);
    await sleep(4000); // the others
    await p.evaluate(() => document.querySelector('#rail [data-act="go"][data-view="games"][data-arg="s:emulator"]').click());
    await sleep(800);
    await p.screenshot({ path: path.join(OUT, 'e2e-boxart.png') });
  } else console.log('box art: none arrived (no connection to GitHub here?)');

  /* starting ROM games */
  assert.ok((await R(p, 'play', ff.id)).ok, 'the disc game starts');
  const m3u = path.join(dataDir(config), 'm3u', `${ff.id}.m3u`);
  assert.deepStrictEqual(fs.readFileSync(m3u, 'utf8').trim().split(/\r?\n/), ff.discs, 'one playlist of its discs');
  const nights = games.find((g) => g.system === 'saturn');
  const noEmu = await R(p, 'play', nights.id);
  assert.ok(/No emulator for Sega Saturn games yet/.test(noEmu.error), noEmu.error);
  answer(ymir);
  assert.ok((await R(p, 'emuSet', 'saturn', 'pick')).ok);
  s = await state(p);
  assert.deepStrictEqual(s.settings.emulators.saturn, { id: 'ymir', exe: ymir });
  assert.strictEqual(s.systems.find((x) => x.id === 'saturn').using, 'Ymir');
  assert.ok((await R(p, 'play', nights.id)).ok, 'starts once you choose an emulator');
  const bad = await R(p, 'emuSet', 'snes', 'retroarch|C:\\nowhere\\retroarch.exe|snes9x');
  assert.ok(bad.error, 'a choice main didn’t offer is refused');
  // one game opening with something else
  const zelda = games.find((g) => /Zelda/.test(g.name));
  answer(ymir);
  assert.ok((await R(p, 'emuGame', zelda.id, 'pick')).ok);
  assert.deepStrictEqual((await state(p)).games.find((g) => g.id === zelda.id).emu, { id: 'ymir', exe: ymir });
  assert.ok((await R(p, 'emuGame', zelda.id, '')).ok);
  assert.strictEqual((await state(p)).games.find((g) => g.id === zelda.id).emu, undefined);

  /* the 1.3 bug: Add on the Scan screen brought back every ROM you had removed */
  const smw = games.find((g) => /Mario/.test(g.name));
  await R(p, 'remove', smw.id);
  await R(p, 'addScanned', { stores: {}, picks: [] });
  assert.ok(!(await state(p)).games.some((g) => g.rom === smw.rom), 'a removed ROM stays removed');
  // and when you open the folder on the Add ROMs screen again and save it
  const cd = { [path.join(ROMS, 'CD Images')]: 'saturn' };
  const view = await R(p, 'romsScan', { path: ROMS, assign: cd });
  const snesRow = view.systems.find((x) => x.id === 'snes');
  assert.strictEqual(snesRow.have, snesRow.games, 'a removed ROM isn’t counted as new');
  assert.ok((await R(p, 'romsAdd', { path: ROMS, assign: cd, skip: [], watch: true })).ok);
  assert.ok(!(await state(p)).games.some((g) => g.rom === smw.rom), 'saving the folder keeps it removed');

  /* a game of several files goes to the Recycle Bin whole */
  const plan = await R(p, 'uninstallPlan', ff.id);
  assert.strictEqual(plan.method, 'rom');
  assert.strictEqual(plan.title, 'Move the game’s 4 files to the Recycle Bin');

  /* new ROMs in the folder */
  w('Emulation/roms/snes/Super Metroid (Japan, USA) (En,Ja).sfc', rom(8192));
  const again = await R(p, 'romsRescan', s.romFolders[0].id);
  assert.strictEqual(again.added, 1, 'the new game, and not the one you removed');
  assert.ok((await state(p)).games.some((g) => g.name === 'Super Metroid'));

  /* a ROM moved: Find the game */
  const moved = w('Elsewhere/The Legend of Zelda - A Link to the Past (USA).sfc', rom(8192));
  answer(moved);
  assert.ok((await R(p, 'locate', zelda.id)).ok);
  const z2 = (await state(p)).games.find((g) => g.id === zelda.id);
  assert.deepStrictEqual([z2.rom, z2.sourceId], [moved, moved]);

  /* Add games from a folder: PC games */
  answer(path.join(T, 'PCGames'));
  const added = await R(p, 'addFolder');
  assert.ok(added.ok && added.added === 1 && added.names[0] === 'Celeste', JSON.stringify(added));
  s = await state(p);
  assert.ok(s.games.some((g) => g.name === 'Celeste' && g.source === 'folder'));
  assert.ok(s.folders.some((f) => f.path === path.join(T, 'PCGames')), 'the folder joins your scan folders');
  answer(ROMS);
  const romsHere = await R(p, 'addFolder');
  assert.ok(romsHere.ok && romsHere.added === 0 && romsHere.roms > 0, `a folder of ROMs is pointed to Add ROMs: ${JSON.stringify(romsHere)}`);
  answer('');
  assert.strictEqual((await R(p, 'addFolder')).ok, false, 'Cancel');

  /* the interface: consoles in the sidebar, a ROM game's page */
  await p.evaluate(() => document.querySelector('#rail [data-act="go"][data-view="home"]').click());
  await p.waitForTimeout(300);
  const consoles = await p.evaluate(() => { const nav = [...document.querySelectorAll('#rail .nav')].find((n) => (n.querySelector('h3') || {}).textContent === 'Consoles'); return nav ? [...nav.querySelectorAll('span')].map((x) => x.textContent) : []; });
  assert.deepStrictEqual(consoles, ['PS1', 'Saturn', 'SNES']);
  await stop();
  assert.ok(fs.existsSync(path.join(dataDir(config), 'library.json')));

  /* a library from before 1.4: a ROM folder with its own emulator, and the two new settings off */
  const old = path.join(T, 'config-old');
  fs.mkdirSync(path.join(old, 'Rack'), { recursive: true });
  const emu = w('Old/snes9x/snes9x-x64.exe');
  const oldRom = w('Old/roms/Chrono Trigger (USA).sfc', rom(8192));
  fs.writeFileSync(path.join(old, 'Rack', 'library.json'), JSON.stringify({
    version: 2, games: [{ id: 'old1', name: 'Chrono Trigger', source: 'emulator', sourceId: oldRom, rom: oldRom, romFolderId: 'rfold', platform: 'SNES', cover: null, playtime: 300, sessions: [], collections: [], added: Date.now() }],
    romFolders: [{ id: 'rfold', path: path.dirname(oldRom), emulator: emu, args: '"{rom}" -fullscreen', exts: ['.sfc'], label: 'SNES' }],
    settings: { theme: 'dark', setupDone: true },
  }));
  p = await start(old);
  s = await state(p);
  assert.deepStrictEqual([s.settings.startWithWindows, s.settings.wallpaper.source, s.settings.offers.defaults14], [false, 'off', 'pending']);
  assert.deepStrictEqual([s.romFolders[0].kind, s.romFolders[0].watch], ['custom', false]);
  assert.ok(await p.$('.banner.offer'), 'asked once, on Home');
  assert.ok((await R(p, 'play', 'old1')).ok, 'its games still start with the folder’s emulator');
  await p.evaluate(() => document.querySelector('#rail [data-act="go"][data-view="scan"]').click());
  await p.waitForTimeout(500);
  const romRow = await p.evaluate(() => (document.querySelector('.romfolder small') || {}).textContent || '');
  assert.ok(/opened with snes9x-x64\.exe/.test(romRow), romRow);
  await p.screenshot({ path: path.join(OUT, 'e2e-old-scan.png') });
  await stop();
} catch (e) {
  errors.push(e.stack || String(e));
  await stop();
} finally {
  fs.rmSync(T, { recursive: true, force: true });
}
console.log(errors.length ? `ERRORS:\n${errors.join('\n\n')}` : 'E2E PASS');
process.exit(errors.length ? 1 : 0);
