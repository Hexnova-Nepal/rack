// Emulators: which ones Rack knows, where to find them on this PC, and how to start a game with each.
//
// The program names and command lines follow Playnite's emulator definitions (MIT licence,
// github.com/JosefNemec/Playnite) and each emulator's own documentation. In a command line,
// {rom} is the game's file and {core} the RetroArch core for its system.
'use strict';
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const { system } = require('./systems');

const EMULATORS = [
  { id: 'retroarch', name: 'RetroArch', exe: /^retroarch\.exe$/i, args: '-f -L "{core}" "{rom}"', site: 'https://www.retroarch.com/?page=platforms', m3u: true, dirs: ['retroarch-win64', 'retroarch'] },
  { id: 'duckstation', name: 'DuckStation', exe: /^duckstation-qt.*\.exe$/i, args: '-batch -fullscreen "{rom}"', systems: ['psx'], site: 'https://www.duckstation.org/', m3u: true, dirs: ['duckstation'] },
  { id: 'pcsx2', name: 'PCSX2', exe: /^pcsx2-qt.*\.exe$/i, args: '-batch -fullscreen -- "{rom}"', systems: ['ps2'], site: 'https://pcsx2.net/downloads/', dirs: ['pcsx2'] },
  { id: 'ppsspp', name: 'PPSSPP', exe: /^ppssppwindows(64)?\.exe$/i, args: '"{rom}" --pause-menu-exit --fullscreen', systems: ['psp'], site: 'https://www.ppsspp.org/download/', dirs: ['ppsspp'] },
  { id: 'rpcs3', name: 'RPCS3', exe: /^rpcs3\.exe$/i, args: '--no-gui "{rom}"', systems: ['ps3'], site: 'https://rpcs3.net/download', dirs: ['rpcs3'] },
  { id: 'dolphin', name: 'Dolphin', exe: /^dolphin\.exe$/i, args: '-b -e "{rom}"', systems: ['gc', 'wii'], site: 'https://dolphin-emu.org/download/', m3u: true, dirs: ['dolphin', 'dolphin-x64', 'dolphin emulator'] },
  { id: 'cemu', name: 'Cemu', exe: /^cemu\.exe$/i, args: '-g "{rom}" -f', systems: ['wiiu'], site: 'https://cemu.info/', dirs: ['cemu'] },
  { id: 'azahar', name: 'Azahar', exe: /^azahar\.exe$/i, args: '"{rom}"', systems: ['n3ds'], site: 'https://azahar-emu.org/', dirs: ['azahar'] },
  { id: 'lime3ds', name: 'Lime3DS', exe: /^lime3ds(-gui)?\.exe$/i, args: '"{rom}"', systems: ['n3ds'], dirs: ['lime3ds'] },
  { id: 'citra', name: 'Citra', exe: /^citra-qt\.exe$/i, args: '"{rom}"', systems: ['n3ds'], dirs: ['citra'] },
  { id: 'melonds', name: 'melonDS', exe: /^melonds\.exe$/i, args: '"{rom}" -f', systems: ['nds'], site: 'https://melonds.kuribo64.net/downloads.php', dirs: ['melonds'] },
  { id: 'desmume', name: 'DeSmuME', exe: /^desmume.*\.exe$/i, args: '"{rom}"', systems: ['nds'], dirs: ['desmume'] },
  { id: 'mgba', name: 'mGBA', exe: /^mgba\.exe$/i, args: '-f "{rom}"', systems: ['gba', 'gb', 'gbc'], site: 'https://mgba.io/downloads.html', dirs: ['mgba'] },
  { id: 'ryujinx', name: 'Ryujinx', exe: /^ryujinx(\.ava)?\.exe$/i, args: '--fullscreen "{rom}"', systems: ['switch'], dirs: ['ryujinx', 'ryubing'] },
  { id: 'eden', name: 'Eden', exe: /^eden\.exe$/i, args: '-f -g "{rom}"', systems: ['switch'], dirs: ['eden'] },
  { id: 'citron', name: 'Citron', exe: /^citron\.exe$/i, args: '"{rom}"', systems: ['switch'], dirs: ['citron'] },
  { id: 'sudachi', name: 'Sudachi', exe: /^sudachi\.exe$/i, args: '"{rom}"', systems: ['switch'], dirs: ['sudachi'] },
  { id: 'suyu', name: 'Suyu', exe: /^suyu\.exe$/i, args: '"{rom}"', systems: ['switch'], dirs: ['suyu'] },
  { id: 'yuzu', name: 'yuzu', exe: /^yuzu\.exe$/i, args: '"{rom}"', systems: ['switch'], dirs: ['yuzu'] },
  { id: 'xemu', name: 'xemu', exe: /^xemu\.exe$/i, args: '-dvd_path "{rom}" -full-screen', systems: ['xbox'], site: 'https://xemu.app/', dirs: ['xemu'] },
  { id: 'xenia', name: 'Xenia', exe: /^xenia(_canary|_edge)?\.exe$/i, args: '"{rom}"', systems: ['x360'], site: 'https://xenia.jp/', dirs: ['xenia', 'xenia_canary', 'xenia canary', 'xenia edge'] },
  { id: 'flycast', name: 'Flycast', exe: /^flycast\.exe$/i, args: '"{rom}"', systems: ['dreamcast'], site: 'https://github.com/flyinghead/flycast/releases', dirs: ['flycast'] },
  { id: 'redream', name: 'Redream', exe: /^redream\.exe$/i, args: '"{rom}"', systems: ['dreamcast'], dirs: ['redream'] },
  { id: 'rmg', name: "Rosalie's Mupen GUI", exe: /^rmg\.exe$/i, args: '--fullscreen --quit-after-emulation "{rom}"', systems: ['n64'], dirs: ['rmg', 'rosalie', "rosalie's mupen gui"] },
  { id: 'simple64', name: 'simple64', exe: /^simple64-gui\.exe$/i, args: '--nogui "{rom}"', systems: ['n64'], dirs: ['simple64'] },
  { id: 'project64', name: 'Project64', exe: /^project64\.exe$/i, args: '"{rom}"', systems: ['n64'], dirs: ['project64', 'project64 3.0'] },
  { id: 'snes9x', name: 'Snes9x', exe: /^snes9x(-x64)?\.exe$/i, args: '"{rom}" -fullscreen', systems: ['snes'], dirs: ['snes9x'] },
  { id: 'bsnes', name: 'bsnes', exe: /^bsnes\.exe$/i, args: '--fullscreen "{rom}"', systems: ['snes'], dirs: ['bsnes'] },
  { id: 'mesen', name: 'Mesen', exe: /^mesen\.exe$/i, args: '/fullscreen "{rom}"', systems: ['nes', 'fds', 'snes', 'gb', 'gbc', 'pce', 'pcecd'], dirs: ['mesen'] },
  { id: 'blastem', name: 'BlastEm', exe: /^blastem\.exe$/i, args: '-fullscreen "{rom}"', systems: ['genesis'], dirs: ['blastem'] },
  { id: 'ymir', name: 'Ymir', exe: /^ymir-sdl3\.exe$/i, args: '-d "{rom}" -f', systems: ['saturn'], dirs: ['ymir'] },
  { id: 'stella', name: 'Stella', exe: /^stella\.exe$/i, args: '-fullscreen 1 "{rom}"', systems: ['atari2600'], dirs: ['stella'] },
  { id: 'mednafen', name: 'Mednafen', exe: /^mednafen\.exe$/i, args: '"{rom}"', systems: ['psx', 'saturn', 'pce', 'pcecd', 'lynx', 'ngp', 'ngpc', 'ws', 'wsc', 'vb', 'gb', 'gbc', 'gba', 'nes', 'snes', 'sms', 'gg', 'genesis'], m3u: true, dirs: ['mednafen'] },
];
const BY_ID = new Map(EMULATORS.map((e) => [e.id, e]));

/** RetroArch cores for each system, best first. The core file is cores\<name>_libretro.dll. */
const CORES = {
  nes: ['mesen', 'nestopia', 'fceumm', 'quicknes'], fds: ['mesen', 'fceumm', 'nestopia'],
  snes: ['snes9x', 'bsnes', 'mesen-s', 'bsnes_hd_beta', 'snes9x2010'], n64: ['mupen64plus_next', 'parallel_n64'],
  gb: ['gambatte', 'sameboy', 'mgba', 'gearboy'], gbc: ['gambatte', 'sameboy', 'mgba', 'gearboy'], gba: ['mgba', 'vba_next', 'vbam', 'gpsp'],
  nds: ['melondsds', 'melonds', 'desmume'], n3ds: ['citra', 'panda3ds'], gc: ['dolphin'], wii: ['dolphin'], vb: ['mednafen_vb'],
  sms: ['genesis_plus_gx', 'picodrive', 'gearsystem', 'smsplus'], gg: ['genesis_plus_gx', 'gearsystem', 'smsplus'],
  genesis: ['genesis_plus_gx', 'picodrive', 'blastem'], segacd: ['genesis_plus_gx', 'picodrive'], s32x: ['picodrive'],
  saturn: ['mednafen_saturn', 'kronos', 'yabasanshiro', 'yabause'], dreamcast: ['flycast'],
  psx: ['swanstation', 'mednafen_psx_hw', 'mednafen_psx', 'pcsx_rearmed'], ps2: ['pcsx2', 'play'], psp: ['ppsspp'],
  atari2600: ['stella', 'stella2014'], atari7800: ['prosystem'], lynx: ['handy', 'mednafen_lynx'],
  pce: ['mednafen_pce_fast', 'mednafen_pce', 'mednafen_supergrafx'], pcecd: ['mednafen_pce_fast', 'mednafen_pce', 'mednafen_supergrafx'],
  ngp: ['mednafen_ngp', 'race'], ngpc: ['mednafen_ngp', 'race'], ws: ['mednafen_wswan'], wsc: ['mednafen_wswan'],
};
const CORE_NAMES = {
  mesen: 'Mesen', nestopia: 'Nestopia', fceumm: 'FCEUmm', quicknes: 'QuickNES', snes9x: 'Snes9x', bsnes: 'bsnes', 'mesen-s': 'Mesen-S', bsnes_hd_beta: 'bsnes-hd', snes9x2010: 'Snes9x 2010',
  mupen64plus_next: 'Mupen64Plus-Next', parallel_n64: 'ParaLLEl N64', gambatte: 'Gambatte', sameboy: 'SameBoy', mgba: 'mGBA', gearboy: 'Gearboy', vba_next: 'VBA Next', vbam: 'VBA-M', gpsp: 'gpSP',
  melondsds: 'melonDS DS', melonds: 'melonDS', desmume: 'DeSmuME', citra: 'Citra', panda3ds: 'Panda3DS', dolphin: 'Dolphin', mednafen_vb: 'Beetle VB', genesis_plus_gx: 'Genesis Plus GX',
  picodrive: 'PicoDrive', gearsystem: 'Gearsystem', smsplus: 'SMS Plus GX', blastem: 'BlastEm', mednafen_saturn: 'Beetle Saturn', kronos: 'Kronos', yabasanshiro: 'YabaSanshiro', yabause: 'Yabause',
  flycast: 'Flycast', swanstation: 'SwanStation', mednafen_psx_hw: 'Beetle PSX HW', mednafen_psx: 'Beetle PSX', pcsx_rearmed: 'PCSX ReARMed', pcsx2: 'LRPS2', play: 'Play!', ppsspp: 'PPSSPP',
  stella: 'Stella', stella2014: 'Stella 2014', prosystem: 'ProSystem', handy: 'Handy', mednafen_lynx: 'Beetle Lynx', mednafen_pce_fast: 'Beetle PCE Fast', mednafen_pce: 'Beetle PCE',
  mednafen_supergrafx: 'Beetle SuperGrafx', mednafen_ngp: 'Beetle NeoPop', race: 'RACE', mednafen_wswan: 'Beetle WonderSwan',
};
/** For each system, the emulators to try first. RetroArch counts only when it has a core for the system. */
const PREFER = {
  nes: ['retroarch', 'mesen', 'mednafen'], fds: ['retroarch', 'mesen'], snes: ['retroarch', 'snes9x', 'bsnes', 'mesen', 'mednafen'],
  n64: ['retroarch', 'rmg', 'simple64', 'project64'], gb: ['retroarch', 'mgba', 'mesen', 'mednafen'], gbc: ['retroarch', 'mgba', 'mesen', 'mednafen'], gba: ['retroarch', 'mgba', 'mednafen'],
  nds: ['melonds', 'retroarch', 'desmume'], n3ds: ['azahar', 'lime3ds', 'citra', 'retroarch'], gc: ['dolphin', 'retroarch'], wii: ['dolphin', 'retroarch'], wiiu: ['cemu'],
  switch: ['ryujinx', 'eden', 'citron', 'sudachi', 'suyu', 'yuzu'], vb: ['retroarch', 'mednafen'],
  sms: ['retroarch', 'mednafen'], gg: ['retroarch', 'mednafen'], genesis: ['retroarch', 'blastem', 'mednafen'], segacd: ['retroarch'], s32x: ['retroarch'],
  saturn: ['retroarch', 'ymir', 'mednafen'], dreamcast: ['flycast', 'retroarch', 'redream'],
  psx: ['duckstation', 'retroarch', 'mednafen'], ps2: ['pcsx2', 'retroarch'], psp: ['ppsspp', 'retroarch'], ps3: ['rpcs3'], xbox: ['xemu'], x360: ['xenia'],
  atari2600: ['retroarch', 'stella'], atari7800: ['retroarch'], lynx: ['retroarch', 'mednafen'],
  pce: ['retroarch', 'mesen', 'mednafen'], pcecd: ['retroarch', 'mesen', 'mednafen'], ngp: ['retroarch', 'mednafen'], ngpc: ['retroarch', 'mednafen'], ws: ['retroarch', 'mednafen'], wsc: ['retroarch', 'mednafen'],
};
/** The emulator to suggest downloading for a system, when none is found. Only official sites. */
const SUGGEST = {
  psx: 'duckstation', ps2: 'pcsx2', psp: 'ppsspp', ps3: 'rpcs3', gc: 'dolphin', wii: 'dolphin', wiiu: 'cemu', nds: 'melonds', n3ds: 'azahar',
  xbox: 'xemu', x360: 'xenia', dreamcast: 'flycast', gba: 'mgba', gb: 'mgba', gbc: 'mgba',
};
const suggestFor = (sys) => { const e = BY_ID.get(SUGGEST[sys] || 'retroarch'); return e && e.site && (e.id !== 'retroarch' || CORES[sys]) ? { id: e.id, name: e.name, site: e.site } : null; };
/** The download pages Rack may open. */
const SITES = EMULATORS.map((e) => e.site).filter(Boolean);

/** A path's last part, whichever slash it uses. */
const base = (p) => String(p || '').split(/[\\/]/).pop();
/** Which known emulator a program is, from its file name; null for an unknown program. */
const identify = (exe) => EMULATORS.find((e) => e.exe.test(base(exe))) || null;

/* ---------- finding them ---------- */

async function listDir(dir) { try { return await fsp.readdir(dir, { withFileTypes: true }); } catch { return []; } }
/** A folder named for an emulator: "duckstation", "RetroArch-Win64", "dolphin-2512-x64", "Libretro.RetroArch_8wekyb3d8bbwe". */
const emulatorDir = (name) => {
  const n = name.toLowerCase();
  return EMULATORS.some((e) => e.dirs.some((d) => n === d || n.startsWith(d) || (d.length >= 5 && n.includes(d))));
};
/** A folder people keep emulators in. */
const HOLDER = /^(emu|emus|emulators?|emulation|emudeck|retro|retrogaming|retro ?games|consoles?|tools|apps|programs|portable( ?apps)?)$/i;
/** A folder that may hold one of those. */
const MAYBE = /^(games?|my games|roms?|gaming)$/i;
const SKIP = /^(\$|windows$|system32$|node_modules$|\.)/i;

/**
 * Looks for emulators on this PC: the folders Windows lists for installed programs, the usual
 * places people unzip emulators to, EmuDeck's folder, Scoop and WinGet's folders, Steam's RetroArch,
 * and folders next to your ROM folders. Returns [{ id, exe, cores? }], one per program found.
 * places: [{ dir, depth, picky }]. In a picky place only folders named for an emulator, or for
 * emulators in general ("Emulators", "Emulation"), are opened; budget limits how many folders are read.
 */
async function findEmulators({ places = [], programs = [], budget = 4000 } = {}) {
  const found = new Map(), real = new Set();
  let reads = 0;
  const take = async (exe) => {
    const e = identify(exe);
    if (!e || found.has(exe.toLowerCase())) return;
    try { if (!(await fsp.stat(exe)).isFile()) return; } catch { return; }
    // the same program reached by two paths (Scoop's "current" link) counts once
    let r = exe.toLowerCase();
    try { r = (await fsp.realpath(exe)).toLowerCase(); } catch { /* keep the path */ }
    if (real.has(r)) return;
    real.add(r);
    const item = { id: e.id, exe };
    if (e.id === 'retroarch') item.cores = await coresOf(exe);
    found.set(exe.toLowerCase(), item);
  };
  for (const p of programs) await take(p); // programs Windows already knows: installed ones
  const look = async (dir, depth, picky) => {
    if (reads++ > budget) return;
    const items = await listDir(dir);
    // Scoop keeps each version, and "current" points at the one in use
    const current = items.some((it) => it.isDirectory() && it.name.toLowerCase() === 'current');
    for (const it of items) {
      const full = path.join(dir, it.name);
      if (it.isFile()) { if (/\.exe$/i.test(it.name)) await take(full); continue; }
      if (!it.isDirectory() || SKIP.test(it.name) || (current && it.name.toLowerCase() !== 'current')) continue;
      if (emulatorDir(it.name) || HOLDER.test(it.name)) await look(full, 2, false);
      else if (picky) { if (MAYBE.test(it.name) && depth > 0) await look(full, depth - 1, true); }
      else if (depth > 0) await look(full, depth - 1, false);
    }
  };
  for (const pl of places) await look(pl.dir, pl.depth ?? 2, pl.picky !== false);
  return [...found.values()];
}

/** The RetroArch cores installed next to a retroarch.exe: ['snes9x', 'mgba', ...]. */
async function coresOf(exe) {
  const items = await listDir(path.join(path.dirname(exe), 'cores'));
  return items.filter((i) => i.isFile() && /_libretro\.dll$/i.test(i.name)).map((i) => i.name.replace(/_libretro\.dll$/i, '').toLowerCase());
}

/** The usual places on Windows: drives' top folders, Program Files, the user's folders, EmuDeck, Scoop, WinGet. */
function windowsPlaces({ drives = [], env = process.env, romFolders = [], steamLibraries = [], installed = [] } = {}) {
  const home = env.USERPROFILE || '', local = env.LOCALAPPDATA || '', roaming = env.APPDATA || '';
  const pf = [env.ProgramFiles, env['ProgramFiles(x86)'], env.ProgramW6432].filter(Boolean);
  const out = [];
  const add = (dir, depth, picky = true) => { if (dir && !out.some((p) => p.dir.toLowerCase() === dir.toLowerCase())) out.push({ dir, depth, picky }); };
  // folders that installers of emulators put them in
  for (const dir of installed) add(dir, 1, false);
  if (roaming) add(path.join(roaming, 'EmuDeck', 'Emulators'), 2, false);
  for (const lib of steamLibraries) add(path.join(lib, 'steamapps', 'common', 'RetroArch'), 1, false);
  if (home) {
    for (const sub of ['Emulators', 'Emulation', 'emudeck']) add(path.join(home, sub), 2, false);
    for (const sub of ['Desktop', 'Downloads', 'Documents', 'Games']) add(path.join(home, sub), 2, true);
    add(path.join(home, 'scoop', 'apps'), 1, true);
  }
  for (const p of pf) add(p, 1, true);
  if (local) { add(path.join(local, 'Programs'), 1, true); add(path.join(local, 'Microsoft', 'WinGet', 'Packages'), 1, true); }
  // emulators kept next to the ROMs: D:\Emulation\roms and D:\Emulation\emulators
  for (const r of romFolders) { add(path.dirname(r), 1, true); add(path.dirname(path.dirname(r)), 1, true); }
  for (const d of drives) add(d, 2, true);
  return out;
}

/* ---------- choosing one, and starting a game with it ---------- */

/**
 * The emulator a system's games start with: your choice for the system if it's still there, else
 * the first in PREFER that's on this PC (RetroArch only with a core for the system).
 * found: findEmulators()' list. choice: { id, exe, core?, args? } from Settings, or null.
 * Returns { id, name, exe, core?, args, m3u } or null.
 */
function pick(sys, found, choice) {
  const have = (id) => found.filter((f) => f.id === id);
  if (choice && choice.exe) {
    const e = BY_ID.get(choice.id) || identify(choice.exe);
    if (e && e.id === 'retroarch') {
      const f = found.find((x) => x.exe.toLowerCase() === choice.exe.toLowerCase());
      const cores = (f && f.cores) || [];
      const core = choice.core && (!cores.length || cores.includes(choice.core)) ? choice.core : (CORES[sys] || []).find((c) => cores.includes(c));
      if (core) return { id: e.id, name: e.name, exe: choice.exe, core, args: choice.args || e.args, m3u: true };
    } else if (e) return { id: e.id, name: e.name, exe: choice.exe, args: choice.args || e.args, m3u: !!e.m3u };
    else return { id: 'custom', name: base(choice.exe).replace(/\.exe$/i, ''), exe: choice.exe, args: choice.args || '"{rom}"', m3u: false };
  }
  for (const id of PREFER[sys] || []) {
    for (const f of have(id)) {
      if (id === 'retroarch') {
        const core = (CORES[sys] || []).find((c) => (f.cores || []).includes(c));
        if (core) return { id, name: 'RetroArch', exe: f.exe, core, args: BY_ID.get(id).args, m3u: true };
      } else return { id, name: BY_ID.get(id).name, exe: f.exe, args: BY_ID.get(id).args, m3u: !!BY_ID.get(id).m3u };
    }
  }
  return null;
}

/**
 * Every way this PC can play a system's games: [{ id, name, exe, core? }], for the choice in Settings.
 * Best first, the order Rack picks in, whatever order the folders were read in.
 */
function options(sys, found) {
  const out = [];
  for (const f of found) {
    const e = BY_ID.get(f.id);
    if (!e) continue;
    if (e.id === 'retroarch') { for (const c of (CORES[sys] || []).filter((x) => (f.cores || []).includes(x))) out.push({ id: e.id, name: e.name, exe: f.exe, core: c }); }
    else if ((e.systems || []).includes(sys)) out.push({ id: e.id, name: e.name, exe: f.exe });
  }
  const prefer = PREFER[sys] || [], cores = CORES[sys] || [];
  const rank = (o) => { const i = prefer.indexOf(o.id); return (i < 0 ? 99 : i) * 100 + (o.core ? cores.indexOf(o.core) : 0); };
  return out.map((o, i) => [o, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([o]) => o);
}

/** "RetroArch · Snes9x", "DuckStation" */
const label = (p) => (!p ? '' : p.core ? `${p.name} · ${CORE_NAMES[p.core] || p.core}` : p.name);

/**
 * The command for a game: { file, args: [..], cwd }. rom is the file to open (for a game of several
 * discs, a .m3u Rack wrote, when the emulator reads those).
 */
function command(p, rom) {
  const { splitArgs } = require('./launch');
  const dir = path.dirname(p.exe);
  const core = p.core ? path.join(dir, 'cores', `${p.core}_libretro.dll`) : '';
  const tpl = String(p.args || '').includes('{rom}') ? p.args : `${p.args || ''} "{rom}"`;
  const args = splitArgs(tpl).map((a) => a.replace(/\{rom\}/g, rom).replace(/\{core\}/g, core));
  return { file: p.exe, args, cwd: dir };
}

/** What a system needs set up before its games run, in a sentence, or ''. */
function needsNote(sys, p) {
  const s = system(sys);
  if (!s || !s.needs) return '';
  const where = p ? p.name : 'the emulator';
  return s.needs === 'BIOS' ? `Needs the console’s BIOS set up in ${where}` : `Needs the console’s ${s.needs} set up in ${where}`;
}

module.exports = { EMULATORS, CORES, CORE_NAMES, PREFER, SITES, identify, findEmulators, coresOf, windowsPlaces, pick, options, label, command, suggestFor, needsNote, emulator: (id) => BY_ID.get(id) || null };
