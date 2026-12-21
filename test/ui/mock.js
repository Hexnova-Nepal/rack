// A stand-in for Rack's main process, for testing the interface in a browser.
// Loaded before the interface by test/ui/lib.mjs. Settings come from the address:
//   harness.html?n=2000&set={"view":"list"}&found=2&folders=1&heroes=1&roms=1
// window.__S is the state, window.__log every call the page made, window.__push() sends the state again,
// window.__emit(channel, data) sends an event.
(() => {
  const q = new URLSearchParams(location.search);
  const N = Number(q.get('n') ?? 40);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const A = ['Ashen', 'Orbital', 'Hollow', 'Crimson', 'Silent', 'Iron', 'Neon', 'Lost', 'Final', 'Dark', 'Star', 'Wild', 'Frozen', 'Burning', 'Golden', 'Shadow', 'Storm', 'Echo', 'Rogue', 'Pixel'];
  const B = ['Road', 'Debt', 'Knight', 'Tide', 'Kiln', 'Harbor', 'Circuit', 'Legion', 'Frontier', 'Garden', 'Signal', 'Empire', 'Drift', 'Vault', 'Reach', 'Tactics', 'Racer', 'Saga', 'Depths', 'Moons'];
  const SRCS = ['steam', 'steam', 'steam', 'epic', 'gog', 'folder', 'folder', 'ubisoft', 'ea', 'xbox', 'manual'];
  const GEN = ['Action', 'RPG', 'Strategy', 'Racing', 'Indie', 'Puzzle', 'Adventure'];
  const DAY = 86400000, now = Date.now();
  const games = [];
  for (let i = 0; i < N; i++) {
    const name = `${A[i % A.length]} ${B[Math.floor(i / A.length) % B.length]}${i >= 400 ? ` ${Math.floor(i / 400) + 1}` : ''}`;
    const played = rnd() < 0.55;
    const sessions = [];
    if (played) {
      const k = 1 + Math.floor(rnd() * (i < 30 ? 60 : 8));
      for (let j = 0; j < k; j++) sessions.push({ start: now - Math.floor(rnd() * 200 * DAY), minutes: 5 + Math.floor(rnd() * 170), outside: rnd() < 0.2 });
      sessions.sort((a, b) => a.start - b.start);
    }
    const total = sessions.reduce((n, s) => n + s.minutes, 0);
    const source = SRCS[i % SRCS.length];
    games.push({
      id: `g${i}`, name, source, sourceId: source === 'folder' || source === 'manual' ? null : String(1000 + i), exe: `D:\\Games\\${name}\\game.exe`, args: '', cwd: '', admin: false,
      uri: source === 'steam' ? `steam://rungameid/${1000 + i}` : '', installDir: `D:\\Games\\${name}`, rom: '', romFolderId: null, platform: '',
      cover: q.get('nocovers') ? null : `c${i % 24}.svg`, hero: q.get('heroes') && i < 8 ? `h${i % 4}.svg` : null,
      description: i % 3 ? `A game about ${name.toLowerCase()}.` : '', favourite: i % 9 === 0, collections: i % 14 === 0 ? ['col1'] : [],
      playtime: total, steamPlaytime: 0, total, lastPlayed: sessions.length ? sessions[sessions.length - 1].start + 3600000 : null, added: now - Math.floor(rnd() * 400 * DAY),
      sessions, missing: i % 97 === 96, steamAppId: null, status: ['', '', '', 'playing', 'backlog', 'completed'][i % 6], hidden: i % 53 === 52, actions: [], genres: [GEN[i % GEN.length]], year: 2005 + (i % 20), developer: `Studio ${i % 12}`, notInstalled: false, otherExes: [], iconExe: '',
    });
  }
  // ROM games: a few systems, one of them with no emulator yet
  const ROMSYS = [['snes', 'SNES', 'Super Nintendo', 14], ['gba', 'GBA', 'Game Boy Advance', 9], ['psx', 'PS1', 'PlayStation', 4], ['gc', 'GameCube', 'GameCube', 3]];
  if (q.get('roms')) {
    let k = 0;
    for (const [sys, label, , count] of ROMSYS) {
      for (let i = 0; i < count; i++, k++) {
        const name = `${['Mega', 'Super', 'Turbo', 'Hyper'][i % 4]} ${B[(k * 3) % B.length]} ${label}`;
        games.push({
          id: `r${k}`, name, source: 'emulator', sourceId: `D:\\ROMs\\${label}\\${name}.rom`, exe: '', args: '', cwd: '', admin: false, uri: '', installDir: '', rom: `D:\\ROMs\\${label}\\${name}.rom`,
          romFolderId: 'rf1', system: sys, platform: label, cover: i % 3 ? `${sys === 'snes' ? 'w' : 'c'}${(k * 5) % 24}.svg` : null, coverRatio: i % 3 ? (sys === 'snes' ? 1.429 : 0.667) : null, hero: null, description: '', favourite: false, collections: [], playtime: 0, steamPlaytime: 0, total: i === 0 ? 95 : 0,
          lastPlayed: i === 0 ? now - 2 * DAY : null, added: now - 5 * DAY, sessions: i === 0 ? [{ start: now - 2 * DAY, minutes: 95 }] : [], missing: false, status: '', hidden: false, actions: [], genres: [], year: null, notInstalled: false, otherExes: [], iconExe: '',
        });
      }
    }
  }
  const settings = {
    theme: 'dark', themeId: 'rack', chrome: null, accent: 'mono', accentCustom: '#7c9cff', darkShade: 'graphite', lightShade: 'cool', font: 'rack', coverSize: 'm', view: 'covers', sgdbKey: '',
    startWithWindows: false, keepInTray: true, trackOutside: true, whilePlaying: 'close', importSteamPlaytime: true, autoFind: true, autoAddStore: true, steamApiKey: '', steamId: '', showNotInstalled: false,
    ludusaviPath: '', saveBackupDir: '', backupAfterPlay: false, sources: { steam: true, epic: true, gog: true, ubisoft: true, ea: true, battlenet: true, xbox: true }, featuredId: null, sort: 'lastPlayed', setupDone: true, trayHintShown: true,
    wallpaper: { source: 'off', folder: '', every: 15, byTime: false, times: { morning: '', day: '', evening: '', night: '' }, follow: true, dim: 60, blur: 8, where: 'all' },
    order: [], homeLayout: 'shelves', homeRows: null, desktop: null, rackCount: 7, rackPins: [],
    effects: 'full', quickKey: 'Ctrl+Alt+Space', offers: {}, emulators: {},
  };
  try { Object.assign(settings, JSON.parse(q.get('set') || '{}')); } catch (e) { console.error('bad set', e); }
  // what main says about each console: how its games open, the other ways they could, and what to get
  const RA = 'C:\\RetroArch-Win64\\retroarch.exe';
  const opt = (id, exe, core, label) => ({ key: `${id}|${exe}|${core || ''}`, label, exe });
  const SYS = {
    snes: { short: 'SNES', name: 'Super Nintendo', def: 0, options: [opt('retroarch', RA, 'snes9x', 'RetroArch · Snes9x'), opt('retroarch', RA, 'bsnes', 'RetroArch · bsnes')], art: true },
    gba: { short: 'GBA', name: 'Game Boy Advance', def: 0, options: [opt('retroarch', RA, 'mgba', 'RetroArch · mGBA'), opt('mgba', 'C:\\Emulators\\mGBA\\mGBA.exe', '', 'mGBA')], art: true },
    psx: { short: 'PS1', name: 'PlayStation', def: 0, options: [opt('duckstation', 'C:\\Emulators\\DuckStation\\duckstation-qt-x64-ReleaseLTCG.exe', '', 'DuckStation'), opt('retroarch', RA, 'swanstation', 'RetroArch · SwanStation')], needs: 'BIOS', art: true },
    gc: { short: 'GameCube', name: 'GameCube', options: [], suggest: { id: 'dolphin', name: 'Dolphin', site: 'https://dolphin-emu.org/download/' }, art: true },
    n64: { short: 'N64', name: 'Nintendo 64', options: [], suggest: { id: 'retroarch', name: 'RetroArch', site: 'https://www.retroarch.com/?page=platforms' }, art: true },
    saturn: { short: 'Saturn', name: 'Sega Saturn', options: [], suggest: { id: 'retroarch', name: 'RetroArch', site: 'https://www.retroarch.com/?page=platforms' }, needs: 'BIOS', art: true },
    switch: { short: 'Switch', name: 'Nintendo Switch', options: [], suggest: null, needs: 'keys and firmware', art: false },
  };
  const sysInfo = (id, games = 0) => {
    const d = SYS[id], c = settings.emulators[id];
    const custom = c && c.id === 'custom' ? [opt('custom', c.exe, '', c.exe.split('\\').pop().replace(/\.exe$/i, ''))] : [];
    const options = [...d.options, ...custom];
    const use = c ? options.find((o) => o.key === `${c.id}|${c.exe}|${c.core || ''}`) : options[d.def ?? -1];
    return {
      id, short: d.short, name: d.name, games, using: use ? use.label : null, usingKey: use ? use.key : '', chosen: !!c, options,
      coreHint: !use && ['n64', 'saturn', 'gc'].includes(id) && q.get('roms') === '1',
      suggest: use ? null : d.suggest || null, needs: d.needs ? `Needs the console’s ${d.needs} set up in ${use ? use.label.split(' · ')[0] : 'the emulator'}` : '', needsWhat: d.needs || '', art: d.art,
    };
  };
  const S = {
    games, collections: [{ id: 'col1', name: 'Couch co-op' }], settings,
    romFolders: q.get('roms') ? [{ id: 'rf1', path: 'D:\\ROMs', kind: 'auto', watch: true, live: true, assign: {}, counts: Object.fromEntries(ROMSYS.map(([s, , , c]) => [s, c])), count: ROMSYS.reduce((n, x) => n + x[3], 0), unknown: 0, lastScan: now - DAY }] : [],
    folders: q.get('folders') ? [{ id: 'f1', path: 'D:\\Games', lastScan: now - DAY, watch: q.get('folders') === 'watch' }, { id: 'f2', path: 'E:\\Downloads\\Games', lastScan: now - 3 * DAY, watch: false }] : [],
    running: [], launching: [], uninstalling: [],
    found: Array.from({ length: Number(q.get('found') || 0) }, (_, i) => ({ key: `exe:x${i}`, name: `Found Game ${i}`, source: 'folder', exe: `D:\\New\\g${i}.exe`, installDir: `D:\\New\\g${i}`, reason: 'Unity game', foundAt: now })),
    update: null, ludusavi: { ready: false, path: '', busy: [] }, saveBackupDir: 'C:\\Users\\You\\Documents\\Rack save backups',
    app: { version: '1.4.0', portable: false, dataDir: 'C:\\Users\\You\\AppData\\Roaming\\Rack', windows: true, packaged: true, native: true, nativeError: null, quickKeyOk: true, autoStart: q.get('portable') ? false : true },
    emulators: { at: now - DAY, searching: false, found: q.get('roms') ? [{ id: 'retroarch', name: 'RetroArch', exe: RA, cores: 3 }, { id: 'mgba', name: 'mGBA', exe: 'C:\\Emulators\\mGBA\\mGBA.exe' }, { id: 'duckstation', name: 'DuckStation', exe: 'C:\\Emulators\\DuckStation\\duckstation-qt-x64-ReleaseLTCG.exe' }] : [] },
    systems: [],
  };
  // the consoles of the games in the library, as main sends them
  const systemsNow = () => { const c = {}; for (const g of S.games) if (g.system) c[g.system] = (c[g.system] || 0) + 1; return Object.keys(c).map((id) => sysInfo(id, c[id])); };
  S.systems = systemsNow();
  // what the Add ROMs screen's folder holds: three consoles, one with no emulator, and a folder of discs Rack can't place
  const romScan = ({ path, assign = {} }) => {
    const sys = [['snes', 214, ['Super Mario World', 'Chrono Trigger', 'EarthBound']], ['psx', 40, ['Final Fantasy VII', 'Crash Bandicoot', 'Spyro the Dragon']], ['n64', 12, ['Super Mario 64', 'Banjo-Kazooie']]];
    const cd = 'D:\\ROMs\\CD Images', placed = assign[cd];
    if (placed) sys.push([placed, 3, ['Nights into Dreams', 'Panzer Dragoon', 'Saturn Bomberman']]);
    const have = (id) => S.games.filter((g) => g.system === id && g.rom.startsWith(`${path}\\`)).length;
    return {
      ok: true, path, existing: path === 'D:\\ROMs' && S.romFolders.length ? { id: 'rf1', skip: [], watch: true } : null, dirs: 42, stopped: false, total: sys.reduce((n, x) => n + x[1], 0),
      systems: sys.map(([id, n, sample]) => ({ ...sysInfo(id, n), have: Math.min(n, have(id)), sample })),
      unknown: placed ? [] : [{ dir: cd, rel: 'CD Images', files: 3, sample: ['Nights into Dreams (USA).chd', 'Panzer Dragoon (Europe).chd', 'Saturn Bomberman (Japan).chd'], chosen: '', choices: [['saturn', 'Sega Saturn'], ['psx', 'PlayStation'], ['dreamcast', 'Sega Dreamcast']].map(([id, name]) => ({ id, name })) }],
      placed: placed ? [{ dir: cd, rel: 'CD Images', system: placed, name: (SYS[placed] || {}).name || placed }] : [],
    };
  };
  window.__S = S;
  window.__log = [];
  const subs = { state: [], toast: [], theme: [], 'scan:progress': [], menu: [], go: [], 'quick:show': [], 'roms:progress': [], 'addfolder:progress': [] };
  const clone = () => JSON.parse(JSON.stringify(S));
  const push = () => setTimeout(() => { S.systems = systemsNow(); subs.state.forEach((f) => f(clone())); }, 10);
  window.__push = push;
  window.__emit = (ch, d) => subs[ch].forEach((f) => f(d));
  const game = (id) => S.games.find((g) => g.id === id);
  const impl = {
    state: () => clone(),
    setSettings: (p) => { for (const [k, v] of Object.entries(p)) S.settings[k] = v && typeof v === 'object' && !Array.isArray(v) && S.settings[k] && typeof S.settings[k] === 'object' ? { ...S.settings[k], ...v } : v; push(); return { ok: true }; },
    setChrome: (c) => { S.settings.chrome = c; return { ok: true }; },
    bulk: (ids, p) => {
      if (p.remove) S.games = S.games.filter((g) => !ids.includes(g.id));
      for (const g of ids.map(game).filter(Boolean)) {
        if ('favourite' in p) g.favourite = p.favourite;
        if ('status' in p) g.status = p.status;
        if ('hidden' in p) g.hidden = p.hidden;
        if (p.addCollection && !g.collections.includes(p.addCollection)) g.collections.push(p.addCollection);
      }
      push(); return { ok: true };
    },
    update: (id, p) => { Object.assign(game(id), p); push(); return { ok: true }; },
    feature: (id) => { S.settings.featuredId = id; push(); return { ok: true }; },
    play: (id) => { S.running = [{ id, start: Date.now() }]; push(); return { ok: true }; },
    stopTiming: () => { S.running = []; push(); return { ok: true }; },
    collectionOrder: (id, ids) => { S.collections.find((c) => c.id === id).order = ids; push(); return { ok: true }; },
    createCollection: (name, ids) => { const c = { id: `col${S.collections.length + 1}`, name }; S.collections.push(c); for (const g of (ids || []).map(game)) g.collections.push(c.id); push(); return { ok: true, id: c.id }; },
    folderWatch: (id, on) => { S.folders.find((f) => f.id === id).watch = !!on; push(); return { ok: true }; },
    stats: () => ({ sessions: S.games.flatMap((g) => (g.sessions || []).map((s) => [g.id, s.start, s.minutes])) }),
    quickList: () => ({ look: S.settings.chrome && S.settings.chrome.look, games: S.games.filter((g) => !g.hidden && !g.notInstalled && !g.missing).map((g) => ({ id: g.id, name: g.name, cover: g.cover, source: g.source, platform: g.platform, total: g.total, lastPlayed: g.lastPlayed, running: S.running.some((r) => r.id === g.id) })) }),
    quickPlay: (id) => (id === 'g3' ? { error: 'The launch file was not found' } : { ok: true }),
    wallList: () => ({ main: [], morning: [], day: [], evening: [], night: [] }),
    scanStores: () => Object.fromEntries(['steam', 'epic', 'gog', 'ubisoft', 'ea', 'battlenet', 'xbox'].map((k) => [k, { installed: k === 'steam', total: 12, fresh: 0, names: [] }])),
    // add the games of a folder: the address sets what the "folder" holds (addfolder=3,1 is 3 sure, 1 unsure;
    // addfolder=roms is a folder of ROMs and no PC games; addfolder=cancel closes the folder picker)
    addFolder: async () => {
      const spec = q.get('addfolder') || '2,0';
      if (spec === 'cancel') return { ok: false };
      window.__emit('addfolder:progress', { id: 'fx', path: 'E:\\Stuff', phase: 'start' });
      await new Promise((r) => setTimeout(r, Number(q.get('slow') || 0)));
      if (spec === 'roms') return { ok: true, path: 'E:\\Stuff', added: 0, names: [], unsure: 0, have: 0, roms: 120 };
      const [sure, unsure] = spec.split(',').map(Number);
      const names = Array.from({ length: sure }, (_, i) => `Folder Game ${i + 1}`);
      for (const name of names) S.games.push({ ...S.games[0], id: `new${S.games.length}`, name, source: 'folder', sessions: [], total: 0, lastPlayed: null, added: Date.now(), favourite: false, collections: [], status: '', hidden: false, missing: false });
      for (let i = 0; i < unsure; i++) S.found.push({ key: `exe:u${i}`, name: `Maybe Game ${i}`, source: 'folder', exe: `E:\\Stuff\\m${i}.exe`, installDir: `E:\\Stuff\\m${i}`, reason: 'Not sure', foundAt: Date.now() });
      if (!S.folders.some((f) => f.path === 'E:\\Stuff')) S.folders.push({ id: `f${S.folders.length + 1}`, path: 'E:\\Stuff', lastScan: Date.now(), watch: false });
      push();
      return { ok: true, path: 'E:\\Stuff', added: names.length, names, unsure, have: 0, roms: 0 };
    },
    // the Add games menu: the address picks the item (menu=folder | roms | manual)
    addMenu: () => { const m = q.get('menu'); if (m) setTimeout(() => window.__emit('menu', m === 'roms' ? { action: 'go', view: 'roms' } : { action: m === 'folder' ? 'addFolder' : 'addManual' }), 20); return { ok: true }; },
    romsPick: () => ({ ok: true, path: q.get('romdir') || 'F:\\Emulation\\roms' }),
    romsScan: async (a) => {
      window.__emit('roms:progress', { phase: 'files', dirs: 12, files: 340 });
      await new Promise((r) => setTimeout(r, Number(q.get('slow') || 30)));
      return romScan(a);
    },
    romsAdd: ({ path, assign, skip, watch }) => {
      const res = romScan({ path, assign });
      let added = 0;
      for (const sy of res.systems) {
        if (skip.includes(sy.id)) continue;
        for (let i = 0; i < Math.min(3, sy.games); i++, added++) S.games.push({ ...S.games[0], id: `rom${S.games.length}`, name: `${sy.sample[i] || 'Game'}`, source: 'emulator', system: sy.id, platform: sy.short, rom: `${path}\\${sy.id}\\${i}.bin`, exe: '', uri: '', cover: null, sessions: [], total: 0, lastPlayed: null, added: Date.now(), favourite: false, collections: [], status: '', hidden: false, missing: false });
      }
      if (!S.romFolders.some((r) => r.path === path)) S.romFolders.push({ id: `rf${S.romFolders.length + 2}`, path, kind: 'auto', watch, assign, skip, counts: {}, count: added, lastScan: Date.now() });
      push();
      return { ok: true, added };
    },
    romsRescan: () => ({ ok: true, added: 0, total: 30, unknown: 0 }),
    romsWatch: (id, on) => { S.romFolders.find((r) => r.id === id).watch = !!on; push(); return { ok: true }; },
    emuSet: (sys, v) => {
      if (v === 'pick') { if (q.get('pick') === 'cancel') return { ok: false }; settings.emulators[sys] = { id: 'custom', exe: 'C:\\Tools\\MyEmu\\myemu.exe', args: '"{rom}"' }; }
      else if (!v) delete settings.emulators[sys];
      else { const [id, exe, core] = v.split('|'); settings.emulators[sys] = { id, exe, ...(core ? { core } : {}) }; }
      push();
      return { ok: true };
    },
    emuGame: (id, v) => { const g = game(id); if (!v) delete g.emu; else if (v === 'pick') g.emu = { id: 'custom', exe: 'C:\\Tools\\Other\\other.exe' }; else { const [eid, exe, core] = v.split('|'); g.emu = { id: eid, exe, ...(core ? { core } : {}) }; } push(); return { ok: true }; },
    emuInfo: (ids) => ids.map((id) => sysInfo(id)),
    emuRefresh: () => ({ ok: true, found: 3 }),
    emuArgs: (sys, args) => { settings.emulators[sys].args = args; push(); return { ok: true }; },
    offerDefaults: (yes) => { if (yes) { settings.wallpaper.source = settings.wallpaper.source === 'off' ? 'art' : settings.wallpaper.source; if (S.app.autoStart) settings.startWithWindows = true; } settings.offers.defaults14 = 'done'; push(); return { ok: true }; },
  };
  const on = (ch) => (cb) => { subs[ch].push(cb); return () => {}; };
  window.rack = new Proxy({ onState: on('state'), onToast: on('toast'), onTheme: on('theme'), onScanProgress: on('scan:progress'), onMenu: on('menu'), onGo: on('go'), onQuickShow: on('quick:show'), onRomsProgress: on('roms:progress'), onAddFolderProgress: on('addfolder:progress') }, {
    get: (t, k) => t[k] || ((...a) => { window.__log.push([k, ...a]); return Promise.resolve(impl[k] ? impl[k](...a) : { ok: true }); }),
  });
  window.__impl = impl;
  window.RACK_COVER_BASE = 'covers/';
  window.RACK_THUMB_BASE = 'covers/';
  window.RACK_HERO_BASE = 'heroes/';
})();
