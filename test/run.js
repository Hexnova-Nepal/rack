// Rack's tests. Run with `npm test`. They run on Linux and on Windows (GitHub Actions runs them on windows-latest).
// Fixture games are built from small real Windows programs in test/fixtures/bin (see test/fixtures/README.md).
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');

const ROOT = path.join(__dirname, '..');
const req = (m) => require(path.join(ROOT, 'src', 'main', m));
const BIN = path.join(__dirname, 'fixtures', 'bin');
const isWin = process.platform === 'win32';

let passed = 0, failed = 0;
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

/* ---------- helpers ---------- */

const T = fs.mkdtempSync(path.join(os.tmpdir(), 'rack-test-'));
const w = (p, s = 'x') => { const f = path.join(T, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); return f; };
const put = (p, exe) => { const f = path.join(T, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.copyFileSync(path.join(BIN, exe + '.exe'), f); return f; };

/** A fake game drive with real programs in it. */
function buildDrive() {
  const D = 'drive/';
  w(D + 'SteamLibrary/steamapps/appmanifest_1145360.acf', '"AppState" { "appid" "1145360" "name" "Hades" "StateFlags" "4" "installdir" "Hades" }');
  w(D + 'SteamLibrary/steamapps/appmanifest_228980.acf', '"AppState" { "appid" "228980" "name" "Steamworks Common Redistributables" "StateFlags" "4" "installdir" "Steamworks Shared" }');
  put(D + 'SteamLibrary/steamapps/common/Hades/x64/Hades.exe', 'game_gfx');
  put(D + 'SteamLibrary/steamapps/common/Hades/x64Vk/Hades.exe', 'game_gfx');
  w(D + 'SteamLibrary/steamapps/common/Hades/x64/steam_api64.dll');
  put(D + 'SteamLibrary/steamapps/common/Steamworks Shared/_CommonRedist/vcredist/2019/VC_redist.x64.exe', 'setup_gui');
  put(D + 'SteamLibrary/steamapps/common/Orphan Game/Orphan.exe', 'game_gfx');
  put(D + 'Games/Celeste/Celeste.exe', 'game_gfx'); w(D + 'Games/Celeste/fmod.dll'); w(D + 'Games/Celeste/fmodstudio.dll'); fs.mkdirSync(path.join(T, D, 'Games/Celeste/Content'), { recursive: true });
  put(D + 'Games/Hollow Knight/hollow_knight.exe', 'game_unity'); w(D + 'Games/Hollow Knight/UnityPlayer.dll'); put(D + 'Games/Hollow Knight/UnityCrashHandler64.exe', 'tool_console');
  w(D + 'Games/Hollow Knight/hollow_knight_Data/app.info', 'Team Cherry\nHollow Knight');
  put(D + 'Games/Witcher 3 GOTY/bin/x64/witcher3.exe', 'game_gfx'); put(D + 'Games/Witcher 3 GOTY/unins000.exe', 'setup_gui');
  w(D + 'Games/Witcher 3 GOTY/goggame-1495134320.info', JSON.stringify({ gameId: '1495134320', name: 'The Witcher 3: Wild Hunt - Game of the Year Edition', playTasks: [{ isPrimary: true, type: 'FileTask', path: 'bin\\x64\\witcher3.exe', workingDir: 'bin\\x64', category: 'game' }] }));
  put(D + 'Games/Witcher 3 GOTY/redkit/bin/redkit.exe', 'tool_console');
  put(D + 'Games/Ashen Road/AshenRoad.exe', 'ue_boot'); put(D + 'Games/Ashen Road/AshenRoad/Binaries/Win64/AshenRoad-Win64-Shipping.exe', 'game_gfx');
  fs.mkdirSync(path.join(T, D, 'Games/Ashen Road/Engine/Binaries/ThirdParty'), { recursive: true }); put(D + 'Games/Ashen Road/Engine/Extras/Redist/en-us/UE4PrereqSetup_x64.exe', 'setup_gui');
  w(D + 'Games/Ashen Road/AshenRoad/Content/Paks/AshenRoad-WindowsNoEditor.pak');
  put(D + 'Games/Ren Game/RenGame.exe', 'game_plain'); put(D + 'Games/Ren Game/RenGame-32.exe', 'game_plain');
  for (const d of ['renpy', 'game', 'lib/py3-windows-x86_64']) fs.mkdirSync(path.join(T, D, 'Games/Ren Game', d), { recursive: true });
  put(D + 'Games/Ren Game/lib/py3-windows-x86_64/python.exe', 'tool_console');
  put(D + 'Games/RPG Thing/Game.exe', 'game_plain'); w(D + 'Games/RPG Thing/nw.dll'); fs.mkdirSync(path.join(T, D, 'Games/RPG Thing/www/js'), { recursive: true });
  put(D + 'Games/Godot Gem/gem.exe', 'game_plain'); w(D + 'Games/Godot Gem/gem.pck');
  put(D + 'Games/OldGame/OLDGAME.EXE', 'game_ddraw'); fs.mkdirSync(path.join(T, D, 'Games/OldGame/DATA'), { recursive: true });
  put(D + 'Games/CaveStory_v1.2_repack/Doukutsu.exe', 'game_gl');
  put(D + 'Epic Games/SomeEpic/Binaries/Win64/SomeEpic.exe', 'game_gfx'); w(D + 'Epic Games/SomeEpic/.egstore/ABCDEF.mancpn', JSON.stringify({ FormatVersion: 0, AppName: 'Wombat', CatalogItemId: 'cid123', CatalogNamespace: 'ns456' }));
  put(D + 'XboxGames/Forza Thing/Content/ForzaThing.exe', 'game_gfx'); put(D + 'XboxGames/Forza Thing/Content/gamelaunchhelper.exe', 'game_plain');
  w(D + 'XboxGames/Forza Thing/Content/MicrosoftGame.config', '<Game><Identity Name="Microsoft.ForzaThing"/><ExecutableList><Executable Name="gamelaunchhelper.exe" Id="Game"/></ExecutableList><ShellVisuals DefaultDisplayName="Forza Thing"/></Game>');
  put(D + 'Program Files/7-Zip/7zFM.exe', 'app_7z'); put(D + 'Program Files/7-Zip/7z.exe', 'tool_console');
  put(D + 'Program Files/VideoLAN/VLC/vlc.exe', 'app_vlc'); w(D + 'Program Files/VideoLAN/VLC/libvlc.dll');
  put(D + 'Program Files/Chatty/Chatty.exe', 'game_plain'); w(D + 'Program Files/Chatty/chrome_100_percent.pak'); w(D + 'Program Files/Chatty/LICENSES.chromium.html'); w(D + 'Program Files/Chatty/resources/app.asar');
  put(D + 'Program Files (x86)/Steam/steam.exe', 'game_plain'); fs.mkdirSync(path.join(T, D, 'Program Files (x86)/Steam/steamapps'), { recursive: true });
  put(D + 'Emulators/Dolphin/Dolphin.exe', 'game_gfx');
  put(D + 'Tools/MyTool/tool.exe', 'tool_console');
  put(D + 'Downloads/setup_somegame.exe', 'setup_gui');
  put(D + 'Windows/System32/notepad.exe', 'game_plain');
  put(D + '$Recycle.Bin/S-1-5/deleted.exe', 'game_gfx');
  return path.join(T, 'drive');
}

/* ---------- exe reader ---------- */

test('pe: reads imports, windowed/console and version info', async () => {
  const pe = req('pe.js');
  const g = await pe.info(path.join(BIN, 'game_gfx.exe'));
  assert.ok(g.gui && !g.console && g.imports.has('d3d11.dll') && g.imports.has('xinput1_3.dll'));
  const u = await pe.info(path.join(BIN, 'game_unity.exe'));
  assert.strictEqual(u.version.ProductName, 'Hollow Knight');
  assert.strictEqual(u.version.CompanyName, 'Team Cherry');
  const c = await pe.info(path.join(BIN, 'tool_console.exe'));
  assert.ok(c.console && !c.gui);
  assert.strictEqual(await pe.info(__filename), null);
});

/* ---------- folder and drive scanning ---------- */

test('detect: a whole drive', async () => {
  const detect = req('detect.js');
  const D = buildDrive();
  const r = await detect.scan(D, { steamInstalled: true, notGames: (id) => id === '228980' });
  const by = (n) => r.candidates.find((c) => c.name === n);
  const must = (n, status, extra = {}) => {
    const c = by(n);
    assert.ok(c, `missing ${n}; got ${r.candidates.map((x) => x.name).join(', ')}`);
    assert.strictEqual(c.status, status, `${n} is ${c.status}`);
    for (const [k, v] of Object.entries(extra)) assert.ok(typeof v === 'function' ? v(c[k]) : c[k] === v, `${n}.${k} = ${c[k]}`);
  };
  must('Hades', 'likely', { source: 'steam', sourceId: '1145360' });
  must('Celeste', 'likely', { exe: (e) => e.endsWith('Celeste.exe') });
  must('Hollow Knight', 'likely', { exe: (e) => e.endsWith('hollow_knight.exe'), reason: 'Unity game' });
  must('The Witcher 3: Wild Hunt - Game of the Year Edition', 'likely', { source: 'gog', exe: (e) => e.endsWith(path.join('bin', 'x64', 'witcher3.exe')) });
  must('Ashen Road', 'likely', { exe: (e) => e.endsWith(path.join('Ashen Road', 'AshenRoad.exe')) });
  must('Ren Game', 'likely', { exe: (e) => e.endsWith('RenGame.exe') });
  must('RPG Thing', 'likely');
  must('Godot Gem', 'likely');
  must('Old Game', 'likely');
  must('Some Epic', 'likely', { source: 'epic' });
  must('Forza Thing', 'likely', { exe: (e) => e.endsWith('gamelaunchhelper.exe') });
  must('Cave Story', 'unsure');
  assert.ok(!r.candidates.some((c) => /Steamworks/.test(c.name)));
  assert.ok(!r.candidates.some((c) => /notepad|deleted/i.test(c.exe)), 'Windows and Recycle Bin are skipped');
  for (const n of ['7-Zip', 'VLC', 'Chatty', 'steam', 'Dolphin']) { const c = r.candidates.find((x) => x.name.includes(n)); assert.ok(!c || c.status === 'skipped', `${n} should be skipped`); }
});

test('detect: one game folder on its own, and stopping', async () => {
  const detect = req('detect.js');
  const D = path.join(T, 'drive');
  const one = await detect.scan(path.join(D, 'Games', 'Witcher 3 GOTY'), {});
  assert.strictEqual(one.candidates.length, 1);
  const sig = { stopped: true };
  assert.ok((await detect.scan(D, { signal: sig })).stopped);
});

test('detect: names', () => {
  const { cleanName } = req('detect.js');
  assert.strictEqual(cleanName('CaveStory_v1.2_repack'), 'Cave Story');
  assert.strictEqual(cleanName('Hollow.Knight.v1.5.78'), 'Hollow Knight');
  assert.strictEqual(cleanName('Baldurs.Gate.3-RUNE'), 'Baldurs Gate 3');
  assert.strictEqual(cleanName('Portal 2'), 'Portal 2');
});

/* ---------- stores ---------- */

const REG = (key, vals) => `\r\n${key}\r\n` + Object.entries(vals).map(([k, v]) => `    ${k}    REG_SZ    ${v}`).join('\r\n') + '\r\n';

test('stores: Steam, Epic and GOG records', async () => {
  const scan = req('scan.js');
  w('Steam/steamapps/libraryfolders.vdf', `"libraryfolders" { "0" { "path" "${path.join(T, 'Steam').replace(/\\/g, '\\\\')}" } }`);
  w('Steam/steamapps/appmanifest_620.acf', '"AppState" { "appid" "620" "name" "Portal 2" "StateFlags" "4" "installdir" "Portal 2" }');
  w('Steam/userdata/1/config/localconfig.vdf', '"UserLocalConfigStore" { "Software" { "Valve" { "Steam" { "apps" { "620" { "LastPlayed" "1700000000" "Playtime" "754" } } } } } }');
  const st = await scan.scanSteam({ steamRoot: path.join(T, 'Steam') });
  assert.strictEqual(st.games[0].steamPlaytime, 754);
  w('Epic/Hades.item', JSON.stringify({ DisplayName: 'Hades', InstallLocation: 'C:\\Games\\Hades', LaunchExecutable: 'Hades.exe', CatalogNamespace: 'ns', CatalogItemId: 'cid', AppName: 'Hades', MainGameAppName: 'Hades', AppCategories: ['games'] }));
  assert.strictEqual((await scan.scanEpic({ epicDir: path.join(T, 'Epic') })).games[0].name, 'Hades');
  const gog = await scan.scanGog({ gogRegText: REG('HKEY_LOCAL_MACHINE\\SOFTWARE\\WOW6432Node\\GOG.com\\Games\\1', { gameID: '1', gameName: 'Witcher 3', exe: 'C:\\GOG\\w3.exe', path: 'C:\\GOG', dependsOn: '' }) });
  assert.strictEqual(gog.games[0].name, 'Witcher 3');
  assert.ok(scan.steamNotGame('228980', '') && !scan.steamNotGame('620', 'Portal 2'));
});

test('stores: Ubisoft, EA, Battle.net, Xbox', async () => {
  const s = req('stores.js');
  const uninstall = [
    REG('HKEY_LOCAL_MACHINE\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Uplay Install 635', { DisplayName: "Assassin's Creed Odyssey", Publisher: 'Ubisoft' }),
    REG('HKEY_LOCAL_MACHINE\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\{EA-1}', { DisplayName: 'Battlefield™ 2042', Publisher: 'Electronic Arts', InstallLocation: 'C:\\Program Files\\EA Games\\Battlefield 2042\\', UninstallString: '"C:\\x\\Cleanup.exe"' }),
    REG('HKEY_LOCAL_MACHINE\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\EA app', { DisplayName: 'EA app', Publisher: 'Electronic Arts' }),
    REG('HKEY_LOCAL_MACHINE\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Diablo IV', { DisplayName: 'Diablo IV', Publisher: 'Blizzard Entertainment', InstallLocation: 'C:\\Program Files (x86)\\Diablo IV', UninstallString: '"C:\\ProgramData\\Battle.net\\Agent\\Blizzard Uninstaller.exe" --lang=enUS --uid=fenris --displayname="Diablo IV"' }),
    REG('HKEY_LOCAL_MACHINE\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Battle.net', { DisplayName: 'Battle.net', Publisher: 'Blizzard Entertainment' }),
  ];
  const ubi = await s.scanUbisoft({ regText: REG('HKEY_LOCAL_MACHINE\\SOFTWARE\\WOW6432Node\\Ubisoft\\Launcher\\Installs\\635', { InstallDir: 'C:/Games/ACO/' }), uninstallTexts: uninstall, skipExists: true });
  assert.deepStrictEqual([ubi.games[0].name, ubi.games[0].uri], ["Assassin's Creed Odyssey", 'uplay://launch/635/0']);
  const ea = await s.scanEA({ uninstallTexts: uninstall, skipExists: true });
  assert.deepStrictEqual(ea.games.map((g) => g.name), ['Battlefield 2042']);
  const bn = await s.scanBattleNet({ uninstallTexts: uninstall, skipExists: true });
  assert.deepStrictEqual([bn.games[0].name, bn.games[0].uri], ['Diablo IV', 'battlenet://Fen']);
  const xb = await s.scanXbox({ json: JSON.stringify([{ name: 'Forza Horizon 5', family: 'Microsoft.624F8B84B80_8wekyb3d8bbwe', app: 'Game', dir: 'C:\\XboxGames\\Forza Horizon 5\\Content' }, { name: 'ms-resource:Title', family: 'X.Y_z', app: 'App', dir: 'C:\\XboxGames\\Cool Game\\Content' }]) });
  assert.strictEqual(xb.games[0].uri, 'shell:AppsFolder\\Microsoft.624F8B84B80_8wekyb3d8bbwe!Game');
  assert.strictEqual(xb.games[1].name, 'Cool Game', 'a game with no readable title is named after its XboxGames folder');
});

test('stores: Steam account and owned games', async () => {
  const s = req('stores.js');
  const acc = s.steamAccount('', '"users" { "76561198000000001" { "AccountName" "a" "PersonaName" "Old" "MostRecent" "0" "Timestamp" "1" } "76561198000000002" { "AccountName" "b" "PersonaName" "Me" "MostRecent" "1" "Timestamp" "2" } }');
  assert.strictEqual(acc.id, '76561198000000002');
  const owned = await s.steamOwned(async () => ({ response: { game_count: 1, games: [{ appid: 620, name: 'Portal 2', playtime_forever: 900, rtime_last_played: 1700000000 }] } }), 'KEY', '76561198000000002');
  assert.deepStrictEqual(owned[0], { appid: '620', name: 'Portal 2', minutes: 900, lastPlayed: 1700000000000 });
  await assert.rejects(() => s.steamOwned(async () => ({ response: {} }), 'KEY', '76561198000000002'), /Public/);
});

/* ---------- launching and timing ---------- */

test('launch: plans, and the tracker times games started anywhere', () => {
  const L = req('launch.js');
  assert.deepStrictEqual(L.splitArgs('-windowed -fps 120 "C:\\a b\\c.cfg" ""'), ['-windowed', '-fps', '120', 'C:\\a b\\c.cfg', '']);
  assert.strictEqual(L.plan({ notInstalled: true, source: 'steam', sourceId: '620' }).uri, 'steam://install/620');
  assert.strictEqual(L.plan({ exe: 'x.exe' }, null, { exe: 'C:\\g\\cfg.exe', args: '-x' }).file, 'C:\\g\\cfg.exe');
  const dir = path.join(T, 'tracked');
  const games = [
    { id: 'a', installDir: path.join(dir, 'Game A'), exe: path.join(dir, 'Game A', 'a.exe') },
    { id: 'lib', installDir: dir, exe: path.join(dir, 'launcher.exe') }, // a "game" folder that holds other games is ignored
  ];
  const folders = L.gameFolders(games);
  assert.ok(folders.every((f) => f.id === 'a'));
  let running = [];
  const events = [];
  const tr = new L.Tracker({ games: () => games, listRunning: () => running, onStart: (id, x) => events.push(['start', id, x.external]), onEnd: (id, s) => events.push(['end', id, s.external]), onGiveUp: () => {} });
  tr.schedule = () => {};
  running = [path.join(dir, 'game a', 'a.exe').toLowerCase()];
  tr.tick();
  running = [path.join(dir, 'game a', 'unitycrashhandler64.exe').toLowerCase()]; // a helper alone doesn't count
  tr.tick(); tr.tick();
  assert.deepStrictEqual(events, [['start', 'a', true], ['end', 'a', true]]);
  tr.stop('nothing');

  // a ROM started with an emulator that is also a game in the library (Steam's RetroArch): only the ROM is timed
  const ra = path.join(dir, 'steamapps', 'common', 'RetroArch');
  const lib2 = [{ id: 'ra', source: 'steam', installDir: ra, exe: path.join(ra, 'retroarch.exe') }, { id: 'smw', source: 'emulator', rom: path.join(dir, 'smw.sfc') }];
  const ev2 = [];
  const tr2 = new L.Tracker({ games: () => lib2, listRunning: () => running, onStart: (id, x) => ev2.push(['start', id, x.external]), onEnd: (id) => ev2.push(['end', id]), onGiveUp: () => {} });
  tr2.schedule = () => {};
  tr2.watch(lib2[1], path.join(ra, 'retroarch.exe'));
  running = [path.join(ra, 'retroarch.exe').toLowerCase()];
  tr2.tick();
  assert.deepStrictEqual(ev2, [['start', 'smw', false]]);
  running = [];
  tr2.tick(); tr2.tick();
  assert.deepStrictEqual(ev2, [['start', 'smw', false], ['end', 'smw']]);
  // started from Steam, it is RetroArch's own time
  running = [path.join(ra, 'retroarch.exe').toLowerCase()];
  tr2.tick();
  assert.deepStrictEqual(ev2.pop(), ['start', 'ra', true]);
});

/* ---------- uninstall safety ---------- */

test('uninstall: commands and folder safety', () => {
  const u = req('uninstall.js');
  assert.deepStrictEqual(u.splitCommand('MsiExec.exe /I{1234}'), { file: 'MsiExec.exe', args: '/X{1234}' });
  assert.deepStrictEqual(u.splitCommand('"C:\\G\\unins000.exe" /SILENT'), { file: 'C:\\G\\unins000.exe', args: '/SILENT' });
  assert.ok(u.unsafeFolder(path.parse(T).root));
  assert.ok(u.unsafeFolder(os.homedir()));
  assert.ok(u.unsafeFolder(path.join(T, 'Games')));
  assert.ok(u.unsafeFolder(path.join(T, 'x'), { otherGames: [{ exe: path.join(T, 'x', 'y', 'z.exe') }] }));
  assert.strictEqual(u.unsafeFolder(path.join(T, 'drive', 'Games', 'Celeste')), null);
});

/* ---------- backups and updates ---------- */

test('backups: library file round trip', () => {
  const b = req('backups.js');
  const data = path.join(T, 'data');
  fs.mkdirSync(path.join(data, 'covers'), { recursive: true });
  fs.writeFileSync(path.join(data, 'library.json'), JSON.stringify({ games: [{ id: '1', name: 'A', cover: 'c.jpg' }] }));
  fs.writeFileSync(path.join(data, 'covers', 'c.jpg'), Buffer.alloc(3000, 7));
  const file = path.join(T, 'lib.rackbackup');
  assert.strictEqual(b.exportLibrary(data, file).covers, 1);
  fs.rmSync(path.join(data, 'covers'), { recursive: true });
  const lib = b.importLibrary(data, file);
  assert.strictEqual(lib.games[0].name, 'A');
  assert.strictEqual(fs.statSync(path.join(data, 'covers', 'c.jpg')).size, 3000);
  assert.ok(fs.existsSync(path.join(data, 'library.before-import.json')));
  assert.throws(() => b.readBackup(path.join(data, 'library.json')));
});

test('updates: version comparison', () => {
  const { newer } = req('updates.js');
  assert.ok(newer('1.1.0', '1.0.9') && newer('v1.10.0', '1.9.9') && !newer('1.0.0', '1.0.0') && !newer('1.0.0', '1.0.1'));
  const { plain } = req('updates.js');
  assert.strictEqual(plain(new Error('HttpError: 404 \n"method: GET url: https://github.com/x/releases.atom"')), null);
  assert.match(plain(new Error('net::ERR_INTERNET_DISCONNECTED')), /No internet/);
  assert.match(plain(new Error('getaddrinfo ENOTFOUND github.com')), /No internet/);
  assert.match(plain(new Error('HttpError: 403 rate limit exceeded')), /busy/);
  assert.match(plain(new Error('sha512 checksum mismatch, expected abc')), /didn’t check out/);
  assert.ok(plain(new Error('Error: ' + 'x'.repeat(300))).length <= 140);
});

test('wallpaper: lists pictures, serves only those, parts of the day', () => {
  const { listPictures, slotOf, Pictures } = req('wallpaper.js');
  const W = 'walls/';
  w(W + 'b-sunset.jpg'); w(W + 'a-forest.PNG'); w(W + 'notes.txt'); w(W + 'sub/c-sea.webp'); w(W + 'sub/deeper/d.jpg'); w(W + 'sub/deeper/too/deep/e.jpg'); w(W + '.hidden/f.jpg');
  w('night/stars.jpg'); w('secret.jpg');
  const list = listPictures(path.join(T, 'walls')).map((f) => path.relative(path.join(T, 'walls'), f).replace(/\\/g, '/'));
  assert.deepStrictEqual(list, ['a-forest.PNG', 'b-sunset.jpg', 'sub/c-sea.webp', 'sub/deeper/d.jpg']);
  assert.deepStrictEqual(listPictures(''), []);
  assert.deepStrictEqual(listPictures(path.join(T, 'missing')), []);
  const pics = new Pictures();
  const out = pics.list({ folder: path.join(T, 'walls'), times: { night: path.join(T, 'night'), morning: '' } });
  assert.strictEqual(out.main.length, 4);
  assert.strictEqual(out.night.length, 1);
  assert.deepStrictEqual(out.morning, []);
  assert.ok(out.main.every((x) => /^rack:\/\/wall\/[0-9a-f]{20}$/.test(x.url) && !x.url.includes(T)), 'urls carry an id, never a path');
  assert.strictEqual(pics.file(out.main[0].id), path.join(T, 'walls', 'a-forest.PNG'));
  // nothing it didn't list: not another file, not a made-up id, not a path
  assert.strictEqual(pics.file(Pictures.id(path.join(T, 'secret.jpg'))), null);
  assert.strictEqual(pics.file('../secret.jpg'), null);
  assert.strictEqual(pics.file(''), null);
  // a listed file that disappears is no longer served
  const gone = out.main.find((x) => x.name === 'b-sunset.jpg');
  fs.unlinkSync(path.join(T, 'walls', 'b-sunset.jpg'));
  assert.strictEqual(pics.file(gone.id), null);
  const at = (h, m = 0) => slotOf(new Date(2026, 9, 15, h, m));
  assert.deepStrictEqual([at(4, 59), at(5), at(10, 59), at(11), at(16, 59), at(17), at(20, 59), at(21), at(0)], ['night', 'morning', 'morning', 'day', 'day', 'evening', 'evening', 'night', 'night']);
});

test('covers: wide art from Steam’s cache, Steam’s servers, then SteamGridDB', async () => {
  const { Covers } = req('covers.js');
  const heroDir = path.join(T, 'heroes'); fs.mkdirSync(heroDir, { recursive: true });
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(5000)]);
  const calls = [];
  const fakeFetch = (routes) => async (url) => {
    calls.push(url);
    for (const [re, r] of routes) if (re.test(url)) return typeof r === 'function' ? r(url) : r;
    return { ok: false, status: 404, headers: { get: () => '' } };
  };
  const img = { ok: true, status: 200, headers: { get: () => 'image/jpeg' }, arrayBuffer: async () => jpg };
  const json = (data) => ({ ok: true, status: 200, json: async () => ({ data }) });
  const size = (w) => () => ({ width: w, height: Math.round(w / 3.1) });
  // 1. Steam's own cache: no download at all
  const root = path.join(T, 'steamroot'); w('steamroot/appcache/librarycache/620/x/library_hero.jpg', 'cachedhero');
  const scan = req('scan.js');
  let c = new Covers({ fetch: fakeFetch([]), coverDir: heroDir, heroDir, imageSize: size(1920) });
  let f = await c.hero({ id: 'g1', source: 'steam', sourceId: '620', name: 'Portal 2' }, { steamRoot: root, steamCachedHero: scan.steamCachedHero });
  assert.ok(f && fs.readFileSync(path.join(heroDir, f), 'utf8') === 'cachedhero');
  assert.strictEqual(calls.length, 0);
  // 2. Steam's servers for a Steam game not in the cache
  c = new Covers({ fetch: fakeFetch([[/steamstatic\.com\/steam\/apps\/400\/library_hero\.jpg/, img]]), coverDir: heroDir, heroDir, imageSize: size(1920) });
  f = await c.hero({ id: 'g2', source: 'steam', sourceId: '400', name: 'Portal' }, { steamRoot: root, steamCachedHero: scan.steamCachedHero });
  assert.ok(f && f.startsWith('g2-') && fs.existsSync(path.join(heroDir, f)));
  // too small to be wide art: refused
  c = new Covers({ fetch: fakeFetch([[/library_hero/, img]]), coverDir: heroDir, heroDir, imageSize: size(460) });
  assert.strictEqual(await c.hero({ id: 'g3', source: 'steam', sourceId: '401', name: 'X' }), null);
  // 3. SteamGridDB by name for other games, only with a key
  calls.length = 0;
  c = new Covers({ fetch: fakeFetch([[/search\/autocomplete\/Celeste/, json([{ id: 77 }])], [/heroes\/game\/77/, json([{ url: 'https://cdn2.steamgriddb.com/hero/a.jpg' }])], [/cdn2\.steamgriddb\.com\/hero\/a\.jpg/, img]]), coverDir: heroDir, heroDir, imageSize: size(1920) });
  assert.strictEqual(await c.hero({ id: 'g4', source: 'folder', name: 'Celeste' }, {}), null, 'no key, no SteamGridDB');
  assert.strictEqual(calls.length, 0);
  f = await c.hero({ id: 'g4', source: 'folder', name: 'Celeste' }, { key: 'k' });
  assert.ok(f && f.startsWith('g4-'));
  assert.ok(calls.some((u) => /heroes\/game\/77\?dimensions=/.test(u)));
});

/* ---------- Windows only: real system calls ---------- */

test('thumbs: a small copy per cover, made once, and covers that are used as they are', async () => {
  const { Thumbs } = req('thumbs');
  const coverDir = path.join(T, 'tcovers'), dir = path.join(T, 'tthumbs');
  fs.mkdirSync(coverDir, { recursive: true });
  for (const f of ['a.jpg', 'b.png', 'c.webp', 'small.jpg', 'broken.jpg']) fs.writeFileSync(path.join(coverDir, f), 'full ' + f);
  const calls = [];
  const th = new Thumbs({ coverDir, dir, resize: (file, width, kind) => {
    calls.push([path.basename(file), width, kind]);
    if (/small/.test(file)) return null;                 // already small: not worth a copy
    if (/broken/.test(file)) throw new Error('bad picture');
    return Buffer.from('small ' + kind);
  } });
  const a = await th.file('a.jpg');
  assert.strictEqual(a, path.join(dir, 'a.jpg'));
  assert.strictEqual(fs.readFileSync(a, 'utf8'), 'small jpeg');
  assert.strictEqual(fs.readFileSync(await th.file('b.png'), 'utf8'), 'small png');
  // asked again, and asked many times at once: made once
  await Promise.all([th.file('a.jpg'), th.file('a.jpg'), th.file('b.png')]);
  assert.deepStrictEqual(calls, [['a.jpg', 400, 'jpeg'], ['b.png', 400, 'png']]);
  // kinds Rack can't shrink, small covers and broken ones are drawn from the cover itself, and not tried twice
  assert.strictEqual(await th.file('c.webp'), path.join(coverDir, 'c.webp'));
  assert.strictEqual(await th.file('small.jpg'), path.join(coverDir, 'small.jpg'));
  assert.strictEqual(await th.file('broken.jpg'), path.join(coverDir, 'broken.jpg'));
  await th.file('small.jpg'); await th.file('broken.jpg');
  assert.strictEqual(calls.length, 4);
  // a name can't reach outside the covers folder
  assert.strictEqual(await th.file('../../library.json'), path.join(coverDir, 'library.json'));
  assert.strictEqual(await th.file(''), null);
  // a copy whose cover is gone is deleted
  fs.unlinkSync(path.join(coverDir, 'a.jpg'));
  assert.strictEqual(th.prune(), 1);
  assert.deepStrictEqual(fs.readdirSync(dir), ['b.png']);
});

test('quick launch: finding a game from a few letters', async () => {
  const { score, search, fold } = await import(require('url').pathToFileURL(path.join(ROOT, 'src', 'renderer', 'match.mjs')).href);
  assert.strictEqual(fold('Pokémon: Let’s Go!'), 'pokemon let s go');
  const names = ['The Witcher 3: Wild Hunt', 'Hollow Knight', 'Grand Theft Auto V', 'Hades', 'Hades II', 'Half-Life 2', 'Celeste', 'Stardew Valley', 'DOOM Eternal', 'Death Stranding'];
  const games = names.map((name, i) => ({ id: 'g' + i, name, lastPlayed: i === 4 ? 500 : i === 6 ? 900 : 0 }));
  const top = (q) => (search(games, q)[0] || {}).name;
  assert.strictEqual(top('hades'), 'Hades', 'the whole name beats a longer one that starts the same');
  assert.strictEqual(top('hades i'), 'Hades II');
  assert.strictEqual(top('wit 3'), 'The Witcher 3: Wild Hunt', 'starts of words, in order');
  assert.strictEqual(top('witcher'), 'The Witcher 3: Wild Hunt');
  assert.strictEqual(top('gta'), 'Grand Theft Auto V', 'initials');
  assert.strictEqual(top('hl2'), 'Half-Life 2');
  assert.strictEqual(top('knight'), 'Hollow Knight', 'a word that isn’t the first');
  assert.strictEqual(top('hlwknt'), 'Hollow Knight', 'letters in order, with gaps');
  assert.strictEqual(top('STARDEW'), 'Stardew Valley', 'capitals don’t matter');
  assert.strictEqual(top('half life'), 'Half-Life 2', 'punctuation doesn’t matter');
  assert.deepStrictEqual(search(games, 'xyzzy'), []);
  assert.strictEqual(score('Hollow Knight', 'hk x'), 0);
  assert.strictEqual(score('The Elder Scrolls V: Skyrim Special Edition', 'tsm'), 0, 'three letters scattered over a long name are not a match');
  assert.strictEqual(score('Echo Kiln', 'hol'), 0, 'a short word is not matched letter by letter');
  assert.strictEqual(score('Echo Kiln', 'hokn'), 0, 'loose letters must start where a word starts');
  assert.ok(score('Stardew Valley', 'stdwvl') > 0);
  // "ha" starts three names: the one played most recently comes first among equals of the same length
  assert.deepStrictEqual(search(games, 'ha').map((g) => g.name).slice(0, 3), ['Hades', 'Hades II', 'Half-Life 2']);
  // "d" starts two names of different lengths; ties in score go to the last played
  assert.ok(score('Hades', 'h') > score('Half-Life 2', 'h'));
  // nothing typed: the games played last
  assert.deepStrictEqual(search(games, '  ', 2).map((g) => g.name), ['Celeste', 'Hades II']);
  assert.strictEqual(search(games, 'e', 3).length, 3);
});

test('stats: sessions added up by day, week and month', async () => {
  const { summarise, buckets, scale, span } = await import(require('url').pathToFileURL(path.join(ROOT, 'src', 'renderer', 'stats.mjs')).href);
  const now = new Date(2026, 10, 14, 20, 0); // Saturday 14 November 2026, in the evening
  const at = (y, m, d, h = 12) => new Date(y, m, d, h).getTime();
  const sessions = [
    ['a', at(2026, 10, 14, 9), 60], ['a', at(2026, 10, 14, 18), 30],   // today
    ['b', at(2026, 10, 13, 23), 120],                                   // yesterday, late: counts for yesterday
    ['a', at(2026, 10, 9), 45],                                         // Monday of this week
    ['c', at(2026, 10, 8), 200],                                        // Sunday of last week
    ['b', at(2026, 9, 20), 90],                                         // 25 days ago
    ['c', at(2026, 9, 10), 500],                                        // 35 days ago: the period before
    ['a', at(2026, 0, 5), 300],                                         // January
    ['a', at(2025, 10, 20), 999],                                       // more than twelve months ago
    ['z', at(2026, 10, 12), 0], ['z', 0, 50],                           // nothing to count
  ];
  const d = summarise(sessions, 'days', now);
  assert.strictEqual(d.buckets.length, 30);
  assert.strictEqual(d.buckets.at(-1).long, 'Today'); assert.strictEqual(d.buckets.at(-1).minutes, 90);
  assert.strictEqual(d.buckets.at(-2).long, 'Yesterday'); assert.strictEqual(d.buckets.at(-2).minutes, 120);
  assert.strictEqual(d.buckets[0].long, 'Fri 16 Oct');
  assert.strictEqual(d.total, 60 + 30 + 120 + 45 + 200 + 90);
  assert.strictEqual(d.sessions, 6); assert.strictEqual(d.games, 3); assert.strictEqual(d.daysPlayed, 5); assert.strictEqual(d.totalDays, 30);
  assert.deepStrictEqual(d.top.map((g) => [g.id, g.minutes, g.sessions]), [['b', 210, 2], ['c', 200, 1], ['a', 135, 3]]);
  assert.deepStrictEqual(d.longest.map((s) => s.minutes), [200, 120, 90, 60, 45]);
  assert.strictEqual(d.before, 500); assert.strictEqual(d.change, 9);
  assert.strictEqual(d.weekdays.find((w) => w.label === 'Sat').minutes, 90);
  assert.strictEqual(d.weekdays.find((w) => w.label === 'Sun').minutes, 200);
  // weeks run Monday to Sunday
  const w = summarise(sessions, 'weeks', now);
  assert.strictEqual(w.buckets.length, 12);
  assert.strictEqual(w.buckets.at(-1).long, 'This week'); assert.strictEqual(w.buckets.at(-1).minutes, 60 + 30 + 120 + 45);
  assert.strictEqual(w.buckets.at(-2).long, 'Week of 2 Nov'); assert.strictEqual(w.buckets.at(-2).minutes, 200);
  // calendar months, twelve of them
  const m = summarise(sessions, 'months', now);
  assert.deepStrictEqual(m.buckets.map((b) => b.label), ['Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov']);
  assert.strictEqual(m.buckets.at(-1).minutes, 455); assert.strictEqual(m.buckets.at(-2).minutes, 590); assert.strictEqual(m.buckets[1].minutes, 300);
  assert.strictEqual(m.total, 455 + 590 + 300, 'the session from over a year ago is left out');
  assert.strictEqual(m.buckets[1].long, 'Jan 2026');
  // nothing played
  const e = summarise([], 'days', now);
  assert.strictEqual(e.total, 0); assert.strictEqual(e.change, null); assert.deepStrictEqual(e.top, []);
  assert.strictEqual(buckets('days', new Date(2026, 2, 1)).length, 30);
  // the chart's scale: a round top, at most four lines
  assert.deepStrictEqual(scale(95), { top: 120, ticks: [30, 60, 90, 120] });
  assert.deepStrictEqual(scale(0), { top: 5, ticks: [5] });
  assert.deepStrictEqual(scale(700), { top: 720, ticks: [180, 360, 540, 720] });
  assert.ok(scale(100000).ticks.length <= 4);
  assert.strictEqual(span(45), '45 min'); assert.strictEqual(span(120), '2 h'); assert.strictEqual(span(150), '2 h 30 min');
});

test('watched folders: a check once the folder is quiet', () => {
  const { FolderWatch, isDrive } = req('watch');
  assert.ok(isDrive('D:\\') && isDrive('d:') && isDrive('D:/') && isDrive(path.parse(process.cwd()).root));
  assert.ok(!isDrive('D:\\Games') && !isDrive(T));
  // a clock and timers the test moves by hand
  let t = 1000000; const timers = new Map(); let seq = 0;
  const setTimer = (fn, ms) => { timers.set(++seq, { fn, at: t + ms }); return seq; };
  const clearTimer = (id) => timers.delete(id);
  const run = (ms) => { const end = t + ms; for (;;) { const due = [...timers].filter(([, x]) => x.at <= end).sort((a, b) => a[1].at - b[1].at)[0]; if (!due) break; t = due[1].at; timers.delete(due[0]); due[1].fn(); } t = end; };
  const made = [], closed = [], checks = [];
  const watch = (p, opts, cb) => { made.push({ p, opts, cb }); return { close: () => closed.push(p), on: () => {} }; };
  const games = path.join(T, 'wgames'), dl = path.join(T, 'wdl');
  let playing = false;
  const fw = new FolderWatch({ watch, setTimer, clearTimer, now: () => t, onQuiet: (id) => checks.push([id, t]), canCheck: () => !playing,
    known: (id) => (id === 'f1' ? [path.join(games, 'Hades').toLowerCase()] : []) });
  const root = path.parse(process.cwd()).root;
  assert.deepStrictEqual(fw.set([{ id: 'f1', path: games }, { id: 'f2', path: dl }, { id: 'drive', path: root }]), ['f1', 'f2'], 'a whole drive is not watched');
  assert.ok(made.every((m) => m.opts.recursive && m.opts.persistent === false));
  const [w1, w2] = made;
  // a download: files keep arriving for two minutes, then stop. One check, 45 seconds after the last file
  const t0 = t;
  for (let i = 0; i < 24; i++) { w1.cb('rename', path.join('New Game', `part${i}.bin`)); run(5000); }
  assert.deepStrictEqual(checks, [], 'nothing while files are still arriving');
  assert.ok(fw.busy('f1') && !fw.busy('f2'));
  run(60000);
  assert.deepStrictEqual(checks, [['f1', t0 + 23 * 5000 + 45000]]);
  assert.ok(!fw.busy('f1'));
  // changes inside a game already in the library (saves, logs) are not news
  w1.cb('change', path.join('Hades', 'saves', 'slot1.sav')); w1.cb('change', 'Hades');
  run(120000);
  assert.strictEqual(checks.length, 1);
  // ... but a folder that only starts with the same letters is
  w1.cb('rename', path.join('Hades II', 'Hades2.exe'));
  run(46000);
  assert.strictEqual(checks.length, 2);
  // two changes close together: the second check waits out the two-minute gap
  w1.cb('rename', 'Another'); run(46000);
  assert.strictEqual(checks.length, 2, 'checked a moment ago');
  run(120000);
  assert.strictEqual(checks.length, 3);
  // no checks while a game is running; it happens after
  run(300000);
  playing = true; w2.cb('rename', 'x.zip'); run(600000);
  assert.strictEqual(checks.length, 3);
  playing = false; run(31000);
  assert.deepStrictEqual(checks.at(-1)[0], 'f2');
  // a change with no file name still counts
  run(300000); w2.cb('rename', null); run(46000);
  assert.strictEqual(checks.length, 5);
  // un-watching a folder closes its watcher; a path change restarts it; a watcher that can't start is skipped
  assert.deepStrictEqual(fw.set([{ id: 'f2', path: dl }]), ['f2']);
  assert.deepStrictEqual(closed, [games]);
  w1.cb('rename', 'late'); run(100000);
  assert.strictEqual(checks.length, 5, 'a closed watcher is ignored');
  fw.set([{ id: 'f2', path: games }]);
  assert.deepStrictEqual(closed, [games, dl]); assert.strictEqual(made.length, 3);
  const bad = new FolderWatch({ watch: () => { throw new Error('ENOENT'); }, onQuiet: () => {} });
  assert.deepStrictEqual(bad.set([{ id: 'x', path: games }]), []);
  fw.close();
  assert.strictEqual(closed.length, 3);
});

/* ---------- ROM fixtures: discs and cartridges with real headers ---------- */

const sector = () => Buffer.alloc(2048);
/** A plain ISO 9660 disc (2048-byte sectors) with SYSTEM.CNF holding text, named sysId. */
function isoSectors(sysId, cnf) {
  const secs = Array.from({ length: 24 }, sector);
  const pvd = secs[16];
  pvd[0] = 1; pvd.write('CD001', 1, 'latin1'); pvd[6] = 1; pvd.write(sysId.padEnd(32), 8, 'latin1');
  pvd[156] = 34; pvd.writeUInt32LE(20, 156 + 2); pvd.writeUInt32LE(2048, 156 + 10);
  if (cnf != null) {
    const dir = secs[20], name = 'SYSTEM.CNF;1';
    let i = 0;
    for (const n of ['\0', '\x01']) { dir[i] = 34; dir.writeUInt32LE(20, i + 2); dir.writeUInt32LE(2048, i + 10); dir[i + 32] = 1; dir.write(n, i + 33, 'latin1'); i += 34; }
    const len = 33 + name.length + (name.length % 2 ? 0 : 1);
    dir[i] = len; dir.writeUInt32LE(21, i + 2); dir.writeUInt32LE(cnf.length, i + 10); dir[i + 32] = name.length; dir.write(name, i + 33, 'latin1');
    secs[21].write(cnf, 0, 'latin1');
  }
  return secs;
}
/** The same sectors as a raw CD track (2352 bytes each), mode 1 or mode 2. */
function rawTrack(secs, mode = 2) {
  return Buffer.concat(secs.map((d) => {
    const s = Buffer.alloc(2352);
    Buffer.from([0x00, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0x00]).copy(s, 0);
    s[15] = mode;
    d.copy(s, mode === 2 ? 24 : 16);
    return s;
  }));
}
const bin = (bytes, size = 4096) => { const b = Buffer.alloc(size, 0x5a); Buffer.from(bytes).copy(b, 0); return b; };
/** A PARAM.SFO with these string values. */
function sfo(values) {
  const keys = Object.keys(values), keyTab = Buffer.from(keys.map((k) => k + '\0').join(''), 'latin1');
  const datas = keys.map((k) => Buffer.from(values[k] + '\0', 'utf8'));
  const head = 20, idx = keys.length * 16, keyAt = head + idx, dataAt = keyAt + keyTab.length + ((4 - (keyTab.length % 4)) % 4);
  const out = Buffer.alloc(dataAt + datas.reduce((n, d) => n + d.length, 0));
  out.writeUInt32BE(0x00505346, 0); out.writeUInt32LE(0x101, 4); out.writeUInt32LE(keyAt, 8); out.writeUInt32LE(dataAt, 12); out.writeUInt32LE(keys.length, 16);
  let ko = 0, dof = 0;
  keys.forEach((k, i) => { const e = head + i * 16; out.writeUInt16LE(ko, e); out.writeUInt16LE(0x0204, e + 2); out.writeUInt32LE(datas[i].length, e + 4); out.writeUInt32LE(datas[i].length, e + 8); out.writeUInt32LE(dof, e + 12); ko += k.length + 1; datas[i].copy(out, dataAt + dof); dof += datas[i].length; });
  keyTab.copy(out, keyAt);
  return out;
}
/** A one-file .zip holding name (stored, no compression). */
function zip1(name, data) {
  const n = Buffer.from(name), local = Buffer.alloc(30), cd = Buffer.alloc(46), end = Buffer.alloc(22);
  local.writeUInt32LE(0x04034b50, 0); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(n.length, 26);
  cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt32LE(data.length, 20); cd.writeUInt32LE(data.length, 24); cd.writeUInt16LE(n.length, 28);
  const cdAt = 30 + n.length + data.length;
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10); end.writeUInt32LE(46 + n.length, 12); end.writeUInt32LE(cdAt, 16);
  return Buffer.concat([local, n, data, cd, n, end]);
}

function buildRoms() {
  const R = 'roms/';
  const rnd = (n) => bin([0x00, 0x01, 0x02], n);
  w(R + 'SNES/Super Mario World (USA).sfc', rnd(8192));
  w(R + 'SNES/Super Mario World (Europe).sfc', rnd(8192));
  w(R + 'SNES/Legend of Zelda, The - A Link to the Past (USA).sfc', rnd(8192));
  w(R + 'GBA/Metroid Fusion (USA).gba', rnd(8192));
  const md = Buffer.alloc(0x400, 0); md.write('SEGA GENESIS    ', 0x100, 'latin1');
  w(R + 'Genesis/Sonic The Hedgehog (USA, Europe).md', md);
  w(R + 'Genesis/README.md', '# Notes\nThese are my Genesis games.\n');
  w(R + 'docs/notes.md', 'Just text, not a game.');
  // PlayStation: three discs of one game, each a .cue and a raw .bin
  for (const d of [1, 2, 3]) {
    const b = `Final Fantasy VII (USA) (Disc ${d}).bin`;
    w(R + `PS1/${b}`, rawTrack(isoSectors('PLAYSTATION', 'BOOT = cdrom:\\SCUS_941.63;1\r\n'), 2));
    w(R + `PS1/Final Fantasy VII (USA) (Disc ${d}).cue`, `FILE "${b}" BINARY\r\n  TRACK 01 MODE2/2352\r\n    INDEX 01 00:00:00\r\n`);
  }
  // a folder that doesn't say which console: the discs tell
  w(R + 'mixed/Crash Bandicoot (USA).bin', rawTrack(isoSectors('PLAYSTATION', 'BOOT = cdrom:\\SCUS_949.00;1\r\n'), 2));
  w(R + 'mixed/Crash Bandicoot (USA).cue', 'FILE "Crash Bandicoot (USA).bin" BINARY\n TRACK 01 MODE2/2352\n  INDEX 01 00:00:00\n TRACK 02 AUDIO\n  INDEX 01 10:00:00\n');
  const sat = isoSectors('SEGA', null); sat[0].write('SEGA SEGASATURN ', 0, 'latin1');
  w(R + 'mixed/Panzer Dragoon (Europe).bin', rawTrack(sat, 1));
  w(R + 'mixed/Panzer Dragoon (Europe).cue', 'FILE "Panzer Dragoon (Europe).bin" BINARY\n  TRACK 01 MODE1/2352\n    INDEX 01 00:00:00\n');
  const scd = isoSectors('SEGA', null); scd[0].write('SEGADISCSYSTEM  ', 0, 'latin1');
  w(R + 'mixed/Shining Force CD (USA).iso', Buffer.concat(scd));
  w(R + 'mixed/Gran Turismo 4 (USA).iso', Buffer.concat(isoSectors('PLAYSTATION', 'BOOT2 = cdrom0:\\SCUS_973.28;1\r\nVER = 1.00\r\n')));
  w(R + 'mixed/Patapon (USA).iso', Buffer.concat(isoSectors('PSP GAME', null)));
  const gc = Buffer.alloc(0x9000); gc.writeUInt32BE(0xc2339f3d, 0x1c); w(R + 'mixed/Wind Waker (USA).iso', gc);
  const wii = Buffer.alloc(0x9000); wii.writeUInt32BE(0x5d1c9ea3, 0x18); w(R + 'mixed/Mario Kart Wii (USA).iso', wii);
  const xb = Buffer.alloc(0x10100); xb.write('MICROSOFT*XBOX*MEDIA', 0x10000, 'latin1'); w(R + 'mixed/Halo (USA).iso', xb);
  const rvz = Buffer.alloc(0x100); rvz.write('RVZ\x01', 0, 'latin1'); rvz.writeUInt32BE(2, 0x48); w(R + 'mixed/Xenoblade (Europe).rvz', rvz);
  const pbpSfo = sfo({ CATEGORY: 'ME', TITLE: 'Spyro' }); const pbp = Buffer.alloc(0x28 + pbpSfo.length);
  pbp.writeUInt32BE(0x00504250, 0); pbp.writeUInt32LE(0x28, 8); pbp.writeUInt32LE(0x28 + pbpSfo.length, 12); pbpSfo.copy(pbp, 0x28);
  w(R + 'mixed/Spyro the Dragon (USA).pbp', pbp);
  const wad = Buffer.alloc(64); wad.writeUInt32BE(0x20, 0); wad.write('Is', 4, 'latin1'); w(R + 'mixed/Mega Man 9 (USA).wad', wad);
  w(R + 'mixed/DOOM.WAD', bin(Buffer.from('IWAD'), 64));
  w(R + 'mixed/Tetris (World).zip', zip1('Tetris (World).gb', rnd(4096)));
  w(R + 'mixed/random.bin', rnd(512));
  // Dreamcast: a .gdi and its tracks
  w(R + 'Dreamcast/Shenmue/Shenmue (USA).gdi', '3\n1 0 4 2352 track01.bin 0\n2 600 0 2352 track02.raw 0\n3 45000 4 2352 "track03.bin" 0\n');
  w(R + 'Dreamcast/Shenmue/track01.bin', rnd(2352)); w(R + 'Dreamcast/Shenmue/track02.raw', rnd(2352)); w(R + 'Dreamcast/Shenmue/track03.bin', rnd(2352));
  // a .m3u that lists two .chd discs: one game
  w(R + 'PlayStation/Metal Gear Solid (USA).m3u', '#EXTM3U\nMetal Gear Solid (USA) (Disc 1).chd\nMetal Gear Solid (USA) (Disc 2).chd\n');
  w(R + 'PlayStation/Metal Gear Solid (USA) (Disc 1).chd', 'MComprHD'); w(R + 'PlayStation/Metal Gear Solid (USA) (Disc 2).chd', 'MComprHD');
  // a disc image in a folder that doesn't say, which Rack can't read: it waits for you to pick the system
  w(R + 'CD Images/Nights into Dreams (USA).chd', 'MComprHD');
  // a PlayStation 3 disc kept as a folder
  w(R + 'PS3 Games/BLUS30443/PS3_GAME/PARAM.SFO', sfo({ TITLE: "Demon's Souls", TITLE_ID: 'BLUS30443' }));
  w(R + 'PS3 Games/BLUS30443/PS3_GAME/USRDIR/EBOOT.BIN', rnd(64));
  // a folder Rack never looks in
  w(R + 'SNES/bios/bios.sfc', rnd(1024));
  return path.join(T, R);
}

test('roms: names the way No-Intro and Redump write them', () => {
  const { romName } = req('roms');
  assert.deepStrictEqual(romName('Legend of Zelda, The - A Link to the Past (USA) (Rev 1) [!]'), { title: 'The Legend of Zelda: A Link to the Past', tags: ['USA', 'Rev 1'], disc: null });
  assert.deepStrictEqual(romName('Final Fantasy VII (USA) (Disc 2)'), { title: 'Final Fantasy VII', tags: ['USA'], disc: 2 });
  assert.strictEqual(romName('super_mario_world').title, 'super mario world');
  assert.strictEqual(romName('Sonic & Knuckles (World)').title, 'Sonic & Knuckles');
  assert.strictEqual(romName('Pokemon - Emerald Version (USA, Europe)').title, 'Pokemon: Emerald Version');
  assert.strictEqual(romName('Metal Gear Solid (USA) (CD 1)').disc, 1);
});

test('roms: each console recognised from file types, headers and folder names', async () => {
  const { scanRoms } = req('roms');
  const root = buildRoms();
  const r = await scanRoms(root);
  const by = Object.fromEntries(r.games.map((g) => [g.name, g]));
  const sys = (n) => (by[n] || {}).system;
  // file types only one console uses
  assert.strictEqual(sys('The Legend of Zelda: A Link to the Past'), 'snes');
  assert.strictEqual(sys('Metroid Fusion'), 'gba');
  // the same title twice: the regions tell them apart
  assert.strictEqual(sys('Super Mario World (USA)'), 'snes');
  assert.strictEqual(sys('Super Mario World (Europe)'), 'snes');
  assert.ok(!by['Super Mario World'], 'not two games with the same name');
  // a cartridge's header; a Markdown file is text, not a game
  assert.strictEqual(sys('Sonic The Hedgehog'), 'genesis');
  assert.ok(!r.games.some((g) => /README|notes/i.test(g.rom)), 'text files are not games: ' + r.games.filter((g) => /README|notes/i.test(g.rom)).map((g) => g.system + ' ' + g.rom).join(', '));
  // three discs, one game, starting at disc 1, with every .cue and .bin
  const ff = by['Final Fantasy VII'];
  assert.strictEqual(ff.system, 'psx');
  assert.ok(/Disc 1\)\.cue$/.test(ff.rom));
  assert.strictEqual(ff.discs.length, 3);
  assert.strictEqual(ff.files.length, 6);
  // discs in a folder that doesn't say: their headers do
  assert.strictEqual(sys('Crash Bandicoot'), 'psx');
  assert.strictEqual(sys('Panzer Dragoon'), 'saturn');
  assert.strictEqual(sys('Shining Force CD'), 'segacd');
  assert.strictEqual(sys('Gran Turismo 4'), 'ps2');
  assert.strictEqual(sys('Patapon'), 'psp');
  assert.strictEqual(sys('Wind Waker'), 'gc');
  assert.strictEqual(sys('Mario Kart Wii'), 'wii');
  assert.strictEqual(sys('Halo'), 'xbox');
  assert.strictEqual(sys('Xenoblade'), 'wii');
  assert.strictEqual(sys('Spyro the Dragon'), 'psx', 'a PS1 game packed for the PSP');
  assert.strictEqual(sys('Mega Man 9'), 'wii', 'a WiiWare .wad');
  assert.ok(!r.games.some((g) => /DOOM/i.test(g.rom)), "Doom's WAD file is not a Wii game");
  assert.strictEqual(sys('Tetris'), 'gb', 'the file inside a .zip');
  // a .gdi and its tracks; a .m3u and its discs
  assert.strictEqual(sys('Shenmue'), 'dreamcast');
  assert.strictEqual(by.Shenmue.files.length, 4);
  assert.strictEqual(sys('Metal Gear Solid'), 'psx');
  assert.ok(/\.m3u$/.test(by['Metal Gear Solid'].rom));
  assert.strictEqual(by['Metal Gear Solid'].files.length, 3);
  // a PS3 disc folder, named by its PARAM.SFO
  assert.strictEqual(sys("Demon's Souls"), 'ps3');
  assert.ok(/EBOOT\.BIN$/.test(by["Demon's Souls"].rom));
  // nothing from bios folders, track files or unreadable leftovers
  assert.ok(!r.games.some((g) => /bios|track0|random/i.test(g.rom)));
  // what Rack couldn't place: the .chd in a folder whose name doesn't say
  assert.deepStrictEqual(r.unknown.map((u) => path.basename(u.dir)), ['CD Images']);
  assert.strictEqual(r.games.length, 21, r.games.map((g) => g.system + ':' + g.name).join(' | '));
  // you choose the system for that folder, and it counts
  const again = await scanRoms(root, { assign: { [path.join(root, 'CD Images')]: 'saturn' } });
  assert.strictEqual(again.games.find((g) => /Nights/.test(g.name)).system, 'saturn');
  assert.deepStrictEqual(again.unknown, []);
  // one system's folder picked on its own
  const snes = await scanRoms(path.join(root, 'SNES'));
  assert.deepStrictEqual(snes.games.map((g) => g.system), ['snes', 'snes', 'snes']);
});

test('emulators: found where people keep them, and the right one picked for each console', async () => {
  const E = req('emulators');
  const D = 'emu-drive/';
  w(D + 'Emulation/emulators/RetroArch-Win64/retroarch.exe'); w(D + 'Emulation/emulators/RetroArch-Win64/cores/snes9x_libretro.dll');
  w(D + 'Emulation/emulators/RetroArch-Win64/cores/mgba_libretro.dll'); w(D + 'Emulation/emulators/RetroArch-Win64/cores/swanstation_libretro.dll');
  w(D + 'Emulation/emulators/RetroArch-Win64/cores/readme.txt');
  w(D + 'Emulation/emulators/duckstation/duckstation-qt-x64-ReleaseLTCG.exe');
  w(D + 'Emulation/roms/snes/Super Mario World (USA).sfc');
  w(D + 'Program Files/PCSX2/pcsx2-qtx64-avx2.exe'); w(D + 'Program Files/PCSX2/updater.exe');
  w(D + 'Program Files/Microsoft Office/WINWORD.EXE');
  w(D + 'Users/me/Downloads/dolphin-2512-x64/Dolphin-x64/Dolphin.exe');
  w(D + 'Users/me/Downloads/holiday photos/Dolphin.exe'); // a folder whose name says nothing: not looked in
  const drive = path.join(T, D);
  const places = E.windowsPlaces({
    env: { USERPROFILE: path.join(drive, 'Users/me'), ProgramFiles: path.join(drive, 'Program Files') },
    romFolders: [path.join(drive, 'Emulation/roms')],
  });
  const found = await E.findEmulators({ places, programs: [path.join(drive, 'Program Files/PCSX2/pcsx2-qtx64-avx2.exe')] });
  const ids = found.map((f) => f.id).sort();
  assert.deepStrictEqual(ids, ['dolphin', 'duckstation', 'pcsx2', 'retroarch']);
  assert.deepStrictEqual(found.find((f) => f.id === 'retroarch').cores.sort(), ['mgba', 'snes9x', 'swanstation']);
  // the best one for each console: a dedicated emulator over RetroArch where one is better, RetroArch's core otherwise
  assert.strictEqual(E.pick('psx', found).id, 'duckstation');
  assert.deepStrictEqual([E.pick('snes', found).id, E.pick('snes', found).core], ['retroarch', 'snes9x']);
  assert.strictEqual(E.pick('gba', found).core, 'mgba');
  assert.strictEqual(E.pick('ps2', found).id, 'pcsx2');
  assert.strictEqual(E.pick('wii', found).id, 'dolphin');
  assert.strictEqual(E.pick('n64', found), null, 'no core for it, no N64 emulator');
  assert.strictEqual(E.pick('switch', found), null);
  // your choice wins, even a program Rack doesn't know
  const ra = found.find((f) => f.id === 'retroarch').exe;
  assert.strictEqual(E.pick('psx', found, { id: 'retroarch', exe: ra, core: 'swanstation' }).core, 'swanstation');
  const own = E.pick('psx', found, { exe: 'C:\\Tools\\epsxe\\ePSXe.exe', args: '-nogui -loadbin "{rom}"' });
  assert.deepStrictEqual([own.id, own.name, own.args], ['custom', 'ePSXe', '-nogui -loadbin "{rom}"']);
  // the choices Settings offers for a console
  assert.deepStrictEqual(E.options('psx', found).map((o) => E.label(o)), ['DuckStation', 'RetroArch · SwanStation'], 'best first, whatever order the folders were read in');
  assert.deepStrictEqual(E.options('psx', [...found].reverse()).map((o) => E.label(o)), ['DuckStation', 'RetroArch · SwanStation']);
  // the command line
  const snes = E.command(E.pick('snes', found), 'D:\\roms\\snes\\Super Mario World (USA).sfc');
  assert.deepStrictEqual(snes.args, ['-f', '-L', path.join(path.dirname(ra), 'cores', 'snes9x_libretro.dll'), 'D:\\roms\\snes\\Super Mario World (USA).sfc']);
  assert.strictEqual(snes.cwd, path.dirname(ra));
  assert.deepStrictEqual(E.command({ exe: 'C:\\x\\emu.exe', args: '--fullscreen' }, 'C:\\g.iso').args, ['--fullscreen', 'C:\\g.iso'], 'the game goes last when the line has no {rom}');
  // where to get one: official sites only, and none for Switch
  assert.strictEqual(E.suggestFor('psx').site, 'https://www.duckstation.org/');
  assert.strictEqual(E.suggestFor('switch'), null);
  assert.ok(E.SITES.every((u) => /^https:\/\//.test(u)));
});

test('box art: the right picture for each ROM, and the list kept for a month', async () => {
  const { BoxArt, choose } = req('boxart');
  const names = ['Super Mario World (USA)', 'Super Mario World (Japan)', 'Super Mario World (Europe) (Rev 1)', 'Super Mario World (USA) (Beta)',
    'Legend of Zelda, The - A Link to the Past (USA)', 'Final Fantasy VII (USA) (Disc 1)', 'Final Fantasy VII (USA) (Disc 2)', 'Sonic _ Knuckles (World)'];
  assert.strictEqual(choose(names, 'Super Mario World (USA)'), 'Super Mario World (USA)');
  assert.strictEqual(choose(names, 'super_mario_world'), 'Super Mario World (USA)', 'any name: USA first, never a beta');
  assert.strictEqual(choose(names, 'smw', { title: 'Super Mario World', region: 'Europe' }), 'Super Mario World (Europe) (Rev 1)');
  assert.strictEqual(choose(names, 'zelda3', { title: 'The Legend of Zelda: A Link to the Past' }), 'Legend of Zelda, The - A Link to the Past (USA)');
  assert.strictEqual(choose(names, 'Final Fantasy VII (USA)'), 'Final Fantasy VII (USA) (Disc 1)');
  assert.strictEqual(choose(names, 'Sonic & Knuckles (World)'), 'Sonic _ Knuckles (World)', 'libretro writes & as _');
  assert.strictEqual(choose(names, 'Chrono Trigger (USA)'), null);

  let calls = 0;
  const fakeFetch = async (url) => {
    calls++;
    const json = (o) => ({ ok: true, status: 200, json: async () => o });
    if (url.endsWith('/git/trees/master')) return json({ tree: [{ path: 'Named_Boxarts', type: 'tree', sha: 'abc' }, { path: 'README.md', type: 'blob' }] });
    if (url.endsWith('/git/trees/abc')) return json({ tree: names.map((n) => ({ path: n + '.png', type: 'blob' })) });
    return { ok: false, status: 404 };
  };
  const dir = path.join(T, 'boxart');
  const art = new BoxArt({ fetch: fakeFetch, dir });
  const urls = await art.urls({ system: 'snes', rom: 'D:\\roms\\snes\\super_mario_world.sfc', name: 'super mario world' });
  assert.strictEqual(urls[0], 'https://raw.githubusercontent.com/libretro-thumbnails/Nintendo_-_Super_Nintendo_Entertainment_System/master/Named_Boxarts/Super%20Mario%20World%20(USA).png');
  assert.ok(urls[1].startsWith('https://thumbnails.libretro.com/Nintendo%20-%20Super%20Nintendo%20Entertainment%20System/Named_Boxarts/'));
  assert.strictEqual(calls, 2);
  // the list is on disk now: another start doesn't fetch it again
  const again = new BoxArt({ fetch: async () => { throw new Error('offline'); }, dir });
  assert.strictEqual((await again.urls({ system: 'snes', rom: '/r/Super Mario World (Japan).sfc', name: 'Super Mario World' }))[0].includes('(Japan)'), true);
  // no list at all (offline, first time): the file's own name is tried
  const offline = new BoxArt({ fetch: async () => { throw new Error('offline'); }, dir: path.join(T, 'boxart-none') });
  assert.ok((await offline.urls({ system: 'gba', rom: '/r/Metroid Fusion (USA).gba', name: 'Metroid Fusion' }))[0].endsWith('/Named_Boxarts/Metroid%20Fusion%20(USA).png'));
  // Switch has no collection
  assert.deepStrictEqual(await offline.urls({ system: 'switch', rom: '/r/game.nsp', name: 'game' }), []);
});

test('image size: read from the first bytes of PNG, JPEG, GIF and WebP', () => {
  const { fromBuffer } = req('imagesize');
  const png = Buffer.alloc(32); png.writeUInt32BE(0x89504e47, 0); png.writeUInt32BE(0x0d0a1a0a, 4); png.writeUInt32BE(13, 8); png.write('IHDR', 12, 'latin1'); png.writeUInt32BE(640, 16); png.writeUInt32BE(448, 20);
  assert.deepStrictEqual(fromBuffer(png), { width: 640, height: 448 });
  const app0 = Buffer.from([0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00]);
  const sof = Buffer.from([0xff, 0xc0, 0x00, 0x11, 0x08, 0x03, 0x84, 0x02, 0x58, 0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01]);
  assert.deepStrictEqual(fromBuffer(Buffer.concat([Buffer.from([0xff, 0xd8]), app0, sof, Buffer.alloc(16)])), { width: 600, height: 900 });
  const gif = Buffer.alloc(32); gif.write('GIF89a', 0, 'latin1'); gif.writeUInt16LE(256, 6); gif.writeUInt16LE(224, 8);
  assert.deepStrictEqual(fromBuffer(gif), { width: 256, height: 224 });
  const webp = Buffer.alloc(32); webp.write('RIFF', 0, 'latin1'); webp.write('WEBPVP8X', 8, 'latin1'); webp.writeUIntLE(919, 24, 3); webp.writeUIntLE(1279, 27, 3);
  assert.deepStrictEqual(fromBuffer(webp), { width: 920, height: 1280 });
  assert.strictEqual(fromBuffer(Buffer.from('not a picture, just some text here')), null);
});

test('window: opens where a screen can show it', () => {
  const { placeOnScreen } = req('window');
  const one = [{ workArea: { x: 0, y: 0, width: 1920, height: 1040 } }];
  const two = [...one, { workArea: { x: 1920, y: 0, width: 2560, height: 1400 } }];
  assert.deepStrictEqual(placeOnScreen({ x: 100, y: 80, width: 1440, height: 920 }, one), { x: 100, y: 80 });
  // on the second monitor: fine while it is there, dropped once it is unplugged
  assert.deepStrictEqual(placeOnScreen({ x: 2200, y: 60, width: 1440, height: 920 }, two), { x: 2200, y: 60 });
  assert.deepStrictEqual(placeOnScreen({ x: 2200, y: 60, width: 1440, height: 920 }, one), {});
  // a monitor to the left has negative positions
  assert.deepStrictEqual(placeOnScreen({ x: -1500, y: 40, width: 1200, height: 800 }, [...one, { workArea: { x: -1920, y: 0, width: 1920, height: 1040 } }]), { x: -1500, y: 40 });
  // title bar above the screen, below it, or only a sliver showing at the side
  assert.deepStrictEqual(placeOnScreen({ x: 100, y: -400, width: 1440, height: 920 }, one), {});
  assert.deepStrictEqual(placeOnScreen({ x: 100, y: 1030, width: 1440, height: 920 }, one), {});
  assert.deepStrictEqual(placeOnScreen({ x: 1800, y: 80, width: 1440, height: 920 }, one), {});
  // nothing saved yet: Windows picks the place
  assert.deepStrictEqual(placeOnScreen({}, one), {});
  assert.deepStrictEqual(placeOnScreen(undefined, one), {});
  assert.deepStrictEqual(placeOnScreen({ x: 100, y: 80 }, []), {});
});

test('winapi: bringing a window to the front never throws', () => {
  const winapi = req('winapi');
  // off Windows, or with a handle that isn't one, it reports that it could not help
  if (!isWin) assert.strictEqual(winapi.toFront(Buffer.alloc(8)), null);
  assert.strictEqual(winapi.toFront(null), null);
  assert.strictEqual(winapi.toFront(Buffer.alloc(0)), null);
  // a window that does not exist: Windows refuses, Rack carries on
  if (isWin) assert.strictEqual(winapi.toFront(Buffer.from([0x34, 0x12, 0xcd, 0xab, 0, 0, 0, 0])), false);
});

test('winapi: running programs and starting one (Windows only)', async () => {
  const winapi = req('winapi.js');
  if (!isWin) { assert.strictEqual(winapi.available(), false); return 'skipped (not Windows)'; }
  assert.ok(winapi.available(), winapi.loadError);
  const before = winapi.running();
  assert.ok(before.length > 3 && before.some((p) => p.endsWith('.exe')));
  const dir = path.join(T, 'Sleeper Game');
  const exe = put('Sleeper Game/sleeper.exe', 'sleeper');
  assert.ok(await winapi.open(exe, ['--level', 'two words'], dir));
  await new Promise((r) => setTimeout(r, 2500));
  assert.ok(winapi.running().some((p) => p === exe.toLowerCase()), 'started program is seen running');
  assert.strictEqual(fs.readFileSync(path.join(dir, 'args.txt'), 'utf8').trim(), '--level "two words"');
  assert.strictEqual(await winapi.open(path.join(T, 'nope.exe')), false);
  // this PC's own drives, for finding emulators: the system drive at least
  const drives = await winapi.fixedDrives();
  assert.ok(drives.includes(`${(process.env.SystemDrive || 'C:').toUpperCase()}\\`), drives.join(' '));
  assert.ok(drives.every((d) => /^[A-Z]:\\$/.test(d)));
});

test('winapi: PowerShell fallback when the helper can’t load (Windows only)', async () => {
  if (!isWin) return 'skipped (not Windows)';
  const file = require.resolve(path.join(ROOT, 'src', 'main', 'winapi.js'));
  const saved = require.cache[file];
  delete require.cache[file];
  process.env.RACK_NO_NATIVE = '1';
  try {
    const w = require(file);
    assert.strictEqual(w.available(), false);
    w.running(); // starts the first snapshot
    const dir = path.join(T, 'Sleeper Two');
    const exe = put('Sleeper Two/sleeper.exe', 'sleeper');
    assert.ok(await w.open(exe, ['--level', 'two words'], dir), 'started through PowerShell');
    assert.ok((await w.fixedDrives()).length >= 1, 'drives through PowerShell');
    let seen = false;
    for (let i = 0; i < 20 && !seen; i++) { await new Promise((r) => setTimeout(r, 1000)); seen = w.running().some((p) => p === exe.toLowerCase()); }
    assert.ok(seen, 'started program is seen running');
    assert.strictEqual(fs.readFileSync(path.join(dir, 'args.txt'), 'utf8').trim(), '--level "two words"');
    assert.strictEqual(await w.open(path.join(T, 'nope.exe')), false);
  } finally {
    delete process.env.RACK_NO_NATIVE;
    delete require.cache[file];
    if (saved) require.cache[file] = saved;
  }
});

test('stores: reading this PC’s real records does not fail (Windows only)', async () => {
  if (!isWin) return 'skipped (not Windows)';
  const s = req('stores.js'), scan = req('scan.js');
  for (const fn of [scan.scanSteam, scan.scanEpic, scan.scanGog, s.scanUbisoft, s.scanEA, s.scanBattleNet, s.scanXbox]) {
    const r = await fn();
    assert.ok(r && Array.isArray(r.games));
  }
  assert.ok(Array.isArray(await s.uninstallEntries()));
});

/* ---------- run ---------- */

(async () => {
  for (const [name, fn] of tests) {
    try {
      const note = await fn();
      passed++;
      console.log(`ok   ${name}${typeof note === 'string' ? `  (${note})` : ''}`);
    } catch (e) {
      failed++;
      console.log(`FAIL ${name}\n     ${String(e && e.stack || e).split('\n').slice(0, process.env.LONG ? 40 : 4).join('\n     ')}`);
    }
  }
  try { fs.rmSync(T, { recursive: true, force: true }); } catch { /* a test program may still be running */ }
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
