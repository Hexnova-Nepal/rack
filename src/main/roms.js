// Finds the games in a ROM folder: which console each file is for, which files make up one game,
// and a readable name for it.
//
// A file's console comes from, in order: a file type only that console uses (.sfc, .gba), what the
// file itself says (a disc's header, a cartridge's header, the files inside a .zip), and the name of
// a folder it sits in ("PS2", "Sega Saturn", "snes"). A disc made of several files counts once: a
// .cue and its .bin tracks, a .gdi and its tracks, a .m3u and the discs it lists, and discs named
// "(Disc 1)", "(Disc 2)" become one game.
'use strict';
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const { system, systemOfExt, systemOfFolder, accepts, ROM_EXTS, WEAK_EXTS } = require('./systems');

const SKIP_DIR = /^(bios|saves?|savestates?|states?|screenshots?|snaps?|media|images?|boxarts?|covers?|manuals?|videos?|downloaded_media|gamelists?|thumbnails|cheats|shaders|overlays|patches|system volume information|\$recycle\.bin|\.git|\.cache)$/i;
const LISTS = new Set(['m3u', 'cue', 'gdi', 'ccd', 'mds']);
const MAX_DEPTH = 6;
const MAX_FILES = 300000;

const extOf = (f) => path.extname(f).slice(1).toLowerCase();

/* ---------- reading a few bytes ---------- */

async function withFile(file, fn) {
  let fh;
  try { fh = await fsp.open(file, 'r'); return await fn(fh, (await fh.stat()).size); } catch { return null; } finally { if (fh) await fh.close().catch(() => {}); }
}
async function readAt(fh, pos, len) {
  const b = Buffer.alloc(len);
  const { bytesRead } = await fh.read(b, 0, len, pos);
  return b.subarray(0, bytesRead);
}
const ascii = (b, from, to) => b.toString('latin1', from, to);

/** True when the start of a file reads as plain text: a README saved as .md, a script saved as .vb. */
async function looksText(file) {
  const r = await withFile(file, async (fh) => readAt(fh, 0, 512));
  if (!r || !r.length) return true;
  let odd = 0;
  for (const c of r) if (c === 0 || (c < 9) || (c > 13 && c < 32)) odd++;
  return odd === 0;
}

/* ---------- what a disc or a cartridge says about itself ---------- */

const RAW = 2352;
const SYNC = Buffer.from([0x00, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0x00]);

/**
 * A reader of 2048-byte data sectors, for a plain image (2048 bytes a sector) or a raw one (2352).
 * Raw sectors of mode 2 keep their data 24 bytes in, of mode 1 16 bytes in.
 */
async function sectorReader(fh, start = 0) {
  const head = await readAt(fh, start, 16);
  const raw = head.length === 16 && head.subarray(0, 12).equals(SYNC);
  const dataAt = raw ? (head[15] === 2 ? 24 : 16) : 0;
  const size = raw ? RAW : 2048;
  return async (lba, len = 2048) => {
    if (!raw) return readAt(fh, start + lba * 2048, len);
    const parts = [];
    for (let i = 0; i * 2048 < len; i++) parts.push(await readAt(fh, start + (lba + i) * size + dataAt, Math.min(2048, len - i * 2048)));
    return Buffer.concat(parts);
  };
}

/**
 * What a CD or DVD image holds, from its first sectors: Sega CD and Saturn discs say so in sector 0;
 * PlayStation discs name the system in their ISO 9660 header, and SYSTEM.CNF tells a PS2 disc (BOOT2)
 * from a PS1 one (BOOT); PSP discs say "PSP GAME".
 */
async function discSystem(read) {
  const s0 = await read(0, 32);
  if (ascii(s0, 0, 14) === 'SEGADISCSYSTEM') return 'segacd';
  if (ascii(s0, 0, 15) === 'SEGA SEGASATURN') return 'saturn';
  const pvd = await read(16, 2048);
  if (pvd.length < 190 || ascii(pvd, 1, 6) !== 'CD001') return null;
  const sysId = ascii(pvd, 8, 40).trim();
  if (/PSP GAME/.test(sysId)) return 'psp';
  if (!/PLAYSTATION/.test(sysId)) return null;
  const lba = pvd.readUInt32LE(156 + 2), size = pvd.readUInt32LE(156 + 10);
  const dir = await read(lba, Math.min(size, 2048 * 4));
  for (let i = 0; i < dir.length;) {
    const len = dir[i];
    if (!len) { i = (Math.floor(i / 2048) + 1) * 2048; continue; }
    const n = dir[i + 32];
    const name = ascii(dir, i + 33, i + 33 + n);
    if (/^SYSTEM\.CNF/i.test(name)) {
      const text = ascii(await read(dir.readUInt32LE(i + 2), Math.min(dir.readUInt32LE(i + 10), 2048)), 0);
      return /BOOT2\s*=/i.test(text) ? 'ps2' : /BOOT\s*=/i.test(text) ? 'psx' : null;
    }
    i += len;
  }
  return null;
}

/** The key/value pairs of a PlayStation PARAM.SFO (PS3 discs, PSP and PS1 .pbp files). */
function readSfo(b) {
  if (!b || b.length < 20 || b.readUInt32BE(0) !== 0x00505346) return {};
  const keys = b.readUInt32LE(8), data = b.readUInt32LE(12), n = b.readUInt32LE(16), out = {};
  for (let i = 0; i < n && 20 + i * 16 + 16 <= b.length; i++) {
    const e = 20 + i * 16;
    const k0 = keys + b.readUInt16LE(e), k1 = b.indexOf(0, k0);
    const fmt = b.readUInt16LE(e + 2), len = b.readUInt32LE(e + 4), at = data + b.readUInt32LE(e + 12);
    if (k1 < 0 || at + len > b.length) continue;
    const key = ascii(b, k0, k1);
    out[key] = fmt === 0x0404 ? b.readUInt32LE(at) : b.toString('utf8', at, at + len).replace(/\0+$/, '');
  }
  return out;
}

/** The names of the files inside a .zip, from its central directory at the end. */
async function zipNames(fh, size) {
  const tail = await readAt(fh, Math.max(0, size - 65557), Math.min(size, 65557));
  const eocd = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0 || eocd + 22 > tail.length) return [];
  const count = tail.readUInt16LE(eocd + 10), cdSize = tail.readUInt32LE(eocd + 12), cdAt = tail.readUInt32LE(eocd + 16);
  if (cdSize > 4 << 20 || cdAt + cdSize > size) return [];
  const cd = await readAt(fh, cdAt, cdSize);
  const names = [];
  for (let i = 0, k = 0; k < count && i + 46 <= cd.length && cd.readUInt32LE(i) === 0x02014b50; k++) {
    const n = cd.readUInt16LE(i + 28), x = cd.readUInt16LE(i + 30), c = cd.readUInt16LE(i + 32);
    names.push(cd.toString('utf8', i + 46, i + 46 + n));
    i += 46 + n + x + c;
  }
  return names;
}

/** The first track of a .cue sheet: { file, mode }, file resolved next to the sheet. */
function cueTracks(text, dir) {
  const files = [];
  let cur = null;
  for (const line of String(text).split(/\r?\n/)) {
    const f = /^\s*FILE\s+(?:"([^"]+)"|(\S+))/i.exec(line);
    if (f) { cur = { file: path.resolve(dir, f[1] || f[2]), mode: null }; files.push(cur); continue; }
    const t = /^\s*TRACK\s+\d+\s+(\S+)/i.exec(line);
    if (t && cur && !cur.mode) cur.mode = t[1].toUpperCase();
  }
  return files;
}

/**
 * What a file says about which console it is for, or null. Only reads a few kilobytes.
 * cue: the .cue sheet's text, when the file is one.
 */
async function sniff(file, ext, cue) {
  if (ext === 'cue' || ext === 'ccd' || ext === 'mds') {
    let data = null;
    if (ext === 'cue') { const t = cueTracks(cue || '', path.dirname(file)).find((x) => x.mode && x.mode !== 'AUDIO'); data = t && t.file; }
    else data = file.replace(/\.(ccd|mds)$/i, ext === 'ccd' ? '.img' : '.mdf');
    if (!data) return null;
    return withFile(data, async (fh) => discSystem(await sectorReader(fh)));
  }
  return withFile(file, async (fh, size) => {
    const head = await readAt(fh, 0, 0x120);
    if (ext === 'pbp') {
      if (head.readUInt32BE(0) !== 0x00504250) return null;
      const at = head.readUInt32LE(8), end = head.readUInt32LE(12);
      const sfo = readSfo(await readAt(fh, at, Math.min(Math.max(0, end - at), 65536)));
      return sfo.CATEGORY === 'ME' ? 'psx' : 'psp';
    }
    if (ext === 'rvz' || ext === 'wia') {
      if (!/^(RVZ|WIA)\x01$/.test(ascii(head, 0, 4)) || head.length < 0x4c) return null;
      const t = head.readUInt32BE(0x48);
      return t === 1 ? 'gc' : t === 2 ? 'wii' : null;
    }
    if (ext === 'gcz') {
      if (head.length < 8 || head.readUInt32LE(0) !== 0xb10bc001) return null;
      return head.readUInt32LE(4) === 1 ? 'wii' : 'gc';
    }
    if (ext === 'chd') {
      if (ascii(head, 0, 8) !== 'MComprHD' || head.readUInt32BE(12) !== 5) return null;
      const meta = Number(head.readBigUInt64BE(48));
      const tag = meta > 0 && meta < size ? ascii(await readAt(fh, meta, 4), 0, 4) : '';
      return tag === 'CHGD' ? 'dreamcast' : null; // a GD-ROM; other discs need their folder's name
    }
    if (ext === 'zip') {
      const inner = (await zipNames(fh, size)).filter((n) => !/\/$/.test(n)).map((n) => systemOfExt(extOf(n))).filter(Boolean);
      return inner.length && inner.every((s) => s === inner[0]) ? inner[0] : null;
    }
    if (ext === 'wad') return head.length >= 8 && head.readUInt32BE(0) === 0x20 && /^(Is|ib)/.test(ascii(head, 4, 6)) ? 'wii' : null;
    // GameCube and Wii discs carry a magic number near the start; Dolphin's .ciso keeps the disc 32 KB in
    const at = ext === 'ciso' && ascii(head, 0, 4) === 'CISO' ? 0x8000 : 0;
    const disc = at ? await readAt(fh, at, 0x20) : head;
    if (disc.length >= 0x20 && disc.readUInt32BE(0x18) === 0x5d1c9ea3) return 'wii';
    if (disc.length >= 0x20 && disc.readUInt32BE(0x1c) === 0xc2339f3d) return 'gc';
    if (ext === 'ciso') return null;
    // Mega Drive and 32X cartridges say "SEGA" at 0x100
    if ((ext === 'bin' || ext === 'md' || ext === 'gen') && /^SEGA/.test(ascii(head, 0x100, 0x104)) && !head.subarray(0, 12).equals(SYNC)) return /32X/.test(ascii(head, 0x100, 0x110)) ? 's32x' : 'genesis';
    if (!['iso', 'bin', 'img', 'mdf', 'xiso'].includes(ext)) return null;
    const s = await discSystem(await sectorReader(fh));
    if (s) return s;
    // Xbox and Xbox 360 discs: "MICROSOFT*XBOX*MEDIA" where the game's part of the disc starts
    const xbox = async (off) => off + 20 <= size && ascii(await readAt(fh, off, 20), 0, 20) === 'MICROSOFT*XBOX*MEDIA';
    if (await xbox(0xfda0000) || await xbox(0x2090000)) return 'x360';
    if (await xbox(0x10000) || await xbox(0x18310000)) return 'xbox';
    return null;
  });
}

/* ---------- names ---------- */

const REGION = /^(USA|Europe|Japan|World|Korea|Asia|Australia|Brazil|Canada|China|France|Germany|Hong Kong|Italy|Netherlands|Russia|Scandinavia|Spain|Sweden|Taiwan|UK|En|Fr|De|Es|It|Ja|Nl|Pt|Sv|No|Da|Fi|Zh|Ko|Pl|Ru)(,\s*[A-Z][\w ]*)*$/;

/**
 * A readable name from a ROM's file name, the way No-Intro and Redump write them:
 * "Legend of Zelda, The - A Link to the Past (USA) (Rev 1)" -> { title: "The Legend of Zelda: A Link to the Past", tags: ["USA", "Rev 1"], disc: null }
 */
function romName(base) {
  let s = String(base).trim();
  if (!/\s/.test(s) && /[_.]/.test(s)) s = s.replace(/[_.]+/g, ' ');
  const tags = [];
  let disc = null;
  s = s.replace(/\s*[([]([^)\]]*)[)\]]/g, (_m, t) => {
    const d = /^(?:disc|disk|cd)\s*(\d+)/i.exec(t.trim());
    if (d) disc = Number(d[1]); else if (t.trim() && t.trim() !== '!') tags.push(t.trim());
    return ' ';
  });
  s = s.replace(/\s{2,}/g, ' ').replace(/\s*-\s*$/, '').trim();
  // No-Intro moves an article to the end: "Legend of Zelda, The - A Link to the Past"
  s = s.replace(/^(.+?), (The|A|An)(?=$| - |: )/, '$2 $1');
  s = s.replace(/ - /g, ': ');
  return { title: s || String(base), tags, disc };
}
const regionOf = (tags) => tags.find((t) => REGION.test(t)) || '';

/* ---------- folder games: PS3 discs and Wii U games kept as folders ---------- */

async function folderGame(dir, names) {
  const has = (n) => names.some((x) => x.toLowerCase() === n);
  if (has('ps3_game')) {
    const eboot = path.join(dir, 'PS3_GAME', 'USRDIR', 'EBOOT.BIN');
    if (!fs.existsSync(eboot)) return null;
    const sfo = readSfo(await fsp.readFile(path.join(dir, 'PS3_GAME', 'PARAM.SFO')).catch(() => null));
    return { system: 'ps3', rom: eboot, title: (sfo.TITLE || path.basename(dir)).replace(/\s+/g, ' ').trim(), tags: [], folder: dir };
  }
  if (has('code') && has('meta')) {
    let rpx = null;
    try { rpx = (await fsp.readdir(path.join(dir, 'code'))).find((n) => /\.rpx$/i.test(n)); } catch { /* not a game */ }
    if (!rpx) return null;
    const xml = await fsp.readFile(path.join(dir, 'meta', 'meta.xml'), 'utf8').catch(() => '');
    const t = /<longname_en[^>]*>([^<]+)</i.exec(xml);
    return { system: 'wiiu', rom: path.join(dir, 'code', rpx), title: t ? t[1].replace(/\s+/g, ' ').trim() : path.basename(dir), tags: [], folder: dir };
  }
  return null;
}

/* ---------- the scan ---------- */

/**
 * Every game in a ROM folder.
 * opts.assign: { folder: system } for folders whose system you chose yourself
 * Returns { games: [{ system, name, title, tags, rom, discs, files, folder? }], unknown: [{ dir, files }], dirs }.
 */
async function scanRoms(root, { assign = {}, signal = {}, onProgress = () => {} } = {}) {
  const files = [], folderGames = [];
  let dirs = 0;
  const assigned = new Map(Object.entries(assign || {}).map(([k, v]) => [path.normalize(k).toLowerCase(), v]));
  async function walk(dir, depth) {
    if (signal.stopped || files.length > MAX_FILES) return;
    let items;
    try { items = await fsp.readdir(dir, { withFileTypes: true }); } catch { return; }
    dirs++;
    if (dirs % 200 === 0) onProgress({ dirs, files: files.length });
    if (depth > 0) {
      const g = await folderGame(dir, items.filter((e) => e.isDirectory()).map((e) => e.name));
      if (g) { folderGames.push(g); return; }
    }
    for (const e of items) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) { if (depth < MAX_DEPTH && !SKIP_DIR.test(e.name) && !e.name.startsWith('$')) await walk(full, depth + 1); continue; }
      if (!e.isFile()) continue;
      const ext = extOf(e.name);
      if (ROM_EXTS.has(ext) || LISTS.has(ext)) files.push({ file: full, dir, ext, base: path.basename(e.name, path.extname(e.name)) });
    }
  }
  await walk(root, 0);

  // the system a folder stands for: one you chose, or the nearest folder name that means one
  const rootLow = path.normalize(root).toLowerCase();
  const folderMemo = new Map();
  const systemOfDir = (dir) => {
    if (folderMemo.has(dir)) return folderMemo.get(dir);
    let s = null;
    for (let d = dir; ; d = path.dirname(d)) {
      const low = path.normalize(d).toLowerCase();
      if (assigned.has(low)) { s = assigned.get(low); break; }
      if (low.length < rootLow.length) break;
      s = systemOfFolder(path.basename(d));
      if (s || low === rootLow || path.dirname(d) === d) break;
    }
    folderMemo.set(dir, s);
    return s;
  };

  // files a list names are parts of a game, not games of their own
  const used = new Set(), cueText = new Map(), parts = new Map(); // list file -> the files it names
  const key = (f) => path.normalize(f).toLowerCase();
  for (const f of files.filter((x) => LISTS.has(x.ext))) {
    let named = [];
    if (f.ext === 'ccd') named = ['.img', '.sub'].map((e) => f.file.replace(/\.ccd$/i, e));
    else if (f.ext === 'mds') named = [f.file.replace(/\.mds$/i, '.mdf')];
    else {
      let text = '';
      try { text = await fsp.readFile(f.file, 'latin1'); } catch { continue; }
      if (text.length > 200000) continue;
      if (f.ext === 'cue') { cueText.set(f.file, text); named = cueTracks(text, f.dir).map((t) => t.file); }
      if (f.ext === 'gdi') for (const line of text.split(/\r?\n/).slice(1)) { const m = /^\s*\d+\s+\d+\s+\d+\s+\d+\s+(?:"([^"]+)"|(\S+))/.exec(line); if (m) named.push(path.resolve(f.dir, m[1] || m[2])); }
      if (f.ext === 'm3u') for (const line of text.split(/\r?\n/)) { const l = line.trim(); if (l && !l.startsWith('#')) named.push(path.resolve(f.dir, l)); }
    }
    parts.set(f.file, named);
    for (const n of named) used.add(key(n));
  }
  // every file of a game: a list, the files it names, and what those name in turn (a .m3u of .cue sheets)
  const byKey = new Map(files.map((x) => [key(x.file), x.file]));
  const allParts = (file, seen = new Set()) => {
    if (seen.has(key(file))) return [];
    seen.add(key(file));
    return [file, ...(parts.get(file) || []).flatMap((n) => allParts(byKey.get(key(n)) || n, seen))];
  };

  const found = [], unknown = new Map();
  for (const f of files) {
    if (used.has(key(f.file))) continue;
    if (signal.stopped) break;
    let sys = systemOfExt(f.ext);
    if (sys && WEAK_EXTS.has(f.ext)) {
      if (f.ext === 'wad') sys = (await sniff(f.file, f.ext)) || null;
      else if (await looksText(f.file)) sys = null; // a README.md next to Genesis games is still a README
      if (!sys) continue;
    }
    if (!sys) {
      const folderSys = systemOfDir(f.dir);
      // a .m3u is for the system of the first disc it lists
      let probe = f;
      if (f.ext === 'm3u') { const first = (parts.get(f.file) || [])[0]; probe = first ? { file: first, ext: extOf(first) } : f; if (first && extOf(first) === 'cue') cueText.set(first, await fsp.readFile(first, 'latin1').catch(() => '')); }
      // a disc's own header beats the folder's name: a Wii disc filed under GameCube stays a Wii disc
      const own = systemOfExt(probe.ext) || await sniff(probe.file, probe.ext, cueText.get(probe.file));
      sys = own && (accepts(own, f.ext) || f.ext === 'cue' || f.ext === 'ccd' || f.ext === 'mds' || f.ext === 'zip') ? own
        : folderSys && accepts(folderSys, f.ext) ? folderSys : null;
    }
    if (!sys) {
      // a .bin or .img that no list names, or a disc Rack can't read: the player picks its system
      if (!['bin', 'img'].includes(f.ext) || systemOfDir(f.dir)) {
        const u = unknown.get(f.dir) || [];
        u.push(path.basename(f.file));
        unknown.set(f.dir, u);
      }
      continue;
    }
    if (f.ext === 'm3u' || f.ext === 'cue' || f.ext === 'gdi' || f.ext === 'ccd' || f.ext === 'mds' || accepts(sys, f.ext) || systemOfExt(f.ext) === sys) {
      found.push({ ...f, system: sys, ...romName(f.base) });
    }
  }

  // discs of one game ("(Disc 1)", "(Disc 2)") become one game that starts at disc 1
  const groups = new Map();
  for (const g of found) {
    const k = g.disc ? `${g.dir}|${g.system}|${g.title.toLowerCase()}|${g.tags.join(',').toLowerCase()}` : `${g.file}`;
    const list = groups.get(k) || [];
    list.push(g);
    groups.set(k, list);
  }
  const games = [];
  for (const list of groups.values()) {
    list.sort((a, b) => (a.disc || 0) - (b.disc || 0));
    const first = list[0];
    const discs = list.length > 1 ? list.map((x) => x.file) : [];
    const mine = new Set();
    for (const x of list) for (const p of allParts(x.file)) mine.add(p);
    games.push({ system: first.system, title: first.title, tags: first.tags, rom: first.file, discs, files: [...mine] });
  }
  for (const g of folderGames) games.push({ system: g.system, title: g.title, tags: g.tags, rom: g.rom, discs: [], files: [], folder: g.folder });

  // the same title twice on one system (two regions, a revision): the tags tell them apart
  const byTitle = new Map();
  for (const g of games) { const k = `${g.system}|${g.title.toLowerCase()}`; byTitle.set(k, (byTitle.get(k) || 0) + 1); }
  for (const g of games) {
    const twice = byTitle.get(`${g.system}|${g.title.toLowerCase()}`) > 1;
    g.name = twice && g.tags.length ? `${g.title} (${g.tags.join(', ')})` : g.title;
    g.region = regionOf(g.tags);
  }
  games.sort((a, b) => a.system.localeCompare(b.system) || a.name.localeCompare(b.name, undefined, { numeric: true }));
  onProgress({ dirs, files: files.length, done: true });
  return {
    games,
    unknown: [...unknown].map(([dir, list]) => ({ dir, files: list.length, sample: list.slice(0, 3) })),
    dirs, stopped: !!signal.stopped,
  };
}

/** Counts of games by system: { snes: 12, psx: 3 }. */
const countBySystem = (games) => games.reduce((o, g) => { o[g.system] = (o[g.system] || 0) + 1; return o; }, {});

module.exports = { scanRoms, sniff, romName, readSfo, cueTracks, countBySystem, discSystem, sectorReader, systemLabel: (id) => (system(id) || {}).short || id };
