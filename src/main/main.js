'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, nativeTheme, protocol, net, Menu, nativeImage, Tray, Notification, screen, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { Store } = require('./store');
const scan = require('./scan');
const stores = require('./stores');
const { Covers } = require('./covers');
const launcher = require('./launch');
const detect = require('./detect');
const uninstaller = require('./uninstall');
const picker = require('./picker');
const winapi = require('./winapi');
const backups = require('./backups');
const { Pictures, SLOTS } = require('./wallpaper');
const pictures = new Pictures();
const { Updates } = require('./updates');
const { placeOnScreen } = require('./window');
const { Thumbs } = require('./thumbs');
const { FolderWatch, isDrive } = require('./watch');
const roms = require('./roms');
const emus = require('./emulators');
const systems = require('./systems');
const { BoxArt } = require('./boxart');
const imagesize = require('./imagesize');

const APP_ID = 'app.rack.launcher';
const PORTABLE = !!process.env.PORTABLE_EXECUTABLE_DIR;
/* The portable build keeps its data next to the .exe, so the library travels with it. */
if (PORTABLE) app.setPath('userData', path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'Rack Data'));

protocol.registerSchemesAsPrivileged([{ scheme: 'rack', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

if (!app.requestSingleInstanceLock()) { app.quit(); return; }
if (process.platform === 'win32') app.setAppUserModelId(APP_ID);

let win = null, tray = null, store, covers, thumbs, tracker, updates, ludusavi, boxart, steamRootPath = null;
let quitting = false, closedForPlay = false, pendingView = null;
let storeScan = {};                // source -> games, from the last full store scan
const folderResults = new Map();   // folder id -> candidates
const romResults = new Map();      // rom folder id -> the last scan of it
const romPending = new Set();      // ROM folders of your own emulator, saved and waiting for Add on the Scan screen
const scanSignals = new Map();     // folder id -> { stopped }
const uninstalling = new Map();    // game id -> { timer, since }
let pickerOpen = null;
let ludusaviBusy = new Set();

const SOURCES = ['steam', 'epic', 'gog', 'ubisoft', 'ea', 'battlenet', 'xbox'];
const STORE_NAMES = { steam: 'Steam', epic: 'Epic Games', gog: 'GOG', ubisoft: 'Ubisoft Connect', ea: 'EA app', battlenet: 'Battle.net', xbox: 'Xbox app' };
const SHADES = {
  dark: { graphite: ['#20252f', '#a5acba'], midnight: ['#141a2b', '#a3acc4'], black: ['#0e0e10', '#a1a1aa'], warm: ['#25211e', '#b5aca3'] },
  light: { cool: ['#e6e9ee', '#4a5262'], paper: ['#ebe6dc', '#5a5248'], white: ['#f1f2f4', '#4a5262'] },
};
const STATUSES = [['', 'No status'], ['playing', 'Playing'], ['backlog', 'Backlog'], ['completed', 'Completed'], ['dropped', 'Dropped']];

/* ---------- state ---------- */

function totalMinutes(g) {
  return g.source === 'steam' && store.data.settings.importSteamPlaytime ? Math.max(g.steamPlaytime || 0, g.playtime || 0) : g.playtime || 0;
}

function snapshot() {
  const d = store.data;
  return {
    games: d.games.map((g) => ({ ...g, total: totalMinutes(g), sessions: (g.sessions || []).slice(-120) })),
    // marks are Rack's own bookkeeping and can be long; drive and live tell the Scan screen how a watched folder is checked
    collections: d.collections, folders: d.folders.map(({ marks, ...f }) => ({ ...f, drive: isDrive(f.path), live: !!folderWatch && folderWatch.watching(f.id) })),
    romFolders: d.romFolders.map(({ marks, ...r }) => ({ ...r, live: !!folderWatch && folderWatch.watching(r.id), pending: romPending.has(r.id) })), settings: d.settings,
    systems: systemsInfo(), emulators: { at: d.emulators.at, searching: !!emuSearch, found: emuList().map((e) => ({ id: e.id, name: (emus.emulator(e.id) || {}).name || e.id, exe: e.exe, cores: (e.cores || []).length })) },
    running: tracker ? tracker.running().map((id) => ({ id, start: tracker.startedAt(id) })) : [],
    launching: tracker ? tracker.launching() : [], uninstalling: [...uninstalling.keys()],
    found: d.found, update: updates ? updates.state : null,
    ludusavi: { ready: !!(ludusavi && ludusavi.exe()), path: ludusavi && ludusavi.exe(), busy: [...ludusaviBusy] },
    saveBackupDir: saveDir(),
    app: { version: app.getVersion(), portable: PORTABLE, dataDir: app.getPath('userData'), windows: process.platform === 'win32', packaged: app.isPackaged, native: winapi.available(), nativeError: winapi.available() ? null : winapi.loadError, quickKeyOk, autoStart: loginItemDefault() },
  };
}

let pushTimer = null;
function push() {
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    if (win && !win.isDestroyed()) win.webContents.send('state', snapshot());
    refreshTray();
  }, 60);
}
let jumpTimer = null;
const changed = () => {
  store.save(); push();
  clearTimeout(jumpTimer); jumpTimer = setTimeout(updateJumpList, 1500);
  if (tracker) tracker.refreshFolders();
};
/* ---------- wide game art for the wallpaper ---------- */

const heroQueue = [];
let heroBusy = false;
/** Fetches wide art for these games, one at a time, in the background. A miss is retried after a day. */
function wantHeroes(ids) {
  const now = Date.now();
  for (const id of ids || []) {
    const g = store.game(id);
    if (!g || g.hero || g.notInstalled || heroQueue.includes(id)) continue;
    if (g.heroTried && now - g.heroTried < 24 * 3600 * 1000) continue;
    heroQueue.push(id);
  }
  runHeroes();
}
async function runHeroes() {
  if (heroBusy) return;
  heroBusy = true;
  try {
    while (heroQueue.length) {
      const g = store.game(heroQueue.shift());
      if (!g || g.hero) continue;
      g.heroTried = Date.now();
      try {
        const f = await covers.hero(g, { key: store.data.settings.sgdbKey, steamRoot: steamRootPath, steamCachedHero: scan.steamCachedHero });
        if (f && store.game(g.id)) { g.hero = f; push(); }
      } catch { /* a bad key or no connection: the wallpaper uses the cover instead */ }
      await new Promise((r) => setTimeout(r, 350));
    }
  } finally { heroBusy = false; store.save(); }
}
/** When the wallpaper shows game art, fetch it for the games you play most and most recently. */
function fillHeroes() {
  const w = store.data.settings.wallpaper || {};
  if (w.source !== 'art' && w.source !== 'both' && !(w.follow && w.source !== 'off')) return;
  const games = store.data.games.filter((g) => !g.hidden && !g.notInstalled && !g.missing);
  games.sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0) || (b.playtime || 0) - (a.playtime || 0));
  wantHeroes(games.slice(0, 60).map((g) => g.id));
}

function toast(text, kind = '') {
  if (win && !win.isDestroyed()) win.webContents.send('toast', { text, kind });
  else notify(text);
}
function notify(body) {
  try { if (Notification.isSupported()) new Notification({ title: 'Rack', body, icon: iconPath() }).show(); } catch { /* no notifications */ }
}
const iconPath = () => path.join(__dirname, '..', 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png');
const exists = (p) => { try { return !!p && fs.existsSync(p); } catch { return false; } };
const saveDir = () => (store && store.data.settings.saveBackupDir) || path.join(app.getPath('documents'), 'Rack save backups');

function checkMissing() {
  for (const g of store.data.games) {
    if (g.notInstalled) { g.missing = false; continue; }
    const target = g.source === 'emulator' ? g.rom : g.uri ? g.installDir : g.exe;
    g.missing = !!target && !/^shell:/i.test(target) && !exists(target);
  }
}

/* ---------- covers and store details, one at a time in the background ---------- */

const queue = [];
let queueBusy = false;
function enqueue(id, what) { if (!queue.some((q) => q.id === id && q.what === what)) queue.push({ id, what }); runQueue(); }
async function runQueue() {
  if (queueBusy) return;
  queueBusy = true;
  while (queue.length) {
    const { id, what } = queue.shift();
    const g = store.game(id);
    if (!g) continue;
    try {
      if (what === 'cover' && !g.cover && g.source === 'emulator') {
        // a ROM: its console's box art from libretro, else SteamGridDB by name. Never the Steam
        // store's search: "Doom" there is a different game from Doom on the Super Nintendo
        let file = g.system ? await boxart.fetchCover(g, covers) : null;
        if (!file && store.data.settings.sgdbKey) {
          try { const list = await covers.matches(g, store.data.settings.sgdbKey); if (list.length) file = await covers.download(list[0].url, g.id); } catch (e) { if (/API key/.test(e.message)) throw e; }
        }
        if (file && store.game(g.id) && !g.cover) { setCover(g, file); changed(); }
        else if (file) covers.remove(file);
      } else if (what === 'cover' && !g.cover) {
        const r = await covers.auto(g, { key: store.data.settings.sgdbKey, steamRoot: steamRootPath, steamCachedCover: scan.steamCachedCover });
        if (r && r.file) {
          setCover(g, r.file);
          if (r.steamAppId && !g.steamAppId) { g.steamAppId = r.steamAppId; enqueue(g.id, 'details'); }
          changed();
        }
      } else if (what === 'details' && (g.source === 'steam' || g.steamAppId) && !g.detailsAt) {
        const d = await covers.steamDetails(g.source === 'steam' ? g.sourceId : g.steamAppId);
        g.detailsAt = Date.now();
        if (d) {
          if (!g.description && d.description) { g.description = d.description; g.descriptionFrom = 'steam'; }
          if (d.genres.length) g.genres = d.genres;
          if (d.year) g.year = d.year;
          if (d.developer) g.developer = d.developer;
        }
        changed();
        await new Promise((r) => setTimeout(r, 1500)); // the store asks apps not to ask too fast
      }
    } catch (e) {
      if (/API key/.test(e.message)) { toast(e.message, 'warn'); queue.length = 0; }
    }
  }
  queueBusy = false;
}
/** Puts a new cover on a game, removes the old one, and notes its shape: box art can be wide. */
function setCover(g, file) {
  if (g.cover && g.cover !== file) covers.remove(g.cover);
  g.cover = file || null;
  g.coverRatio = coverRatio(file);
}
function coverRatio(file) {
  const d = file && imagesize.ofFile(path.join(store.coverDir, path.basename(file)));
  return d && d.width > 0 && d.height > 0 ? Math.round((d.width / d.height) * 1000) / 1000 : null;
}
/** Covers from before 1.4 have no shape noted: read it from each file's first bytes, a few at a time. */
async function fillRatios() {
  let n = 0;
  for (const g of store.data.games) {
    if (!g.cover || g.coverRatio !== undefined) continue;
    g.coverRatio = coverRatio(g.cover);
    if (++n % 40 === 0) await new Promise((r) => setTimeout(r, 30));
  }
  if (n) changed();
}

function fillMissingArt() {
  for (const g of store.data.games) {
    if (!g.cover) enqueue(g.id, 'cover');
    if ((g.source === 'steam' || g.steamAppId) && !g.detailsAt) enqueue(g.id, 'details');
  }
}

/* ---------- adding and removing ---------- */

/** Adds a game found by a scan or a store. Returns the stored game when it was new. */
async function addFound(g, { explicit = false } = {}) {
  if (!explicit && store.isIgnored(g)) return null;
  if (explicit) store.unignore(g);
  if (g.needsExe && !g.exe && !g.uri && g.installDir) {
    try {
      const r = await detect.scan(g.installDir, { maxDepth: 4 });
      const best = r.candidates.find((c) => c.status === 'likely') || r.candidates.find((c) => c.status === 'unsure');
      if (best) g.exe = best.exe;
    } catch { /* leave it without a launch file */ }
  }
  const r = store.addGame(g);
  if (r.added) {
    enqueue(r.game.id, 'cover');
    if (r.game.source === 'steam' || r.game.steamAppId) enqueue(r.game.id, 'details');
    return r.game;
  }
  // a game that was "not installed" and now is
  if (r.game.notInstalled && !g.notInstalled) { r.game.notInstalled = false; r.game.installDir = g.installDir || r.game.installDir; }
  return null;
}

function removeGame(id, { ignore = true } = {}) {
  const g = store.game(id);
  if (!g) return;
  if (ignore) store.ignore(g);
  covers.remove(g.cover);
  covers.remove(g.hero, store.heroDir);
  try { fs.unlinkSync(m3uFile(g)); } catch { /* none written */ }
  store.data.games = store.data.games.filter((x) => x.id !== id);
  if (store.data.settings.featuredId === id) store.data.settings.featuredId = null;
  changed();
}

function bulk(ids, patch) {
  const list = ids.map((id) => store.game(id)).filter(Boolean);
  if (patch.remove) { for (const g of list) removeGame(g.id); return; }
  for (const g of list) {
    if ('favourite' in patch) g.favourite = !!patch.favourite;
    if ('status' in patch) g.status = String(patch.status || '');
    if ('hidden' in patch) g.hidden = !!patch.hidden;
    if (patch.addCollection && !g.collections.includes(patch.addCollection)) g.collections.push(patch.addCollection);
    if (patch.removeCollection) g.collections = g.collections.filter((c) => c !== patch.removeCollection);
  }
  changed();
}

/* ---------- stores ---------- */

async function scanAllStores() {
  const on = store.data.settings.sources;
  const jobs = {
    steam: () => scan.scanSteam(), epic: () => scan.scanEpic(), gog: () => scan.scanGog(),
    ubisoft: () => stores.scanUbisoft(), ea: () => stores.scanEA(), battlenet: () => stores.scanBattleNet(), xbox: () => stores.scanXbox(),
  };
  const out = {};
  await Promise.all(SOURCES.map(async (s) => {
    if (on[s] === false) { out[s] = { installed: false, off: true, games: [] }; return; }
    try { out[s] = await jobs[s](); } catch { out[s] = { installed: false, games: [] }; }
  }));
  if (out.steam && out.steam.root) steamRootPath = out.steam.root;
  storeScan = Object.fromEntries(SOURCES.map((s) => [s, out[s].games]));
  return out;
}

function storeSummary(res) {
  const have = new Set(store.data.games.filter((g) => !g.notInstalled).map((g) => `${g.source}:${g.sourceId}`));
  return Object.fromEntries(SOURCES.map((s) => {
    const r = res[s] || { installed: false, games: [] };
    const fresh = r.games.filter((g) => !have.has(`${g.source}:${g.sourceId}`));
    return [s, { name: STORE_NAMES[s], installed: r.installed, off: !!r.off, total: r.games.length, fresh: fresh.length, names: fresh.slice(0, 40).map((g) => g.name) }];
  }));
}

async function refreshSteamHours() {
  if (!store.data.settings.importSteamPlaytime) return;
  try {
    const res = await scan.scanSteam();
    steamRootPath = res.root || steamRootPath;
    const byId = new Map(res.games.map((g) => [g.sourceId, g]));
    let any = false;
    for (const g of store.data.games) {
      const s = g.source === 'steam' && byId.get(g.sourceId);
      if (!s) continue;
      if (s.steamPlaytime > (g.steamPlaytime || 0)) { g.steamPlaytime = s.steamPlaytime; any = true; }
      if (s.steamLastPlayed && s.steamLastPlayed > (g.lastPlayed || 0)) { g.lastPlayed = s.steamLastPlayed; any = true; }
    }
    if (any) changed();
  } catch { /* Steam not installed or unreadable */ }
}

/** Steam games the account owns: hours for all of them, and not-installed ones in the library when asked for. */
async function refreshOwned({ quiet = true } = {}) {
  const s = store.data.settings;
  if (!s.steamApiKey) { if (!quiet) throw new Error('Add your Steam Web API key first'); return 0; }
  let steamId = s.steamId;
  if (!steamId) {
    const acc = stores.steamAccount(steamRootPath || (await scan.steamRoot().catch(() => null)) || '');
    if (acc) { steamId = acc.id; s.steamId = acc.id; }
  }
  const owned = await stores.steamOwned(async (u) => { const r = await net.fetch(u); if (r.status === 401 || r.status === 403) throw new Error('Steam rejected the API key'); if (!r.ok) throw new Error(`Steam answered ${r.status}`); return r.json(); }, s.steamApiKey, steamId);
  let added = 0;
  const byId = new Map(store.data.games.filter((g) => g.source === 'steam').map((g) => [g.sourceId, g]));
  for (const o of owned) {
    const g = byId.get(o.appid);
    if (g) {
      if (o.minutes > (g.steamPlaytime || 0)) g.steamPlaytime = o.minutes;
      if (o.lastPlayed && o.lastPlayed > (g.lastPlayed || 0)) g.lastPlayed = o.lastPlayed;
    } else if (s.showNotInstalled && !scan.steamNotGame(o.appid, o.name)) {
      const ng = await addFound({ source: 'steam', sourceId: o.appid, name: o.name, uri: `steam://rungameid/${o.appid}`, notInstalled: true, steamPlaytime: o.minutes, steamLastPlayed: o.lastPlayed });
      if (ng) added++;
    }
  }
  if (!s.showNotInstalled) store.data.games = store.data.games.filter((g) => !(g.notInstalled && g.source === 'steam'));
  s.ownedAt = Date.now();
  changed();
  return added;
}

/* ---------- finding new games on its own ---------- */

const folderKey = (c) => Store.keyOf({ source: c.source, sourceId: c.sourceId, exe: c.exe, installDir: c.installDir });

/** Change times of the folders where a new game would appear: the scan folder, its subfolders, and the folders that hold games. */
function folderMarks(root, candidates) {
  const dirs = new Set([root]);
  try { for (const e of fs.readdirSync(root, { withFileTypes: true })) if (e.isDirectory() && !e.name.startsWith('$')) dirs.add(path.join(root, e.name)); } catch { /* unreachable */ }
  for (const c of candidates || []) if (c.installDir) dirs.add(path.dirname(c.installDir));
  const marks = {};
  for (const d of [...dirs].slice(0, 400)) { try { marks[d] = fs.statSync(d).mtimeMs; } catch { /* gone */ } }
  return marks;
}
const marksChanged = (a, b) => !a || Object.keys(b).length !== Object.keys(a).length || Object.entries(b).some(([k, v]) => a[k] !== v);

/**
 * Scans one of your folders for games that aren't in the library yet. In a folder set to add
 * games by itself they are added, and their names returned; otherwise they wait in "New games found".
 */
async function checkFolder(f) {
  const r = await detect.scan(f.path, { steamInstalled: !!steamRootPath, notGames: scan.steamNotGame });
  f.marks = folderMarks(f.path, r.candidates);
  f.lastScan = Date.now();
  const names = [];
  for (const c of r.candidates) {
    if (c.status !== 'likely') continue;
    const key = folderKey(c);
    const inLib = store.data.games.some((g) => Store.keyOf(g) === key || (g.exe && c.exe && g.exe.toLowerCase() === c.exe.toLowerCase()) || (g.installDir && c.installDir && g.installDir.toLowerCase() === c.installDir.toLowerCase()));
    if (inLib || store.data.ignored.includes(key)) continue;
    if (f.watch) {
      const ng = await addFound({ source: c.source, sourceId: c.sourceId, uri: c.uri, name: c.name, exe: c.exe, args: c.args, cwd: c.cwd, installDir: c.installDir, steamAppId: c.steamAppId, otherExes: (c.exes || []).map((e) => e.path).filter((p) => p !== c.exe) });
      if (ng) { names.push(ng.name); store.data.found = store.data.found.filter((x) => x.key !== key); }
    } else if (!store.data.found.some((x) => x.key === key)) store.data.found.push({ ...c, key, from: f.path, foundAt: Date.now() });
  }
  return names;
}
const addedText = (names) => (names.length === 1 ? `Added ${names[0]}` : `Added ${names.length} new games: ${names.slice(0, 3).join(', ')}${names.length > 3 ? '…' : ''}`);

/* Folders set to add games by themselves are watched: when files stop arriving, the folder is checked. */
let folderWatch = null;
function syncFolderWatch() {
  if (!folderWatch) {
    const isRom = (id) => store.data.romFolders.some((r) => r.id === id);
    folderWatch = new FolderWatch({
      onQuiet: (id) => (isRom(id) ? romWatchedCheck(id) : watchedCheck(id)),
      known: (id) => { const f = store.data.folders.find((x) => x.id === id); const root = f ? f.path.toLowerCase() : null; return root ? store.data.games.map((g) => (g.installDir || '').toLowerCase()).filter((d) => d.startsWith(root) && d.length > root.length) : []; },
      canCheck: () => !finding && !(tracker && tracker.running().length),
      // emulators often keep saves and screenshots next to the ROMs: those aren't new games
      relevant: (id, file) => !isRom(id) || romRelevant(file),
    });
  }
  folderWatch.set([...store.data.folders, ...store.data.romFolders].filter((f) => f.watch && exists(f.path)));
}
async function watchedCheck(id) {
  const f = store.data.folders.find((x) => x.id === id);
  if (!f || !f.watch || finding || !exists(f.path)) return;
  finding = true;
  try {
    const names = await checkFolder(f);
    if (names.length) { checkMissing(); toast(addedText(names)); }
    changed();
  } catch (e) { console.error('watched folder', e); } finally { finding = false; }
}

let finding = false;
async function findNew({ folders = true } = {}) {
  if (finding || !store.data.settings.autoFind) return;
  finding = true;
  try {
    const res = await scanAllStores();
    const addedNames = [];
    for (const s of SOURCES) {
      for (const g of res[s].games || []) {
        const key = Store.keyOf(g);
        const inLib = store.data.games.find((x) => Store.keyOf(x) === key);
        if (inLib) { if (inLib.notInstalled) { inLib.notInstalled = false; inLib.installDir = g.installDir; } continue; }
        if (store.isIgnored(g)) continue;
        if (store.data.settings.autoAddStore) { const ng = await addFound(g); if (ng) addedNames.push(ng.name); }
        else if (!store.data.found.some((f) => f.key === key)) store.data.found.push({ ...g, key, reason: `${STORE_NAMES[s]} game`, foundAt: Date.now() });
      }
    }
    // Steam games that left this PC
    if (res.steam && res.steam.installed) {
      const here = new Set(res.steam.games.map((g) => g.sourceId));
      for (const g of store.data.games) if (g.source === 'steam' && !g.notInstalled && !here.has(g.sourceId) && !exists(g.installDir)) {
        if (store.data.settings.showNotInstalled) g.notInstalled = true;
      }
    }
    if (folders) {
      for (const f of store.data.folders) {
        // a folder whose files are still changing is left to its watcher, which checks it once it is quiet
        if (!exists(f.path) || (folderWatch && folderWatch.busy(f.id))) continue;
        if (!marksChanged(f.marks, folderMarks(f.path, folderResults.get(f.id)))) continue;
        addedNames.push(...await checkFolder(f));
      }
      for (const rf of store.data.romFolders) {
        if (!rf.watch || (folderWatch && folderWatch.busy(rf.id))) continue;
        try { addedNames.push(...await romCheck(rf)); } catch (e) { console.error('ROM folder', e); }
      }
    }
    checkMissing();
    changed();
    if (addedNames.length) toast(addedText(addedNames));
  } catch (e) { console.error('find new games', e); } finally { finding = false; }
}

let watchers = [];
function watchStores() {
  for (const w of watchers) try { w.close(); } catch { /* closed */ }
  watchers = [];
  let t = null;
  const soon = () => { clearTimeout(t); t = setTimeout(() => findNew({ folders: false }), 6000); };
  const dirs = new Set();
  if (steamRootPath) {
    dirs.add(path.join(steamRootPath, 'steamapps'));
    try {
      const lf = fs.readFileSync(path.join(steamRootPath, 'steamapps', 'libraryfolders.vdf'), 'utf8');
      for (const m of lf.matchAll(/"path"\s+"([^"]+)"/g)) dirs.add(path.join(m[1].replace(/\\\\/g, '\\'), 'steamapps'));
    } catch { /* no libraries file */ }
  }
  dirs.add(path.join(process.env.ProgramData || 'C:\\ProgramData', 'Epic', 'EpicGamesLauncher', 'Data', 'Manifests'));
  for (const d of dirs) {
    if (!exists(d)) continue;
    try { watchers.push(fs.watch(d, (ev, file) => { if (!file || /\.(acf|item)$/i.test(file)) soon(); })); } catch { /* can't watch */ }
  }
}

/* ---------- ROMs and emulators ---------- */

const sysName = (id) => (systems.system(id) || {}).name || 'this console';
/** A choice as the Settings menus write it: "id|exe|core". */
const optKey = (o) => (o ? [o.id, o.exe, o.core || ''].join('|') : '');

// the emulators on this PC, from the last search; checked to still be there once a minute
let emuCache = { at: 0, list: [] };
function emuList() {
  const list = store.data.emulators.list || [];
  if (Date.now() - emuCache.at > 60000 || emuCache.src !== list) emuCache = { at: Date.now(), src: list, list: list.filter((e) => exists(e.exe)) };
  return emuCache.list;
}

let emuSearch = null;
/** Looks for emulators on this PC again. Resolves to the list; one search at a time. */
function searchEmulators() {
  if (emuSearch) return emuSearch;
  emuSearch = (async () => {
    const [drives, entries] = await Promise.all([winapi.fixedDrives().catch(() => []), uninstaller.windowsEntries().catch(() => [])]);
    const programs = [], installed = [];
    for (const e of entries) {
      if (e.icon && /\.exe$/i.test(e.icon) && emus.identify(e.icon)) programs.push(e.icon);
      if (e.location && emus.EMULATORS.some((x) => x.dirs.some((d) => d.length >= 4 && e.name.toLowerCase().includes(d)))) installed.push(e.location);
    }
    const places = emus.windowsPlaces({ drives, installed, romFolders: store.data.romFolders.map((r) => r.path), steamLibraries: steamLibraries() });
    const list = await emus.findEmulators({ places, programs });
    // a program you chose by hand stays in the list even when it is somewhere Rack doesn't look
    for (const c of [...Object.values(store.data.settings.emulators || {}), ...store.data.games.map((g) => g.emu).filter(Boolean)]) {
      const id = c && c.exe && emus.identify(c.exe);
      if (id && !list.some((x) => x.exe.toLowerCase() === c.exe.toLowerCase()) && exists(c.exe)) list.push({ id: id.id, exe: c.exe, ...(id.id === 'retroarch' ? { cores: await emus.coresOf(c.exe) } : {}) });
    }
    store.data.emulators = { at: Date.now(), list };
    emuCache.at = 0;
    store.save();
    return list;
  })().finally(() => { emuSearch = null; push(); });
  push();
  return emuSearch;
}
/** The list, searching first when there has never been a search or the last is over a week old. */
async function emulatorsNow() {
  const e = store.data.emulators;
  if (!e.at || Date.now() - e.at > 7 * 864e5) await searchEmulators();
  return emuList();
}
/** Emulators kept next to a ROM folder (D:\Emulation\roms and D:\Emulation\emulators), added to the list. */
async function emulatorsNear(dir) {
  const list = await emus.findEmulators({ places: emus.windowsPlaces({ env: {}, romFolders: [dir] }) });
  const have = store.data.emulators.list || [];
  const fresh = list.filter((x) => !have.some((y) => low(y.exe) === low(x.exe)));
  if (fresh.length) { store.data.emulators = { ...store.data.emulators, list: [...have, ...fresh] }; emuCache.at = 0; store.save(); }
}

/** Steam's library folders, where Steam's RetroArch lives. */
function steamLibraries() {
  const out = [];
  if (!steamRootPath) return out;
  out.push(steamRootPath);
  try {
    const lf = fs.readFileSync(path.join(steamRootPath, 'steamapps', 'libraryfolders.vdf'), 'utf8');
    for (const m of lf.matchAll(/"path"\s+"([^"]+)"/g)) out.push(m[1].replace(/\\\\/g, '\\'));
  } catch { /* no libraries file */ }
  return out;
}

/** What a console's games open with: { id, name, exe, core?, args, m3u } or null. */
function emulatorFor(sysId, choice = null) {
  const list = emuList();
  const mine = choice || store.data.settings.emulators[sysId] || null;
  // a program you chose that has since moved or gone: Rack picks one instead of failing
  return emus.pick(sysId, list, mine && mine.exe && exists(mine.exe) ? mine : null);
}

/** For the Settings panel and the Add ROMs screen: how each console's games open, and the other ways they could. */
function sysInfo(id, count = 0) {
  const s = systems.system(id);
  if (!s) return null;
  const list = emuList(), choice = store.data.settings.emulators[id] || null;
  const p = emulatorFor(id);
  return {
    id, short: s.short, name: s.name, games: count,
    using: p ? emus.label(p) : null, usingKey: optKey(p), chosen: !!(choice && choice.exe && exists(choice.exe)),
    options: emus.options(id, list).map((o) => ({ key: optKey(o), label: emus.label(o), exe: o.exe }))
      .concat(choice && choice.exe && !emus.identify(choice.exe) ? [{ key: optKey({ id: 'custom', exe: choice.exe }), label: path.basename(choice.exe, path.extname(choice.exe)), exe: choice.exe }] : []),
    // RetroArch is here but has no core for this console: getting a core beats getting RetroArch again
    coreHint: !p && !!emus.CORES[id] && list.some((e) => e.id === 'retroarch'),
    suggest: p ? null : emus.suggestFor(id), needs: emus.needsNote(id, p), needsWhat: s.needs || '', art: !!s.art,
  };
}
function systemsInfo() {
  const counts = {};
  for (const g of store.data.games) if (g.source === 'emulator' && g.system) counts[g.system] = (counts[g.system] || 0) + 1;
  return Object.keys(counts).sort((a, b) => sysName(a).localeCompare(sysName(b))).map((id) => sysInfo(id, counts[id])).filter(Boolean);
}

/** Where Rack keeps the playlist of a game of several discs. */
const m3uFile = (g) => path.join(app.getPath('userData'), 'm3u', `${g.id}.m3u`);

/** How to start a ROM game: { file, args: [...], cwd, emulator }. */
function romLaunch(g) {
  const rf = store.data.romFolders.find((r) => r.id === g.romFolderId);
  if (!g.emu && rf && rf.kind === 'custom') {
    if (!rf.emulator) throw new Error('This ROM folder has no emulator set. Pick one in Scan for games.');
    const p = launcher.plan(g, rf);
    return { file: p.file, args: p.args, cwd: p.cwd, emulator: { name: path.basename(rf.emulator, path.extname(rf.emulator)) } };
  }
  if (g.emu && g.emu.exe && !exists(g.emu.exe)) throw new Error(`${g.name} is set to open with ${g.emu.exe}, which isn’t there any more. Choose another emulator on its page.`);
  const p = emulatorFor(g.system, g.emu || null);
  if (!p) throw new Error(g.system ? `No emulator for ${sysName(g.system)} games yet. Choose one in Settings, under Emulators.` : 'Choose the emulator for this game on its page.');
  let rom = g.rom;
  // several discs: one playlist, so the emulator can change discs when the game asks
  if ((g.discs || []).length > 1 && p.m3u && !/\.m3u$/i.test(rom)) {
    const f = m3uFile(g);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, g.discs.join('\r\n') + '\r\n');
    rom = f;
  }
  return { ...emus.command(p, rom), emulator: p };
}

/* ---------- ROM folders: scanned, added, and watched for new games ---------- */

/** A game from a ROM scan, as the library keeps it. */
function romGame(rf, x) {
  return {
    source: 'emulator', sourceId: x.rom, name: x.name, rom: x.rom, romFolderId: rf.id,
    platform: (systems.system(x.system) || {}).short || '', system: x.system, region: x.region || '',
    discs: (x.discs || []).length > 1 ? x.discs : null,
    romFiles: x.folder ? [x.folder] : (x.files || []).length > 1 ? x.files : null,
  };
}

/** Change times of the folders where a new ROM would appear: the folder, its subfolders, and those that hold games. */
function romMarks(rf, games) {
  const dirs = new Set([rf.path, ...Object.keys(rf.marks || {})]);
  try { for (const e of fs.readdirSync(rf.path, { withFileTypes: true })) if (e.isDirectory() && !e.name.startsWith('$')) dirs.add(path.join(rf.path, e.name)); } catch { /* unreachable */ }
  for (const x of games || []) dirs.add(path.dirname(x.folder || x.rom));
  const marks = {};
  for (const d of [...dirs].slice(0, 800)) { try { marks[d] = fs.statSync(d).mtimeMs; } catch { /* gone */ } }
  return marks;
}

/** Scans a ROM folder and keeps what it found. A folder of your own emulator uses the older scan. */
async function scanRomFolder(rf, { signal, onProgress } = {}) {
  if (rf.kind === 'custom') {
    const games = await scan.scanRoms(rf);
    const r = { games, unknown: [], custom: true };
    romResults.set(rf.id, r);
    rf.count = games.length; rf.lastScan = Date.now();
    return r;
  }
  const r = await roms.scanRoms(rf.path, { assign: rf.assign, signal, onProgress });
  romResults.set(rf.id, r);
  rf.lastScan = Date.now();
  rf.counts = roms.countBySystem(r.games);
  rf.count = r.games.length;
  rf.unknown = r.unknown.length;
  rf.marks = romMarks(rf, r.games);
  return r;
}

/**
 * Adds a scan's games, leaving out the consoles you unticked. explicit: you asked for this folder
 * now, so games you removed from it before come back. Returns the names of the games added.
 */
async function addRomGames(rf, r, { explicit = false } = {}) {
  const names = [];
  const skip = new Set(rf.skip || []);
  for (const x of r.games) {
    if (r.custom) { const ng = await addFound(x, { explicit }); if (ng) names.push(ng.name); continue; }
    if (skip.has(x.system)) continue;
    const g = romGame(rf, x);
    const have = store.data.games.find((y) => Store.keyOf(y) === Store.keyOf(g));
    if (have) {
      // a game already here: the scan knows its console, its other discs and files now
      if (!have.system) { have.system = g.system; have.platform = g.platform; }
      if (g.discs) have.discs = g.discs;
      if (g.romFiles) have.romFiles = g.romFiles;
      if (!have.region) have.region = g.region;
      if (explicit && store.isIgnored(have)) store.unignore(have);
      continue;
    }
    const ng = await addFound(g, { explicit });
    if (ng) names.push(ng.name);
  }
  return names;
}

/** Looks in a ROM folder for new games and adds them. Unless forced, only when its folders changed. */
async function romCheck(rf, { force = false } = {}) {
  if (!exists(rf.path)) return [];
  if (!force && rf.kind !== 'custom' && !marksChanged(rf.marks, romMarks(rf, (romResults.get(rf.id) || {}).games)) && Date.now() - (rf.lastScan || 0) < 864e5) return [];
  if (!force && rf.kind === 'custom' && Date.now() - (rf.lastScan || 0) < 6 * 3600e3) return [];
  const r = await scanRomFolder(rf);
  return addRomGames(rf, r);
}
async function romWatchedCheck(id) {
  const rf = store.data.romFolders.find((x) => x.id === id);
  if (!rf || !rf.watch || finding || !exists(rf.path)) return;
  finding = true;
  try {
    const names = await romCheck(rf, { force: true });
    if (names.length) { checkMissing(); toast(addedText(names)); }
    changed();
  } catch (e) { console.error('ROM folder', e); } finally { finding = false; }
}
const ROM_LISTS = new Set(['cue', 'gdi', 'm3u', 'ccd', 'mds']);
/** A change in a ROM folder that could be a new game: a game file, a list of discs, or a folder. */
function romRelevant(file) {
  const base = path.basename(String(file));
  const ext = /\.([a-z0-9]{1,4})$/i.exec(base);
  return !ext || systems.ROM_EXTS.has(ext[1].toLowerCase()) || ROM_LISTS.has(ext[1].toLowerCase());
}

/* ---------- playing ---------- */

async function playGame(id, actionId) {
  const g = store.game(id);
  if (!g) throw new Error('Game not found');
  if (uninstalling.has(id)) throw new Error(`${g.name} is being uninstalled`);
  const action = actionId ? (g.actions || []).find((a) => a.id === actionId) : null;
  let p, emuExe = null;
  if (!action && g.source === 'emulator') { const r = romLaunch(g); p = { kind: 'exe', file: r.file, args: r.args, cwd: r.cwd, admin: false }; emuExe = r.file; }
  else p = launcher.plan(g, null, action);
  await launcher.start(p, (u) => shell.openExternal(u));
  if (g.notInstalled) { toast(`Steam will install ${g.name}`); return; }
  g.lastPlayed = Date.now();
  tracker.watch(g, action ? action.exe : emuExe);
  changed();
}

function onSessionStart(id, { external }) {
  const g = store.game(id);
  if (!g) return;
  g.lastPlayed = Date.now();
  if (!external) {
    let mode = store.data.settings.whilePlaying;
    if (mode === 'close' && !tray) mode = 'minimize'; // without a tray icon there would be no way back in
    if (mode === 'close' && win && !win.isDestroyed()) { closedForPlay = true; win.close(); }
    else if (mode === 'minimize' && win && !win.isDestroyed()) win.minimize();
  }
  changed();
}

function onSessionEnd(id, s) {
  const g = store.game(id);
  if (g) {
    g.playtime = (g.playtime || 0) + s.minutes;
    g.lastPlayed = Date.now();
    g.sessions = [...(g.sessions || []), { start: s.start, minutes: s.minutes, outside: !!s.external }].slice(-300);
    if (store.data.settings.backupAfterPlay && ludusavi.exe() && g.source !== 'emulator') backupSaves(id, { quiet: true });
  }
  changed();
  if (closedForPlay && !tracker.running().length) {
    closedForPlay = false;
    showWindow();
    if (g && s.minutes >= 1) setTimeout(() => toast(`You played ${g.name} for ${s.minutes < 60 ? `${s.minutes} min` : `${Math.floor(s.minutes / 60)} h ${s.minutes % 60} min`}`), 1500);
  }
}

/* ---------- save backups ---------- */

async function backupSaves(id, { quiet = false } = {}) {
  const g = store.game(id);
  if (!g || ludusaviBusy.has(id)) return null;
  ludusaviBusy.add(id); push();
  try {
    const r = await ludusavi.backup(g, saveDir());
    g.lastSaveBackup = Date.now();
    if (!quiet) toast(`Backed up ${r.files} save ${r.files === 1 ? 'file' : 'files'} for ${g.name}`);
    else toast(`Saves backed up for ${g.name}`);
    return r;
  } catch (e) {
    if (!quiet) throw e;
    return null;
  } finally { ludusaviBusy.delete(id); changed(); }
}

/* ---------- uninstall: watch until the game's files are gone ---------- */

function watchUninstall(id, { minutes = 45 } = {}) {
  const g = store.game(id);
  if (!g) return;
  const target = g.source === 'emulator' ? g.rom : g.uri ? g.installDir : g.exe || g.installDir;
  const since = Date.now();
  clearInterval((uninstalling.get(id) || {}).timer);
  const timer = setInterval(() => {
    const gone = !target || !exists(target) || (g.exe && !g.uri && !exists(g.exe));
    if (gone) {
      clearInterval(timer); uninstalling.delete(id);
      removeGame(id);
      toast(`${g.name} was uninstalled and removed from Rack`);
    } else if (Date.now() - since > minutes * 60000) {
      clearInterval(timer); uninstalling.delete(id); push();
    }
  }, 4000);
  uninstalling.set(id, { timer, since });
  push();
}

/* ---------- shortcuts, taskbar list, tray ---------- */

const rackExe = () => process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
const launchArgs = (id) => (app.isPackaged ? '' : `"${app.getAppPath()}" `) + `--launch=${id}`;

async function iconFor(g) {
  if (g.exe && exists(g.exe)) return g.exe;
  if (g.iconExe && exists(g.iconExe)) return g.iconExe;
  if (g.source === 'emulator') { try { return romLaunch(g).file; } catch { return rackExe(); } }
  if (g.installDir && exists(g.installDir)) {
    try {
      const r = await detect.scan(g.installDir, { maxDepth: 4 });
      const best = r.candidates.find((c) => c.status === 'likely' || c.status === 'unsure');
      if (best && best.exe) { g.iconExe = best.exe; store.save(); return best.exe; }
    } catch { /* no icon */ }
  }
  return rackExe();
}

async function createShortcut(id) {
  const g = store.game(id);
  if (!g) throw new Error('Game not found');
  if (process.platform !== 'win32') throw new Error('Desktop shortcuts need Windows');
  const safe = g.name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '').replace(/\.+$/, '').trim() || 'Game';
  const desk = app.getPath('desktop');
  let file = path.join(desk, `${safe}.lnk`);
  if (exists(file)) file = path.join(desk, `${safe} (Rack).lnk`);
  const ok = shell.writeShortcutLink(file, 'create', { target: rackExe(), args: launchArgs(g.id), description: `Play ${g.name} with Rack`, icon: await iconFor(g), iconIndex: 0 });
  if (!ok) throw new Error('Windows could not make the shortcut');
  return file;
}

function updateJumpList() {
  if (process.platform !== 'win32' || !store) return;
  const recent = store.data.games.filter((g) => g.lastPlayed && !g.hidden && !g.notInstalled && !g.missing)
    .sort((a, b) => b.lastPlayed - a.lastPlayed).slice(0, 8);
  const items = recent.map((g) => ({
    type: 'task', title: g.name, program: rackExe(), args: launchArgs(g.id), description: `Play ${g.name}`,
    iconPath: (g.exe && exists(g.exe) && g.exe) || (g.iconExe && exists(g.iconExe) && g.iconExe) || rackExe(), iconIndex: 0,
  }));
  const tasks = [{ type: 'task', title: 'Scan for games', program: rackExe(), args: (app.isPackaged ? '' : `"${app.getAppPath()}" `) + '--open=scan', description: 'Open Rack’s scan screen', iconPath: rackExe(), iconIndex: 0 }];
  try { app.setJumpList([...(items.length ? [{ type: 'custom', name: 'Recently played', items }] : []), { type: 'tasks', items: tasks }]); } catch { /* not supported */ }
}

const fmtMin = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`);
function refreshTray() {
  if (!tray || tray.isDestroyed()) return;
  const running = tracker ? tracker.running() : [];
  const recent = store.data.games.filter((g) => g.lastPlayed && !g.hidden && !g.notInstalled && !g.missing && !running.includes(g.id))
    .sort((a, b) => b.lastPlayed - a.lastPlayed).slice(0, 6);
  const tmpl = [];
  for (const id of running) {
    const g = store.game(id);
    if (!g) continue;
    tmpl.push({ label: `Playing ${g.name} · ${fmtMin(Math.round((Date.now() - tracker.startedAt(id)) / 60000))}`, enabled: false });
    tmpl.push({ label: `Stop timing ${g.name}`, click: () => tracker.stop(id) });
  }
  if (running.length) tmpl.push({ type: 'separator' });
  if (recent.length) {
    tmpl.push({ label: 'Play', enabled: false });
    for (const g of recent) tmpl.push({ label: g.name.length > 40 ? g.name.slice(0, 39) + '…' : g.name, click: () => playGame(g.id).catch((e) => notify(e.message)) });
    tmpl.push({ type: 'separator' });
  }
  tmpl.push({ label: 'Open Rack', click: () => showWindow(null, { asked: true }) });
  tmpl.push({ label: 'Scan for games', click: () => showWindow('scan', { asked: true }) });
  tmpl.push({ type: 'separator' });
  tmpl.push({ label: 'Quit Rack', click: () => { quitting = true; app.quit(); } });
  tray.setContextMenu(Menu.buildFromTemplate(tmpl));
  const names = running.map((id) => (store.game(id) || {}).name).filter(Boolean);
  tray.setToolTip(names.length ? `Rack · Playing ${names.join(', ')}` : 'Rack');
}

function ensureTray() {
  const want = store.data.settings.keepInTray;
  if (!want && tray) { tray.destroy(); tray = null; return; }
  if (want && !tray) {
    tray = new Tray(nativeImage.createFromPath(iconPath()));
    tray.on('click', () => showWindow(null, { asked: true }));
    tray.on('double-click', () => showWindow(null, { asked: true }));
    refreshTray();
  }
}

/* ---------- theme and window ---------- */

const HEX = /^#[0-9a-f]{6}$/i;
function overlay() {
  const s = store.data.settings, dark = nativeTheme.shouldUseDarkColors, c = s.chrome;
  // the interface reports its title bar colours (themes); before it has, use the shade's
  if (c && HEX.test(c.color) && HEX.test(c.symbolColor)) return { color: c.color, symbolColor: c.symbolColor, height: 36 };
  const [color, symbolColor] = dark ? SHADES.dark[s.darkShade] || SHADES.dark.graphite : SHADES.light[s.lightShade] || SHADES.light.cool;
  return { color, symbolColor, height: 36 };
}
function applyTheme() {
  const s = store.data.settings;
  // a dark-only theme keeps Windows' own parts (menus, scroll bars, dialogs) dark too
  const want = s.chrome && s.chrome.forceDark ? 'dark' : s.theme || 'system';
  if (nativeTheme.themeSource !== want) nativeTheme.themeSource = want;
  if (win && !win.isDestroyed() && process.platform === 'win32') { try { win.setTitleBarOverlay(overlay()); } catch { /* older Windows */ } }
}

// now: show the window at once, in the theme's colour, and let the page fill it in. Used when you
// ask for Rack while it is already running, because Windows only lets it come to the front then.
function createWindow({ view = null, now = false } = {}) {
  const b = store.data.settings.bounds || {};
  pendingView = view;
  win = new BrowserWindow({
    width: b.width || 1440, height: b.height || 920, ...placeOnScreen(b, screen.getAllDisplays()), minWidth: 1080, minHeight: 680,
    title: 'Rack', show: now, icon: iconPath(),
    backgroundColor: overlay().color,
    titleBarStyle: 'hidden', titleBarOverlay: overlay(),
    webPreferences: { preload: path.join(__dirname, '..', 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
  });
  if (b.maximized) win.maximize();
  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  if (!now) win.once('ready-to-show', () => win.show());
  win.webContents.on('did-finish-load', () => { if (pendingView && win) { win.webContents.send('go', pendingView); pendingView = null; } });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  // text boxes get the usual Cut, Copy, Paste menu; games and collections bring their own
  win.webContents.on('context-menu', (_e, p) => {
    if (p.isEditable) Menu.buildFromTemplate([{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { type: 'separator' }, { role: 'selectAll' }]).popup({ window: win });
    else if (p.selectionText && p.selectionText.trim()) Menu.buildFromTemplate([{ role: 'copy' }]).popup({ window: win });
  });
  win.on('close', () => {
    if (!win || win.isDestroyed()) return;
    store.data.settings.bounds = { ...(win.isMaximized() ? b : win.getNormalBounds()), maximized: win.isMaximized() };
    store.save();
    if (!quitting && store.data.settings.keepInTray && !store.data.settings.trayHintShown && !closedForPlay) {
      store.data.settings.trayHintShown = true;
      notify('Rack is still running in the tray, so it can time your games. Right-click its icon to quit.');
    }
  });
  win.on('closed', () => {
    win = null;
    // a hidden quick-launch box would count as an open window and keep Rack running with no way in
    if (!store.data.settings.keepInTray && quick && !quick.isDestroyed()) quick.destroy();
  });
}

/* RACK_NO_FRONT=1 turns the bring-to-front help off, the way Rack 1.2.0 behaved (for testing). */
const FRONT = process.env.RACK_NO_FRONT !== '1';

// Puts the window in front of other programs. Windows refuses that to a program you didn't just
// start and flashes its taskbar button instead; the helper gets past that, and failing the helper,
// the window is at least raised above the others.
function toFront(w = win) {
  if (!w || w.isDestroyed()) return;
  if (w.isMinimized()) w.restore();
  w.show(); w.focus();
  if (!FRONT || process.platform !== 'win32') return;
  if (winapi.toFront(w.getNativeWindowHandle())) return;
  const top = w.isAlwaysOnTop();
  w.setAlwaysOnTop(true); w.moveTop(); w.setAlwaysOnTop(top);
}

// asked: you asked for the window (the Rack shortcut, the tray icon), as opposed to Rack coming
// back by itself after a game
function showWindow(view, { asked = false } = {}) {
  const front = asked && FRONT;
  if (win && !win.isDestroyed()) {
    if (front) toFront();
    else { if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
    if (view) win.webContents.send('go', view);
    return;
  }
  createWindow({ view, now: front });
  if (front) toFront();
}

/* ---------- quick launch: a small box on a keyboard shortcut, from anywhere in Windows ---------- */

const QUICK_KEYS = ['Ctrl+Alt+Space', 'Ctrl+Shift+Space', 'Alt+Space', 'Ctrl+Alt+R'];
const QUICK_W = 640;
let quick = null, quickIdle = null, quickKey = '', quickKeyOk = true, quickShownAt = 0;

/** Registers the shortcut from Settings. quickKeyOk is false when Windows refuses it (another program has it). */
function registerQuickKey() {
  const want = QUICK_KEYS.includes(store.data.settings.quickKey) ? store.data.settings.quickKey : '';
  if (quickKey) { try { globalShortcut.unregister(quickKey); } catch { /* not registered */ } }
  quickKey = ''; quickKeyOk = true;
  if (!want) return;
  try { quickKeyOk = globalShortcut.register(want, toggleQuick); } catch { quickKeyOk = false; }
  if (quickKeyOk) quickKey = want;
}
const quickUp = () => !!quick && !quick.isDestroyed() && quick.isVisible();
function toggleQuick() { if (quickUp()) hideQuick(); else showQuick(); }

function showQuick() {
  clearTimeout(quickIdle);
  // on the screen the pointer is on, a little above the middle
  const a = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  const at = { x: Math.round(a.x + (a.width - QUICK_W) / 2), y: Math.round(a.y + Math.max(24, a.height * 0.22)) };
  quickShownAt = Date.now();
  if (quick && !quick.isDestroyed()) {
    quick.setPosition(at.x, at.y);
    quick.webContents.send('quick:show');
    toFront(quick);
    return;
  }
  const look = (store.data.settings.chrome || {}).look || {};
  quick = new BrowserWindow({
    ...at, width: QUICK_W, height: 96, useContentSize: true, show: false, frame: false, resizable: false, minimizable: false, maximizable: false,
    fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, title: 'Rack quick launch', icon: iconPath(),
    backgroundColor: HEX.test(look.raise || '') ? look.raise : '#2a303c',
    webPreferences: { preload: path.join(__dirname, '..', 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
  });
  quick.setAlwaysOnTop(true, 'pop-up-menu');
  quick.loadFile(path.join(__dirname, '..', 'renderer', 'quick.html'));
  quick.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  quick.webContents.on('will-navigate', (e) => e.preventDefault());
  quick.once('ready-to-show', () => { quickShownAt = Date.now(); toFront(quick); });
  // clicking anywhere else puts it away; the first moment is skipped, while Windows is still handing over the keyboard
  quick.on('blur', () => { if (Date.now() - quickShownAt > 300) hideQuick(); });
  quick.on('closed', () => { quick = null; });
}
/** Hides the box, and closes it for good after a few minutes unused, so it holds no memory in the meantime. */
function hideQuick() {
  if (quickUp()) quick.hide();
  clearTimeout(quickIdle);
  quickIdle = setTimeout(() => { if (quick && !quick.isDestroyed() && !quick.isVisible()) quick.destroy(); }, 3 * 60000);
}
const quickGames = () => {
  const running = tracker ? tracker.running() : [];
  return store.data.games.filter((g) => !g.hidden && !g.notInstalled && !g.missing)
    .map((g) => ({ id: g.id, name: g.name, cover: g.cover, source: g.source, platform: g.platform, total: totalMinutes(g), lastPlayed: g.lastPlayed || 0, running: running.includes(g.id) }));
};

/* ---------- right-click menus ---------- */

function sendMenu(action, extra = {}) { if (win && !win.isDestroyed()) win.webContents.send('menu', { action, ...extra }); }

function gameMenu(ids) {
  const games = ids.map((id) => store.game(id)).filter(Boolean);
  if (!games.length || !win) return;
  const one = games.length === 1 ? games[0] : null;
  const t = [];
  const safe = (fn) => () => Promise.resolve().then(fn).catch((e) => toast(e.message, 'warn'));
  if (one) {
    if (tracker.running().includes(one.id)) t.push({ label: 'Stop timing', click: () => tracker.stop(one.id) });
    else if (one.notInstalled) t.push({ label: 'Install with Steam', click: safe(() => playGame(one.id)) });
    else t.push({ label: 'Play', enabled: !one.missing, click: safe(() => playGame(one.id)) });
    if ((one.actions || []).length && !one.notInstalled) t.push({ label: 'Start with', submenu: one.actions.map((a) => ({ label: a.name, click: safe(() => playGame(one.id, a.id)) })) });
    t.push({ label: 'Details', click: () => sendMenu('open', { ids }) });
    t.push({ type: 'separator' });
  } else t.push({ label: `${games.length} games selected`, enabled: false }, { type: 'separator' });
  const allFav = games.every((g) => g.favourite);
  t.push({ label: 'Favourite', type: 'checkbox', checked: allFav, click: () => bulk(ids, { favourite: !allFav }) });
  t.push({ label: 'Status', submenu: STATUSES.map(([v, l]) => ({ label: l, type: 'radio', checked: games.every((g) => (g.status || '') === v), click: () => bulk(ids, { status: v }) })) });
  const cols = store.data.collections.map((c) => {
    const all = games.every((g) => g.collections.includes(c.id));
    return { label: c.name, type: 'checkbox', checked: all, click: () => bulk(ids, all ? { removeCollection: c.id } : { addCollection: c.id }) };
  });
  const pins = Array.isArray(store.data.settings.rackPins) ? store.data.settings.rackPins : [];
  const canPin = games.every((g) => !g.hidden && !g.notInstalled);
  t.push({ label: 'Always on the rack', type: 'checkbox', enabled: canPin, checked: canPin && games.every((g) => pins.includes(g.id)), click: () => sendMenu('rackPin', { ids }) });
  t.push({ label: 'Add to collection', submenu: [...cols, ...(cols.length ? [{ type: 'separator' }] : []), { label: 'New collection…', click: () => sendMenu('newCollection', { ids }) }] });
  if (one) {
    const featured = store.data.settings.featuredId === one.id;
    t.push({ label: featured ? 'Stop featuring on Home' : 'Feature on Home', click: () => { store.data.settings.featuredId = featured ? null : one.id; changed(); } });
    t.push({ type: 'separator' });
    const dir = one.source === 'emulator' ? path.dirname(one.rom) : one.installDir || (one.exe && path.dirname(one.exe));
    t.push({ label: 'Open game folder', enabled: exists(dir), click: () => shell.openPath(dir) });
    t.push({ label: 'Create desktop shortcut', enabled: !one.notInstalled && process.platform === 'win32', click: safe(async () => { await createShortcut(one.id); toast(`Shortcut for ${one.name} is on your desktop`); }) });
    t.push({ label: 'Find a cover on Google…', click: () => openPicker(one.id) });
    if (ludusavi.exe() && one.source !== 'emulator') t.push({ label: 'Back up saves now', click: safe(() => backupSaves(one.id)) });
  }
  t.push({ type: 'separator' });
  const allHidden = games.every((g) => g.hidden);
  t.push({ label: allHidden ? 'Show again' : 'Hide', click: () => bulk(ids, { hidden: !allHidden }) });
  if (one && !one.notInstalled) t.push({ label: 'Uninstall…', enabled: !one.missing, click: () => sendMenu('uninstall', { ids }) });
  // the Home desktop: put games on it or take them off
  if (store.data.settings.homeLayout === 'desktop') {
    const desk = Array.isArray(store.data.settings.desktop) ? store.data.settings.desktop : [];
    const all = games.every((g) => desk.some((x) => x && x.id === g.id));
    t.push({ label: all ? 'Remove from Home' : 'Put on Home', click: () => sendMenu(all ? 'deskRemove' : 'deskAdd', { ids }) });
  }
  t.push({ label: one ? 'Remove from library…' : `Remove ${games.length} games from library…`, click: () => sendMenu('remove', { ids }) });
  Menu.buildFromTemplate(t).popup({ window: win });
}

/* ---------- the cover picker ---------- */

function openPicker(id) {
  const g = store.game(id);
  if (!g) throw new Error('Game not found');
  if (pickerOpen && !pickerOpen.isDestroyed()) { pickerOpen.focus(); return; }
  if (!win) showWindow();
  // a ROM's cover is its console's box, which is often wider than tall
  const sy = g.source === 'emulator' && systems.system(g.system);
  const w = picker.open({
    parent: win, game: g, ...(sy ? { query: `${g.name} ${sy.name} box art`, tall: false } : {}),
    onPick: async (url, ses) => {
      try {
        const file = await covers.download(url, id, (u, o) => ses.fetch(u, o));
        const cur = store.game(id);
        if (!cur) return 'The game is no longer in your library';
        setCover(cur, file); changed();
        toast(`New cover for ${cur.name}`);
        return true;
      } catch (e) { return e.message; }
    },
  });
  pickerOpen = w.win;
  w.win.on('closed', () => { pickerOpen = null; });
}

/* ---------- starting with Windows ---------- */

const loginArgs = () => (app.isPackaged ? ['--hidden'] : [app.getAppPath(), '--hidden']);
/** Whether this copy starts with Windows unless you say otherwise: an installed copy, not the portable one or a developer's. */
const loginItemDefault = () => process.platform === 'win32' && app.isPackaged && !PORTABLE;
function setLoginItem(on) {
  if (process.platform !== 'win32') return;
  // the entry's name is Rack's app id, which the uninstaller removes; enabled turns it back on if
  // it was switched off in Task Manager
  try { app.setLoginItemSettings({ openAtLogin: !!on, ...(on ? { enabled: true } : {}), name: APP_ID, path: rackExe(), args: loginArgs() }); } catch (e) { console.error('start with Windows', e); }
}
/** Settings shows what Windows will really do: turned off in Task Manager is off. A moved copy gets its entry back. */
function syncLoginItem() {
  const s = store.data.settings;
  if (process.platform !== 'win32' || !s.startWithWindows) return;
  try {
    const st = app.getLoginItemSettings({ path: rackExe(), args: loginArgs() });
    if (!st.openAtLogin) setLoginItem(true);
    else if (st.executableWillLaunchAtLogin === false) { s.startWithWindows = false; store.save(); }
  } catch { /* leave it */ }
}

/* ---------- adding a folder's games straight away ---------- */

let addingFolder = null; // { id, signal }
const low = (p) => path.normalize(String(p || '')).toLowerCase().replace(/[\\/]+$/, '');
/**
 * Asks for a folder, scans it, and adds the games Rack is sure of. Games it isn't sure of wait in
 * "New games found". The folder joins your scan folders, so new games there are found later too.
 */
async function addFolderGames() {
  if (addingFolder) throw new Error('Rack is already adding the games of a folder');
  const dir = await pick('folder', { title: 'Choose a folder of games to add' });
  if (!dir) return { ok: false };
  let f = store.data.folders.find((x) => low(x.path) === low(dir));
  if (!f) { f = { id: store.uid(), path: dir }; store.data.folders.push(f); }
  const signal = { stopped: false };
  addingFolder = { id: f.id, signal };
  const send = (p) => { if (win && !win.isDestroyed()) win.webContents.send('addfolder:progress', { id: f.id, path: dir, ...p }); };
  send({ phase: 'start' });
  try {
    const [steamRootNow, epic] = await Promise.all([scan.steamRoot().catch(() => null), scan.scanEpic().catch(() => ({ games: [] }))]);
    const epicByDir = new Map(epic.games.map((g) => [g.installDir.toLowerCase(), { id: g.sourceId, uri: g.uri, name: g.name }]));
    const res = await detect.scan(dir, { signal, steamInstalled: !!steamRootNow, epicByDir, notGames: scan.steamNotGame, onProgress: (p) => send({ phase: 'scan', ...p }) });
    for (const c of res.candidates) c.id = `${f.id}:${c.id}`;
    folderResults.set(f.id, res.candidates);
    f.lastScan = Date.now();
    f.marks = folderMarks(f.path, res.candidates);
    f.lastCounts = { likely: res.candidates.filter((c) => c.status === 'likely').length, unsure: res.candidates.filter((c) => c.status === 'unsure').length };
    const names = [];
    let unsure = 0, have = 0;
    for (const c of res.candidates) {
      if (c.status !== 'likely' && c.status !== 'unsure') continue;
      const key = folderKey(c);
      const inLib = store.data.games.some((g) => Store.keyOf(g) === key || (g.exe && c.exe && g.exe.toLowerCase() === c.exe.toLowerCase()) || (g.installDir && c.installDir && g.installDir.toLowerCase() === c.installDir.toLowerCase()));
      if (inLib) { have++; continue; }
      if (c.status === 'likely') {
        const ng = await addFound({ source: c.source, sourceId: c.sourceId, uri: c.uri, name: c.name, exe: c.exe, args: c.args, cwd: c.cwd, installDir: c.installDir, steamAppId: c.steamAppId, otherExes: (c.exes || []).map((e) => e.path).filter((p) => p !== c.exe) }, { explicit: true });
        if (ng) names.push(ng.name);
        store.data.found = store.data.found.filter((x) => x.key !== key);
      } else if (!store.data.ignored.includes(key) && !store.data.found.some((x) => x.key === key)) {
        store.data.found.push({ ...c, key, from: dir, foundAt: Date.now() });
        unsure++;
      }
    }
    // no PC games, but ROMs: the Add ROMs screen is the place for those
    let romCount = 0;
    if (!names.length && !unsure && !have && !isDrive(dir)) {
      send({ phase: 'roms' });
      try { romCount = (await roms.scanRoms(dir, { signal })).games.length; } catch { /* not readable */ }
    }
    store.data.settings.setupDone = true;
    checkMissing();
    changed();
    return { ok: true, path: dir, added: names.length, names: names.slice(0, 4), unsure, have, roms: romCount, stopped: !!res.stopped };
  } finally {
    addingFolder = null;
    send({ phase: 'done' });
  }
}

/* ---------- a ROM game's file, found again ---------- */

async function locateRom(g) {
  const s = systems.system(g.system);
  const exts = s ? [...new Set([...s.exts, ...s.shared, 'cue', 'm3u', 'gdi', 'chd', 'zip', '7z'])] : null;
  const file = await pick('file', { title: `Where is ${g.name}?`, filters: [...(exts ? [{ name: `${s.short} games`, extensions: exts }] : []), { name: 'All files', extensions: ['*'] }] });
  if (!file) return { ok: false };
  if (store.data.games.some((x) => x.id !== g.id && x.source === 'emulator' && low(x.rom) === low(file))) throw new Error('That file is another game in your library');
  // the same game in a new place: its other discs and files moved with it
  const oldDir = path.dirname(g.rom || ''), newDir = path.dirname(file);
  const sameName = path.basename(file).toLowerCase() === path.basename(g.rom || '').toLowerCase();
  const move = (p) => { const rel = path.relative(oldDir, p); return rel && !rel.startsWith('..') && !path.isAbsolute(rel) ? path.join(newDir, rel) : p; };
  g.discs = sameName && g.discs ? g.discs.map(move) : null;
  g.romFiles = sameName && g.romFiles ? g.romFiles.map(move) : null;
  g.rom = file; g.sourceId = file;
  try { fs.unlinkSync(m3uFile(g)); } catch { /* none */ }
  checkMissing(); changed();
  return { ok: true };
}

/* ---------- choosing an emulator ---------- */

/** Adds a program you picked by hand to the emulators Rack knows, when it is one Rack knows how to start. */
async function rememberEmulator(file) {
  const e = emus.identify(file);
  if (!e) return;
  const list = store.data.emulators.list || [];
  if (list.some((x) => low(x.exe) === low(file))) return;
  list.push({ id: e.id, exe: file, ...(e.id === 'retroarch' ? { cores: await emus.coresOf(file) } : {}) });
  store.data.emulators = { ...store.data.emulators, list };
  emuCache.at = 0;
}
/**
 * A choice from the Settings menus or a game's page, checked against what main itself offers:
 * '' for Rack's own pick, 'pick' to choose a program, or one of the options' keys.
 * Resolves to { id, exe, core? } or null; undefined when you cancelled.
 */
async function emuChoice(value, sysId) {
  if (!value) return null;
  if (value === 'pick') {
    const file = await pick('exe', { title: sysId ? `Choose the emulator for ${sysName(sysId)} games` : 'Choose the emulator for this game' });
    if (!file) return undefined;
    const e = emus.identify(file);
    await rememberEmulator(file);
    if (e && e.id === 'retroarch') {
      const cores = await emus.coresOf(file);
      const core = (emus.CORES[sysId] || []).find((c) => cores.includes(c));
      if (!core) throw new Error(`That RetroArch has no core for ${sysName(sysId)} games yet. In RetroArch, open Online Updater, then Core Downloader, and get one.`);
      return { id: 'retroarch', exe: file, core };
    }
    if (e) return { id: e.id, exe: file };
    return { id: 'custom', exe: file, args: '"{rom}"' };
  }
  const info = sysId ? sysInfo(sysId) : null;
  const opt = info && info.options.find((o) => o.key === value);
  if (!opt) throw new Error('That emulator isn’t there any more. Look for emulators again in Settings.');
  const [id, exe, core] = value.split('|');
  return id === 'custom' ? { ...(store.data.settings.emulators[sysId] || {}), id, exe } : { id, exe, ...(core ? { core } : {}) };
}

/* ---------- IPC ---------- */

const handle = (ch, fn) => ipcMain.handle(ch, async (_e, ...a) => {
  try { return await fn(...a); } catch (e) { return { error: e.message || String(e) }; }
});

const EDITABLE = ['name', 'exe', 'args', 'cwd', 'admin', 'description', 'favourite', 'collections', 'status', 'hidden'];

async function pick(kind, opts = {}) {
  // the end-to-end test of the unpackaged app answers file dialogs from a file: a path, or empty for Cancel
  if (!app.isPackaged && process.env.RACK_TEST_PICK) { try { return fs.readFileSync(process.env.RACK_TEST_PICK, 'utf8').trim() || null; } catch { return null; } }
  const o = {
    folder: { properties: ['openDirectory'] },
    exe: { properties: ['openFile'], filters: [{ name: 'Programs', extensions: ['exe', 'bat', 'cmd', 'lnk', 'url'] }, { name: 'All files', extensions: ['*'] }] },
    image: { properties: ['openFile'], filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp'] }] },
    backup: { properties: ['openFile'], filters: [{ name: 'Rack library backup', extensions: ['rackbackup'] }] },
    file: { properties: ['openFile'] },
  }[kind];
  const r = await dialog.showOpenDialog(win, { ...o, ...opts });
  return r.canceled || !r.filePaths.length ? null : r.filePaths[0];
}

function registerIpc() {
  handle('state:get', () => snapshot());

  handle('game:update', (id, patch) => {
    const g = store.game(id);
    if (!g) throw new Error('Game not found');
    for (const k of EDITABLE) if (k in patch) g[k] = patch[k];
    if ('description' in patch) g.descriptionFrom = 'you';
    if ('exe' in patch && patch.exe && !g.uri) g.installDir = path.dirname(patch.exe);
    if (Array.isArray(patch.actions)) {
      g.actions = patch.actions.filter((a) => a && a.name && a.exe).slice(0, 12)
        .map((a) => ({ id: a.id || store.uid(), name: String(a.name).slice(0, 40), exe: String(a.exe), args: String(a.args || ''), cwd: String(a.cwd || ''), admin: !!a.admin }));
    }
    checkMissing();
    changed();
    return { ok: true };
  });
  handle('game:bulk', (ids, patch) => { bulk(ids || [], patch || {}); return { ok: true }; });
  handle('game:menu', (ids) => { gameMenu(ids || []); return { ok: true }; });
  handle('game:remove', (id) => { removeGame(id); return { ok: true }; });
  handle('game:feature', (id) => { store.data.settings.featuredId = id || null; changed(); return { ok: true }; });
  handle('game:play', async (id, actionId) => { await playGame(id, actionId); return { ok: true }; });
  handle('game:stopTiming', (id) => { tracker.stop(id); return { ok: true }; });
  handle('game:openFolder', (id) => {
    const g = store.game(id);
    const dir = g && (g.source === 'emulator' ? path.dirname(g.rom) : g.installDir || (g.exe && path.dirname(g.exe)));
    if (!exists(dir)) throw new Error('The game folder was not found');
    return shell.openPath(dir);
  });
  handle('game:shortcut', async (id) => ({ ok: true, file: await createShortcut(id) }));

  const uninstallCtx = (g) => ({
    otherGames: store.data.games.filter((x) => x.id !== g.id),
    scanFolders: store.data.folders.map((f) => f.path).concat(store.data.romFolders.map((r) => r.path)),
  });
  handle('game:uninstallPlan', async (id) => {
    const g = store.game(id);
    if (!g) throw new Error('Game not found');
    const p = await uninstaller.plan(g, uninstallCtx(g));
    return { method: p.method, title: p.title, detail: p.detail, warning: p.warning || null };
  });
  handle('game:uninstall', async (id) => {
    const g = store.game(id);
    if (!g) throw new Error('Game not found');
    if (tracker.running().includes(id)) throw new Error(`Close ${g.name} first`);
    const p = await uninstaller.plan(g, uninstallCtx(g)); // worked out again here, never taken from the page
    if (p.method === 'steam') { await shell.openExternal(p.uri); watchUninstall(id); }
    else if (p.method === 'epic') {
      const exe = await uninstaller.epicLauncher();
      if (exe) await winapi.open(exe); else await shell.openExternal('com.epicgames.launcher://store');
      watchUninstall(id);
    } else if (p.method === 'entry' || p.method === 'own') {
      const ok = await winapi.open(p.file, p.args, path.dirname(p.file));
      if (!ok && winapi.available()) throw new Error('The uninstaller did not start. Permission may have been refused.');
      watchUninstall(id);
    } else if (p.method === 'trash') {
      await shell.trashItem(p.dir);
      removeGame(id);
      return { ok: true, done: true, text: `${g.name} was moved to the Recycle Bin and removed from Rack` };
    } else if (p.method === 'rom') {
      for (const f of p.files || [g.rom]) if (exists(f)) await shell.trashItem(f);
      removeGame(id);
      return { ok: true, done: true, text: `${g.name} was moved to the Recycle Bin and removed from Rack` };
    } else throw new Error(p.detail);
    return { ok: true, done: false, text: p.method === 'epic' ? 'Uninstall it from your Library in the Epic Games Launcher' : `Finish uninstalling ${g.name} in the window that opened` };
  });
  handle('game:uninstallCancel', (id) => { clearInterval((uninstalling.get(id) || {}).timer); uninstalling.delete(id); push(); return { ok: true }; });

  handle('game:addManual', async () => {
    const file = await pick('exe');
    if (!file) return { ok: false };
    const game = await addFound({ source: 'manual', name: detect.cleanName(path.basename(file)), exe: file, installDir: path.dirname(file) }, { explicit: true });
    changed();
    const g = game || store.data.games.find((x) => (x.exe || '').toLowerCase() === file.toLowerCase());
    return { ok: true, id: g && g.id };
  });
  handle('game:locate', async (id) => {
    const g = store.game(id);
    if (g && g.source === 'emulator') return locateRom(g);
    const file = g && await pick('exe');
    if (!file) return { ok: false };
    g.exe = file; g.installDir = path.dirname(file); g.cwd = '';
    checkMissing(); changed();
    return { ok: true };
  });

  handle('game:coverMatches', (id) => covers.matches(store.game(id), store.data.settings.sgdbKey));
  handle('game:setCoverUrl', async (id, url) => {
    const g = store.game(id);
    if (!/^https:\/\//.test(url)) throw new Error('Bad link');
    const file = await covers.download(url, id);
    setCover(g, file); changed();
    return { ok: true };
  });
  handle('game:setCoverFile', async (id) => {
    const g = store.game(id);
    const file = await pick('image');
    if (!file) return { ok: false };
    const name = covers.copyFile(file, id);
    setCover(g, name); changed();
    return { ok: true };
  });
  handle('game:coverSearch', (id) => { openPicker(id); return { ok: true }; });
  handle('game:fetchCover', (id) => { const g = store.game(id); if (g) { setCover(g, null); enqueue(id, 'cover'); changed(); } return { ok: true }; });

  /* saves */
  handle('saves:preview', async (id) => {
    const g = store.game(id);
    if (!g) throw new Error('Game not found');
    return ludusavi.preview(g, saveDir());
  });
  handle('saves:backup', async (id) => backupSaves(id));
  handle('saves:restore', async (id) => {
    const g = store.game(id);
    if (!g) throw new Error('Game not found');
    if (tracker.running().includes(id)) throw new Error(`Close ${g.name} before restoring its saves`);
    ludusaviBusy.add(id); push();
    try { const r = await ludusavi.restore(g, saveDir()); toast(`Restored ${r.files} save ${r.files === 1 ? 'file' : 'files'} for ${g.name}`); return r; } finally { ludusaviBusy.delete(id); push(); }
  });
  handle('saves:openFolder', () => { fs.mkdirSync(saveDir(), { recursive: true }); return shell.openPath(saveDir()); });
  handle('ludusavi:download', async () => {
    const r = await ludusavi.download((p) => toast(p.text));
    changed();
    return { ok: true, version: r.version };
  });
  handle('ludusavi:pick', async () => {
    const f = await pick('exe', { title: 'Find ludusavi.exe' });
    if (!f) return { ok: false };
    if (!/ludusavi\.exe$/i.test(f)) throw new Error('Pick the file named ludusavi.exe');
    store.data.settings.ludusaviPath = f; changed();
    return { ok: true };
  });
  handle('saves:pickDir', async () => {
    const d = await pick('folder', { title: 'Where should save backups go?' });
    if (!d) return { ok: false };
    store.data.settings.saveBackupDir = d; changed();
    return { ok: true };
  });

  /* collections */
  handle('collection:create', (name, ids) => {
    const c = { id: store.uid(), name: String(name).trim().slice(0, 60) };
    if (!c.name) throw new Error('Give the collection a name');
    store.data.collections.push(c);
    if (Array.isArray(ids) && ids.length) bulk(ids, { addCollection: c.id }); else changed();
    return { ok: true, id: c.id };
  });
  handle('collection:rename', (id, name) => { const c = store.data.collections.find((x) => x.id === id); if (c && name.trim()) { c.name = name.trim().slice(0, 60); changed(); } return { ok: true }; });
  handle('collection:delete', (id) => {
    store.data.collections = store.data.collections.filter((c) => c.id !== id);
    for (const g of store.data.games) g.collections = (g.collections || []).filter((c) => c !== id);
    changed(); return { ok: true };
  });
  handle('collection:order', (id, ids) => {
    const c = store.data.collections.find((x) => x.id === id);
    if (!c || !Array.isArray(ids)) return { ok: false };
    c.order = ids.filter((x) => typeof x === 'string').slice(0, 20000);
    changed();
    return { ok: true };
  });
  handle('collection:menu', (id) => {
    const c = store.data.collections.find((x) => x.id === id);
    if (!c || !win) return { ok: false };
    const rows = Array.isArray(store.data.settings.homeRows) ? store.data.settings.homeRows : [];
    const onHome = rows.some((r) => r && r.id === 'col:' + id && r.on);
    Menu.buildFromTemplate([
      { label: 'Show on Home', type: 'checkbox', checked: onHome, click: () => sendMenu('rowToggle', { id: 'col:' + id }) },
      { type: 'separator' },
      { label: 'Rename', click: () => sendMenu('renameCollection', { id }) },
      { label: 'Delete collection', click: () => sendMenu('deleteCollection', { id }) },
    ]).popup({ window: win });
    return { ok: true };
  });

  handle('settings:set', async (patch) => {
    if (patch.fillArt) { delete patch.fillArt; fillMissingArt(); }
    const s = store.data.settings;
    Object.assign(s, patch);
    if ('theme' in patch || 'darkShade' in patch || 'lightShade' in patch) applyTheme();
    if ('startWithWindows' in patch) setLoginItem(!!patch.startWithWindows);
    if ('keepInTray' in patch) ensureTray();
    if ('sgdbKey' in patch && patch.sgdbKey) fillMissingArt();
    if ('importSteamPlaytime' in patch) refreshSteamHours();
    if ('trackOutside' in patch && tracker) tracker.begin();
    if ('showNotInstalled' in patch || 'steamApiKey' in patch) {
      try { const n = await refreshOwned({ quiet: !patch.steamApiKey && !patch.showNotInstalled }); if (n) toast(`Added ${n} Steam games you own but haven’t installed`); } catch (e) { toast(e.message, 'warn'); }
    }
    if ('autoFind' in patch && patch.autoFind) findNew();
    if ('wallpaper' in patch) fillHeroes();
    if ('quickKey' in patch) registerQuickKey();
    changed();
    return { ok: true };
  });

  /* play stats: every session Rack has, as [game, start, minutes] */
  handle('stats:get', () => ({ sessions: store.data.games.flatMap((g) => (g.sessions || []).map((x) => [g.id, x.start, x.minutes])) }));

  /* quick launch */
  handle('quick:show', () => { showQuick(); return { ok: true }; });
  handle('quick:list', () => ({ look: (store.data.settings.chrome || {}).look || null, games: quickGames() }));
  handle('quick:play', async (id) => { await playGame(id); hideQuick(); return { ok: true }; });
  handle('quick:open', (id) => { hideQuick(); if (store.game(id)) showWindow({ view: 'detail', arg: id }, { asked: true }); return { ok: true }; });
  handle('quick:hide', () => { hideQuick(); return { ok: true }; });
  handle('quick:size', (h) => {
    if (quick && !quick.isDestroyed() && Number.isFinite(h)) quick.setContentSize(QUICK_W, Math.max(60, Math.min(520, Math.round(h))));
    return { ok: true };
  });
  handle('steam:owned', async () => ({ ok: true, added: await refreshOwned({ quiet: false }) }));
  /* wallpaper */
  handle('wall:list', () => pictures.list(store.data.settings.wallpaper));
  handle('wall:pick', async (slot) => {
    if (slot !== 'main' && !SLOTS.includes(slot)) return { ok: false };
    const dir = await pick('folder', { title: slot === 'main' ? 'Choose a folder of pictures' : `Choose pictures for the ${slot}` });
    if (!dir) return { ok: false };
    const w = store.data.settings.wallpaper;
    if (slot === 'main') { w.folder = dir; if (w.source === 'off') w.source = 'pictures'; else if (w.source === 'art') w.source = 'both'; } else w.times[slot] = dir;
    changed();
    return { ok: true, path: dir };
  });
  handle('wall:clear', (slot) => {
    const w = store.data.settings.wallpaper;
    if (slot === 'main') w.folder = ''; else if (SLOTS.includes(slot)) w.times[slot] = '';
    changed();
    return { ok: true };
  });
  handle('art:want', (ids) => { wantHeroes(Array.isArray(ids) ? ids.slice(0, 80) : []); return { ok: true }; });

  handle('appearance:chrome', (c) => {
    if (!c || !HEX.test(c.color) || !HEX.test(c.symbolColor)) return { ok: false };
    // the theme's colours as the interface worked them out, for the quick-launch box, which can open with no main window
    const look = {};
    for (const k of ['bg', 'raise', 'hover', 'line', 'ink', 'soft', 'faint', 'accent', 'accentInk', 'signal']) {
      const v = c.look && c.look[k];
      if (typeof v === 'string' && v.length <= 80 && /^[#a-z0-9(),.%\s-]+$/i.test(v)) look[k] = v;
    }
    if (c.look) { look.dark = c.look.dark !== false; if (/^[a-z]{1,12}$/.test(c.look.font || '')) look.font = c.look.font; }
    store.data.settings.chrome = { color: c.color, symbolColor: c.symbolColor, forceDark: !!c.forceDark, look };
    store.save();
    applyTheme();
    return { ok: true };
  });

  /* scanning */
  handle('scan:stores', async () => storeSummary(await scanAllStores()));
  handle('scan:folderAdd', async () => {
    const dir = await pick('folder');
    if (!dir) return { ok: false };
    if (!store.data.folders.some((f) => f.path.toLowerCase() === dir.toLowerCase())) store.data.folders.push({ id: store.uid(), path: dir });
    changed();
    return { ok: true, id: store.data.folders.find((f) => f.path.toLowerCase() === dir.toLowerCase()).id };
  });
  handle('scan:folderRemove', (id) => { store.data.folders = store.data.folders.filter((f) => f.id !== id); folderResults.delete(id); syncFolderWatch(); changed(); return { ok: true }; });
  // a folder that adds its games by itself: watched for changes, and checked now
  handle('scan:folderWatch', (id, on) => {
    const f = store.data.folders.find((x) => x.id === id);
    if (!f) return { ok: false };
    f.watch = !!on;
    syncFolderWatch();
    changed();
    if (f.watch) setTimeout(() => watchedCheck(id), 300);
    return { ok: true };
  });
  handle('scan:folder', async (id) => {
    const f = store.data.folders.find((x) => x.id === id);
    if (!f) throw new Error('Folder not found');
    if (!exists(f.path)) throw new Error(`${f.path} is not reachable. Is the drive connected?`);
    const signal = { stopped: false };
    scanSignals.set(id, signal);
    const [steamRootNow, epic] = await Promise.all([scan.steamRoot().catch(() => null), scan.scanEpic().catch(() => ({ games: [] }))]);
    const epicByDir = new Map(epic.games.map((g) => [g.installDir.toLowerCase(), { id: g.sourceId, uri: g.uri, name: g.name }]));
    let res;
    try {
      res = await detect.scan(f.path, {
        signal, steamInstalled: !!steamRootNow, epicByDir, notGames: scan.steamNotGame,
        onProgress: (p) => win && !win.isDestroyed() && win.webContents.send('scan:progress', { id, ...p }),
      });
    } finally { scanSignals.delete(id); }
    const lib = store.data.games;
    const knownExe = new Set(lib.map((g) => (g.exe || '').toLowerCase()).filter(Boolean));
    const knownSrc = new Set(lib.filter((g) => g.sourceId && !g.notInstalled).map((g) => `${g.source}:${g.sourceId}`));
    const knownDir = lib.filter((g) => g.installDir).map((g) => g.installDir.toLowerCase());
    for (const c of res.candidates) {
      c.id = `${id}:${c.id}`;
      const exe = (c.exe || '').toLowerCase(), dir = (c.installDir || '').toLowerCase();
      if ((exe && knownExe.has(exe)) || (c.sourceId && knownSrc.has(`${c.source}:${c.sourceId}`)) || knownDir.some((d) => d === dir)) { c.status = 'have'; c.reason = 'Already in your library'; }
    }
    folderResults.set(id, res.candidates);
    f.lastScan = Date.now();
    f.marks = folderMarks(f.path, res.candidates);
    f.lastCounts = { likely: res.candidates.filter((c) => c.status === 'likely').length, unsure: res.candidates.filter((c) => c.status === 'unsure').length };
    changed();
    return { ok: true, dirs: res.dirs, stopped: res.stopped, candidates: res.candidates };
  });
  handle('scan:stop', (id) => { const s = scanSignals.get(id); if (s) s.stopped = true; return { ok: true }; });

  handle('scan:romSave', async (rf) => {
    if (!rf.path || !exists(rf.path)) throw new Error('Pick the folder that holds the ROM files');
    if (!rf.emulator || !exists(rf.emulator)) throw new Error('Pick the emulator program that opens them');
    const exts = String(rf.exts || '').split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
    if (!exts.length) throw new Error('List the file types, for example .sfc, .smc');
    const entry = { id: rf.id || store.uid(), path: rf.path, kind: 'custom', watch: false, assign: {}, emulator: rf.emulator, args: rf.args || '"{rom}"', exts, label: (rf.label || path.basename(rf.path)).slice(0, 12) };
    store.data.romFolders = store.data.romFolders.filter((x) => x.id !== entry.id).concat(entry);
    const r = await scanRomFolder(entry);
    romPending.add(entry.id);
    changed();
    return { ok: true, id: entry.id, count: r.games.length };
  });
  handle('scan:romRemove', (id) => { store.data.romFolders = store.data.romFolders.filter((r) => r.id !== id); romResults.delete(id); romPending.delete(id); syncFolderWatch(); changed(); return { ok: true }; });

  handle('scan:add', async ({ stores: picked, picks }) => {
    let added = 0;
    const take = async (g) => { if (await addFound(g, { explicit: true })) added++; };
    if (!Object.keys(storeScan).length && picked && Object.values(picked).some(Boolean)) await scanAllStores();
    for (const s of SOURCES) if (picked && picked[s]) for (const g of storeScan[s] || []) await take(g);
    const all = [...folderResults.values()].flat();
    for (const pk of picks || []) {
      const c = all.find((x) => x.id === pk.id);
      if (!c) continue;
      const exe = pk.exe && c.exes.some((e) => e.path === pk.exe) ? pk.exe : c.exe;
      await take({ source: c.source, sourceId: c.sourceId, uri: c.uri, name: c.name, exe, args: exe === c.exe ? c.args : '', cwd: exe === c.exe ? c.cwd : '', installDir: c.installDir, steamAppId: c.steamAppId, otherExes: c.exes.map((e) => e.path).filter((p) => p !== exe) });
    }
    // a ROM folder set up on this screen: its games. Other ROM folders add their own, so games you removed stay removed
    for (const rid of [...romPending]) {
      const rf = store.data.romFolders.find((r) => r.id === rid);
      romPending.delete(rid);
      if (!rf) continue;
      const r = romResults.get(rid) || await scanRomFolder(rf);
      added += (await addRomGames(rf, r, { explicit: true })).length;
    }
    store.data.found = store.data.found.filter((f) => !store.data.games.some((g) => Store.keyOf(g) === f.key));
    store.data.settings.setupDone = true;
    checkMissing();
    changed();
    return { ok: true, added };
  });

  /* games found in the background */
  handle('found:add', async (keys) => {
    let added = 0;
    for (const f of store.data.found.filter((x) => keys.includes(x.key))) {
      const ng = await addFound({ source: f.source, sourceId: f.sourceId, uri: f.uri, name: f.name, exe: f.exe, args: f.args, cwd: f.cwd, installDir: f.installDir, steamAppId: f.steamAppId, needsExe: f.needsExe, otherExes: (f.exes || []).map((e) => e.path).filter((p) => p !== f.exe) }, { explicit: true });
      if (ng) added++;
    }
    store.data.found = store.data.found.filter((x) => !keys.includes(x.key));
    checkMissing(); changed();
    return { ok: true, added };
  });
  handle('found:ignore', (keys) => {
    for (const k of keys) if (!store.data.ignored.includes(k)) store.data.ignored.push(k);
    store.data.found = store.data.found.filter((x) => !keys.includes(x.key));
    changed();
    return { ok: true };
  });
  handle('found:check', async () => { await findNew(); return { ok: true, found: store.data.found.length }; });

  /* library backup */
  handle('library:export', async () => {
    const r = await dialog.showSaveDialog(win, { title: 'Save a backup of your Rack library', defaultPath: path.join(app.getPath('documents'), `Rack library ${new Date().toISOString().slice(0, 10)}.rackbackup`), filters: [{ name: 'Rack library backup', extensions: ['rackbackup'] }] });
    if (r.canceled || !r.filePath) return { ok: false };
    store.save(true);
    const out = backups.exportLibrary(app.getPath('userData'), r.filePath);
    return { ok: true, file: r.filePath, covers: out.covers };
  });
  handle('library:import', async () => {
    const file = await pick('backup', { title: 'Open a Rack library backup' });
    if (!file) return { ok: false };
    const { lib } = backups.readBackup(file);
    const c = await dialog.showMessageBox(win, { type: 'warning', buttons: ['Replace my library', 'Cancel'], defaultId: 1, cancelId: 1, title: 'Replace your library?', message: `Replace your library with the backup (${lib.games.length} games)?`, detail: 'Your current library is kept as library.before-import.json in Rack’s data folder.' });
    if (c.response !== 0) return { ok: false };
    const data = backups.importLibrary(app.getPath('userData'), file);
    // starting with Windows belongs to this PC, like the window's place: a backup from another PC doesn't change it
    const here = store.data.settings;
    store.data = Store.normalise({ ...store.data, ...data, settings: { ...here, ...(data.settings || {}), bounds: here.bounds, startWithWindows: here.startWithWindows } });
    romResults.clear(); romPending.clear();
    checkMissing(); store.save(true); applyTheme(); syncFolderWatch(); changed();
    return { ok: true, games: store.data.games.length };
  });

  /* ROMs: pick a folder, see what's in it, add it */
  let romScanSignal = null, romScanLast = null;
  handle('roms:pick', async () => {
    const dir = await pick('folder', { title: 'Choose the folder that holds your ROMs' });
    return dir ? { ok: true, path: dir } : { ok: false };
  });
  handle('roms:scan', async ({ path: dir, assign } = {}) => {
    if (!dir || !exists(dir)) throw new Error('That folder isn’t there. Is the drive connected?');
    if (romScanSignal) romScanSignal.stopped = true;
    const signal = { stopped: false };
    romScanSignal = signal;
    const send = (p) => { if (win && !win.isDestroyed()) win.webContents.send('roms:progress', p); };
    const clean = Object.fromEntries(Object.entries(assign || {}).filter(([k, v]) => typeof k === 'string' && systems.system(v)));
    let r;
    try {
      [r] = await Promise.all([
        roms.scanRoms(dir, { assign: clean, signal, onProgress: (p) => send({ phase: 'files', ...p }) }),
        emulatorsNow().then(() => emulatorsNear(dir)).catch(() => []),
      ]);
    } finally { if (romScanSignal === signal) romScanSignal = null; }
    romScanLast = { path: dir, assign: clean, result: r };
    const counts = roms.countBySystem(r.games);
    const existing = store.data.romFolders.find((f) => low(f.path) === low(dir));
    // games here already, and, in a folder you added before, games you removed: neither is added again
    const inLib = new Set(store.data.games.filter((g) => g.source === 'emulator').map((g) => low(g.rom)));
    if (existing) for (const x of r.games) if (store.data.ignored.includes(Store.keyOf({ source: 'emulator', sourceId: x.rom }))) inLib.add(low(x.rom));
    const extOf = (n) => (/\.([a-z0-9]+)$/i.exec(n) || [])[1] || '';
    return {
      ok: true, path: dir, existing: existing ? { id: existing.id, skip: existing.skip || [], watch: existing.watch !== false } : null,
      dirs: r.dirs, stopped: r.stopped, total: r.games.length,
      systems: Object.keys(counts).sort((a, b) => sysName(a).localeCompare(sysName(b))).map((id) => ({
        ...sysInfo(id, counts[id]),
        have: r.games.filter((x) => x.system === id && inLib.has(low(x.rom))).length,
        sample: r.games.filter((x) => x.system === id).slice(0, 3).map((x) => x.name),
      })),
      unknown: r.unknown.map((u) => ({
        dir: u.dir, rel: path.relative(dir, u.dir) || path.basename(dir), files: u.files, sample: u.sample, chosen: clean[u.dir] || '',
        choices: systems.SYSTEMS.filter((sy) => u.sample.some((f) => systems.accepts(sy.id, extOf(f).toLowerCase()))).map((sy) => ({ id: sy.id, name: sy.name })),
      })),
      // folders you placed by hand before stay placed, though the scan now finds nothing unknown in them
      placed: Object.entries(clean).map(([d, id]) => ({ dir: d, rel: path.relative(dir, d) || path.basename(dir), system: id, name: sysName(id) })),
    };
  });
  handle('roms:stop', () => { if (romScanSignal) romScanSignal.stopped = true; return { ok: true }; });
  handle('roms:add', async ({ path: dir, assign, skip, watch } = {}) => {
    if (!dir || !exists(dir)) throw new Error('That folder isn’t there. Is the drive connected?');
    const clean = Object.fromEntries(Object.entries(assign || {}).filter(([k, v]) => typeof k === 'string' && systems.system(v)));
    let rf = store.data.romFolders.find((f) => low(f.path) === low(dir));
    const existed = !!rf;
    if (!rf) { rf = { id: store.uid(), path: dir }; store.data.romFolders.push(rf); }
    Object.assign(rf, { kind: 'auto', assign: clean, skip: (Array.isArray(skip) ? skip : []).filter((x) => systems.system(x)), watch: watch !== false });
    romPending.delete(rf.id);
    // the scan the screen just showed, unless the folder's placing changed since
    const last = romScanLast && low(romScanLast.path) === low(dir) && JSON.stringify(romScanLast.assign) === JSON.stringify(clean) ? romScanLast.result : null;
    let r;
    if (last) {
      r = last;
      romResults.set(rf.id, r);
      Object.assign(rf, { lastScan: Date.now(), counts: roms.countBySystem(r.games), count: r.games.length, unknown: r.unknown.length });
      rf.marks = romMarks(rf, r.games);
    } else r = await scanRomFolder(rf);
    // a folder you add brings back games of it you removed before; saving a folder you have doesn't
    const names = await addRomGames(rf, r, { explicit: !existed });
    romScanLast = null;
    store.data.settings.setupDone = true;
    syncFolderWatch(); checkMissing(); changed();
    return { ok: true, id: rf.id, added: names.length };
  });
  handle('roms:rescan', async (id) => {
    const rf = store.data.romFolders.find((r) => r.id === id);
    if (!rf) throw new Error('Folder not found');
    if (!exists(rf.path)) throw new Error(`${rf.path} is not reachable. Is the drive connected?`);
    const r = await scanRomFolder(rf);
    const names = await addRomGames(rf, r);
    checkMissing(); changed();
    return { ok: true, added: names.length, total: r.games.length, unknown: r.unknown.length };
  });
  handle('roms:watch', (id, on) => {
    const rf = store.data.romFolders.find((r) => r.id === id);
    if (!rf) return { ok: false };
    rf.watch = !!on;
    syncFolderWatch(); changed();
    if (rf.watch) setTimeout(() => romWatchedCheck(id), 300);
    return { ok: true };
  });

  /* emulators */
  handle('emu:set', async (sysId, value) => {
    if (!systems.system(sysId)) throw new Error('Unknown console');
    const v = await emuChoice(value, sysId);
    if (v === undefined) return { ok: false };
    if (v) store.data.settings.emulators[sysId] = v; else delete store.data.settings.emulators[sysId];
    changed();
    return { ok: true };
  });
  handle('emu:args', (sysId, args) => {
    const c = store.data.settings.emulators[sysId];
    if (!c || c.id !== 'custom') return { ok: false };
    c.args = String(args || '').slice(0, 400) || '"{rom}"';
    changed();
    return { ok: true };
  });
  handle('emu:game', async (id, value) => {
    const g = store.game(id);
    if (!g || g.source !== 'emulator') throw new Error('Game not found');
    const v = await emuChoice(value, g.system);
    if (v === undefined) return { ok: false };
    if (v) g.emu = v; else delete g.emu;
    changed();
    return { ok: true };
  });
  handle('emu:refresh', async () => { const list = await searchEmulators(); return { ok: true, found: list.length }; });
  handle('emu:info', (ids) => (Array.isArray(ids) ? ids.slice(0, 60) : []).map((id) => sysInfo(id)).filter(Boolean));

  /* the Add game menu on the top bar */
  handle('app:addMenu', (at) => {
    if (!win || win.isDestroyed()) return { ok: false };
    Menu.buildFromTemplate([
      // the page asks for the folder's games itself, so it can show the progress and the result
      { label: 'Add games from a folder…', click: () => sendMenu('addFolder') },
      { label: 'Add ROMs…', click: () => sendMenu('go', { view: 'roms' }) },
      { type: 'separator' },
      { label: 'Add one game by hand…', click: () => sendMenu('addManual') },
    ]).popup({ window: win, x: Math.round(Number(at && at.x) || 0), y: Math.round(Number(at && at.y) || 0) });
    return { ok: true };
  });
  handle('games:addFolder', () => addFolderGames());
  handle('games:addFolderStop', () => { if (addingFolder) addingFolder.signal.stopped = true; return { ok: true }; });

  /* the one-time offer of 1.4's new defaults to copies that had other settings */
  handle('offer:defaults', (accept) => {
    const s = store.data.settings;
    if (accept) {
      if (s.wallpaper.source === 'off') s.wallpaper.source = 'art';
      if (loginItemDefault() && !s.startWithWindows) { s.startWithWindows = true; setLoginItem(true); }
      fillHeroes();
    }
    s.offers.defaults14 = 'done';
    changed();
    return { ok: true };
  });

  /* updates */
  handle('updates:check', async () => { await updates.check(); return { ok: true }; });
  handle('updates:install', () => { quitting = true; updates.install(); return { ok: true }; });

  handle('pick', (kind) => pick(kind));
  handle('app:openData', () => shell.openPath(app.getPath('userData')));
  handle('app:openUrl', (url) => {
    if (!/^https:\/\/((www\.)?steamgriddb\.com|steamcommunity\.com\/dev\/apikey|github\.com\/(Hexnova-Nepal\/rack|mtkennerly\/ludusavi))(\/|$)/.test(url) && !emus.SITES.includes(url)) throw new Error('Not allowed');
    return shell.openExternal(url);
  });
  handle('app:quit', () => { quitting = true; app.quit(); return { ok: true }; });
}

/* ---------- start ---------- */

function argValue(argv, name) {
  const a = argv.find((x) => x.startsWith(`--${name}=`));
  return a ? a.slice(name.length + 3) : null;
}
function handleArgs(argv) {
  const id = argValue(argv, 'launch');
  if (id) { playGame(id).catch((e) => toast(e.message, 'warn')); return true; }
  const view = argValue(argv, 'open');
  if (view) { showWindow(view, { asked: true }); return true; }
  return false;
}

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  store = new Store(app.getPath('userData'));
  // a new copy: starts with Windows, in the tray, when it is an installed copy. The portable one and
  // a developer's copy don't, unless you turn it on in Settings
  if (store.isNew) {
    if (loginItemDefault()) setLoginItem(true); else store.data.settings.startWithWindows = false;
    store.save(true);
  } else syncLoginItem();
  boxart = new BoxArt({ fetch: (u, o) => net.fetch(u, o), dir: path.join(app.getPath('userData'), 'boxart') });
  covers = new Covers({
    fetch: (u, o) => net.fetch(u, o), coverDir: store.coverDir, heroDir: store.heroDir,
    imageSize: (buf) => { try { const i = nativeImage.createFromBuffer(buf); return i.isEmpty() ? null : i.getSize(); } catch { return null; } },
  });
  // small copies of covers for tiles: only a cover clearly bigger than the copy is worth shrinking
  thumbs = new Thumbs({
    coverDir: store.coverDir, dir: store.thumbDir,
    resize: (file, width, kind) => {
      const img = nativeImage.createFromPath(file);
      if (img.isEmpty() || img.getSize().width < width * 1.3) return null;
      const small = img.resize({ width, quality: 'best' });
      return kind === 'png' ? small.toPNG() : small.toJPEG(86);
    },
  });
  setTimeout(() => thumbs.prune(), 20000);
  ludusavi = new backups.Ludusavi({ toolsDir: path.join(app.getPath('userData'), 'tools'), fetch: (u, o) => net.fetch(u, o), getPath: () => store.data.settings.ludusaviPath });
  tracker = new launcher.Tracker({
    games: () => store.data.games,
    background: () => store.data.settings.trackOutside && (store.data.settings.keepInTray || !!win),
    onStart: onSessionStart,
    onEnd: onSessionEnd,
    onGiveUp: () => push(),
  });
  updates = new Updates({ app, portable: PORTABLE, fetch: (u, o) => net.fetch(u, o), onChange: () => push() });

  // rack://cover/<file> and rack://hero/<file> serve Rack's own pictures; rack://thumb/<file> the
  // small copy of a cover; rack://wall/<id> serves only pictures Rack listed from your wallpaper folders
  protocol.handle('rack', async (req) => {
    const u = new URL(req.url);
    const name = path.basename(decodeURIComponent(u.pathname));
    const none = () => new Response('', { status: 404 });
    // a picture that has gone missing is a 404 for the page, not an error for Rack
    const serve = (f) => (f ? net.fetch(pathToFileURL(f).toString()).catch(none) : none());
    if (u.host === 'cover' || u.host === 'hero') return serve(path.join(u.host === 'cover' ? store.coverDir : store.heroDir, name));
    if (u.host === 'thumb') return serve(await thumbs.file(name));
    if (u.host === 'wall') return serve(pictures.file(name));
    return none();
  });

  applyTheme();
  nativeTheme.on('updated', () => { applyTheme(); if (win) win.webContents.send('theme'); });
  registerIpc();
  checkMissing();
  ensureTray();
  registerQuickKey();
  const argv = process.argv.slice(1);
  const launched = handleArgs(argv);
  if (!launched && !argv.includes('--hidden')) createWindow();
  tracker.begin();
  updates.start();
  updateJumpList();
  steamRootPath = await scan.steamRoot().catch(() => null);
  watchStores();
  syncFolderWatch();
  refreshSteamHours().then(fillMissingArt);
  setTimeout(fillHeroes, 8000);
  setTimeout(() => fillRatios().catch(() => {}), 5000);
  // ROM games need to know where the emulators are: look again once a week, quietly
  setTimeout(() => { if (store.data.romFolders.some((r) => r.kind !== 'custom') || store.data.games.some((g) => g.system)) emulatorsNow().catch(() => {}); }, 20000);
  if (store.data.settings.steamApiKey && Date.now() - (store.data.settings.ownedAt || 0) > 12 * 3600 * 1000) refreshOwned().catch(() => {});
  setTimeout(() => { if (store.data.settings.setupDone) findNew(); }, 15000);
  setInterval(() => findNew(), 30 * 60000);
});

// starting Rack again while it runs (its shortcut, the Start menu) brings this copy's window back
app.on('second-instance', (_e, argv) => { if (!handleArgs(argv.slice(1))) showWindow(null, { asked: true }); });
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('before-quit', () => {
  quitting = true;
  if (quick && !quick.isDestroyed()) quick.destroy();
  // a game still running when Rack closes keeps the time seen so far
  if (tracker && store) for (const s of tracker.flush()) {
    const g = store.game(s.id);
    if (g) { g.playtime = (g.playtime || 0) + s.minutes; g.sessions = [...(g.sessions || []), { start: s.start, minutes: s.minutes }].slice(-300); }
  }
  if (store) store.save(true);
});
app.on('window-all-closed', () => {
  // stay in the tray to keep timing games; quit only when asked to
  if (quitting) return;
  if (store && (store.data.settings.keepInTray || closedForPlay || (tracker && tracker.running().length))) return;
  app.quit();
});
