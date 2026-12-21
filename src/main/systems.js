// The consoles Rack knows, how to recognise their games, and where their box art lives.
//
// exts:    file types that belong to this system alone
// shared:  file types it also uses, which other systems use too (disc images, archives). A file of
//          one of these types counts for this system only when its folder's name or its contents say so
// folders: folder names that mean this system, written lower-case with only letters and digits.
//          They cover the names EmulationStation, EmuDeck and RetroArch's playlists use
// art:     the system's name in the libretro thumbnail collections
// needs:   what the player has to set up in the emulator first (a BIOS, keys), or null
'use strict';

const CART = ['zip', '7z'];
const SYSTEMS = [
  { id: 'nes', short: 'NES', name: 'Nintendo Entertainment System', exts: ['nes', 'unf', 'unif'], shared: CART, folders: ['nes', 'famicom', 'fc', 'nintendoentertainmentsystem', 'nintendonintendoentertainmentsystem'], art: 'Nintendo - Nintendo Entertainment System' },
  { id: 'fds', short: 'FDS', name: 'Famicom Disk System', exts: ['fds'], shared: CART, folders: ['fds', 'famicomdisksystem', 'nintendofamilycomputerdisksystem'], art: 'Nintendo - Family Computer Disk System', needs: 'BIOS' },
  { id: 'snes', short: 'SNES', name: 'Super Nintendo', exts: ['sfc', 'smc', 'fig', 'swc', 'bs'], shared: CART, folders: ['snes', 'sfc', 'snesna', 'supernintendo', 'superfamicom', 'supernes', 'supernintendoentertainmentsystem', 'nintendosupernintendoentertainmentsystem'], art: 'Nintendo - Super Nintendo Entertainment System' },
  { id: 'n64', short: 'N64', name: 'Nintendo 64', exts: ['n64', 'z64', 'v64', 'ndd'], shared: CART, folders: ['n64', 'nintendo64', 'nintendonintendo64'], art: 'Nintendo - Nintendo 64' },
  { id: 'gb', short: 'Game Boy', name: 'Game Boy', exts: ['gb'], shared: CART, folders: ['gb', 'gameboy', 'nintendogameboy'], art: 'Nintendo - Game Boy' },
  { id: 'gbc', short: 'GBC', name: 'Game Boy Color', exts: ['gbc', 'cgb'], shared: CART, folders: ['gbc', 'gameboycolor', 'nintendogameboycolor'], art: 'Nintendo - Game Boy Color' },
  { id: 'gba', short: 'GBA', name: 'Game Boy Advance', exts: ['gba', 'agb'], shared: CART, folders: ['gba', 'gameboyadvance', 'nintendogameboyadvance'], art: 'Nintendo - Game Boy Advance' },
  { id: 'nds', short: 'DS', name: 'Nintendo DS', exts: ['nds', 'dsi'], shared: CART, folders: ['nds', 'ds', 'nintendods', 'nintendonintendods'], art: 'Nintendo - Nintendo DS' },
  { id: 'n3ds', short: '3DS', name: 'Nintendo 3DS', exts: ['3ds', 'cci', 'cxi', '3dsx', 'zcci'], shared: [], folders: ['3ds', 'n3ds', 'nintendo3ds', 'nintendonintendo3ds'], art: 'Nintendo - Nintendo 3DS' },
  { id: 'gc', short: 'GameCube', name: 'GameCube', exts: ['gcm', 'tgc'], shared: ['iso', 'rvz', 'gcz', 'ciso', 'wia', 'm3u'], folders: ['gc', 'ngc', 'gamecube', 'nintendogamecube'], art: 'Nintendo - GameCube' },
  { id: 'wii', short: 'Wii', name: 'Wii', exts: ['wbfs', 'wad'], shared: ['iso', 'rvz', 'gcz', 'ciso', 'wia'], folders: ['wii', 'nintendowii'], art: 'Nintendo - Wii' },
  { id: 'wiiu', short: 'Wii U', name: 'Wii U', exts: ['wud', 'wux', 'wua', 'rpx'], shared: [], folders: ['wiiu', 'nintendowiiu'], art: 'Nintendo - Wii U' },
  { id: 'switch', short: 'Switch', name: 'Nintendo Switch', exts: ['nsp', 'xci', 'nsz', 'xcz'], shared: [], folders: ['switch', 'nintendoswitch'], art: null, needs: 'keys and firmware' },
  { id: 'vb', short: 'Virtual Boy', name: 'Virtual Boy', exts: ['vb', 'vboy'], shared: CART, folders: ['virtualboy', 'vb', 'nintendovirtualboy'], art: 'Nintendo - Virtual Boy' },
  { id: 'sms', short: 'Master System', name: 'Sega Master System', exts: ['sms'], shared: CART, folders: ['sms', 'mastersystem', 'segamastersystem', 'markiii', 'segamastersystemmarkiii'], art: 'Sega - Master System - Mark III' },
  { id: 'gg', short: 'Game Gear', name: 'Sega Game Gear', exts: ['gg'], shared: CART, folders: ['gg', 'gamegear', 'segagamegear'], art: 'Sega - Game Gear' },
  { id: 'genesis', short: 'Genesis', name: 'Sega Genesis / Mega Drive', exts: ['md', 'gen', 'smd', 'sgd', '68k'], shared: ['bin', ...CART], folders: ['genesis', 'megadrive', 'md', 'segagenesis', 'segamegadrive', 'segamegadrivegenesis'], art: 'Sega - Mega Drive - Genesis' },
  { id: 'segacd', short: 'Sega CD', name: 'Sega CD / Mega-CD', exts: [], shared: ['cue', 'chd', 'iso', 'm3u'], folders: ['segacd', 'megacd', 'segamegacd', 'segamegacdsegacd'], art: 'Sega - Mega-CD - Sega CD', needs: 'BIOS' },
  { id: 's32x', short: '32X', name: 'Sega 32X', exts: ['32x'], shared: ['bin', ...CART], folders: ['32x', 'sega32x'], art: 'Sega - 32X' },
  { id: 'saturn', short: 'Saturn', name: 'Sega Saturn', exts: [], shared: ['cue', 'chd', 'ccd', 'mds', 'iso', 'm3u'], folders: ['saturn', 'segasaturn'], art: 'Sega - Saturn', needs: 'BIOS' },
  { id: 'dreamcast', short: 'Dreamcast', name: 'Sega Dreamcast', exts: ['gdi', 'cdi'], shared: ['chd', 'cue', 'm3u'], folders: ['dreamcast', 'dc', 'segadreamcast'], art: 'Sega - Dreamcast' },
  { id: 'psx', short: 'PS1', name: 'PlayStation', exts: [], shared: ['cue', 'chd', 'pbp', 'm3u', 'ccd', 'mds', 'iso', 'img', 'bin', 'ecm'], folders: ['psx', 'ps1', 'psone', 'playstation', 'playstation1', 'sonyplaystation'], art: 'Sony - PlayStation', needs: 'BIOS' },
  { id: 'ps2', short: 'PS2', name: 'PlayStation 2', exts: [], shared: ['iso', 'chd', 'cso', 'gz', 'bin', 'cue', 'mdf', 'img', 'm3u'], folders: ['ps2', 'playstation2', 'sonyplaystation2'], art: 'Sony - PlayStation 2', needs: 'BIOS' },
  { id: 'psp', short: 'PSP', name: 'PlayStation Portable', exts: [], shared: ['iso', 'cso', 'pbp', 'chd'], folders: ['psp', 'playstationportable', 'sonyplaystationportable'], art: 'Sony - PlayStation Portable' },
  { id: 'ps3', short: 'PS3', name: 'PlayStation 3', exts: [], shared: [], folders: ['ps3', 'playstation3', 'sonyplaystation3'], art: 'Sony - PlayStation 3', needs: 'firmware' },
  { id: 'xbox', short: 'Xbox', name: 'Xbox', exts: ['xiso'], shared: ['iso'], folders: ['xbox', 'microsoftxbox'], art: 'Microsoft - Xbox', needs: 'BIOS' },
  { id: 'x360', short: 'Xbox 360', name: 'Xbox 360', exts: ['xex', 'zar'], shared: ['iso'], folders: ['xbox360', 'x360', 'microsoftxbox360'], art: 'Microsoft - Xbox 360' },
  { id: 'atari2600', short: 'Atari 2600', name: 'Atari 2600', exts: ['a26'], shared: ['bin', ...CART], folders: ['atari2600', '2600', 'vcs'], art: 'Atari - 2600' },
  { id: 'atari7800', short: 'Atari 7800', name: 'Atari 7800', exts: ['a78'], shared: ['bin', ...CART], folders: ['atari7800', '7800'], art: 'Atari - 7800' },
  { id: 'lynx', short: 'Lynx', name: 'Atari Lynx', exts: ['lnx', 'lyx'], shared: CART, folders: ['lynx', 'atarilynx'], art: 'Atari - Lynx' },
  { id: 'pce', short: 'PC Engine', name: 'PC Engine / TurboGrafx-16', exts: ['pce', 'sgx'], shared: CART, folders: ['pce', 'pcengine', 'tg16', 'turbografx', 'turbografx16', 'necpcengineturbografx16', 'supergrafx'], art: 'NEC - PC Engine - TurboGrafx 16' },
  { id: 'pcecd', short: 'PCE CD', name: 'PC Engine CD / TurboGrafx-CD', exts: [], shared: ['cue', 'chd', 'ccd', 'm3u'], folders: ['pcecd', 'pcenginecd', 'tgcd', 'turbografxcd', 'necpcenginecdturbografxcd'], art: 'NEC - PC Engine CD - TurboGrafx-CD', needs: 'BIOS' },
  { id: 'ngp', short: 'NGP', name: 'Neo Geo Pocket', exts: ['ngp'], shared: CART, folders: ['ngp', 'neogeopocket', 'snkneogeopocket'], art: 'SNK - Neo Geo Pocket' },
  { id: 'ngpc', short: 'NGPC', name: 'Neo Geo Pocket Color', exts: ['ngc', 'ngpc', 'npc'], shared: CART, folders: ['ngpc', 'neogeopocketcolor', 'snkneogeopocketcolor'], art: 'SNK - Neo Geo Pocket Color' },
  { id: 'ws', short: 'WonderSwan', name: 'WonderSwan', exts: ['ws'], shared: CART, folders: ['ws', 'wonderswan', 'bandaiwonderswan'], art: 'Bandai - WonderSwan' },
  { id: 'wsc', short: 'WS Color', name: 'WonderSwan Color', exts: ['wsc'], shared: CART, folders: ['wsc', 'wonderswancolor', 'bandaiwonderswancolor'], art: 'Bandai - WonderSwan Color' },
];

const BY_ID = new Map(SYSTEMS.map((s) => [s.id, s]));
const BY_EXT = new Map();
for (const s of SYSTEMS) for (const e of s.exts) BY_EXT.set(e, s.id);
const BY_FOLDER = new Map();
for (const s of SYSTEMS) for (const f of s.folders) if (!BY_FOLDER.has(f)) BY_FOLDER.set(f, s.id);
/**
 * File types that other programs use too (Markdown, Visual Basic, Doom's WAD files): a file of one of
 * these types counts only when its contents look like a game, not like text or another format.
 */
const WEAK_EXTS = new Set(['md', 'vb', 'gen', 'smd', 'sgd', '68k', 'bs', 'fig', 'swc', 'ws', 'gg', 'sms', 'cgb', 'ngc', 'npc', 'wad', 'st']);
/** Every file type that can be a game, for some system. */
const ROM_EXTS = new Set(SYSTEMS.flatMap((s) => [...s.exts, ...s.shared]));

const squash = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** The system a folder's name stands for, or null. "SNES", "Super Nintendo" and "Nintendo - Super Nintendo Entertainment System" all work. */
function systemOfFolder(name) {
  const n = squash(name);
  if (!n) return null;
  if (BY_FOLDER.has(n)) return BY_FOLDER.get(n);
  // a name with a note after it: "PS2 Games", "SNES (USA)", "GBA roms"
  const head = squash(String(name).replace(/[([].*$/, '').replace(/\b(games?|roms?|isos?|collection|library|set)\b/gi, ''));
  return head && BY_FOLDER.has(head) ? BY_FOLDER.get(head) : null;
}

/** Can a file of this type be a game for this system? */
const accepts = (id, ext) => { const s = BY_ID.get(id); return !!s && (s.exts.includes(ext) || s.shared.includes(ext)); };

module.exports = { SYSTEMS, WEAK_EXTS, system: (id) => BY_ID.get(id) || null, systemOfExt: (ext) => BY_EXT.get(String(ext).toLowerCase()) || null, systemOfFolder, accepts, ROM_EXTS, squash };
