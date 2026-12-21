// Rack's interface. All data lives in the main process; this file draws it and sends requests back.
import { THEMES, themeById } from './themes.js';
import { summarise, scale, span } from './stats.mjs';

const R = window.rack;
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const I = {
  grip: '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="2.6"/>',
  home: '<path d="M4 11l8-6 8 6v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  star: '<path d="M12 4l2.4 5 5.4.6-4 3.7 1.1 5.3L12 16l-4.9 2.6 1.1-5.3-4-3.7 5.4-.6z"/>',
  stack: '<path d="M4 8l8-4 8 4-8 4zM4 12l8 4 8-4M4 16l8 4 8-4"/>',
  folder: '<path d="M4 7a1 1 0 0 1 1-1h4l2 2h8a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/>',
  store: '<path d="M5 9h14l-1 10H6zM9 9V7a3 3 0 0 1 6 0v2"/>',
  chip: '<rect x="6" y="5" width="12" height="15" rx="2"/><path d="M9 9h6M9 12h6"/>',
  hand: '<path d="M8 13V6a1.5 1.5 0 0 1 3 0v5M11 11V5a1.5 1.5 0 0 1 3 0v6M14 11V7a1.5 1.5 0 0 1 3 0v6c0 4-2.5 7-6 7-2.5 0-4-1.5-5.5-4l-1.8-3a1.4 1.4 0 0 1 2.3-1.6L8 13"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  scan: '<path d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M4 12h16"/>',
  play: '<path d="M8 5l11 7-11 7z" fill="currentColor" stroke="none"/>',
  check: '<path d="M6 12l4 4 8-9"/>',
  ext: '<path d="M14 5h5v5M19 5l-8 8M17 14v5H5V7h5"/>',
  img: '<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M5 18l5-5 4 4 2-2 4 3"/>',
  back: '<path d="M14 6l-6 6 6 6"/>',
  down: '<path d="M7 10l5 5 5-5"/>',
  up: '<path d="M7 14l5-5 5 5"/>',
  redo: '<path d="M19 12a7 7 0 1 1-2-4.9M19 4v4h-4"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 0 0-5.7-5.7L11.5 6.8M14 10a4 4 0 0 0-5.7 0l-2.8 2.8a4 4 0 0 0 5.7 5.7l1.3-1.3"/>',
  save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  eye: '<path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.5"/>',
  flag: '<path d="M6 21V4M6 4h11l-2 4 2 4H6"/>',
  inbox: '<path d="M4 13l2-8h12l2 8M4 13v6h16v-6M4 13h5l1 2h4l1-2h5"/>',
  cloud: '<path d="M7 18a4 4 0 0 1-.6-8 6 6 0 0 1 11.4 1.5A3.5 3.5 0 0 1 17.5 18z"/>',
  stop: '<rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor" stroke="none"/>',
  x: '<path d="M7 7l10 10M17 7L7 17"/>',
  sparkle: '<path d="M12 4v4M12 16v4M4 12h4M16 12h4M7 7l2 2M15 15l2 2M7 17l2-2M15 9l2-2"/>',
  chart: '<path d="M5 20v-8M12 20V5M19 20v-5"/>',
};
const ic = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const SRC = { steam: 'Steam', epic: 'Epic Games', gog: 'GOG', ubisoft: 'Ubisoft Connect', ea: 'EA app', battlenet: 'Battle.net', xbox: 'Xbox', folder: 'My folders', emulator: 'Emulators', manual: 'Added by hand' };
const SRC_SHORT = { steam: 'Steam', epic: 'Epic', gog: 'GOG', ubisoft: 'Ubisoft', ea: 'EA', battlenet: 'Battle.net', xbox: 'Xbox', folder: 'Folder', manual: 'Manual' };
const SRC_ICON = { steam: 'store', epic: 'store', gog: 'store', ubisoft: 'store', ea: 'store', battlenet: 'store', xbox: 'store', folder: 'folder', emulator: 'chip', manual: 'hand' };
const STATUS = [['', 'No status'], ['playing', 'Playing'], ['backlog', 'Backlog'], ['completed', 'Completed'], ['dropped', 'Dropped']];
const STATUS_LABEL = Object.fromEntries(STATUS);
const DAY = 86400000;
const LISTS = [
  ['playing', 'Playing', 'flag', (g) => g.status === 'playing'],
  ['backlog', 'Backlog', 'inbox', (g) => g.status === 'backlog'],
  ['completed', 'Completed', 'check', (g) => g.status === 'completed'],
  ['dropped', 'Dropped', 'x', (g) => g.status === 'dropped'],
  ['never', 'Never played', 'sparkle', (g) => !g.total && !g.notInstalled],
  ['month', 'Played this month', 'clock', (g) => g.lastPlayed && g.lastPlayed > Date.now() - 30 * DAY],
  ['notinstalled', 'Not installed', 'cloud', (g) => g.notInstalled],
  ['hidden', 'Hidden', 'eye', (g) => g.hidden],
];

let S = null;           // the latest snapshot from the main process
const ui = {
  view: 'home', arg: null, back: null,
  preview: null, newCollection: false, sel: new Set(), anchor: null,
  sort: null, f: { source: '', status: '', genre: '', system: '' }, listSort: { key: 'name', dir: 1 },
  modal: null,
  detail: { id: null, draft: null, matches: null, matchError: null, confirmRemove: false, loading: false, uninstall: null, newAction: null },
  saves: {},
  scan: { stores: null, checked: new Set(), exeChoice: {}, results: {}, progress: {}, showSkipped: false, romForm: null, error: null, storesOn: {} },
  setup: { state: 'idle', res: null, on: {} },
  found: { checked: null },
  stats: { period: 'days', data: null, table: false },
  roms: null,             // the Add ROMs screen: see romsFresh()
  adding: null,           // a folder whose games are being added: { path, phase, dirs }
};

/* ---------- appearance ---------- */

const ACCENTS = { mono: null, amber: '#f2b544', lime: '#a3e635', teal: '#2dd4bf', sky: '#38bdf8', violet: '#a78bfa', rose: '#fb7185' };
const ACCENT_NAMES = { theme: 'The theme’s own', mono: 'Mono', amber: 'Amber', lime: 'Lime', teal: 'Teal', sky: 'Sky', violet: 'Violet', rose: 'Rose', custom: 'Your colour' };
// Rack's own palettes, for the theme card's little preview (the full set is in styles.css)
const RACK_PREVIEW = {
  graphite: { bg: '#1b1f27', rail: '#20252f', raise: '#2a303c', line: '#353c4a', ink: '#eef0f4', faint: '#828a9b' },
  midnight: { bg: '#0f1422', rail: '#141a2b', raise: '#1c2438', line: '#2b3550', ink: '#eef1f8', faint: '#7d87a3' },
  black: { bg: '#09090b', rail: '#0f0f12', raise: '#18181b', line: '#2a2a2f', ink: '#f2f2f3', faint: '#7c7c85' },
  warm: { bg: '#1d1a18', rail: '#25211e', raise: '#2f2a26', line: '#423a34', ink: '#f4efe9', faint: '#8b8178' },
  cool: { bg: '#eef0f3', rail: '#e6e9ee', raise: '#ffffff', line: '#d3d8e0', ink: '#1b1f27', faint: '#636b7c' },
  paper: { bg: '#f3efe7', rail: '#ebe6dc', raise: '#fffdf8', line: '#dcd4c6', ink: '#24201b', faint: '#6c6256' },
  white: { bg: '#f8f9fa', rail: '#f1f2f4', raise: '#ffffff', line: '#dfe2e7', ink: '#16181d', faint: '#626876' },
};
const DARK_SHADES = [['graphite', 'Graphite', '#1b1f27'], ['midnight', 'Midnight', '#0f1422'], ['black', 'Black', '#09090b'], ['warm', 'Warm', '#1d1a18']];
const LIGHT_SHADES = [['cool', 'Cool', '#eef0f3'], ['paper', 'Paper', '#f3efe7'], ['white', 'White', '#f8f9fa']];
const QUICK_KEYS = ['Ctrl+Alt+Space', 'Ctrl+Shift+Space', 'Alt+Space', 'Ctrl+Alt+R'];
const FONTS = [['rack', 'Rack', 'Wide titles, crisp text'], ['clean', 'Clean', 'One modern face'], ['arcade', 'Arcade', 'Squared, techy titles'], ['scifi', 'Sci-fi', 'Slanted, futuristic'], ['classic', 'Classic', 'The 1.0 look']];

const hex = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h).trim()); if (!m) return null; const n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const toHex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function tune(c, bg, target, dark) {
  let x = c;
  for (let i = 0; i < 30 && contrast(x, bg) < target; i++) x = mix(x, dark ? [255, 255, 255] : [0, 0, 0], 0.07);
  return x;
}

const TOKENS = ['bg', 'rail', 'raise', 'hover', 'line', 'ink', 'soft', 'faint'];
const darkOnly = (t) => t.id !== 'rack' && !t.light;
/** Which variant shows: a dark-only theme is always dark; otherwise the Light / Dark / System setting. */
function themeMode(t, s) {
  if (darkOnly(t)) return 'dark';
  if (s.theme === 'light' || s.theme === 'dark') return s.theme;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
const fontOf = (s, t) => (!s.font || s.font === 'theme' ? t.font : s.font);
let lastChrome = '';

function applyAppearance() {
  if (!S) return;
  const s = S.settings, root = document.documentElement;
  const t = themeById(s.themeId), mode = themeMode(t, s), dark = mode === 'dark';
  for (const k of [...TOKENS, 'signal', 'signal-line', 'glow']) root.style.removeProperty('--' + k);
  root.style.removeProperty('color-scheme');
  if (t.id === 'rack') root.dataset.palette = dark ? `dark-${s.darkShade || 'graphite'}` : `light-${s.lightShade || 'cool'}`;
  else {
    const p = t[mode];
    root.dataset.palette = `${mode}-${t.id}`;
    for (const k of TOKENS) root.style.setProperty('--' + k, p[k]);
    const sg = hex(p.signal);
    root.style.setProperty('--signal', p.signal);
    root.style.setProperty('--signal-line', `rgba(${sg.join(',')},.45)`);
    if (p.glow) root.style.setProperty('--glow', p.glow);
    root.style.setProperty('color-scheme', mode);
  }
  root.dataset.theme = t.id;
  root.dataset.font = fontOf(s, t);
  root.dataset.size = s.coverSize || 'm';
  root.dataset.effects = s.effects === 'low' ? 'low' : 'full';
  const key = s.accent || 'theme';
  const base = key === 'custom' ? hex(s.accentCustom) : key === 'theme' ? (t.id === 'rack' ? null : hex(t[mode].accent)) : hex(ACCENTS[key] || '');
  for (const k of ['--accent', '--accent-ink', '--accent-text', '--accent-soft']) root.style.removeProperty(k);
  if (base) {
    const bg = hex(getComputedStyle(root).getPropertyValue('--bg')) || (dark ? [27, 31, 39] : [238, 240, 243]);
    const a = tune(base, bg, 3, dark), t = tune(a, bg, 4.6, dark);
    const ink = contrast([12, 13, 16], a) >= contrast([255, 255, 255], a) ? '#0c0d10' : '#ffffff';
    root.style.setProperty('--accent', toHex(a));
    root.style.setProperty('--accent-ink', ink);
    root.style.setProperty('--accent-text', toHex(t));
    root.style.setProperty('--accent-soft', `rgba(${a.map(Math.round).join(',')},${dark ? 0.16 : 0.13})`);
  }
  // the title bar's window buttons are drawn by Windows: tell the main process their colours,
  // and that a dark-only theme wants Windows' own parts (menus, scrollbars) dark as well
  const cs = getComputedStyle(root);
  const v = (k) => cs.getPropertyValue(k).trim();
  const chrome = {
    color: v('--rail'), symbolColor: v('--soft'), forceDark: darkOnly(t),
    // the same colours for the quick-launch box, which has no theme logic of its own
    look: { bg: v('--bg'), raise: v('--raise'), hover: v('--hover'), line: v('--line'), ink: v('--ink'), soft: v('--soft'), faint: v('--faint'), accent: v('--accent'), accentInk: v('--accent-ink'), signal: v('--signal'), dark, font: root.dataset.font },
  };
  const sig = JSON.stringify(chrome);
  if (sig !== lastChrome && R.setChrome) { lastChrome = sig; R.setChrome(chrome); }
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyAppearance());

/* ---------- helpers ---------- */

const byId = (id) => S.games.find((g) => g.id === id);
const hours = (min) => (!min ? 'Not played yet' : min < 60 ? `${min} min` : `${Math.round(min / 60).toLocaleString()} h`);
const hoursLong = (min) => (!min ? 'Not played yet' : min < 60 ? `${min} minutes` : `${Math.round(min / 60).toLocaleString()} hours`);
const clock = (ms) => { const m = Math.max(0, Math.floor(ms / 60000)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`; };
function ago(ms, short = false) {
  if (!ms) return 'Never';
  const d = new Date(ms), now = new Date();
  const days = Math.floor((new Date(now.toDateString()) - new Date(d.toDateString())) / DAY);
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (days <= 0) return short ? 'Today' : `Today, ${time}`;
  if (days === 1) return short ? 'Yesterday' : `Yesterday, ${time}`;
  if (days < 7) return `${days} days ago`;
  if (days < 30) return `${Math.floor(days / 7)} week${days < 14 ? '' : 's'} ago`;
  return d.toLocaleDateString([], { day: 'numeric', month: 'short', year: now.getFullYear() === d.getFullYear() ? undefined : 'numeric' });
}
const sourceLabel = (g) => (g.source === 'emulator' ? g.platform || 'Emulator' : SRC_SHORT[g.source] || 'Game');
/** A ROM game's console, as main describes it: { id, short, name, using, options, needs, suggest }. */
const sysOf = (g) => (g && g.system ? (S.systems || []).find((x) => x.id === g.system) || null : null);
const fileName = (p) => String(p || '').split(/[\\/]/).pop();
const runningIds = () => (S.running || []).map((r) => r.id);
const isRunning = (g) => runningIds().includes(g.id);
const isLaunching = (g) => S.launching.includes(g.id) && !isRunning(g);
const isUninstalling = (g) => (S.uninstalling || []).includes(g.id);
const visible = (g) => !g.hidden && !g.notInstalled;
function hue(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }

const coverUrl = (g) => (g && g.cover ? `${window.RACK_COVER_BASE || 'rack://cover/'}${encodeURIComponent(g.cover)}` : '');
// Covers are kept at full size (up to 1200 × 1800), far more than a tile shows. Rack draws a
// 400 px wide copy instead, which takes a fraction of the memory; only a large cover on a very
// dense screen gets the full picture.
const thumbUrl = (g) => (g && g.cover ? `${window.RACK_THUMB_BASE || 'rack://thumb/'}${encodeURIComponent(g.cover)}` : '');
const artUrl = (g, w) => (w * (window.devicePixelRatio || 1) > 440 ? coverUrl(g) : thumbUrl(g));
/** How wide a tile's cover can get, in CSS pixels, at the current cover size. */
const tileW = () => ({ s: 142, m: 180, l: 236 })[(S && S.settings.coverSize) || 'm'] || 180;
/** A cover clearly wider than a tile's 2:3 (box art of many consoles) shows whole, over a soft copy of itself. */
const isWide = (g) => !!g.cover && Number(g.coverRatio) > 0.8;
function coverHTML(g, { src = true, state = true, w = tileW() } = {}) {
  const wide = isWide(g);
  const art = g.cover
    ? `${wide ? `<img class="bk" src="${thumbUrl(g)}" alt="" loading="lazy" decoding="async" draggable="false">` : ''}<img src="${artUrl(g, w)}" alt="" loading="lazy" decoding="async" draggable="false">`
    : `<div class="ph" style="background:linear-gradient(160deg,hsl(${hue(g.name)} 26% 34%),hsl(${(hue(g.name) + 40) % 360} 30% 18%))">${esc(g.name)}</div>`;
  const st = !state ? '' : g.missing ? '<span class="state">Missing</span>' : isRunning(g) ? '<span class="state go">Playing</span>'
    : isLaunching(g) ? '<span class="state">Starting</span>' : isUninstalling(g) ? '<span class="state">Uninstalling</span>' : g.notInstalled ? '<span class="state">Not installed</span>' : '';
  return `<div class="cover${wide ? ' wide' : ''}${g.missing ? ' missing' : ''}${g.notInstalled ? ' notinst' : ''}">${art}${src ? `<span class="src">${esc(sourceLabel(g))}</span>` : ''}${st}</div>`;
}

function tile(g, sub) {
  const sel = ui.sel.has(g.id) ? ' sel' : '';
  return `<div class="tile${sel}" data-gid="${g.id}">
    <div class="art"><button class="hit" data-act="open" data-id="${g.id}" data-fk="t:${g.id}" aria-label="${esc(g.name)}">${coverHTML(g)}</button>
    ${g.missing ? '' : `<button class="play" data-act="play" data-id="${g.id}" tabindex="-1" aria-label="${g.notInstalled ? 'Install' : 'Play'} ${esc(g.name)}" title="${g.notInstalled ? 'Install with Steam' : 'Play'}">${ic(g.notInstalled ? 'down' : 'play')}</button>`}</div>
    <p title="${esc(g.name)}">${esc(g.name)}</p>${sub || ''}</div>`;
}

const mostPlayed = () => S.games.filter((g) => visible(g) && g.total > 0).sort((a, b) => b.total - a.total);
const recentAdded = () => S.games.filter(visible).sort((a, b) => b.added - a.added);
const jumpBackIn = () => S.games.filter((g) => visible(g) && g.lastPlayed && g.lastPlayed > Date.now() - 30 * DAY).sort((a, b) => b.lastPlayed - a.lastPlayed);
function featured() {
  const f = byId(S.settings.featuredId);
  return (f && visible(f) ? f : null) || [...S.games].filter(visible).sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0))[0] || null;
}
/** The seven games on the rack: most played first, topped up by recently played. */
/* The rack: games you keep on it stay in their slot; your most played games fill the others. */
const rackPinIds = () => (Array.isArray(S.settings.rackPins) ? S.settings.rackPins : []);
const isPinned = (id) => rackPinIds().includes(id);
/** Kept games by slot (front = 0); one kept in a slot past the end moves to the first free slot. */
function rackPinsShown() {
  const n = rackN(), shown = Array(n).fill(null), extra = [];
  rackPinIds().forEach((id, i) => {
    const g = id && byId(id);
    if (!g || !visible(g)) return;
    if (i < n && !shown[i]) shown[i] = g; else extra.push(g);
  });
  for (const g of extra) { const j = shown.indexOf(null); if (j < 0) break; shown[j] = g; }
  return shown;
}
/** The games on the rack by slot, front first; a slot can be empty in a small library. */
function rackGames() {
  const shown = rackPinsShown(), kept = new Set(shown.filter(Boolean).map((g) => g.id));
  const recent = S.games.filter((g) => visible(g) && !g.total).sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0) || b.added - a.added);
  const fill = [...mostPlayed(), ...recent].filter((g, i, a) => !kept.has(g.id) && a.indexOf(g) === i);
  return shown.map((g) => g || fill.shift() || null);
}
/** Keeps a game in a slot (front = 0). A game already kept elsewhere moves there; one kept in that slot makes way. */
async function pinAt(id, slot) {
  const g = byId(id);
  if (!g) return;
  const pins = [...rackPinIds()];
  const shown = rackPinsShown();
  // work from what's shown, so slots line up with the cartridges you see
  const bySlot = shown.map((x) => (x ? x.id : null));
  const from = bySlot.indexOf(id), there = bySlot[slot];
  if (from === slot) return;
  if (from >= 0) bySlot[from] = null;
  bySlot[slot] = id;
  let msg = `${g.name} stays on the rack now`;
  if (there && there !== id) {
    if (from >= 0) { bySlot[from] = there; msg = `Swapped ${g.name} and ${byId(there).name}`; } else msg = `${g.name} took ${byId(there).name}’s place on the rack`;
  }
  // kept games that don't fit any more (fewer cartridges) stay kept after the visible ones
  const rest = pins.filter((x) => x && !bySlot.includes(x) && x !== there);
  while (bySlot.length && bySlot[bySlot.length - 1] == null) bySlot.pop();
  await call(R.setSettings({ rackPins: [...bySlot, ...rest] }), msg);
}
/** "Always on the rack": on puts each game in the first slot that doesn't hold a kept game. */
async function pinToggle(ids, on) {
  const all = ids.map(byId).filter(Boolean);
  if (!all.length) return;
  const want = on == null ? !all.every((g) => isPinned(g.id)) : on;
  if (!want) {
    const pins = rackPinIds().map((x) => (ids.includes(x) ? null : x));
    while (pins.length && pins[pins.length - 1] == null) pins.pop();
    return call(R.setSettings({ rackPins: pins }), all.length === 1 ? `${all[0].name} is no longer kept on the rack` : `${all.length} games are no longer kept on the rack`);
  }
  const bySlot = rackPinsShown().map((x) => (x ? x.id : null));
  const extra = rackPinIds().filter((x) => x && !bySlot.includes(x));
  let added = 0;
  for (const g of all) {
    if (bySlot.includes(g.id) || extra.includes(g.id)) continue;
    const j = bySlot.indexOf(null);
    if (j < 0) break;
    bySlot[j] = g.id; added++;
  }
  if (!added) return toast(bySlot.indexOf(null) < 0 ? 'Every cartridge already holds a game you keep. Drag one onto a cartridge to swap, or add cartridges in Settings › Home.' : 'Already on the rack');
  while (bySlot.length && bySlot[bySlot.length - 1] == null) bySlot.pop();
  return call(R.setSettings({ rackPins: [...bySlot, ...extra] }), added === 1 ? `${all.find((g) => bySlot.includes(g.id)).name} stays on the rack now` : `${added} games stay on the rack now`);
}

// one collator for every comparison of names: localeCompare with options builds a new one per call,
// which made sorting 2,000 games by name take most of a second
const NAMES = new Intl.Collator(undefined, { numeric: true });
const byName = (a, b) => NAMES.compare(a.name, b.name);
const SORTS = {
  lastPlayed: (a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0) || byName(a, b),
  name: byName,
  total: (a, b) => b.total - a.total || byName(a, b),
  added: (a, b) => b.added - a.added,
  year: (a, b) => (b.year || 0) - (a.year || 0) || byName(a, b),
};
const sortGames = (list, how) => [...list].sort(SORTS[how] || SORTS.name);

/* "Your order": a stored list of ids, one for the whole library and one per collection */
const storedOrder = (col) => (col ? col.order : S.settings.order) || [];
function customSorted(list, col) {
  const at = new Map(storedOrder(col).map((id, i) => [id, i]));
  const pos = (g) => (at.has(g.id) ? at.get(g.id) : Infinity);
  return [...list].sort((a, b) => pos(a) - pos(b) || byName(a, b));
}
/** Puts `shown` (ids in the order you see them) into `order`, in the places those ids already hold. */
function refill(order, shown) {
  const set = new Set(shown), q = [...shown];
  return order.map((id) => (set.has(id) ? q.shift() : id));
}
/** Moves ids (keeping their own order) to just before or after the target. */
function moveIds(order, ids, target, after) {
  const set = new Set(ids);
  const rest = order.filter((id) => !set.has(id)), moving = order.filter((id) => set.has(id));
  let at = rest.indexOf(target);
  if (at < 0) at = rest.length; else if (after) at++;
  rest.splice(at, 0, ...moving);
  return rest;
}
/** Drag (or Alt + arrow) a game to a new place: the list switches to your order, starting from what you see. */
async function reorder(ids, target, after) {
  const b = baseList(), col = b && b.col ? b.col : null;
  const pool = col ? S.games.filter((g) => (g.collections || []).includes(col.id)) : S.games;
  let order = customSorted(pool, col).map((g) => g.id);
  const sort = ui.sort || S.settings.sort || 'lastPlayed';
  if (sort !== 'custom') order = refill(order, visibleIds().filter((id) => order.includes(id)));
  const next = moveIds(order, ids.filter((id) => order.includes(id)), target, after);
  await call(col ? R.collectionOrder(col.id, next) : R.setSettings({ order: next }));
  if (sort !== 'custom') { ui.sort = 'custom'; await call(R.setSettings({ sort: 'custom' })); toast('Now sorted by your order. Drag games, or press Alt and an arrow key, to arrange them.'); }
}

function toast(text, kind = '') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = text;
  $('#toasts').append(el);
  setTimeout(() => el.remove(), kind === 'warn' ? 6500 : 3800);
}
async function call(p, okText) {
  const r = await p;
  if (r && r.error) { toast(r.error, 'warn'); return null; }
  if (okText) toast(okText);
  return r;
}

/* ---------- modal: confirmations and short questions ---------- */

function ask({ title, text = '', input = null, confirm = 'OK', danger = false }) {
  return new Promise((resolve) => {
    ui.modal = { title, text, input, confirm, danger, resolve };
    renderModal();
  });
}
function renderModal() {
  const m = ui.modal, root = $('#modal');
  if (!m) { root.innerHTML = ''; root.hidden = true; return; }
  root.hidden = false;
  root.innerHTML = `<div class="modal" data-act="modalCancel"><div class="box" role="dialog" aria-modal="true" aria-labelledby="m-title">
    <h2 id="m-title" class="title">${esc(m.title)}</h2>${m.text ? `<p>${esc(m.text)}</p>` : ''}
    ${m.input ? `<div class="input"><input id="m-input" value="${esc(m.input.value || '')}" placeholder="${esc(m.input.placeholder || '')}" maxlength="60"></div>` : ''}
    <div class="row2"><button class="btn ghost" data-act="modalCancel">Cancel</button><button class="btn ${m.danger ? 'warn' : 'solid'}" data-act="modalOk">${esc(m.confirm)}</button></div></div></div>`;
  const inp = $('#m-input');
  (inp || $('.modal [data-act="modalOk"]')).focus();
  if (inp) { inp.select(); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') closeModal(true); }); }
}
function closeModal(ok) {
  const m = ui.modal;
  if (!m) return;
  const value = ok ? (m.input ? ($('#m-input').value || '').trim() : true) : null;
  ui.modal = null;
  renderModal();
  m.resolve(ok && (!m.input || value) ? value : null);
}

/* ---------- rail ---------- */

function renderRail() {
  const count = (f) => S.games.filter(f).length;
  const nav = (view, arg, icon, label, n, on, extra = '') => `<button class="${on ? 'on' : ''}" data-act="go" data-view="${view}" data-arg="${esc(arg ?? '')}" ${extra}>${ic(icon)}<span>${esc(label)}</span>${n != null ? `<b class="num">${n}</b>` : ''}</button>`;
  const at = (v, a) => ui.view === v && (a == null || ui.arg === a);
  const sources = Object.keys(SRC).filter((s) => count((g) => visible(g) && g.source === s));
  const lists = LISTS.map(([k, label, icon, f]) => [k, label, icon, count((g) => (k === 'hidden' ? g.hidden : k === 'notinstalled' ? g.notInstalled && !g.hidden : visible(g)) && f(g))]).filter((l) => l[3] > 0 || (drag.active && STATUS_DROPS.includes(l[0])));
  const found = (S.found || []).length;
  const consoles = (S.systems || []).map((sy) => [sy, count((g) => visible(g) && g.system === sy.id)]).filter(([, n]) => n > 0);
  $('#rail').innerHTML = `
    <div class="nav">${nav('home', null, 'home', 'Home', null, at('home'))}${nav('games', 'all', 'grid', 'All games', count(visible), at('games', 'all'))}${nav('games', 'fav', 'star', 'Favourites', count((g) => visible(g) && g.favourite), at('games', 'fav'))}${nav('stats', null, 'chart', 'Play stats', null, at('stats'))}
      ${found ? `<button class="${at('found') ? 'on' : ''}" data-act="go" data-view="found">${ic('sparkle')}<span>New games found</span><span class="badge">${found}</span></button>` : ''}</div>
    ${lists.length ? `<div class="nav"><h3>Lists</h3>${lists.map(([k, label, icon, n]) => nav('games', `l:${k}`, icon, label, n, at('games', `l:${k}`))).join('')}</div>` : ''}
    <div class="nav"><h3>Collections</h3>
      ${S.collections.map((c) => nav('games', `c:${c.id}`, 'stack', c.name, count((g) => visible(g) && (g.collections || []).includes(c.id)), at('games', `c:${c.id}`), `data-col="${c.id}"`)).join('')}
      ${ui.newCollection ? '<input id="newcol" placeholder="Collection name" aria-label="New collection name" maxlength="60">' : `<button class="add" data-act="newCollection">${ic('plus')}<span>New collection</span></button>`}
    </div>
    ${sources.length ? `<div class="nav"><h3>Sources</h3>${sources.map((s) => nav('games', `s:${s}`, SRC_ICON[s], SRC[s], count((g) => visible(g) && g.source === s), at('games', `s:${s}`))).join('')}</div>` : ''}
    ${consoles.length ? `<div class="nav"><h3>Consoles</h3>${consoles.map(([sy, n]) => nav('games', `y:${sy.id}`, 'chip', sy.short, n, at('games', `y:${sy.id}`), `title="${esc(sy.name)}"`)).join('')}</div>` : ''}
    <div class="nav foot">${nav('scan', null, 'scan', 'Scan for games', null, at('scan'))}${nav('settings', null, 'gear', 'Settings', null, at('settings'))}</div>`;
  const nc = $('#newcol');
  if (nc) {
    nc.focus();
    nc.addEventListener('keydown', async (e) => {
      if (e.key === 'Escape') { ui.newCollection = false; renderRail(); }
      if (e.key === 'Enter' && nc.value.trim()) {
        const r = await call(R.createCollection(nc.value));
        ui.newCollection = false;
        if (r) go('games', `c:${r.id}`);
      }
    });
    nc.addEventListener('blur', () => { setTimeout(() => { if (ui.newCollection) { ui.newCollection = false; renderRail(); } }, 150); });
  }
}

function renderTitlebar() {
  const u = S.update || {};
  const chip = u.status === 'ready' ? `<button class="chip" data-act="installUpdate">${ic('down')}Restart to update to ${esc(u.version)}</button>`
    : u.status === 'available' ? `<button class="chip" data-act="openRelease">${ic('down')}Rack ${esc(u.version)} is out. Download</button>` : '';
  $('.titlebar').innerHTML = `<span class="wordmark">RACK</span>${chip}`;
}

/* ---------- the rack figure ---------- */

let FIG = null, rackEl = null, rackHandle = null, rackRest = -2, rackSlot = -1, rackList = [];
// The rack holds 3 to 12 cartridges (Settings › Home), back (0) to front (n - 1). List position 0, the
// front, is where the whole cover shows, so list position k sits in cartridge n - 1 - k.
const rackN = () => Math.max(3, Math.min(12, Math.round(Number(S && S.settings.rackCount) || 7)));
const cartOf = (k) => (k >= 0 ? rackN() - 1 - k : -1);
const rackCovers = () => { if (rackHandle && rackHandle.covers) rackHandle.covers(Array.from({ length: rackN() }, (_, c) => thumbUrl(rackList[cartOf(c)]))); };
window.hairline = (fig) => { FIG = fig; };
const figReady = import('./vendor/cartridges.js');

function rackStage(rest) {
  if (!FIG) return null;
  const key = `${rest}/${rackN()}`;
  if (rackEl && key === rackRest) return rackEl;
  if (rackHandle) rackHandle.destroy();
  rackEl = document.createElement('div');
  rackEl.id = 'rack';
  rackEl.dataset.hairline = FIG.name;
  rackEl.dataset.rest = String(rest);
  rackEl.dataset.count = String(rackN());
  rackEl.setAttribute('role', 'img');
  rackEl.setAttribute('aria-label', 'Your most played games, as cartridges in a rack');
  HL.inject(document);
  const svg = HL.mk('svg', { viewBox: '0 0 400 320', 'aria-hidden': 'true' }, rackEl);
  const read = {
    _t: 'rest',
    get textContent() { return this._t; },
    set textContent(v) {
      this._t = v;
      const m = /slot (\d+)/.exec(v || '');
      rackSlot = m ? cartOf(Number(m[1]) - 1) : -1;
      const g = rackSlot >= 0 ? rackList[rackSlot] : null;
      ui.preview = g ? g.id : null;
      renderHeroInfo();
      updateWall();
      document.querySelectorAll('.thumbs button').forEach((b) => b.classList.toggle('on', Number(b.dataset.slot) === rackSlot));
    },
  };
  // lift far enough that a pulled cartridge shows most of its label
  rackHandle = FIG.mount({ stage: rackEl, svg, read }, 46);
  rackEl.addEventListener('click', () => { const g = rackList[rackSlot]; if (g) call(R.feature(g.id)); });
  rackEl.addEventListener('contextmenu', (e) => { const g = rackList[rackSlot]; if (g) { e.preventDefault(); e.stopPropagation(); R.menu([g.id]); } });
  rackRest = key;
  return rackEl;
}

/* ---------- home ---------- */

function playButton(g, big = true) {
  const cls = big ? 'big' : '';
  if (g.missing) return `<button class="btn ${cls}" data-act="locate" data-id="${g.id}">Find the game</button>`;
  if (isRunning(g)) return `<button class="btn ${cls} running" data-act="stopTiming" data-id="${g.id}" title="Stop timing">${ic('stop')}Playing</button>`;
  if (g.notInstalled) return `<button class="btn solid ${cls}" data-act="play" data-id="${g.id}">${ic('down')}Install</button>`;
  const main = `<button class="btn solid ${cls}" data-act="play" data-id="${g.id}">${ic('play')}${isLaunching(g) ? 'Starting' : 'Play'}</button>`;
  return (g.actions || []).length ? `<span class="split">${main}<button class="btn solid ${cls}" data-act="actionsMenu" data-id="${g.id}" aria-label="Other ways to start" title="Other ways to start">${ic('down')}</button></span>` : main;
}

function heroInfoHTML(g) {
  const col = (g.collections || []).map((id) => S.collections.find((c) => c.id === id)).filter(Boolean)[0];
  const pinned = S.settings.featuredId === g.id;
  // six fixed slots, so pointing at different games never changes the layout
  const none = '<span class="muted">—</span>';
  const cell = (k, v) => `<div><dt>${k}</dt><dd title="${esc(String(v).replace(/<[^>]+>/g, ''))}">${v}</dd></div>`;
  const third = g.missing ? cell('Files', '<span style="color:var(--signal)">Not found</span>')
    : g.status ? cell('Status', esc(STATUS_LABEL[g.status])) : col ? cell('Collection', esc(col.name)) : cell('Status', none);
  return `
    <div class="tbox"><h1 class="title">${esc(g.name)}</h1></div>
    <dl class="facts">
      ${cell('Last played', esc(ago(g.lastPlayed)))}
      ${cell('Time played', `<span class="num">${esc(hoursLong(g.total))}</span>`)}
      ${cell('From', esc(g.source === 'emulator' ? (sysOf(g) ? sysOf(g).name : `${g.platform || 'Emulator'} emulator`) : SRC[g.source]))}
      ${cell('Genre', (g.genres || []).length ? esc(g.genres.slice(0, 2).join(', ')) : none)}
      ${cell('Released', g.year ? String(g.year) : none)}
      ${third}
    </dl>
    <p class="blurb">${g.description ? esc(g.description) : '<span class="muted">No description yet. You can write one in Details.</span>'}</p>
    <div class="actions">${playButton(g)}<button class="btn big" data-act="open" data-id="${g.id}">Details</button>
      <button class="btn icon ${pinned ? 'on' : ''}" data-act="pin" data-id="${g.id}" aria-label="${pinned ? 'Stop featuring this game' : 'Feature this game'}" title="${pinned ? 'Featured. Click to go back to your last played game.' : 'Keep this game featured'}">${ic('star')}</button></div>`;
}
window.addEventListener('resize', () => fitTitle(document.querySelector('#hero-info h1')));
/** Every name gets the same size, in a box two lines tall; only a name that won't fit shrinks. */
function fitTitle(h1) {
  if (!h1) return;
  h1.style.fontSize = '';
  h1.classList.remove('squeeze');
  const box = h1.parentElement;
  let size = parseFloat(getComputedStyle(h1).fontSize);
  const over = () => h1.scrollHeight > box.clientHeight + 1 || h1.scrollWidth > h1.clientWidth + 1;
  while (over() && size > 26) { size = Math.max(26, size * 0.92); h1.style.fontSize = `${size}px`; }
  if (over()) h1.classList.add('squeeze'); // a very long name: break words and clamp to two lines
}

function renderHeroInfo() {
  const info = $('#hero-info'), cov = $('#hero-cover'), cap = $('#rack-name');
  if (!info) return;
  const g = (ui.preview && byId(ui.preview)) || featured();
  if (!g) return;
  info.innerHTML = heroInfoHTML(g);
  fitTitle(info.querySelector('h1'));
  cov.innerHTML = coverHTML(g, { src: false, w: 196 });
  cov.dataset.gid = g.id;
  if (cap) { cap.textContent = ui.preview ? `${g.name}, ${hours(g.total)}` : ''; cap.parentElement.classList.toggle('named', !!ui.preview); }
}

/** 1.4 turned two things on for new copies. A copy from before gets asked once, here. */
function offerBanner() {
  const s = S.settings;
  if ((s.offers || {}).defaults14 !== 'pending') return '';
  const art = (s.wallpaper || {}).source === 'off', boot = !!S.app.autoStart && !s.startWithWindows;
  if (!art && !boot) return '';
  const what = art && boot ? 'your games’ artwork behind Rack’s screens, and Rack starting with Windows so it can time every game you play'
    : art ? 'your games’ artwork behind Rack’s screens' : 'Rack starting with Windows, so it can time every game you play';
  return `<div class="banner offer">${ic('sparkle')}<span><b>New in Rack 1.4:</b> ${what}. New copies of Rack have ${art && boot ? 'both' : 'it'} on. You can change ${art && boot ? 'them' : 'it'} any time in Settings.</span><span class="spacer"></span>
    <button class="btn small ghost" data-act="offerNo">Not now</button><button class="btn small solid" data-act="offerYes">${art && boot ? 'Turn both on' : 'Turn it on'}</button></div>`;
}

function renderHome() {
  const f = featured();
  rackList = rackGames();
  const rest = f ? cartOf(rackList.indexOf(f)) : -1;
  const found = (S.found || []).length;
  const banner = offerBanner() + (found ? `<div class="banner">${ic('sparkle')}<span><b>${found} new ${found === 1 ? 'game' : 'games'} found.</b> ${esc(S.found.slice(0, 3).map((x) => x.name).join(', '))}${found > 3 ? '…' : ''}</span><span class="spacer"></span><button class="btn small solid" data-act="go" data-view="found">Review</button></div>` : '');
  if (!S.games.filter(visible).length) {
    return `${banner}<section class="hero welcome">
      <div><h1 class="title" style="font-size:56px;margin:0">Your rack is empty</h1>
        <p class="blurb">Rack finds games from Steam, Epic, GOG, Ubisoft, EA, Battle.net and Xbox on its own, and can look through any folder, drive or ROM collection.</p>
        <div class="actions"><button class="btn solid big" data-act="go" data-view="scan">${ic('scan')}Scan for games</button><button class="btn big" data-act="addFolder">${ic('folder')}Add a folder of games</button><button class="btn big" data-act="go" data-view="roms">${ic('chip')}Add ROMs</button></div></div>
      <div class="rackwrap"><div id="rackslot" data-rest="2"></div></div></section>`;
  }
  if (S.settings.homeLayout === 'desktop') return banner + renderDesktop();
  return `${banner}
  <section class="hero">
    <div id="hero-cover"></div>
    <div id="hero-info"></div>
    <div class="rackwrap"><div id="rackslot" data-rest="${rest}"></div>
      <div class="thumbs">${rackList.map((g, i) => (g ? `<button class="${isPinned(g.id) ? 'pinned' : ''}" data-act="feature" data-id="${g.id}" data-gid="${g.id}" data-slot="${i}" title="${esc(g.name)}${isPinned(g.id) ? ' · kept on the rack' : ''}" aria-label="Feature ${esc(g.name)}">${coverHTML(g, { src: false, state: false, w: 40 })}</button>` : `<span class="thumbgap" data-slot="${i}"></span>`)).join('')}</div>
      <div class="rackcap"><span title="Your most played. Point at one to preview it, click to feature it, or drag a game onto one to keep it there.">Your most played. Drag a game onto a cartridge to keep it there.</span><strong id="rack-name"></strong></div></div>
  </section>
  ${homeRows().filter((r) => r.on).map(shelfHTML).join('')}<div style="height:24px"></div>`;
}

/* ---------- Home rows: reorder by their handle, hide, add Favourites, a status or a collection ---------- */

const ROW_DEFS = {
  jump: 'Jump back in', most: 'Most played', recent: 'Recently added', fav: 'Favourites', playing: 'Playing', backlog: 'Backlog',
};
const DEFAULT_ROWS = [{ id: 'jump', on: true }, { id: 'most', on: true }, { id: 'recent', on: true }, { id: 'fav', on: false }, { id: 'playing', on: false }, { id: 'backlog', on: false }];
const rowName = (id) => ROW_DEFS[id] || ((S.collections.find((c) => 'col:' + c.id === id) || {}).name) || '';
/** The Home rows in your order: the defaults, then any collection, each on or off. */
function homeRows() {
  const saved = Array.isArray(S.settings.homeRows) ? S.settings.homeRows : DEFAULT_ROWS;
  const ok = (id) => ROW_DEFS[id] || (id.startsWith('col:') && S.collections.some((c) => 'col:' + c.id === id));
  const out = saved.filter((r) => r && ok(r.id)).map((r) => ({ id: r.id, on: !!r.on }));
  for (const r of DEFAULT_ROWS) if (!out.some((x) => x.id === r.id)) out.push({ id: r.id, on: false });
  for (const c of S.collections) if (!out.some((x) => x.id === 'col:' + c.id)) out.push({ id: 'col:' + c.id, on: false });
  return out;
}
const saveRows = (rows) => call(R.setSettings({ homeRows: rows.map((r) => ({ id: r.id, on: !!r.on })) }));
/** What a row drops onto: dropping games on a row adds them to its list. */
const rowDrop = (id) => (id === 'fav' ? 'fav' : id === 'playing' || id === 'backlog' ? `l:${id}` : id.startsWith('col:') ? `c:${id.slice(4)}` : '');

function shelfHTML(row) {
  const id = row.id, name = rowName(id);
  const lastSession = (g) => { const x = (g.sessions || []).slice(-1)[0]; return x && x.minutes ? `${hours(x.minutes)}, ${ago(g.lastPlayed, true).toLowerCase()}` : ago(g.lastPlayed, true); };
  let list = [], sub = '', more = '', body = '';
  if (id === 'jump') { list = jumpBackIn().slice(0, 12); sub = 'Played in the last 30 days'; more = 'data-arg="l:month"'; if (!list.length) return ''; body = list.map((g) => tile(g, `<small>${esc(lastSession(g))}</small>`)).join(''); }
  else if (id === 'most') {
    list = mostPlayed().slice(0, 12); sub = S.settings.importSteamPlaytime ? 'Timed by Rack, plus hours from Steam' : 'Timed by Rack'; more = list.length ? 'data-arg="all" data-sort="total"' : '';
    const max = list.length ? list[0].total : 1;
    body = list.map((g) => tile(g, `<div class="hours"><i style="width:${Math.max(3, Math.round((g.total / max) * 100))}%"></i></div><small class="num">${hours(g.total)}</small>`)).join('');
    if (!list.length) body = '<p class="muted rowempty">Play something and it will show up here. Rack times games even when you start them from Steam or a shortcut.</p>';
  } else if (id === 'recent') {
    list = recentAdded().slice(0, 11); sub = `${S.games.filter(visible).length} in your library`; more = 'data-arg="all" data-sort="added"';
    body = list.map((g) => tile(g, `<small>${esc(ago(g.added, true))}</small>`)).join('') + `<button class="tile addtile hit" data-act="go" data-view="scan"><div class="cover">${ic('plus')}Scan a folder or add a game</div></button>`;
  } else {
    const col = id.startsWith('col:') ? S.collections.find((c) => 'col:' + c.id === id) : null;
    const pool = id === 'fav' ? S.games.filter((g) => visible(g) && g.favourite) : col ? customSorted(S.games.filter((g) => visible(g) && (g.collections || []).includes(col.id)), col)
      : S.games.filter((g) => visible(g) && g.status === id);
    list = pool.slice(0, 14);
    sub = `${pool.length} ${pool.length === 1 ? 'game' : 'games'}`;
    more = list.length ? `data-arg="${id === 'fav' ? 'fav' : col ? 'c:' + col.id : 'l:' + id}"` : '';
    body = list.length ? list.map((g) => tile(g, `<small>${esc(g.lastPlayed ? ago(g.lastPlayed, true) : sourceLabel(g))}</small>`)).join('') : '<p class="muted rowempty">Nothing here yet. Drag games onto this row to add them.</p>';
  }
  const drop = rowDrop(id);
  return `<section class="shelf" data-row="${esc(id)}"${drop ? ` data-drop="${esc(drop)}"` : ''}><header>
      <button class="grip" data-row="${esc(id)}" title="Drag to move this row" aria-label="Move the ${esc(name)} row">${ic('grip')}</button>
      <h2 class="title">${esc(name)}</h2><span>${esc(sub)}</span>${more ? `<button class="link" data-act="go" data-view="games" ${more}>See all</button>` : '<span class="spacer"></span>'}
      <button class="rowx" data-act="hideRow" data-row="${esc(id)}" title="Hide this row" aria-label="Hide the ${esc(name)} row">${ic('x')}</button></header>
    <div class="row">${body}</div></section>`;
}

/* ---------- the desktop: games placed anywhere on Home ---------- */

const CELL_W = 132, CELL_H = 214, DESK_PAD = 24;
const deskCols = () => Math.max(1, Math.floor((($('#view') || document.body).clientWidth - DESK_PAD * 2) / CELL_W));
const deskRows = () => Math.max(2, Math.floor((($('#view') || document.body).clientHeight - 150) / CELL_H));
/** Where each game on the desktop sits, as grid cells; overlaps and cells off a narrow window move to the nearest free one. */
function deskItems() {
  let saved = S.settings.desktop;
  if (!Array.isArray(saved)) {
    // first time: favourites, then most played, down the left like icons on a desktop
    const pick = [...S.games.filter((g) => visible(g) && g.favourite), ...mostPlayed()].filter((g, i, a) => a.indexOf(g) === i).slice(0, 12);
    const rows = deskRows();
    saved = pick.map((g, i) => ({ id: g.id, c: Math.floor(i / rows), r: i % rows }));
  }
  const cols = deskCols(), taken = new Set(), out = [];
  const free = (c, r) => c >= 0 && r >= 0 && c < cols && !taken.has(`${c},${r}`);
  const nearest = (c, r) => {
    for (let d = 0; d < 400; d++) for (let dc = -d; dc <= d; dc++) for (const dr of [-(d - Math.abs(dc)), d - Math.abs(dc)]) if (free(c + dc, r + dr)) return [c + dc, r + dr];
    return [0, out.length];
  };
  for (const x of saved) {
    const g = byId(x.id);
    if (!g || !visible(g)) continue;
    let c = Math.max(0, Math.round(Number(x.c) || 0)), r = Math.max(0, Math.round(Number(x.r) || 0));
    if (!free(c, r)) [c, r] = nearest(Math.min(c, cols - 1), r);
    taken.add(`${c},${r}`);
    out.push({ g, c, r });
  }
  return out;
}
const saveDesk = (items) => call(R.setSettings({ desktop: items.map((x) => ({ id: x.g ? x.g.id : x.id, c: x.c, r: x.r })) }));
function deskAdd(ids) {
  const items = deskItems(), have = new Set(items.map((x) => x.g.id)), rows = deskRows(), cols = deskCols();
  const taken = new Set(items.map((x) => `${x.c},${x.r}`));
  let added = 0, last = '';
  for (const id of ids) {
    if (have.has(id) || !byId(id)) continue;
    last = byId(id).name;
    let i = 0;
    while (taken.has(`${Math.floor(i / rows)},${i % rows}`) && i < cols * rows * 4) i++;
    const c = Math.floor(i / rows), r = i % rows;
    taken.add(`${c},${r}`); items.push({ g: byId(id), c, r }); added++;
  }
  if (added) { saveDesk(items); toast(`Put ${added === 1 ? last : added + ' games'} on Home`); }
}
const deskRemove = (ids) => saveDesk(deskItems().filter((x) => !ids.includes(x.g.id)));
function deskTidy() {
  const rows = deskRows();
  const items = deskItems().sort((a, b) => a.c - b.c || a.r - b.r).map((x, i) => ({ ...x, c: Math.floor(i / rows), r: i % rows }));
  saveDesk(items);
}
function renderDesktop() {
  const items = deskItems();
  return `<div class="deskbar"><h1 class="title">Home</h1><span class="muted">Drag games anywhere. Drop games on Home in the sidebar, or right-click them, to add more.</span><span class="spacer"></span>
    <button class="btn small" data-act="deskTidy">${ic('grid')}Tidy up</button><button class="btn small ghost" data-act="homeLayout" data-v="shelves">Back to shelves</button></div>
    <div id="desk" class="desk" style="--cell-w:${CELL_W}px;--cell-h:${CELL_H}px;--desk-pad:${DESK_PAD}px;min-height:${(Math.max(deskRows(), ...items.map((x) => x.r + 1)) * CELL_H) + 20}px">
      ${items.map(({ g, c, r }) => `<div class="dtile" data-gid="${g.id}" style="--c:${c};--r:${r}"><button class="hit" data-act="open" data-id="${g.id}" data-fk="d:${g.id}" aria-label="${esc(g.name)}">${coverHTML(g, { src: false, w: 120 })}</button><p title="${esc(g.name)}">${esc(g.name)}</p></div>`).join('')}
      ${items.length ? '' : '<p class="muted deskempty">Your desktop is empty. Drag games from any list onto Home in the sidebar.</p>'}
    </div>`;
}

function afterHome() {
  const slot = $('#rackslot');
  if (slot) {
    const el = rackStage(Number(slot.dataset.rest));
    if (el) slot.replaceWith(el);
  }
  rackCovers();
  const w = wallCfg();
  if (w.source !== 'off' && w.follow) askArt([...rackList.filter(Boolean).map((g) => g.id), (featured() || {}).id]);
  renderHeroInfo();
}

/* ---------- grids ---------- */

function baseList() {
  const a = ui.arg || 'all';
  if (a === 'fav') return { list: S.games.filter((g) => visible(g) && g.favourite), title: 'Favourites' };
  if (a.startsWith('c:')) {
    const c = S.collections.find((x) => x.id === a.slice(2));
    if (!c) return null;
    return { list: S.games.filter((g) => visible(g) && (g.collections || []).includes(c.id)), title: c.name, col: c };
  }
  if (a.startsWith('s:')) { const s = a.slice(2); return { list: S.games.filter((g) => visible(g) && g.source === s), title: SRC[s] }; }
  if (a.startsWith('y:')) { const id = a.slice(2), sy = (S.systems || []).find((x) => x.id === id); return { list: S.games.filter((g) => visible(g) && g.system === id), title: sy ? sy.name : 'Console' }; }
  if (a.startsWith('l:')) {
    const l = LISTS.find((x) => x[0] === a.slice(2));
    if (!l) return null;
    const pool = l[0] === 'hidden' ? S.games.filter((g) => g.hidden) : l[0] === 'notinstalled' ? S.games.filter((g) => g.notInstalled && !g.hidden) : S.games.filter(visible);
    return { list: pool.filter(l[3]), title: l[1], listKey: l[0] };
  }
  return { list: S.games.filter(visible), title: 'All games' };
}

function filtered(list) {
  const f = ui.f;
  return list.filter((g) => (!f.source || g.source === f.source) && (!f.system || g.system === f.system) && (!f.status || (f.status === 'none' ? !g.status : g.status === f.status)) && (!f.genre || (g.genres || []).includes(f.genre)));
}

function renderGames() {
  const b = baseList();
  if (!b) { ui.arg = 'all'; return renderGames(); }
  const all = b.list;
  const sort = ui.sort || S.settings.sort || 'lastPlayed';
  const view = S.settings.view || 'covers';
  let list = sort === 'custom' ? customSorted(filtered(all), b.col) : sortGames(filtered(all), sort);
  if (view === 'list') {
    const k = ui.listSort.key, d = ui.listSort.dir;
    const val = { name: (g) => g.name.toLowerCase(), source: (g) => sourceLabel(g), status: (g) => STATUS_LABEL[g.status || ''], total: (g) => g.total, lastPlayed: (g) => g.lastPlayed || 0, added: (g) => g.added };
    list = [...list].sort((x, y) => { const a = val[k](x), c = val[k](y); return (a < c ? -1 : a > c ? 1 : 0) * d || byName(x, y); });
  }
  const sources = [...new Set(all.map((g) => g.source))];
  const genres = [...new Set(all.flatMap((g) => g.genres || []))].sort();
  const consoles = (S.systems || []).filter((sy) => all.some((g) => g.system === sy.id));
  const extra = b.col ? `<button class="btn small ghost" data-act="renameCollection" data-id="${b.col.id}">Rename</button><button class="btn small ghost warn" data-act="deleteCollection" data-id="${b.col.id}">Delete collection</button>` : '';
  const empty = ui.arg === 'fav' ? ['No favourites yet', 'Right-click a game and choose Favourite, or turn it on in its details.']
    : b.col ? ['This collection is empty', 'Right-click a game and choose Add to collection.']
      : b.listKey === 'hidden' ? ['Nothing hidden', 'Hidden games stay in your library but out of sight.']
        : list.length !== all.length ? ['No games match these filters', 'Clear a filter to see more.'] : ['No games here', 'Scan for games to fill your library.'];
  const subOf = (g) => `<small class="num">${sort === 'added' ? `Added ${esc(ago(g.added, true))}` : sort === 'total' ? hours(g.total) : sort === 'year' ? (g.year || '') : g.status ? esc(STATUS_LABEL[g.status]) : esc(ago(g.lastPlayed, true))}</small>`;
  const th = (key, label) => `<th><button data-act="listSort" data-key="${key}" ${ui.listSort.key === key ? `aria-sort="${ui.listSort.dir > 0 ? 'ascending' : 'descending'}"` : ''}>${label}${ui.listSort.key === key ? (ui.listSort.dir > 0 ? ' ↑' : ' ↓') : ''}</button></th>`;
  vgSet(list, view === 'list' ? listRow : (g) => tile(g, subOf(g)));
  const fsel = (key, label, opts) => `<select data-act="filter" data-key="${key}" aria-label="${label}"><option value="">${label}: all</option>${opts.map(([v, l]) => `<option value="${esc(v)}" ${ui.f[key] === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  return `<div class="page">
    <div class="gridhead"><h1 class="title">${esc(b.title)}</h1><span class="num">${list.length}${list.length !== all.length ? ` of ${all.length}` : ''} ${all.length === 1 ? 'game' : 'games'}</span>${extra}</div>
    <div class="toolbar">
      ${sources.length > 1 ? fsel('source', 'Source', sources.map((s) => [s, SRC[s] || s])) : ''}
      ${b.listKey && ['playing', 'backlog', 'completed', 'dropped'].includes(b.listKey) ? '' : fsel('status', 'Status', [['none', 'No status'], ...STATUS.slice(1)])}
      ${consoles.length > 1 ? fsel('system', 'Console', consoles.map((sy) => [sy.id, sy.name])) : ''}
      ${genres.length ? fsel('genre', 'Genre', genres.map((x) => [x, x])) : ''}
      ${ui.f.source || ui.f.status || ui.f.genre || ui.f.system ? '<button class="btn small ghost" data-act="clearFilters">Clear filters</button>' : ''}
      <span class="spacer"></span>
      ${view === 'covers' ? `<select data-act="sort" aria-label="Sort">${[['lastPlayed', 'Last played'], ['name', 'Name'], ['total', 'Time played'], ['added', 'Recently added'], ['year', 'Release year'], ['custom', 'Your order']].map(([v, l]) => `<option value="${v}" ${v === sort ? 'selected' : ''}>Sort: ${l}</option>`).join('')}</select>
        <div class="seg" role="group" aria-label="Cover size">${[['s', 'S'], ['m', 'M'], ['l', 'L']].map(([v, l]) => `<button aria-pressed="${(S.settings.coverSize || 'm') === v}" data-act="coverSize" data-v="${v}" title="${{ s: 'Small', m: 'Medium', l: 'Large' }[v]} covers">${l}</button>`).join('')}</div>` : ''}
      <div class="seg" role="group" aria-label="View"><button aria-pressed="${view === 'covers'}" data-act="view" data-v="covers" title="Covers">${ic('grid')}</button><button aria-pressed="${view === 'list'}" data-act="view" data-v="list" title="List">${ic('list')}</button></div>
    </div>
    ${!list.length ? `<div class="empty" style="padding-left:0"><h2 class="title">${empty[0]}</h2><p>${empty[1]}</p></div>`
      : view === 'list'
        ? `<table class="list"><thead><tr><th></th>${th('name', 'Name')}${th('source', 'Source')}${th('status', 'Status')}${th('total', 'Time played')}${th('lastPlayed', 'Last played')}${th('added', 'Added')}<th></th></tr></thead>
            <tbody class="vpad" id="vtop"><tr><td colspan="8"></td></tr></tbody><tbody id="vrows"></tbody><tbody class="vpad" id="vbot"><tr><td colspan="8"></td></tr></tbody></table>`
        : '<div class="grid" id="vgrid"></div>'}
    <p class="note" style="margin-top:22px">Arrow keys move between games, Enter plays, Space opens details. Ctrl or Shift + click selects several. Right-click for more.</p>
  </div>`;
}

const listRow = (g) => `<tr class="lrow${ui.sel.has(g.id) ? ' sel' : ''}" tabindex="0" data-gid="${g.id}" data-act="open" data-id="${g.id}" data-fk="r:${g.id}">
  <td class="thumb">${coverHTML(g, { src: false, state: false, w: 40 })}</td><td class="name" title="${esc(g.name)}">${esc(g.name)}${g.notInstalled ? ' <span class="tag">Not installed</span>' : g.missing ? ' <span class="tag warn">Missing</span>' : isRunning(g) ? ' <span class="tag acc">Playing</span>' : ''}</td>
  <td>${esc(sourceLabel(g))}</td><td>${g.status ? esc(STATUS_LABEL[g.status]) : ''}</td><td class="num">${g.total ? hours(g.total) : ''}</td><td>${g.lastPlayed ? esc(ago(g.lastPlayed, true)) : ''}</td><td>${esc(ago(g.added, true))}</td>
  <td>${g.missing ? '' : `<button class="btn small ghost rowplay" data-act="play" data-id="${g.id}" tabindex="-1">${ic(g.notInstalled ? 'down' : 'play')}${g.notInstalled ? 'Install' : 'Play'}</button>`}</td></tr>`;

function renderSearch() {
  const q = $('#search').value.trim().toLowerCase();
  const list = sortGames(S.games.filter((g) => !g.hidden && (g.name.toLowerCase().includes(q) || (g.platform || '').toLowerCase() === q || (((S.systems || []).find((sy) => sy.id === g.system) || {}).name || '').toLowerCase() === q || (g.genres || []).some((x) => x.toLowerCase() === q) || (g.developer || '').toLowerCase().includes(q))), 'name');
  vgSet(list, (g) => tile(g, `<small>${esc(sourceLabel(g))}${g.year ? ` · ${g.year}` : ''}</small>`));
  return `<div class="page"><div class="gridhead"><h1 class="title">Results for “${esc($('#search').value.trim())}”</h1><span>${list.length} ${list.length === 1 ? 'game' : 'games'}</span></div>
    ${list.length ? '<div class="grid" id="vgrid"></div>'
      : '<div class="empty" style="padding-left:0"><h2 class="title">No games match</h2><p>Check the spelling, or scan for games if it isn’t in your library yet.</p></div>'}</div>`;
}

/* ---------- big lists: only the games on screen are in the page ---------- */
// A grid or list of thousands of games would put tens of thousands of elements in the page and
// rebuild them on every change. Instead the box keeps its full height with padding, and holds
// only the rows in view plus a few either side; scrolling swaps rows in and out.

const vg = { list: [], item: null, box: null, anchor: null, kind: 'grid', a: 0, b: 0, cols: 1, rowH: 0, lost: null, tick: 0 };
const vgSet = (list, item) => { vg.list = list; vg.item = item; };
const vgOn = () => !!(vg.box && vg.box.isConnected);

/** Finds the box in the freshly drawn page, measures one item, and draws the rows in view. */
function vgMount() {
  const box = $('#vgrid') || $('#vrows');
  Object.assign(vg, { box, a: 0, b: 0, cols: 1, rowH: 0, lost: null });
  if (!box) { vg.list = []; return; }
  vg.kind = box.id === 'vgrid' ? 'grid' : 'rows';
  vg.anchor = vg.kind === 'grid' ? box : $('#vtop');
  vgMeasure();
  vgUpdate(true);
}
/** Columns and row height, from the layout the stylesheet gives. True when either changed. */
function vgMeasure() {
  const box = vg.box, fill = (k) => { box.innerHTML = vg.list.slice(0, k).map(vg.item).join(''); };
  if (!box.firstElementChild) fill(1);
  if (!box.firstElementChild) return false;
  const cs = getComputedStyle(box);
  const cols = vg.kind === 'grid' ? Math.max(1, cs.gridTemplateColumns.split(' ').length) : 1;
  // the distance between rows, taken across several: one row alone can be a fraction of a pixel
  // off, and over two thousand rows that adds up to a screenful
  const want = Math.min(vg.list.length, vg.kind === 'grid' ? cols * 3 + 1 : 16);
  if (box.children.length < want && !vg.b) fill(want);
  const kids = box.children, first = kids[0].getBoundingClientRect();
  const span = Math.floor((kids.length - 1) / cols);
  const rowH = span > 0 ? (kids[span * cols].getBoundingClientRect().top - first.top) / span
    : first.height + (vg.kind === 'grid' ? parseFloat(cs.rowGap) || 0 : 0);
  const same = cols === vg.cols && Math.abs(rowH - vg.rowH) < 0.02;
  vg.cols = cols; vg.rowH = rowH;
  return !same;
}
/** Where the first row starts inside the scrolling view. */
const vgTop = () => { const view = $('#view'); return vg.anchor.getBoundingClientRect().top - view.getBoundingClientRect().top + view.scrollTop + (vg.kind === 'grid' ? 4 : 0); };
function vgPad(before, after) {
  if (vg.kind === 'grid') { vg.box.style.paddingTop = `${4 + before}px`; vg.box.style.paddingBottom = `${4 + after}px`; return; }
  $('#vtop td').style.height = `${before}px`; $('#vbot td').style.height = `${after}px`;
}
/** Draws the rows in view. Rows that stay are left alone, so pictures don't reload and a drag keeps its target. */
function vgUpdate(force = false) {
  if (!vgOn() || !vg.rowH) return;
  const view = $('#view'), box = vg.box, n = vg.list.length, cols = vg.cols, rows = Math.ceil(n / cols);
  const top = vgTop(), over = vg.kind === 'grid' ? 2 : 10;
  const r0 = Math.max(0, Math.min(rows, Math.floor((view.scrollTop - top) / vg.rowH) - over));
  const r1 = Math.max(r0, Math.min(rows, Math.ceil((view.scrollTop + view.clientHeight - top) / vg.rowH) + over));
  const a = r0 * cols, b = Math.min(n, r1 * cols);
  if (!force && a === vg.a && b === vg.b) return;
  const html = (from, to) => vg.list.slice(from, to).map(vg.item).join('');
  const held = box.contains(document.activeElement) ? document.activeElement.closest('[data-fk]') : null;
  if (!force && a < vg.b && b > vg.a) {
    for (let i = vg.a; i < a; i++) box.firstElementChild.remove();
    for (let i = b; i < vg.b; i++) box.lastElementChild.remove();
    if (a < vg.a) box.insertAdjacentHTML('afterbegin', html(a, vg.a));
    if (b > vg.b) box.insertAdjacentHTML('beforeend', html(vg.b, b));
  } else box.innerHTML = html(a, b);
  vgPad(r0 * vg.rowH, (rows - r1) * vg.rowH);
  vg.a = a; vg.b = b;
  // the game with the keyboard focus scrolled out of the page: remember it, so the arrow keys carry on from there
  if (held && !held.isConnected) vg.lost = held.dataset.id;
}
/** Scrolls item j into view, draws it, and returns its focusable element. */
function vgReveal(j) {
  const view = $('#view'), top = vgTop() + Math.floor(j / vg.cols) * vg.rowH, head = vg.kind === 'rows' ? 36 : 10;
  if (top < view.scrollTop + head) view.scrollTop = top - head;
  else if (top + vg.rowH > view.scrollTop + view.clientHeight) view.scrollTop = top + vg.rowH - view.clientHeight + 10;
  vgUpdate();
  return vg.box.querySelector(`[data-fk="${vg.kind === 'rows' ? 'r' : 't'}:${CSS.escape(vg.list[j].id)}"]`);
}
/** Arrow keys in a virtual box move by position in the list, so they reach games that aren't drawn yet. */
function vgMove(id, key) {
  const n = vg.list.length, cols = vg.cols, i = vg.list.findIndex((g) => g.id === id);
  if (i < 0) return false;
  let j = -1;
  if (vg.kind === 'rows') j = key === 'ArrowDown' ? i + 1 : key === 'ArrowUp' ? i - 1 : -1;
  else if (key === 'ArrowRight') j = i + 1;
  else if (key === 'ArrowLeft') j = i - 1;
  else if (key === 'ArrowUp') j = i - cols;
  else { j = i + cols; if (j >= n && Math.floor(i / cols) < Math.floor((n - 1) / cols)) j = n - 1; } // down from above a short last row
  if (j < 0 || j >= n) return false;
  const el = vgReveal(j);
  if (el) el.focus({ preventScroll: true });
  return !!el;
}
$('#view').addEventListener('scroll', () => { if (!vg.tick) vg.tick = requestAnimationFrame(() => { vg.tick = 0; vgUpdate(); }); }, { passive: true });
// the window, the sidebar or the dock changed size: the columns may have changed
new ResizeObserver(() => { if (vgOn()) vgUpdate(vgMeasure()); }).observe($('#view'));
document.addEventListener('focusin', () => { vg.lost = null; });

/* ---------- details ---------- */

const draftOf = (g) => ({ name: g.name, exe: g.exe, args: g.args, cwd: g.cwd, admin: !!g.admin, favourite: !!g.favourite, collections: [...(g.collections || [])], description: g.description || '' });
const sameDraft = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function weeks(g) {
  const out = new Array(12).fill(0), now = Date.now(), W = 7 * DAY;
  for (const s of g.sessions || []) { const i = 11 - Math.floor((now - s.start) / W); if (i >= 0 && i < 12) out[i] += s.minutes; }
  return out;
}
const bytes = (b) => (!b ? '0 KB' : b > 1073741824 ? `${(b / 1073741824).toFixed(1)} GB` : b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

function savesPanel(g) {
  if (!S.ludusavi.ready) {
    return `<div class="panel"><h2 class="title">Saves</h2><p>Back up this game’s saves with Ludusavi, a free tool that knows where thousands of games keep them. Useful for games without cloud saves.</p>
      <button class="btn" data-act="go" data-view="settings">${ic('save')}Set up save backups</button></div>`;
  }
  const st = ui.saves[g.id] || {};
  const busy = (S.ludusavi.busy || []).includes(g.id);
  const info = st.loading ? 'Looking for this game’s saves…'
    : st.error ? esc(st.error)
      : st.data ? (st.data.found ? `${st.data.files} save ${st.data.files === 1 ? 'file' : 'files'} (${bytes(st.data.bytes)}) on this PC. Last backup: ${st.data.last ? esc(ago(st.data.last)) : 'never'}.` : 'Ludusavi doesn’t know this game, so it can’t find its saves.')
        : '';
  const can = st.data && st.data.found;
  return `<div class="panel"><h2 class="title">Saves</h2><p>${info || 'Checked with Ludusavi.'} Backups go to ${esc(S.saveBackupDir)}.</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap">
      <button class="btn" data-act="savesBackup" data-id="${g.id}" ${can && !busy ? '' : 'disabled'}>${ic('save')}${busy ? 'Working…' : 'Back up now'}</button>
      <button class="btn" data-act="savesRestore" data-id="${g.id}" ${can && st.data.last && !busy ? '' : 'disabled'}>${ic('redo')}Restore last backup</button>
      <button class="btn ghost" data-act="savesOpen">${ic('folder')}Open backups folder</button>
      <button class="btn ghost" data-act="savesCheck" data-id="${g.id}">Check again</button>
    </div></div>`;
}

function actionsEditor(g) {
  const na = ui.detail.newAction;
  const sugg = (g.otherExes || []).filter((p) => !(g.actions || []).some((a) => a.exe === p)).slice(0, 4);
  const base = (p) => p.split(/[\\/]/).pop();
  return `<div class="field" style="margin-top:12px"><span>Other ways to start</span>
    <div class="actionlist">${(g.actions || []).map((a) => `<div class="arow"><div><b>${esc(a.name)}</b><small title="${esc(a.exe)}">${esc(a.exe)}${a.args ? ` ${esc(a.args)}` : ''}</small></div>
      <button class="btn small" data-act="runAction" data-id="${g.id}" data-aid="${a.id}">${ic('play')}Start</button><button class="btn small ghost" data-act="delAction" data-id="${g.id}" data-aid="${a.id}" aria-label="Remove ${esc(a.name)}">${ic('x')}</button></div>`).join('')}</div>
    ${na ? `<div class="panel" style="padding:12px">
        <div class="grid2"><div class="field"><label for="na-name">Name</label><div class="input"><input id="na-name" data-na="name" value="${esc(na.name)}" placeholder="Settings tool" maxlength="40"></div></div>
        <div class="field"><label for="na-args">Options</label><div class="input"><input id="na-args" data-na="args" value="${esc(na.args)}" placeholder="Optional"></div></div></div>
        <div class="field"><span>Program</span><div class="input"><span class="static">${esc(na.exe || 'Not chosen')}</span><button class="btn small" data-act="naBrowse">Browse</button></div></div>
        <div style="display:flex;gap:10px"><button class="btn solid small" data-act="naSave" data-id="${g.id}" ${na.exe && na.name ? '' : 'disabled'}>Add</button><button class="btn ghost small" data-act="naCancel">Cancel</button></div></div>`
      : `<div class="chips"><button class="tag" data-act="naNew">${ic('plus')}Add a way to start</button>${sugg.map((p) => `<button class="tag" data-act="naSuggest" data-exe="${esc(p)}" title="${esc(p)}">${ic('plus')}${esc(base(p))}</button>`).join('')}</div>
         ${sugg.length ? '<span class="muted" style="font-size:12px">Other programs Rack found in this game’s folder.</span>' : ''}`}
  </div>`;
}

/** A ROM game's emulator: the console's, or one of its own. */
function emuField(g, rf) {
  const sy = sysOf(g);
  const folderOwn = rf && rf.kind === 'custom' && !g.emu;
  const opts = sy ? sy.options : [];
  const cur = g.emu ? [g.emu.id, g.emu.exe, g.emu.core || ''].join('|') : '';
  const listed = !g.emu || opts.some((o) => o.key === cur);
  const def = folderOwn ? `This folder’s emulator: ${fileName(rf.emulator)}` : sy ? `Same as other ${sy.short} games${sy.using ? `: ${sy.using}` : ''}` : 'Not set yet';
  const none = sy && !sy.using && !g.emu && !folderOwn;
  // what this game's emulator needs set up first, named for the emulator it really opens with
  const mine = g.emu ? ((opts.find((o) => o.key === cur) || {}).label || fileName(g.emu.exe).replace(/\.exe$/i, '')) : sy && sy.using;
  const needs = sy && sy.needsWhat && mine ? `Needs the console’s ${sy.needsWhat} set up in ${mine.split(' · ')[0]}` : '';
  return `<div class="field"><label for="f-emu">Opens with</label><div class="emupick">
      <select id="f-emu" data-act="gameEmu" data-id="${g.id}">
        <option value="" ${g.emu ? '' : 'selected'}>${esc(def)}</option>
        ${opts.map((o) => `<option value="${esc(o.key)}" ${g.emu && o.key === cur ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
        ${listed ? '' : `<option value="__keep" selected>${esc(fileName(g.emu.exe).replace(/\.exe$/i, ''))}</option>`}
        <option value="pick">Choose program…</option></select>
      ${none ? `<span class="warntext">No emulator found for ${esc(sy.name)} games. ${sy.coreHint ? `RetroArch can play them with a ${esc(sy.short)} core: in RetroArch, open Online Updater, then Core Downloader.` : sy.suggest ? `<button class="link" data-act="openSite" data-url="${esc(sy.suggest.site)}">Get ${esc(sy.suggest.name)}</button>, then <button class="link" data-act="emuRefresh">look again</button>.` : 'Choose one you have.'}</span>` : ''}
      ${needs ? `<span class="muted" style="font-size:12px">${esc(needs)}.</span>` : ''}</div></div>`;
}

function renderDetail() {
  const g = byId(ui.arg);
  if (!g) { ui.view = 'home'; return renderHome(); }
  const d = ui.detail;
  if (d.id !== g.id) {
    Object.assign(d, { id: g.id, draft: draftOf(g), matches: null, matchError: null, confirmRemove: false, loading: false, uninstall: null, newAction: null });
    loadMatches(g);
    if (S.ludusavi.ready && !ui.saves[g.id] && !g.notInstalled) loadSaves(g.id);
  }
  const dr = d.draft, dirty = !sameDraft(dr, draftOf(g));
  const viaStore = !!g.uri && g.source !== 'folder', emu = g.source === 'emulator';
  const rf = emu ? S.romFolders.find((r) => r.id === g.romFolderId) : null;
  const w = weeks(g), wmax = Math.max(1, ...w);
  const outside = (g.sessions || []).filter((s) => s.outside).length;
  const matches = (d.matches || []).map((m, i) => `<button data-act="useMatch" data-i="${i}" aria-label="Use this cover"><div class="cover"><img src="${esc(m.thumb)}" alt="" loading="lazy"></div></button>`).join('');
  const field = (label, key, ph = '') => `<div class="field"><label for="f-${key}">${label}</label><div class="input"><input id="f-${key}" data-draft="${key}" value="${esc(dr[key])}" placeholder="${esc(ph)}"></div></div>`;
  const colChips = dr.collections.map((id) => S.collections.find((c) => c.id === id)).filter(Boolean)
    .map((c) => `<button class="tag" data-act="dropCol" data-id="${c.id}" aria-label="Remove from ${esc(c.name)}">${esc(c.name)} ×</button>`).join('');
  const free = S.collections.filter((c) => !dr.collections.includes(c.id));
  return `<div class="page">
    <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap" data-gid="${g.id}">
      <button class="btn icon sm" data-act="back" aria-label="Back">${ic('back')}</button>
      <h1 class="title" style="margin:0;font-size:34px">${esc(g.name)}</h1><span class="tag">${esc(emu ? `${sysOf(g) ? sysOf(g).name : g.platform || 'Emulator'} game` : SRC[g.source])}</span>
      ${g.missing ? '<span class="tag warn">Files not found</span>' : g.notInstalled ? '<span class="tag">Not installed</span>' : ''}
      ${g.hidden ? '<span class="tag">Hidden</span>' : ''}
      <span class="spacer"></span>
      ${g.notInstalled ? '' : `<button class="btn icon sm" data-act="openFolder" data-id="${g.id}" title="Open game folder" aria-label="Open game folder">${ic('folder')}</button>
      <button class="btn icon sm" data-act="shortcut" data-id="${g.id}" title="Create desktop shortcut" aria-label="Create desktop shortcut" ${S.app.windows ? '' : 'disabled'}>${ic('link')}</button>`}
      ${playButton(g, false)}
    </div>
    ${(g.genres || []).length || g.year || g.developer ? `<p class="muted" style="margin:8px 0 0 52px">${esc([g.developer, g.year, (g.genres || []).join(', ')].filter(Boolean).join(' · '))}</p>` : ''}
    <div class="cols" style="grid-template-columns:minmax(0,1fr) minmax(360px,440px)">
      <div style="display:grid;gap:20px">
        <div class="panel"><h2 class="title">Cover</h2>
          <p>${S.settings.sgdbKey ? (d.loading ? `Looking for covers of “${esc(g.name)}” on SteamGridDB…` : d.matchError ? esc(d.matchError) : d.matches && d.matches.length ? `${d.matches.length} matches from SteamGridDB. Click one to use it.` : 'SteamGridDB found nothing under this name. Try renaming the game, or search Google.')
            : 'Add a free SteamGridDB key in Settings to see cover choices here.'}</p>
          <div class="picker"><div class="sel" style="position:relative">${coverHTML(g, { src: false, state: false, w: 160 })}<small>In use</small></div>${matches}</div>
          <div style="display:flex;gap:10px;margin-top:16px;flex-wrap:wrap">
            <button class="btn" data-act="coverSearch" data-id="${g.id}">${ic('img')}Find a cover on Google</button>
            <button class="btn" data-act="coverFile" data-id="${g.id}">${ic('folder')}Use an image file</button>
            ${S.settings.sgdbKey ? `<button class="btn ghost" data-act="reloadMatches">${ic('redo')}Search again</button>` : '<button class="btn ghost" data-act="go" data-view="settings">Open Settings</button>'}
          </div>
          <p class="note">Google Images opens inside Rack. Point at a picture and press “Use this image”, or right-click it.</p>
        </div>
        <div class="panel"><h2 class="title">Time played</h2><p>${g.source === 'steam' && S.settings.importSteamPlaytime ? 'Uses Steam’s count when it is higher, which includes other PCs.' : 'Counted while Rack sees the game running, wherever you started it.'}${outside ? ` ${outside} of these sessions were started outside Rack.` : ''}</p>
          <div class="stats"><div><b class="num">${g.total ? esc(hours(g.total)) : '0 h'}</b><span>Total</span></div><div><b class="num">${(g.sessions || []).length}</b><span>${(g.sessions || []).length === 1 ? 'Session' : 'Sessions'}</span></div><div><b>${esc(ago(g.lastPlayed, true))}</b><span>Last played</span></div></div>
          <div class="weeks" aria-label="Minutes played per week, last 12 weeks">${w.map((m, i) => `<i class="${i === 11 ? 'cur' : ''}" style="height:${Math.round((m / wmax) * 100)}%" title="${hours(m)}"></i>`).join('')}</div>
          <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--faint);margin-top:6px"><span>12 weeks ago</span><span>This week</span></div>
        </div>
        ${g.notInstalled || emu ? '' : savesPanel(g)}
      </div>
      <div class="panel"><h2 class="title">Game settings</h2><p>${esc(g.notInstalled ? 'In your Steam library, not installed on this PC.' : g.source === 'folder' ? `Found in ${g.installDir}` : viaStore ? `Installed in ${g.installDir}` : emu ? `${(g.discs || []).length > 1 ? `${g.discs.length} discs. The first: ` : 'ROM file: '}${g.rom}` : `Added ${ago(g.added, true).toLowerCase()}`)}</p>
        <div class="field"><span>Status</span><div><div class="seg" role="group" aria-label="Status">${STATUS.map(([v, l]) => `<button aria-pressed="${(g.status || '') === v}" data-act="setStatus" data-id="${g.id}" data-v="${v}">${l === 'No status' ? 'None' : l}</button>`).join('')}</div></div></div>
        ${field('Name', 'name')}
        ${viaStore ? `<div class="field"><span>Launch</span><div class="input"><span class="static">Starts through ${esc(SRC[g.source])}. Change launch options there.</span></div></div>`
          : emu ? emuField(g, rf)
            : `<div class="field"><label for="f-exe">Launch file</label><div class="input"><input id="f-exe" data-draft="exe" value="${esc(dr.exe)}"><button class="btn small" data-act="browseExe">Browse</button></div></div>
               ${field('Launch options', 'args', 'For example -windowed')}${field('Start in', 'cwd', 'Same folder as the launch file')}
               <div class="srow" style="border-top:0;padding-top:0"><b>Run as administrator</b><button class="toggle" role="switch" aria-checked="${dr.admin}" data-act="draftToggle" data-key="admin" aria-label="Run as administrator"></button><small>Only if the game won’t start without it</small></div>`}
        ${g.notInstalled ? '' : actionsEditor(g)}
        <div class="srow"><b>Favourite</b><button class="toggle" role="switch" aria-checked="${dr.favourite}" data-act="draftToggle" data-key="favourite" aria-label="Favourite"></button><small>Shows in Favourites</small></div>
        <div class="srow"><b>Always on the rack</b><button class="toggle" role="switch" aria-checked="${isPinned(g.id)}" data-act="togglePin" data-id="${g.id}" aria-label="Always on the rack" ${g.hidden || g.notInstalled ? 'disabled' : ''}></button><small>Keeps it on the rack on Home, whatever you play most</small></div>
        <div class="srow"><b>Hide this game</b><button class="toggle" role="switch" aria-checked="${!!g.hidden}" data-act="toggleHidden" data-id="${g.id}" aria-label="Hide this game"></button><small>Keeps it in your library, out of sight</small></div>
        <div class="field" style="margin-top:12px"><span>Collections</span><div class="chips">${colChips}
          ${free.length ? `<select data-act="addCol" aria-label="Add to a collection"><option value="">Add to…</option>${free.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>` : S.collections.length ? '' : '<span class="muted" style="font-size:12px">Make a collection with “New collection” on the left.</span>'}</div></div>
        <div class="field"><label for="f-description">Description</label><textarea class="input" id="f-description" data-draft="description" placeholder="What is this game, and where did you leave off?">${esc(dr.description)}</textarea>
          ${g.descriptionFrom === 'steam' && dr.description === g.description ? '<span class="muted" style="font-size:12px">From the Steam store</span>' : ''}</div>
        <div style="display:flex;gap:10px;align-items:center;margin-top:18px"><button class="btn solid" data-act="save" ${dirty ? '' : 'disabled'}>Save changes</button><button class="btn ghost" data-act="discard" ${dirty ? '' : 'disabled'}>Cancel</button></div>
        <div class="danger">
          ${isUninstalling(g)
            ? `<div class="confirm"><span>Waiting for the uninstall to finish. Rack removes the game when its files are gone.</span><span class="spacer"></span><button class="btn small ghost" data-act="uninstallCancel" data-id="${g.id}">Stop waiting</button></div>`
            : d.uninstall
            ? (d.uninstall.loading ? '<div class="confirm"><span>Checking how to uninstall it…</span></div>'
              : `<div class="confirm col"><b>${esc(d.uninstall.title)}</b><span>${esc(d.uninstall.detail)}</span>${d.uninstall.warning ? `<span class="warntext">${esc(d.uninstall.warning)}</span>` : ''}
                  <div class="row2"><span class="spacer"></span><button class="btn small ghost" data-act="uninstallClose">Keep it</button>${d.uninstall.method === 'none' ? '' : `<button class="btn small warn" data-act="uninstall" data-id="${g.id}">${d.uninstall.method === 'trash' || d.uninstall.method === 'rom' ? 'Move to Recycle Bin' : d.uninstall.method === 'epic' ? 'Open Epic Games' : 'Uninstall'}</button>`}</div></div>`)
            : d.confirmRemove
            ? `<div class="confirm"><span>Remove ${esc(g.name)} from Rack? The game stays on your PC.</span><span class="spacer"></span><button class="btn small ghost" data-act="cancelRemove">Keep it</button><button class="btn small warn" data-act="remove" data-id="${g.id}">Remove</button></div>`
            : `<div class="row2">${g.notInstalled ? '' : `<button class="btn ghost warn" data-act="askUninstall" data-id="${g.id}" ${g.missing ? 'disabled' : ''}>Uninstall game</button>`}<button class="btn ghost" data-act="askRemove">Remove from library</button></div>
               <p class="note">Uninstall deletes the game from your PC. Remove from library only takes it out of Rack.</p>`}
        </div>
      </div>
    </div></div>`;
}

async function loadMatches(g) {
  const d = ui.detail;
  if (!S.settings.sgdbKey) return;
  d.loading = true; d.matchError = null;
  const r = await R.coverMatches(g.id);
  if (d.id !== g.id) return;
  d.loading = false;
  if (r && r.error) d.matchError = r.error; else d.matches = r || [];
  if (ui.view === 'detail') render();
}
async function loadSaves(id) {
  ui.saves[id] = { loading: true };
  if (ui.view === 'detail') render();
  const r = await R.savesPreview(id);
  ui.saves[id] = r && r.error ? { error: r.error } : { data: r };
  if (ui.view === 'detail' && ui.arg === id) render();
}

/* ---------- play stats ---------- */

const PERIODS = [['days', '30 days', 'the 30 days before'], ['weeks', '12 weeks', 'the 12 weeks before'], ['months', '12 months', 'the 12 months before']];
async function loadStats() {
  const r = await R.stats();
  ui.stats.data = (r && r.sessions) || [];
  if (ui.view === 'stats') render();
}
function renderStats() {
  const st = ui.stats;
  const head = `<div class="gridhead"><h1 class="title">Play stats</h1><span class="spacer"></span>
      <div class="seg" role="group" aria-label="Period">${PERIODS.map(([v, l]) => `<button aria-pressed="${st.period === v}" data-act="statsPeriod" data-v="${v}">${l}</button>`).join('')}</div></div>`;
  if (!st.data) return `<div class="page">${head}<div class="bar" style="width:240px;margin-top:30px"><i></i></div></div>`;
  const d = summarise(st.data, st.period);
  const name = PERIODS.find((x) => x[0] === st.period);
  if (!d.total) {
    const ever = st.data.length > 0;
    return `<div class="page">${head}<div class="empty" style="padding-left:0"><h2 class="title">${ever ? `Nothing played in the last ${name[1]}` : 'No play time yet'}</h2>
      <p>${ever ? 'Pick a longer period above, or go and play something.' : 'Rack times a game whenever it sees it running, even when you start it from Steam or a shortcut. Play something and it will show up here.'}</p></div></div>`;
  }
  const sc = scale(Math.max(...d.buckets.map((b) => b.minutes)));
  const game = (id) => byId(id);
  const tile = (value, label, sub = '') => `<div class="kpi"><b class="num">${value}</b><span>${label}</span>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const delta = d.change == null ? `Nothing in ${name[2]}` : d.change === 0 ? `The same as ${name[2]}` : `${d.change > 0 ? 'Up' : 'Down'} ${Math.abs(d.change)}% on ${name[2]}`;
  const topGame = d.top[0] && game(d.top[0].id);
  // one label in about every five days, each week's first day, every month
  const near = (i) => [i - 1, i + 1].some((k) => d.buckets[k] && d.buckets[k].first); // a month name next door needs the room
  const tick = (b, i) => (st.period === 'days' ? (b.first || (i % 5 === 4 && !near(i) ? b.label : '')) : st.period === 'weeks' ? (i % 2 ? b.label : '') : b.label);
  const chart = st.table
    ? `<div class="tablewrap" id="stats-table" style="max-height:340px"><table><thead><tr><th>${st.period === 'days' ? 'Day' : st.period === 'weeks' ? 'Week' : 'Month'}</th><th>Time played</th><th>Sessions</th></tr></thead>
        <tbody>${[...d.buckets].reverse().map((b) => `<tr><td>${esc(b.long)}</td><td class="num">${b.minutes ? esc(span(b.minutes)) : '—'}</td><td class="num">${b.sessions || '—'}</td></tr>`).join('')}</tbody></table></div>`
    : `<div class="chart" role="img" aria-label="Time played per ${st.period === 'days' ? 'day' : st.period === 'weeks' ? 'week' : 'month'}, last ${name[1]}">
        <div class="plot">${sc.ticks.map((t) => `<i class="gridline" style="bottom:${(t / sc.top) * 100}%"><span class="num">${esc(span(t))}</span></i>`).join('')}
          <div class="cols${d.buckets.length > 12 ? ' many' : ''}">${d.buckets.map((b) => `<div class="colwrap" tabindex="0" data-tipv="${b.minutes ? esc(span(b.minutes)) : 'Nothing played'}" data-tipl="${esc(b.long)}${b.sessions ? ` · ${b.sessions} ${b.sessions === 1 ? 'session' : 'sessions'}` : ''}"><i class="col" style="height:${b.minutes ? Math.max(1.5, (b.minutes / sc.top) * 100) : 0}%"></i></div>`).join('')}</div></div>
        <div class="xaxis${d.buckets.length > 12 ? ' many' : ''}">${d.buckets.map((b, i) => `<span class="num${b.now ? ' now' : ''}">${esc(tick(b, i))}</span>`).join('')}</div></div>`;
  const topMax = d.top.length ? d.top[0].minutes : 1;
  const wkMax = Math.max(1, ...d.weekdays.map((w) => w.minutes));
  return `<div class="page">${head}
    <div class="kpis">
      ${tile(esc(span(d.total)), 'Time played', esc(delta))}
      ${tile(String(d.daysPlayed), d.daysPlayed === 1 ? 'Day you played' : 'Days you played', `Out of ${d.totalDays}`)}
      ${tile(String(d.sessions), d.sessions === 1 ? 'Session' : 'Sessions', `${esc(span(d.total / d.sessions))} on average`)}
      ${tile(String(d.games), d.games === 1 ? 'Game played' : 'Games played', topGame ? `Most: ${esc(topGame.name)}` : '')}
    </div>
    <div class="panel" style="margin-top:20px"><div class="panelhead"><h2 class="title">Time played per ${st.period === 'days' ? 'day' : st.period === 'weeks' ? 'week' : 'month'}</h2><span class="spacer"></span>
      <div class="seg" role="group" aria-label="Show as"><button aria-pressed="${!st.table}" data-act="statsTable" data-v="chart" title="Chart">${ic('chart')}</button><button aria-pressed="${st.table}" data-act="statsTable" data-v="table" title="Table">${ic('list')}</button></div></div>
      ${chart}</div>
    <div class="cols" style="grid-template-columns:minmax(0,1.5fr) minmax(280px,1fr);margin-top:20px">
      <div class="panel"><h2 class="title">Most played</h2><p>In the last ${name[1]}.</p>
        <div class="toplist">${d.top.slice(0, 10).map((t) => { const g = game(t.id); return g ? `<button class="toprow" data-act="open" data-id="${g.id}" data-gid="${g.id}" data-tipv="${esc(span(t.minutes))}" data-tipl="${esc(g.name)} · ${t.sessions} ${t.sessions === 1 ? 'session' : 'sessions'}">
          ${coverHTML(g, { src: false, state: false, w: 40 })}<span class="tname">${esc(g.name)}</span><span class="tbar"><i style="width:${Math.max(1, (t.minutes / topMax) * 100)}%"></i></span><b class="num">${esc(span(t.minutes))}</b></button>` : ''; }).join('')}</div></div>
      <div style="display:grid;gap:20px">
        <div class="panel"><h2 class="title">By day of the week</h2><p>Total time on each day.</p>
          <div class="chart small" role="img" aria-label="Time played by day of the week"><div class="plot"><div class="cols">${d.weekdays.map((w) => `<div class="colwrap" tabindex="0" data-tipv="${w.minutes ? esc(span(w.minutes)) : 'Nothing played'}" data-tipl="${w.label}"><i class="col" style="height:${w.minutes ? Math.max(2, (w.minutes / wkMax) * 100) : 0}%"></i></div>`).join('')}</div></div>
            <div class="xaxis">${d.weekdays.map((w) => `<span>${w.label}</span>`).join('')}</div></div></div>
        <div class="panel"><h2 class="title">Longest sessions</h2>
          <div class="longlist">${d.longest.map((x) => { const g = game(x.id); return g ? `<button class="longrow" data-act="open" data-id="${g.id}"><span class="tname">${esc(g.name)}</span><small>${esc(ago(x.start, true))}</small><b class="num">${esc(span(x.minutes))}</b></button>` : ''; }).join('')}</div></div>
      </div>
    </div>
    <p class="note" style="margin-top:18px">These numbers count the time Rack timed itself, and Rack keeps the last 300 sessions of each game. Hours Steam reports from other PCs are in each game’s total, not here.</p>
  </div>`;
}

/* ---------- scan ---------- */

const STORE_ORDER = ['steam', 'epic', 'gog', 'ubisoft', 'ea', 'battlenet', 'xbox'];
function renderScan() {
  const sc = ui.scan, st = sc.stores;
  const row = (key) => {
    const s = st && st[key];
    const label = SRC[key] === 'Xbox' ? 'Xbox app' : SRC[key];
    const sub = !st ? 'Checking…' : s.off ? 'Turned off in Settings' : !s.installed ? 'Not found on this PC' : `${s.total} installed${s.fresh < s.total ? `, ${s.fresh} new` : ''}${key === 'steam' && S.settings.importSteamPlaytime ? '. Hours played come along.' : ''}`;
    const on = !!(s && s.installed && s.fresh && sc.storesOn[key] !== false);
    return `<div class="srow"><b>${label}</b><button class="toggle" role="switch" aria-label="Include ${label}" aria-checked="${on}" ${s && s.installed && s.fresh ? '' : 'disabled'} data-act="storeToggle" data-key="${key}"></button><small>${sub}</small></div>`;
  };
  const all = Object.entries(sc.results).flatMap(([fid, list]) => list.map((c) => ({ ...c, fid })));
  const shown = all.filter((c) => sc.showSkipped || c.status !== 'skipped');
  const skipped = all.filter((c) => c.status === 'skipped').length;
  const total = scanTotal();
  const f = sc.romForm;
  return `<div class="page" style="padding-bottom:24px">
    <h1 class="title" style="margin:0;font-size:34px">Scan for games</h1>
    <p style="margin:6px 0 0;color:var(--soft);max-width:72ch">Rack reads the game lists your stores keep, then looks through the folders and drives you choose. It also checks for new games on its own while it runs.</p>
    <div class="cols" style="grid-template-columns:minmax(300px,380px) minmax(0,1fr)">
      <div style="display:grid;gap:20px">
        <div class="panel"><h2 class="title">Game stores</h2><p>Found from each store’s own records.</p>
          ${STORE_ORDER.map(row).join('')}
          <div style="margin-top:10px"><button class="btn small ghost" data-act="rescanStores">${ic('redo')}Check stores again</button></div></div>
        <div class="panel"><h2 class="title">ROMs</h2><p>Console games, opened with the emulators on this PC.</p>
          ${S.romFolders.map(romFolderRow).join('')}
          ${f ? `<div style="margin-top:8px"><p class="note" style="margin-top:0">One emulator for every file of the types you list. For consoles Rack knows, Add ROMs does this for you.</p>
            <div class="field"><span>ROM folder</span><div class="input"><span class="static">${esc(f.path || 'Not chosen')}</span><button class="btn small" data-act="romPick" data-key="path">Browse</button></div></div>
            <div class="field"><span>Emulator program</span><div class="input"><span class="static">${esc(f.emulator || 'Not chosen')}</span><button class="btn small" data-act="romPick" data-key="emulator">Browse</button></div></div>
            <div class="field"><label for="r-exts">File types</label><div class="input"><input id="r-exts" data-rom="exts" value="${esc(f.exts)}" placeholder=".sfc, .smc"></div></div>
            <div class="field"><label for="r-label">Label</label><div class="input"><input id="r-label" data-rom="label" value="${esc(f.label)}" placeholder="SNES" maxlength="12"></div></div>
            <div class="field"><label for="r-args">Launch options</label><div class="input"><input id="r-args" data-rom="args" value="${esc(f.args)}"></div><span class="muted" style="font-size:12px">{rom} is replaced by the game file. Most emulators need only "{rom}".</span></div>
            <div style="display:flex;gap:10px"><button class="btn solid" data-act="romSave">Save ROM folder</button><button class="btn ghost" data-act="romCancel">Cancel</button></div></div>`
            : `<div style="margin-top:8px;display:grid;gap:8px;justify-items:start"><button class="btn" data-act="go" data-view="roms">${ic('plus')}Add a ROMs folder</button>
                <button class="link" data-act="romNew">Use one emulator for a folder of any file type</button></div>`}
        </div>
      </div>
      <div class="panel">
        <h2 class="title">Folders and drives</h2><p>Add a folder or a whole drive. Rack looks inside each game folder for store files, game engines and what each program says about itself, and skips installers, tools and ordinary apps. Turn on “Add new games by itself” for a folder you copy or download games into, and they join your library once they have finished arriving.</p>
        ${S.folders.map((fo) => {
          const pr = sc.progress[fo.id], res = sc.results[fo.id];
          const running = pr && !pr.done;
          const status = running ? progressText(pr)
            : res ? `Done. ${res.filter((c) => c.status === 'likely').length} games found${res.filter((c) => c.status === 'unsure').length ? `, ${res.filter((c) => c.status === 'unsure').length} maybe` : ''}${pr && pr.stopped ? ' (stopped early)' : ''}`
              : fo.lastScan ? `Last checked ${ago(fo.lastScan, true).toLowerCase()}` : 'Not scanned yet';
          const how = !fo.watch ? 'New games here wait in “New games found” until you add them.'
            : fo.live ? 'New games here are added as soon as they finish copying or downloading.'
              : fo.drive ? 'New games here are added within half an hour. A whole drive is too busy to watch file by file; pick a games folder to have them added at once.'
                : 'New games here are added within half an hour.';
          return `<div class="folder" data-folder="${fo.id}"><div class="frow">${ic('folder')}<b title="${esc(fo.path)}"><bdi>${esc(fo.path)}</bdi></b><span class="muted">${esc(status)}</span><span class="spacer"></span>${running ? `<span class="bar"><i></i></span><button class="btn small ghost" data-act="stopScan" data-id="${fo.id}">Stop</button>` : `<button class="btn small ghost" data-act="rescan" data-id="${fo.id}">Rescan</button><button class="btn small ghost" data-act="folderRemove" data-id="${fo.id}">Remove</button>`}</div>
            <label class="fwatch"><button class="toggle" role="switch" aria-label="Add new games in ${esc(fo.path)} by itself" aria-checked="${!!fo.watch}" data-act="folderWatch" data-id="${fo.id}"></button><span>Add new games by itself</span><small>${esc(how)}</small></label></div>`;
        }).join('')}
        <button class="btn" style="margin:4px 0 18px" data-act="folderAdd">${ic('plus')}Add folder or drive</button>
        ${sc.error ? `<p class="note" style="color:var(--signal)">${esc(sc.error)}</p>` : ''}
        ${all.length ? `<div class="tablewrap" id="scan-table"><table>
          <thead><tr><th style="width:34px"></th><th>Game</th><th>Launch file</th><th>How Rack knows</th></tr></thead>
          <tbody>${shown.map(candRow).join('')}</tbody></table></div>
          <p class="muted" style="margin:12px 4px 0;font-size:13px">Showing ${shown.length} of ${all.length}. ${skipped ? `<button class="link" data-act="toggleSkipped">${sc.showSkipped ? 'Hide' : 'Show'} ${skipped} that don’t look like games</button>` : ''}</p>`
          : S.folders.length ? '' : '<p class="muted" style="margin:0">Add the folders or drives where you keep games, for example D:\\ or D:\\Games.</p>'}
      </div>
    </div></div>
    <div class="footerbar">${footerHTML(total)}</div>`;
}
/** A ROM folder on the Scan screen: what it holds and how it is kept up to date. */
function romFolderRow(r) {
  const counts = Object.entries(r.counts || {}).sort((a, b) => b[1] - a[1]);
  const what = r.kind === 'custom'
    ? `${r.count ?? '?'} ${r.count === 1 ? 'game' : 'games'} (${esc((r.exts || []).join(', '))}), opened with ${esc(fileName(r.emulator))}`
    : r.lastScan ? `${(r.count || 0).toLocaleString()} ${r.count === 1 ? 'game' : 'games'}${counts.length ? `: ${esc(counts.slice(0, 5).map(([id, n]) => `${(SYSNAMES[id] || id)} ${n}`).join(', '))}${counts.length > 5 ? '…' : ''}` : ''}${r.unknown ? `. ${r.unknown} ${r.unknown === 1 ? 'folder' : 'folders'} to place` : ''}` : 'Not scanned yet';
  const how = !r.watch ? 'New ROMs here are added when you press Scan again.' : r.live ? 'New ROMs here are added as soon as they finish copying.' : 'New ROMs here are added within half an hour.';
  return `<div class="folder romfolder"><div class="frow">${ic('chip')}<b title="${esc(r.path)}"><bdi>${esc(r.path)}</bdi></b><span class="spacer"></span>
      ${r.kind === 'custom' ? '' : `<button class="btn small ghost" data-act="romsOpen" data-path="${esc(r.path)}">Consoles…</button>`}
      <button class="btn small ghost" data-act="romsRescanFolder" data-id="${r.id}">Scan again</button><button class="btn small ghost" data-act="romRemove" data-id="${r.id}">Remove</button></div>
    <small class="muted" style="display:block;margin:2px 0 6px 30px">${what}</small>
    <label class="fwatch"><button class="toggle" role="switch" aria-label="Add new ROMs in ${esc(r.path)} by themselves" aria-checked="${!!r.watch}" data-act="romsWatch" data-id="${r.id}"></button><span>Add new ROMs by themselves</span><small>${esc(how)}</small></label></div>`;
}
const SYSNAMES = { nes: 'NES', fds: 'FDS', snes: 'SNES', n64: 'N64', gb: 'Game Boy', gbc: 'GBC', gba: 'GBA', nds: 'DS', n3ds: '3DS', gc: 'GameCube', wii: 'Wii', wiiu: 'Wii U', switch: 'Switch', vb: 'Virtual Boy', sms: 'Master System', gg: 'Game Gear', genesis: 'Genesis', segacd: 'Sega CD', s32x: '32X', saturn: 'Saturn', dreamcast: 'Dreamcast', psx: 'PS1', ps2: 'PS2', psp: 'PSP', ps3: 'PS3', xbox: 'Xbox', x360: 'Xbox 360', atari2600: 'Atari 2600', atari7800: 'Atari 7800', lynx: 'Lynx', pce: 'PC Engine', pcecd: 'PCE CD', ngp: 'NGP', ngpc: 'NGPC', ws: 'WonderSwan', wsc: 'WS Color' };

function footerHTML(total) {
  return `<span class="muted">${total ? `${total} new ${total === 1 ? 'game' : 'games'} selected.` : 'Nothing new selected.'} Covers come from Steam and SteamGridDB after you add them.</span><span class="spacer"></span>
      <button class="btn ghost" data-act="go" data-view="home">Cancel</button><button class="btn solid" style="height:42px;padding:0 20px" data-act="addScanned" ${total ? '' : 'disabled'}>Add ${total || ''} ${total === 1 ? 'game' : 'games'}</button>`;
}
function scanTotal() {
  const sc = ui.scan, st = sc.stores;
  const newStore = st ? STORE_ORDER.reduce((n, k) => n + (st[k] && st[k].installed && sc.storesOn[k] !== false ? st[k].fresh : 0), 0) : 0;
  const romNew = S.romFolders.filter((rf) => rf.pending).reduce((n, rf) => n + Math.max(0, (rf.count || 0) - S.games.filter((g) => g.romFolderId === rf.id).length), 0);
  return newStore + sc.checked.size + romNew;
}
function candRow(c) {
  const sc = ui.scan;
  const can = c.status !== 'have';
  const on = sc.checked.has(c.id);
  const choice = sc.exeChoice[c.id] || c.exe;
  const launch = c.uri && c.source !== 'folder'
    ? `<span class="muted">Starts through ${esc(SRC[c.source] || c.source)}</span>`
    : c.exes.length > 1
      ? `<select class="exesel" data-act="exeChoice" data-id="${esc(c.id)}" aria-label="Launch file for ${esc(c.name)}">${c.exes.map((e) => `<option value="${esc(e.path)}" ${e.path === choice ? 'selected' : ''}>${esc(e.rel)}</option>`).join('')}</select>`
      : `<bdi>${esc(c.exes[0] ? c.exes[0].rel : c.exe)}</bdi>`;
  const tag = c.status === 'likely' ? `<span class="tag">${esc(c.reason)}</span>` : c.status === 'unsure' ? `<span class="tag warn">${esc(c.reason)}</span>` : `<span class="muted">${esc(c.reason)}</span>`;
  return `<tr class="${c.status === 'skipped' || c.status === 'have' ? 'dim' : ''}" data-cand="${esc(c.id)}">
    <td>${can ? `<button class="check" role="checkbox" aria-checked="${on}" aria-label="Add ${esc(c.name)}" data-act="check" data-id="${esc(c.id)}">${on ? ic('check') : ''}</button>` : ''}</td>
    <td><span class="cname">${esc(c.name)}</span>${SRC_SHORT[c.source] && c.source !== 'folder' ? ` <span class="tag">${SRC_SHORT[c.source]}</span>` : ''}<small class="cdir" title="${esc(c.installDir)}"><bdi>${esc(c.installDir)}</bdi></small></td>
    <td class="path">${launch}</td>
    <td>${tag}</td></tr>`;
}
function progressText(p) {
  if (p.phase === 'read') return p.total ? `Checking possible games, ${p.done || 0} of ${p.total}` : 'Checking possible games…';
  return `Looking through folders, ${(p.dirs || 0).toLocaleString()} so far`;
}
async function scanStores() {
  ui.scan.stores = null;
  if (ui.view === 'scan') render();
  const r = await call(R.scanStores());
  ui.scan.stores = r || Object.fromEntries(STORE_ORDER.map((k) => [k, { installed: false, total: 0, fresh: 0 }]));
  if (ui.view === 'scan') render();
}
async function scanFolder(id) {
  const sc = ui.scan;
  for (const c of sc.results[id] || []) { sc.checked.delete(c.id); delete sc.exeChoice[c.id]; }
  delete sc.results[id];
  sc.progress[id] = { phase: 'walk', dirs: 0 };
  sc.error = null;
  render();
  const r = await R.scanFolder(id);
  sc.progress[id] = { done: true, stopped: !!(r && r.stopped) };
  if (r && r.error) sc.error = r.error;
  else {
    sc.results[id] = r.candidates;
    for (const c of r.candidates) if (c.status === 'likely') sc.checked.add(c.id);
  }
  render();
}

/* ---------- Add ROMs: one folder, every console in it ---------- */

const romsFresh = (path = '') => ({ path, state: 'idle', res: null, progress: null, skip: new Set(), assign: {}, watch: true, touched: false, error: null, busy: false });
const romsPlural = (n, one, many) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

/** Looks through the chosen folder (again), with the folders you placed by hand. */
async function romsScan() {
  const r = ui.roms;
  if (!r || !r.path) return;
  r.state = 'scanning'; r.progress = null; r.error = null;
  if (ui.view === 'roms') render();
  const res = await R.romsScan({ path: r.path, assign: r.assign });
  if (ui.roms !== r) return; // you left, or picked another folder meanwhile
  if (!res || res.error) { r.state = r.res ? 'done' : 'idle'; r.error = (res && res.error) || 'Rack couldn’t read that folder'; render(); return; }
  r.res = res; r.state = 'done';
  // a folder you added before keeps the consoles you left out, and its watching
  if (res.existing && !r.touched) { r.skip = new Set(res.existing.skip); r.watch = res.existing.watch; }
  if (ui.view === 'roms') render();
}
/** After an emulator changes: how each console of the scan opens now. */
async function romsRefreshEmus() {
  const r = ui.roms;
  if (!r || !r.res) return;
  const info = await R.emuInfo(r.res.systems.map((x) => x.id));
  if (!Array.isArray(info) || ui.roms !== r) return;
  r.res.systems = r.res.systems.map((x) => ({ ...x, ...(info.find((i) => i.id === x.id) || {}), games: x.games, have: x.have, sample: x.sample }));
  if (ui.view === 'roms') render();
}

function romsProgressText(p) {
  if (!p) return 'Looking through the folder…';
  return `Looking through folders: ${romsPlural(p.dirs || 0, 'folder', 'folders')}, ${romsPlural(p.files || 0, 'possible game', 'possible games')} so far`;
}

function emuSelect(sy, act) {
  const opts = sy.options || [];
  return `<select data-act="${act}" data-sys="${esc(sy.id)}" aria-label="Emulator for ${esc(sy.name)} games">
    <option value="" ${sy.chosen ? '' : 'selected'}>${esc(sy.chosen ? 'Rack’s pick' : `Rack’s pick: ${sy.using || 'none found'}`)}</option>
    ${opts.map((o) => `<option value="${esc(o.key)}" ${sy.chosen && o.key === sy.usingKey ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
    <option value="pick">Choose program…</option></select>`;
}
/** How a console's games open, or what to do when nothing on this PC can open them. */
function emuStatus(sy, act) {
  if (!sy.using) {
    const getIt = sy.suggest && !(sy.coreHint && sy.suggest.id === 'retroarch');
    return `<div class="emuline"><span class="warntext">No emulator found</span>
      ${getIt ? `<button class="link" data-act="openSite" data-url="${esc(sy.suggest.site)}">Get ${esc(sy.suggest.name)}</button>` : ''}
      <button class="link" data-act="${act}Pick" data-sys="${esc(sy.id)}">Choose program…</button></div>
      ${sy.coreHint ? `<small class="muted">RetroArch can play these with a ${esc(sy.short)} core: in RetroArch, open Online Updater, then Core Downloader.</small>` : ''}`;
  }
  return `<div class="emuline">${emuSelect(sy, act)}</div>`;
}

function renderRoms() {
  if (!ui.roms) ui.roms = romsFresh();
  const r = ui.roms, res = r.res, scanning = r.state === 'scanning';
  const shown = res ? res.systems : [];
  const chosen = shown.filter((x) => !r.skip.has(x.id));
  const fresh = chosen.reduce((n, x) => n + Math.max(0, x.games - x.have), 0);
  const noEmu = chosen.filter((x) => !x.using);
  const head = `<div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">
      <button class="btn icon sm" data-act="back" aria-label="Back">${ic('back')}</button>
      <h1 class="title" style="margin:0;font-size:34px">Add ROMs</h1></div>
    <p style="margin:6px 0 0 52px;color:var(--soft);max-width:76ch">Choose the folder that holds your ROMs. Rack works out which console each game is for, finds the emulators on this PC, and adds the games with box art. A game on several discs shows once.</p>`;
  const folder = `<div class="panel"><h2 class="title">ROMs folder</h2>
      <div class="pathrow"><span class="pathtext${r.path ? '' : ' muted'}" title="${esc(r.path)}">${r.path ? `<bdi>${esc(r.path)}</bdi>` : 'No folder chosen yet'}</span>
        ${scanning ? `<span class="bar" style="flex:0 0 80px"><i></i></span><button class="btn small ghost" data-act="romsStop">Stop</button>`
          : `<button class="btn small${r.path ? '' : ' solid'}" data-act="romsPick">${ic('folder')}${r.path ? 'Change' : 'Choose folder'}</button>${r.path ? `<button class="btn small ghost" data-act="romsRescan">${ic('redo')}Look again</button>` : ''}`}</div>
      ${scanning ? `<p class="muted" id="roms-progress" style="margin:10px 0 0">${esc(romsProgressText(r.progress))}</p>` : ''}
      ${r.error ? `<p class="note warnnote">${esc(r.error)}</p>` : ''}
      ${!r.path ? '<p class="note">One folder for everything works best, with a folder for each console inside: roms\\snes, roms\\psx and so on. Names like SNES, Super Nintendo, PS1 or PlayStation all work, and so do EmulationStation and EmuDeck folders.</p>' : ''}</div>`;
  if (!res) return `<div class="page" style="padding-bottom:24px">${head}<div style="display:grid;gap:20px;margin-top:22px;max-width:980px">${folder}</div></div>`;

  const rows = shown.map((x) => {
    const on = !r.skip.has(x.id);
    const sample = x.sample.slice(0, 3).join(', ') + (x.games > 3 ? '…' : '');
    return `<div class="sysrow${on ? '' : ' off'}">
      <button class="check" role="checkbox" aria-checked="${on}" aria-label="Add ${esc(x.name)} games" data-act="romsSys" data-sys="${esc(x.id)}">${on ? ic('check') : ''}</button>
      <div class="sysname"><b>${esc(x.name)}</b><small>${romsPlural(x.games, 'game', 'games')}${x.have ? `, ${x.have.toLocaleString()} already in your library` : ''}. <bdi>${esc(sample)}</bdi></small>
        ${x.art ? '' : '<small class="muted">No box art collection for this console: add covers yourself, or with a SteamGridDB key.</small>'}</div>
      <div class="sysemu">${emuStatus(x, 'romsEmu')}${x.needs && x.using ? `<small class="muted">${esc(x.needs)}.</small>` : ''}</div></div>`;
  }).join('');
  const unknown = res.unknown || [], placed = res.placed || [];
  const unk = unknown.length || placed.length ? `<div class="panel"><h2 class="title">Folders Rack couldn’t place</h2>
      <p>These hold disc images or archives that more than one console uses, in folders whose names don’t say which. Choose the console and Rack adds them.</p>
      ${unknown.map((u) => `<div class="srow"><b title="${esc(u.dir)}"><bdi>${esc(u.rel)}</bdi></b>
        <select data-act="romsAssign" data-dir="${esc(u.dir)}" aria-label="Console for ${esc(u.rel)}"><option value="">Choose a console…</option>${u.choices.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select>
        <small>${romsPlural(u.files, 'file', 'files')}: <bdi>${esc(u.sample.join(', '))}</bdi>${u.files > u.sample.length ? '…' : ''}</small></div>`).join('')}
      ${placed.map((u) => `<div class="srow"><b title="${esc(u.dir)}"><bdi>${esc(u.rel)}</bdi></b><button class="btn small ghost" data-act="romsUnassign" data-dir="${esc(u.dir)}">Undo</button><small>You chose ${esc(u.name)}</small></div>`).join('')}</div>` : '';
  const found = res.total
    ? `<div class="panel"><h2 class="title">What Rack found</h2><p>${romsPlural(res.total, 'game', 'games')} for ${romsPlural(shown.length, 'console', 'consoles')}${res.stopped ? ', before you stopped it' : ''}. Untick a console to leave its games out.</p>
        <div class="syslist">${rows}</div>
        <div class="srow" style="margin-top:8px"><b>Add new ROMs by themselves</b><button class="toggle" role="switch" aria-checked="${r.watch}" data-act="romsWatchToggle" aria-label="Add new ROMs in this folder by themselves"></button><small>Games you put in this folder later join your library, with their box art.</small></div>
        <p class="note">${noEmu.length ? `No emulator was found for ${esc(noEmu.map((x) => x.short).join(', '))}. Those games are added anyway: choose an emulator for them here or in Settings, under Emulators. ` : ''}Rack picks the best emulator it finds for each console. <button class="link" data-act="emuRefresh">Look for emulators again</button> after installing one.</p></div>`
    : `<div class="panel"><h2 class="title">No games found</h2><p>Rack didn’t recognise any ROMs in that folder${unknown.length ? ', apart from the folders below' : ''}. It knows the file types of ${romsPlural(36, 'console', 'consoles')}, from the NES to the PlayStation 3. Arcade games (MAME) and computers such as DOS or the Amiga aren’t covered yet.</p></div>`;
  const label = fresh ? `Add ${romsPlural(fresh, 'game', 'games')}` : res.existing ? 'Save' : 'Add games';
  return `<div class="page" style="padding-bottom:24px">${head}
    <div style="display:grid;gap:20px;margin-top:22px;max-width:980px">${folder}${found}${unk}</div></div>
    <div class="footerbar"><span class="muted">${fresh ? `${romsPlural(fresh, 'new game', 'new games')} to add. Box art comes from the libretro collection after you add them.` : res.existing ? 'Nothing new to add. Save keeps the changes to this folder.' : 'Nothing new to add.'}</span><span class="spacer"></span>
      <button class="btn ghost" data-act="back">Cancel</button><button class="btn solid" style="height:42px;padding:0 20px" data-act="romsAdd" ${(fresh || res.existing) && !scanning && !r.busy ? '' : 'disabled'}>${label}</button></div>`;
}

/* ---------- adding a folder of PC games straight away ---------- */

async function addFolderNow() {
  if (ui.adding) { toast('Rack is already adding the games of a folder'); return; }
  ui.adding = { phase: 'pick' };
  const r = await R.addFolder();
  ui.adding = null;
  renderDock();
  if (!r) return;
  if (r.error) { toast(r.error, 'warn'); return; }
  if (!r.ok) return; // you closed the folder picker
  const where = fileName(r.path.replace(/[\\/]+$/, '')) || r.path;
  if (r.added) toast(`Added ${r.added === 1 ? r.names[0] : `${r.added} games`} from ${where}.${r.unsure ? ` ${r.unsure} more might be games: they’re waiting in New games found.` : ''} Covers are on the way.`);
  else if (r.unsure) toast(`${r.unsure} possible ${r.unsure === 1 ? 'game is' : 'games are'} waiting in New games found.`);
  else if (r.roms) {
    const ok = await ask({ title: `${r.roms.toLocaleString()} ROMs in ${where}`, text: 'That folder has no PC games, but it has console games. Add them as ROMs? Rack works out which console each one is for, and the emulator that opens it.', confirm: 'Add as ROMs' });
    if (ok) { ui.roms = romsFresh(r.path); go('roms'); romsScan(); }
  } else if (r.have) toast(`The games in ${where} are already in your library`);
  else toast(`Rack found no games in ${where}${r.stopped ? ' before you stopped it' : ''}`);
}

/* ---------- games found in the background ---------- */

function renderFound() {
  const list = S.found || [];
  if (!ui.found.checked) ui.found.checked = new Set(list.map((f) => f.key));
  const ck = ui.found.checked;
  for (const k of [...ck]) if (!list.some((f) => f.key === k)) ck.delete(k);
  const n = list.filter((f) => ck.has(f.key)).length;
  return `<div class="page">
    <div class="gridhead"><h1 class="title">New games found</h1><span>${list.length} found while Rack was running</span></div>
    ${list.length ? `<div class="tablewrap" id="found-table" style="max-height:none"><table>
      <thead><tr><th style="width:34px"></th><th>Game</th><th>Where</th><th>How Rack knows</th><th>Found</th></tr></thead>
      <tbody>${list.map((f) => `<tr><td><button class="check" role="checkbox" aria-checked="${ck.has(f.key)}" aria-label="Add ${esc(f.name)}" data-act="foundCheck" data-key="${esc(f.key)}">${ck.has(f.key) ? ic('check') : ''}</button></td>
        <td><span class="cname">${esc(f.name)}</span>${SRC_SHORT[f.source] && f.source !== 'folder' ? ` <span class="tag">${SRC_SHORT[f.source]}</span>` : ''}</td>
        <td class="path" title="${esc(f.installDir || f.exe)}"><bdi>${esc(f.installDir || f.exe || '')}</bdi></td><td><span class="tag">${esc(f.reason || 'Game')}</span></td><td>${esc(ago(f.foundAt, true))}</td></tr>`).join('')}</tbody></table></div>
      <div style="display:flex;gap:10px;margin-top:18px;flex-wrap:wrap"><button class="btn solid" data-act="foundAdd" ${n ? '' : 'disabled'}>Add ${n || ''} ${n === 1 ? 'game' : 'games'}</button>
        <button class="btn" data-act="foundIgnore" ${n ? '' : 'disabled'}>Not games, ignore ${n || ''}</button><span class="spacer"></span><button class="btn ghost" data-act="foundRecheck">${ic('redo')}Check again now</button></div>
      <p class="note">Ignored games won’t be suggested again. Scanning their folder again brings them back.</p>`
      : `<div class="empty" style="padding-left:0"><h2 class="title">Nothing new</h2><p>Rack checks your stores and folders while it runs and lists new games here.</p><button class="btn" data-act="foundRecheck">${ic('redo')}Check now</button></div>`}
  </div>`;
}

/* ---------- first run ---------- */

function renderSetup() {
  const st = ui.setup;
  if (st.state === 'idle') { st.state = 'scanning'; runSetupScan(); }
  const res = st.res;
  const total = res ? STORE_ORDER.reduce((n, k) => n + (res[k] && res[k].installed && st.on[k] !== false ? res[k].fresh : 0), 0) : 0;
  return `<div class="setup">
    <h1 class="title">Let’s find your games</h1>
    <p class="lede">${st.state === 'scanning' ? 'Looking in Steam, Epic, GOG, Ubisoft Connect, EA app, Battle.net and Xbox…' : total ? `Found ${total} ${total === 1 ? 'game' : 'games'} in your stores. Untick a store to leave it out.` : 'No store games found on this PC. Scan a folder or drive where you keep games.'}</p>
    ${res ? `<div class="storegrid">${STORE_ORDER.map((k) => { const s = res[k]; const on = s.installed && s.fresh && st.on[k] !== false; return `<div class="storecard ${s.installed && s.fresh ? '' : 'off'}">
        <div style="display:flex;align-items:center;gap:10px"><b>${esc(SRC[k] === 'Xbox' ? 'Xbox app' : SRC[k])}</b><span class="spacer"></span>${s.installed && s.fresh ? `<button class="toggle" role="switch" aria-label="Include ${esc(SRC[k])}" aria-checked="${on}" data-act="setupToggle" data-key="${k}"></button>` : ''}</div>
        <span class="num">${!s.installed ? 'Not on this PC' : `${s.fresh} ${s.fresh === 1 ? 'game' : 'games'}`}</span><small>${esc((s.names || []).slice(0, 6).join(', '))}${(s.names || []).length > 6 ? '…' : ''}</small></div>`; }).join('')}</div>` : '<div class="bar" style="width:240px;margin:10px 0 30px"><i></i></div>'}
    <div class="actions">
      <button class="btn solid big" data-act="setupAdd" ${total ? '' : 'disabled'}>${ic('plus')}Add ${total || ''} ${total === 1 ? 'game' : 'games'}</button>
      <button class="btn big" data-act="setupFolder">${ic('folder')}Scan a folder or drive</button>
      <button class="btn big" data-act="setupRoms">${ic('chip')}Add ROMs</button>
      <button class="btn ghost big" data-act="setupSkip">Skip for now</button>
    </div>
    <p class="note" style="margin-top:24px">${S.settings.startWithWindows ? 'Rack starts with Windows and waits in the tray, so it can time every game you play, even ones you start from Steam or a shortcut.' : 'Rack stays in the tray to time your games, even ones you start from Steam or a shortcut.'} You can change this in Settings.</p>
  </div>`;
}
async function runSetupScan() {
  const r = await R.scanStores();
  ui.setup.res = r && !r.error ? r : Object.fromEntries(STORE_ORDER.map((k) => [k, { installed: false, total: 0, fresh: 0, names: [] }]));
  ui.setup.state = 'done';
  if (ui.view === 'setup') render();
}

/* ---------- settings ---------- */

function wallPanel() {
  const w = wallCfg(), lists = wall.lists || {};
  const count = (n) => `${n} ${n === 1 ? 'picture' : 'pictures'}`;
  const wtog = (key, label, sub) => `<div class="srow"><b>${label}</b><button class="toggle" role="switch" aria-label="${label}" aria-checked="${!!w[key]}" data-act="wallToggle" data-key="${key}"></button><small>${sub}</small></div>`;
  const folderRow = (slot, path, n, empty) => `<div class="pathrow"><span class="pathtext${path ? '' : ' muted'}" title="${esc(path)}">${path ? esc(path) : empty}</span>${path ? `<small class="muted">${count(n)}</small>` : ''}
    <button class="btn small" data-act="wallPick" data-slot="${slot}">${ic('folder')}${path ? 'Change' : 'Choose folder'}</button>${path ? `<button class="btn small ghost" data-act="wallClear" data-slot="${slot}">Clear</button>` : ''}</div>`;
  const on = w.source !== 'off';
  return `<div class="panel"><h2 class="title">Wallpaper</h2><p>A picture behind Rack’s screens. It’s dimmed and blurred behind text so everything stays readable.</p>
    <div class="field"><span>Show</span><div><div class="seg big" role="group" aria-label="Wallpaper">${[['off', 'Off'], ['pictures', 'Your pictures'], ['art', 'Games’ artwork'], ['both', 'Both']].map(([v, l]) => `<button aria-pressed="${w.source === v}" data-act="wallSource" data-v="${v}">${l}</button>`).join('')}</div></div></div>
    ${on && w.source !== 'art' ? `<div class="field"><span>Your pictures</span>${folderRow('main', w.folder, (lists.main || []).length, 'No folder chosen yet')}</div>` : ''}
    ${on ? `<div class="field"><span>Change the picture</span><div><select data-act="wallEvery" aria-label="Change the picture">${[[0, 'Never, keep one'], [1, 'Every minute'], [5, 'Every 5 minutes'], [15, 'Every 15 minutes'], [30, 'Every 30 minutes'], [60, 'Every hour'], [180, 'Every 3 hours']].map(([v, l]) => `<option value="${v}" ${Number(w.every) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
    ${wtog('byTime', 'Change with the time of day', 'Different pictures for morning, day, evening and night. A part of the day without its own folder uses the pictures above.')}
    ${w.byTime ? `<div class="slots">${SLOTS.map(([k, l, h]) => `<div class="slotrow${slotOf() === k ? ' now' : ''}"><b>${l}<small>${h}${slotOf() === k ? ' · now' : ''}</small></b>${folderRow(k, w.times[k], (lists[k] || []).length, 'Uses the pictures above')}</div>`).join('')}</div>` : ''}
    ${wtog('follow', 'Follow the game you point at', 'Shows the artwork of the game under the pointer, anywhere in Rack. Otherwise Home shows the featured game, and a game’s page shows that game.')}
    <div class="grid2">
      <div class="field"><span>Dim <output id="wall-dim-v">${w.dim}%</output></span><input type="range" min="0" max="90" step="5" value="${w.dim}" data-act="wallRange" data-key="dim" aria-label="Dim"></div>
      <div class="field"><span>Blur <output id="wall-blur-v">${w.blur} px</output></span><input type="range" min="0" max="30" step="1" value="${w.blur}" data-act="wallRange" data-key="blur" aria-label="Blur"></div>
    </div>
    <div class="field"><span>Show on</span><div><div class="seg" role="group" aria-label="Show on">${[['all', 'All screens'], ['home', 'Home only']].map(([v, l]) => `<button aria-pressed="${w.where === v}" data-act="wallWhere" data-v="${v}">${l}</button>`).join('')}</div></div></div>
    ${w.source !== 'pictures' || w.follow ? `<p class="note">Game artwork comes from Steam for Steam games, and from SteamGridDB for others once you add a key under Covers. A game without it shows its blurred cover.</p>` : ''}` : ''}
  </div>`;
}
function homePanel() {
  const st = S.settings, desk = st.homeLayout === 'desktop', rows = homeRows();
  return `<div class="panel"><h2 class="title">Home</h2><p>Shelves show your rows of games under the rack. Desktop lets you place games anywhere, like icons on a desktop.</p>
    <div class="field"><span>Cartridges on the rack</span><div class="countrow"><select data-act="rackCount" aria-label="Cartridges on the rack">${Array.from({ length: 10 }, (_, i) => i + 3).map((n) => `<option value="${n}" ${rackN() === n ? 'selected' : ''}>${n} cartridges</option>`).join('')}</select>
      <span class="muted">Your most played games fill the rack. Drag a game onto a cartridge to keep it there.</span></div></div>
    ${rackPinsShown().some(Boolean) ? `<div class="field"><span>Kept on the rack</span><div class="chips">${rackPinsShown().map((g, i) => (g ? `<button class="tag" data-act="unpin" data-id="${g.id}" title="Slot ${i + 1} from the front" aria-label="Stop keeping ${esc(g.name)} on the rack">${esc(g.name)} ×</button>` : '')).join('')}</div></div>` : ''}
    <div class="field"><span>Layout</span><div><div class="seg big" role="group" aria-label="Home layout">${[['shelves', 'Shelves'], ['desktop', 'Desktop']].map(([v, l]) => `<button aria-pressed="${(st.homeLayout || 'shelves') === v}" data-act="homeLayout" data-v="${v}">${l}</button>`).join('')}</div></div></div>
    ${desk ? `<div class="srow"><b>Desktop</b><span></span><small>Drag games around on Home. Drop games on Home in the sidebar, or right-click a game, to add it.</small></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" data-act="deskTidy">${ic('grid')}Tidy up</button><button class="btn ghost" data-act="deskClear">Clear the desktop</button></div>`
    : `<div class="field"><span>Rows</span><div class="rowlist">${rows.map((r, i) => `<div class="rowitem"><button class="toggle" role="switch" aria-checked="${r.on}" aria-label="Show ${esc(rowName(r.id))}" data-act="rowToggle" data-row="${esc(r.id)}"></button><b>${esc(rowName(r.id))}</b>${r.id.startsWith('col:') ? '<small class="muted">Collection</small>' : ''}<span class="spacer"></span>
        <button class="btn small ghost" data-act="rowMove" data-row="${esc(r.id)}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move up">${ic('up')}</button><button class="btn small ghost" data-act="rowMove" data-row="${esc(r.id)}" data-d="1" ${i === rows.length - 1 ? 'disabled' : ''} aria-label="Move down">${ic('down')}</button></div>`).join('')}</div></div>
      <p class="note">You can also drag a row by its handle on Home, and drop games onto Favourites, Playing, Backlog or a collection row to add them. <button class="link" data-act="rowsReset">Reset rows</button></p>`}
  </div>`;
}
const setWall = (patch) => call(R.setSettings({ wallpaper: { ...wallCfg(), ...patch } }));
function emulatorsPanel() {
  const list = S.systems || [], found = (S.emulators || {}).found || [], searching = (S.emulators || {}).searching;
  const custom = (sy) => { const c = (S.settings.emulators || {})[sy.id]; return c && c.id === 'custom' ? c : null; };
  return `<div class="panel"><h2 class="title">Emulators</h2>
    <p>${list.length ? 'How each console’s games start. Rack picks the best emulator it finds on this PC; choose another for a console here, or for one game on its page.' : 'Add your ROMs and Rack picks an emulator for each console.'}</p>
    ${list.map((sy) => `<div class="sysrow"><div class="sysname"><b>${esc(sy.name)}</b><small>${romsPlural(sy.games, 'game', 'games')}</small></div>
      <div class="sysemu">${emuStatus(sy, 'setEmu')}${sy.needs && sy.using ? `<small class="muted">${esc(sy.needs)}.</small>` : ''}
        ${custom(sy) ? `<div class="input" style="margin-top:6px"><input data-emuargs="${esc(sy.id)}" value="${esc(custom(sy).args || '"{rom}"')}" aria-label="Options for ${esc(sy.name)} games" placeholder='"{rom}"'><button class="btn small" data-act="saveEmuArgs" data-sys="${esc(sy.id)}">Save</button></div><small class="muted">{rom} becomes the game’s file.</small>` : ''}</div></div>`).join('')}
    <div class="field" style="margin-top:12px"><span>Found on this PC</span><div class="chips">${found.length ? found.map((e) => `<span class="tag" title="${esc(e.exe)}">${esc(e.name)}${e.id === 'retroarch' ? ` · ${e.cores} ${e.cores === 1 ? 'core' : 'cores'}` : ''}</span>`).join('') : `<span class="muted" style="font-size:12px">${searching ? 'Looking…' : 'None yet.'}</span>`}</div></div>
    <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" data-act="emuRefresh" ${searching ? 'disabled' : ''}>${ic('redo')}${searching ? 'Looking for emulators…' : 'Look for emulators again'}</button><button class="btn ghost" data-act="go" data-view="roms">${ic('plus')}Add ROMs</button></div>
    <p class="note">Rack looks where emulators are usually kept: Program Files, your Downloads, Desktop and Documents, folders named Emulators or Emulation on any drive, EmuDeck, Scoop and Steam. One somewhere else? Choose it with Choose program.</p></div>`;
}

function renderSettings() {
  const s = S.settings;
  const tog = (key, label, sub, disabled = false) => `<div class="srow"><b>${label}</b><button class="toggle" role="switch" aria-label="${label}" aria-checked="${!!s[key]}" data-act="setToggle" data-key="${key}" ${disabled ? 'disabled' : ''}></button><small>${sub}</small></div>`;
  const u = S.update || {};
  const updText = !S.app.packaged ? 'Updates work in the installed app.' : u.status === 'checking' ? 'Checking for updates…' : u.status === 'downloading' ? `Downloading ${u.version || 'the update'}… ${u.progress || 0}%`
    : u.status === 'ready' ? `Rack ${u.version} is ready. Restart Rack to finish.` : u.status === 'available' ? `Rack ${u.version} is out.` : u.status === 'current' ? 'Rack is up to date.' : u.status === 'error' ? `Couldn’t check for updates: ${u.error}` : 'Rack checks for updates on its own.';
  const th = themeById(s.themeId), mode = themeMode(th, s);
  const accSel = th.id === 'rack' && (!s.accent || s.accent === 'theme') ? 'mono' : s.accent || 'theme';
  const swatch = (k) => `<button class="swatch" aria-pressed="${accSel === k}" data-act="setAccent" data-v="${k}" title="${ACCENT_NAMES[k]}" aria-label="${ACCENT_NAMES[k]}" style="background:${k === 'mono' ? 'linear-gradient(135deg,#f2f2f3 50%,#1b1f27 50%)' : k === 'theme' ? th[mode].accent : ACCENTS[k]}"></button>`;
  const themeCard = (t) => {
    const m = darkOnly(t) ? 'dark' : mode;
    const p = t.id === 'rack' ? RACK_PREVIEW[m === 'dark' ? s.darkShade || 'graphite' : s.lightShade || 'cool'] : t[m];
    return `<button class="themecard" aria-pressed="${th.id === t.id}" data-act="setTheme" data-v="${t.id}">
      <span class="tprev" data-font-preview="${t.font}" style="--p-bg:${p.bg};--p-rail:${p.rail};--p-raise:${p.raise};--p-line:${p.line};--p-ink:${p.ink};--p-faint:${p.faint};--p-acc:${p.accent || p.ink}${p.glow ? `;--p-glow:${p.glow}` : ''}" aria-hidden="true"><i class="tr"></i><i class="tc"><b class="title">Aa</b><i class="tl"></i><i class="tl short"></i></i><i class="ta"></i></span>
      <span class="tname">${esc(t.name)}</span><small>${darkOnly(t) ? 'Dark only' : 'Dark and light'}</small></button>`;
  };
  return `<div class="page" style="max-width:940px">
    <h1 class="title" style="margin:0;font-size:34px">Settings</h1>
    <div style="display:grid;gap:20px;margin-top:22px">
      <div class="panel"><h2 class="title">Appearance</h2><p>A theme recolours the whole app and brings its own font. You can still change the accent and font after picking one.</p>
        <div class="field"><span>Theme</span><div class="themes">${THEMES.map(themeCard).join('')}</div></div>
        ${th.credit ? `<p class="note" style="margin-top:-4px">${esc(th.credit)}.</p>` : ''}
        <div class="field"><span>Mode</span><div><div class="seg big" role="group" aria-label="Mode">${[['system', 'System'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => `<button aria-pressed="${!darkOnly(th) && s.theme === v || darkOnly(th) && v === 'dark'}" data-act="theme" data-v="${v}" ${darkOnly(th) ? 'disabled' : ''}>${l}</button>`).join('')}</div>
          <span class="muted" style="font-size:12px;margin-left:10px">${darkOnly(th) ? `${esc(th.name)} comes in dark only.` : 'System follows the light or dark setting in Windows.'}</span></div></div>
        <div class="field"><span>Accent colour</span><div class="swatches">${th.id === 'rack' ? '' : swatch('theme')}${Object.keys(ACCENTS).map(swatch).join('')}
          <label class="swatch custom" title="Your colour" aria-pressed="${s.accent === 'custom'}" style="${s.accent === 'custom' ? `background:${esc(s.accentCustom)}` : ''}"><input type="color" value="${esc(s.accentCustom || '#7c9cff')}" data-act="customAccent" aria-label="Pick your own accent colour"></label>
          <span class="muted" style="font-size:12px">${esc(ACCENT_NAMES[accSel] || '')}</span></div></div>
        ${th.id === 'rack' ? `<div class="grid2">
          <div class="field"><span>Dark background</span><div class="shades">${DARK_SHADES.map(([k, l, c]) => `<button class="shade" aria-pressed="${s.darkShade === k}" data-act="setShade" data-key="darkShade" data-v="${k}"><i style="background:${c}"></i><span>${l}</span></button>`).join('')}</div></div>
          <div class="field"><span>Light background</span><div class="shades">${LIGHT_SHADES.map(([k, l, c]) => `<button class="shade" aria-pressed="${s.lightShade === k}" data-act="setShade" data-key="lightShade" data-v="${k}"><i style="background:${c}"></i><span>${l}</span></button>`).join('')}</div></div>
        </div>` : ''}
        <div class="srow"><b>Reduce effects</b><button class="toggle" role="switch" aria-label="Reduce effects" aria-checked="${s.effects === 'low'}" data-act="effects"></button><small>No blur behind panels and no fades. Turn it on if Rack feels slow on this PC.</small></div>
        <div class="field"><span>Font</span><div class="fonts">${th.id === 'rack' ? '' : `<button class="fontopt" aria-pressed="${!s.font || s.font === 'theme'}" data-act="setFont" data-v="theme" data-font-preview="${th.font}"><b class="title">${esc(th.name)}</b><span>The theme’s own: ${esc((FONTS.find((f) => f[0] === th.font) || FONTS[0])[1])}</span></button>`}${FONTS.map(([k, l, d]) => `<button class="fontopt" aria-pressed="${s.font === k || th.id === 'rack' && k === 'rack' && (!s.font || s.font === 'theme')}" data-act="setFont" data-v="${k}" data-font-preview="${k}"><b class="title">${l}</b><span>${d}</span></button>`).join('')}</div></div>
      </div>
      ${wallPanel()}
      ${homePanel()}
      <div class="panel"><h2 class="title">Playing</h2>
        ${S.app.windows && !S.app.native ? `<p class="note warnnote">Rack couldn’t load its Windows helper${S.app.nativeError ? ` (${esc(S.app.nativeError)})` : ''}, so it uses PowerShell to start and time games. It still works, but noticing a game can take a few seconds longer.</p>` : ''}
        <div class="field"><span>When a game starts</span><div><div class="seg big" role="group" aria-label="When a game starts">${[['close', 'Close Rack’s window'], ['minimize', 'Minimise'], ['nothing', 'Do nothing']].map(([v, l]) => `<button aria-pressed="${s.whilePlaying === v}" data-act="whilePlaying" data-v="${v}">${l}</button>`).join('')}</div></div>
          <span class="muted" style="font-size:12px">Closing the window frees memory while you play. Rack keeps timing in the tray and comes back when you stop.</span></div>
        ${tog('trackOutside', 'Time games started outside Rack', 'From Steam, a desktop shortcut or the Start menu, while Rack runs in the tray')}
        ${tog('importSteamPlaytime', 'Use Steam’s hours for Steam games', 'Includes time played on other PCs')}</div>
      <div class="panel"><h2 class="title">Finding games</h2>
        ${tog('autoFind', 'Find new games on its own', 'Checks your stores and scan folders while Rack runs')}
        ${tog('autoAddStore', 'Add new store games without asking', 'Folder finds always wait for you in “New games found”')}
        <div class="field" style="margin-top:12px"><span>Stores to read</span><div class="chips">${STORE_ORDER.map((k) => `<button class="tag ${s.sources[k] !== false ? 'acc' : ''}" data-act="toggleSource" data-key="${k}" aria-pressed="${s.sources[k] !== false}">${s.sources[k] !== false ? ic('check') : ''}${esc(SRC[k] === 'Xbox' ? 'Xbox app' : SRC[k])}</button>`).join('')}</div></div>
        <button class="btn small ghost" data-act="foundRecheck">${ic('redo')}Check for new games now</button></div>
      <div class="panel"><h2 class="title">Steam library</h2><p>With a free Steam Web API key, Rack shows the Steam games you own but haven’t installed, with an Install button, and keeps hours from all your PCs.</p>
        <div class="field"><label for="steamkey">Steam Web API key</label><div class="input"><input id="steamkey" type="password" value="${esc(s.steamApiKey)}" placeholder="Paste your key" autocomplete="off" spellcheck="false"><button class="btn small" data-act="saveSteamKey">Save key</button></div>
          <span class="muted" style="font-size:12px">${s.steamId ? `Account: ${esc(s.steamId)}` : 'Rack finds your account from Steam on this PC.'}</span></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:6px"><button class="btn" data-act="getSteamKey">${ic('ext')}Get a free key</button>${s.steamApiKey ? `<button class="btn ghost" data-act="refreshOwned">${ic('redo')}Refresh now</button>` : ''}</div>
        ${tog('showNotInstalled', 'Show Steam games you own but haven’t installed', 'They appear under “Not installed”, not on Home', !s.steamApiKey)}
        <p class="note">Your key stays on this PC. For it to work, set “Game details” to Public in your Steam privacy settings.</p></div>
      ${emulatorsPanel()}
      <div class="panel"><h2 class="title">Save backups</h2><p>Rack uses Ludusavi, a free open-source tool, to find and back up game saves. ${S.ludusavi.ready ? 'It’s set up.' : 'It isn’t set up yet.'}</p>
        ${S.ludusavi.ready ? `<div class="field"><span>Ludusavi</span><div class="input"><span class="static">${esc(S.ludusavi.path)}</span><button class="btn small" data-act="ludusaviPick">Change</button></div></div>`
          : `<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px"><button class="btn solid" data-act="ludusaviDownload">${ic('down')}Download Ludusavi from GitHub</button><button class="btn" data-act="ludusaviPick">I already have ludusavi.exe</button></div>`}
        <div class="field"><span>Backups go to</span><div class="input"><span class="static">${esc(S.saveBackupDir)}</span><button class="btn small" data-act="savesPickDir">Change</button><button class="btn small" data-act="savesOpen">Open</button></div></div>
        ${tog('backupAfterPlay', 'Back up saves after playing', 'Runs when a game closes', !S.ludusavi.ready)}</div>
      <div class="panel"><h2 class="title">Covers</h2><p>Steam games, and games that are on the Steam store, get Steam’s cover art with no setup. For others, Rack asks SteamGridDB, which needs a free API key.</p>
        <div class="field"><label for="sgdb">SteamGridDB API key</label><div class="input"><input id="sgdb" type="password" value="${esc(s.sgdbKey)}" placeholder="Paste your key" autocomplete="off" spellcheck="false"><button class="btn small" data-act="saveKey">Save key</button></div></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" data-act="getKey">${ic('ext')}Get a free key</button><button class="btn ghost" data-act="fillArt">Find missing covers now</button></div></div>
      <div class="panel"><h2 class="title">Quick launch</h2><p>Press the shortcut anywhere in Windows, type a few letters of a game’s name, and press Enter. It works whenever Rack is running, including in the tray.</p>
        <div class="field"><span>Shortcut</span><div class="countrow"><select data-act="quickKey" aria-label="Quick launch shortcut">${[['', 'Off'], ...QUICK_KEYS.map((k) => [k, k.replace(/\+/g, ' + ')])].map(([k, l]) => `<option value="${k}" ${(s.quickKey || '') === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
          <button class="btn small" data-act="quickTry">${ic('play')}Try it</button></div></div>
        ${s.quickKey && S.app.quickKeyOk === false ? '<p class="note warnnote">Windows wouldn’t give Rack this shortcut, so another program is probably using it. Pick a different one.</p>' : ''}</div>
      <div class="panel"><h2 class="title">Tray and startup</h2>
        ${tog('keepInTray', 'Keep Rack running in the tray', 'Closing the window keeps Rack timing games. Quit from the tray icon.')}
        ${tog('startWithWindows', 'Start Rack when Windows starts', S.app.portable ? 'Starts quietly in the tray. Moving the portable file breaks this.' : 'Starts quietly in the tray')}</div>
      <div class="panel"><h2 class="title">Your data</h2><p>Your library, covers and times are stored in ${esc(S.app.dataDir)}${S.app.portable ? ', next to the portable app, so they move with it' : ''}.</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" data-act="exportLibrary">${ic('save')}Back up library to a file</button><button class="btn" data-act="importLibrary">${ic('redo')}Restore from a file</button><button class="btn ghost" data-act="openData">${ic('folder')}Open data folder</button></div></div>
      <div class="panel"><h2 class="title">Updates</h2><p>${esc(updText)}</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap">${u.status === 'ready' ? '<button class="btn solid" data-act="installUpdate">Restart to update</button>' : u.status === 'available' ? '<button class="btn solid" data-act="openRelease">Download</button>' : `<button class="btn" data-act="checkUpdates" ${S.app.packaged ? '' : 'disabled'}>${ic('redo')}Check for updates</button>`}</div></div>
      <p class="muted" style="margin:4px 2px;font-size:12px">Rack ${esc(S.app.version)}${S.app.portable ? ' (portable)' : ''}. The rack drawing uses the Hairline engine (MIT). Save backups by Ludusavi (MIT). Fonts: Archivo, Geist, Chakra Petch, Exo 2 (SIL Open Font License).</p>
    </div></div>`;
}

/* ---------- bottom dock: selection and now playing ---------- */

function renderDock() {
  const dock = $('#dock');
  const sel = [...ui.sel].filter((id) => byId(id));
  const run = S.running || [];
  const launching = S.launching.filter((id) => !runningIds().includes(id));
  let html = '';
  if (sel.length) {
    html += `<div class="selbar"><b>${sel.length} selected</b>
      <button class="btn small" data-act="selFav">${ic('star')}Favourite</button>
      <select class="plain" data-act="selStatus" aria-label="Set status"><option value="">Set status…</option>${STATUS.map(([v, l]) => `<option value="${v || 'none'}">${l}</option>`).join('')}</select>
      <select class="plain" data-act="selCollection" aria-label="Add to collection"><option value="">Add to collection…</option>${S.collections.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}<option value="__new">New collection…</option></select>
      <button class="btn small" data-act="selHide">${ic('eye')}Hide</button>
      <button class="btn small warn" data-act="selRemove">Remove from library</button>
      <span class="spacer"></span><button class="btn small ghost" data-act="selClear">Clear selection</button></div>`;
  }
  for (const r of run) {
    const g = byId(r.id);
    if (!g) continue;
    html += `<div class="nowbar" data-gid="${g.id}"><span class="dot" aria-hidden="true"></span>${coverHTML(g, { src: false, state: false, w: 40 })}<span>Playing <strong>${esc(g.name)}</strong></span>
      <span class="muted num" data-since="${r.start}">${clock(Date.now() - r.start)}</span><span class="spacer"></span>
      <button class="btn small ghost" data-act="stopTiming" data-id="${g.id}" title="Use this if the game has closed but Rack still counts">${ic('stop')}Stop timing</button></div>`;
  }
  for (const id of launching) {
    const g = byId(id);
    if (g) html += `<div class="nowbar"><span class="bar" style="flex:0 0 60px"><i></i></span><span>Starting <strong>${esc(g.name)}</strong>…</span></div>`;
  }
  const ad = ui.adding;
  if (ad && ad.path) {
    const where = fileName(String(ad.path).replace(/[\\/]+$/, '')) || ad.path;
    html += `<div class="nowbar"><span class="bar" style="flex:0 0 60px"><i></i></span><span>Adding games from <strong>${esc(where)}</strong>…</span>
      <span class="muted" id="adding-progress">${esc(ad.phase === 'roms' ? 'Checking for ROMs' : ad.phase === 'start' ? '' : progressText(ad))}</span><span class="spacer"></span>
      <button class="btn small ghost" data-act="addFolderStop">Stop</button></div>`;
  }
  dock.innerHTML = html;
  document.body.style.setProperty('--dock-h', `${dock.offsetHeight}px`);
}
setInterval(() => { for (const el of document.querySelectorAll('[data-since]')) el.textContent = clock(Date.now() - Number(el.dataset.since)); }, 20000);

/* ---------- render ---------- */

let pending = false;
const editing = () => { const a = document.activeElement; return a && a !== $('#search') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.closest('#view, #rail, #dock'); };

/* ---------- wallpaper ---------- */

const WALL = { source: 'off', folder: '', every: 15, byTime: false, times: { morning: '', day: '', evening: '', night: '' }, follow: true, dim: 60, blur: 8, where: 'all' };
const wallCfg = () => { const w = (S && S.settings.wallpaper) || {}; return { ...WALL, ...w, times: { ...WALL.times, ...(w.times || {}) } }; };
const SLOTS = [['morning', 'Morning', '5–11'], ['day', 'Day', '11–17'], ['evening', 'Evening', '17–21'], ['night', 'Night', '21–5']];
/** The part of the day: morning 5–11, day 11–17, evening 17–21, night 21–5. */
const slotOf = (d = new Date()) => { const h = d.getHours(); return h >= 5 && h < 11 ? 'morning' : h >= 11 && h < 17 ? 'day' : h >= 17 && h < 21 ? 'evening' : 'night'; };
const heroUrl = (g) => (g && g.hero ? `${window.RACK_HERO_BASE || 'rack://hero/'}${encodeURIComponent(g.hero)}` : '');
const wall = { lists: null, listKey: '', pick: null, since: 0, slot: '', layer: 0, shown: '', timer: 0, asked: new Set(), bad: new Set() };

/** Asks the main process to fetch wide art for these games (once per game per session). */
function askArt(ids) {
  const want = ids.filter((id) => id && !wall.asked.has(id) && !(byId(id) || {}).hero);
  if (!want.length || !R.artWant) return;
  want.forEach((id) => wall.asked.add(id));
  R.artWant(want);
}
/** Your picture folders, listed again whenever the folders change. */
async function loadWallLists() {
  const w = wallCfg();
  const key = JSON.stringify([w.source, w.folder, w.byTime, w.times]);
  if (key === wall.listKey) return;
  wall.listKey = key;
  const needs = w.source === 'pictures' || w.source === 'both' || w.byTime;
  wall.lists = needs && R.wallList ? await R.wallList().catch(() => null) : null;
  wall.pick = null;
  updateWall(true);
}
function artPool() {
  const games = S.games.filter(visible);
  const heroes = games.filter((g) => g.hero).map((g) => ({ url: heroUrl(g) }));
  // until wide art arrives, the covers stand in, blurred much more
  return heroes.length ? heroes : games.filter((g) => g.cover).map((g) => ({ url: thumbUrl(g), soft: true }));
}
function wallPool(w) {
  const lists = wall.lists || {};
  const forNow = w.byTime ? lists[slotOf()] || [] : [];
  if (forNow.length) return forNow.map((x) => ({ url: x.url })); // this part of the day's own pictures come first
  const mine = w.source === 'art' ? [] : (lists.main || []).map((x) => ({ url: x.url }));
  const art = w.source === 'pictures' ? [] : artPool();
  return [...mine, ...art].filter((x) => !wall.bad.has(x.url));
}
/** What the wallpaper should show right now, or null for none. */
function wallTarget() {
  const w = wallCfg();
  if (w.source === 'off') return null;
  if (w.where === 'home' && ui.view !== 'home') return null;
  if (w.follow) {
    // the game under the pointer anywhere (a tile, a row, a desktop icon, a cartridge), else Home's featured game or the open game
    const g = byId(ui.point) || (ui.view === 'home' ? byId(ui.preview) || featured() : ui.view === 'detail' ? byId(ui.detail.id) : null);
    if (g && (g.hero || g.cover)) {
      if (!g.hero) askArt([g.id]);
      const url = heroUrl(g) || thumbUrl(g);
      if (!wall.bad.has(url)) return { url, soft: !g.hero };
    }
  }
  const pool = wallPool(w);
  if (!pool.length) return null;
  const now = Date.now(), slot = slotOf();
  const due = w.every > 0 && now - wall.since >= w.every * 60000;
  if (!wall.pick || !pool.some((x) => x.url === wall.pick.url) || due || (w.byTime && slot !== wall.slot)) {
    const others = pool.filter((x) => !wall.pick || x.url !== wall.pick.url);
    const from = others.length ? others : pool;
    wall.pick = from[Math.floor(Math.random() * from.length)];
    wall.since = now; wall.slot = slot;
  }
  return wall.pick;
}
function showWall(t) {
  const root = document.documentElement, w = wallCfg(), el = $('#wall');
  if (!el) return;
  root.style.setProperty('--wall-dim', String(Math.max(0, Math.min(90, w.dim)) / 100));
  root.style.setProperty('--wall-blur', `${Math.max(0, Math.min(30, w.blur))}px`);
  if (!t) {
    delete root.dataset.wall;
    wall.shown = '';
    el.querySelectorAll('.wl').forEach((l) => l.classList.remove('on'));
    return;
  }
  root.dataset.wall = 'on';
  if (t.url === wall.shown) return;
  wall.shown = t.url;
  // load first, then cross-fade, so a slow picture never flashes in half drawn
  const img = new Image();
  img.onload = () => {
    if (wall.shown !== t.url) return; // a newer one was asked for meanwhile
    const layers = el.querySelectorAll('.wl');
    wall.layer = 1 - wall.layer;
    const next = layers[wall.layer], prev = layers[1 - wall.layer];
    next.style.backgroundImage = `url("${t.url.replace(/"/g, '%22')}")`;
    next.classList.toggle('soft', !!t.soft);
    next.classList.add('on');
    prev.classList.remove('on');
  };
  img.onerror = () => { wall.bad.add(t.url); if (wall.shown === t.url) { wall.shown = ''; wall.pick = null; updateWall(true); } };
  img.src = t.url;
}
/** Re-decides the wallpaper. Pointing at a game waits a moment, and going back waits longer, so moving across games doesn't flicker. */
function updateWall(now = false, slow = false) {
  if (!S) return;
  clearTimeout(wall.timer);
  wall.timer = setTimeout(() => showWall(wallTarget()), now || !wall.shown ? 0 : slow ? 750 : 280);
}
// the background follows the game you point at, or move to with the keyboard
function pointAt(id) {
  if (ui.point === id) return;
  ui.point = id;
  updateWall(false, !id);
}
document.addEventListener('pointerover', (e) => { const t = e.target.closest && e.target.closest('#view [data-gid]'); if (t) pointAt(t.dataset.gid); });
document.addEventListener('pointerout', (e) => {
  const from = e.target.closest && e.target.closest('#view [data-gid]');
  const to = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest('#view [data-gid]') : null;
  if (from && !to && from.dataset.gid === ui.point) pointAt(null);
});
document.addEventListener('focusout', (e) => {
  const from = e.target.closest && e.target.closest('#view [data-gid]');
  const to = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest('#view [data-gid]') : null;
  if (from && !to && from.dataset.gid === ui.point && !from.matches(':hover')) pointAt(null);
});
document.addEventListener('focusin', (e) => { const t = e.target.closest && e.target.closest('#view [data-gid]'); if (t && t.matches(':focus-within')) pointAt(t.dataset.gid); });
setInterval(() => updateWall(true), 20000); // the timer and the time of day

function render() {
  if (!S) return;
  applyAppearance();
  loadWallLists();
  renderTitlebar();
  renderDock();
  if (editing() || drag.active) { pending = true; return; }
  pending = false;
  renderRail();
  const view = $('#view');
  const same = view.dataset.view === ui.view + (ui.arg || '');
  const keepScroll = same ? view.scrollTop : 0;
  const inner = same ? [...view.querySelectorAll('[id].tablewrap, [id].keep-scroll')].map((el) => [el.id, el.scrollTop]) : [];
  const fkEl = document.activeElement && document.activeElement.closest ? document.activeElement.closest('[data-fk]') : null;
  const focusKey = fkEl && fkEl.dataset.fk;
  if (rackEl && rackEl.parentNode) rackEl.remove();
  const lost = vg.lost;
  vgSet([], null);
  view.innerHTML = { home: renderHome, games: renderGames, detail: renderDetail, scan: renderScan, settings: renderSettings, search: renderSearch, found: renderFound, setup: renderSetup, stats: renderStats, roms: renderRoms }[ui.view]();
  view.dataset.view = ui.view + (ui.arg || '');
  vgMount();               // gives the box its full height, so the scroll position can be put back
  view.scrollTop = keepScroll;
  vgUpdate();
  if (same) vg.lost = lost;
  for (const [id, top] of inner) { const el = document.getElementById(id); if (el) el.scrollTop = top; }
  if (focusKey) { const el = view.querySelector(`[data-fk="${CSS.escape(focusKey)}"]`); if (el) el.focus({ preventScroll: true }); }
  if (ui.view === 'home') afterHome();
  updateWall();
}
document.addEventListener('focusout', () => setTimeout(() => { if (pending && !editing()) render(); }, 0));

function go(view, arg = null) {
  if (ui.view !== view || ui.arg !== arg) { ui.back = { view: ui.view, arg: ui.arg }; ui.f = { source: '', status: '', genre: '', system: '' }; }
  ui.view = view; ui.arg = arg; ui.preview = null; ui.point = null;
  if (view !== 'games' && view !== 'search') ui.sel.clear();
  if (view !== 'search') $('#search').value = '';
  if (view === 'scan' && !ui.scan.stores) scanStores();
  if (view !== 'detail') ui.detail.id = null;
  if (view === 'found') ui.found.checked = null;
  if (view === 'stats') loadStats();
  if (view === 'roms' && !ui.roms) ui.roms = romsFresh();
  render();
  $('#view').scrollTop = 0;
}

/* ---------- selection ---------- */

/** The games of the current grid or list, in the order shown (all of them, not only the ones drawn). */
function visibleIds() { return vgOn() ? vg.list.map((g) => g.id) : [...document.querySelectorAll('#view [data-gid].tile, #view tr.lrow[data-gid]')].map((el) => el.dataset.gid); }
function selectClick(id, e) {
  const ids = visibleIds();
  if (e.shiftKey && ui.anchor && ids.includes(ui.anchor)) {
    const [a, b] = [ids.indexOf(ui.anchor), ids.indexOf(id)].sort((x, y) => x - y);
    if (!e.ctrlKey && !e.metaKey) ui.sel.clear();
    for (const x of ids.slice(a, b + 1)) ui.sel.add(x);
  } else {
    ui.sel.has(id) ? ui.sel.delete(id) : ui.sel.add(id);
    ui.anchor = id;
  }
  syncSelection();
}
function syncSelection() {
  for (const el of document.querySelectorAll('#view [data-gid].tile, #view tr.lrow[data-gid]')) el.classList.toggle('sel', ui.sel.has(el.dataset.gid));
  renderDock();
}

/* ---------- actions ---------- */

async function newCollectionFor(ids) {
  const name = await ask({ title: 'New collection', text: ids.length ? `Add ${ids.length === 1 ? (byId(ids[0]) || {}).name : `${ids.length} games`} to a new collection.` : '', input: { placeholder: 'Collection name' }, confirm: 'Create' });
  if (name) { const r = await call(R.createCollection(name, ids)); if (r) toast(`Made “${name}”`); }
}
async function removeIds(ids) {
  const one = ids.length === 1 ? byId(ids[0]) : null;
  const ok = await ask({ title: one ? `Remove ${one.name}?` : `Remove ${ids.length} games?`, text: 'They stay on your PC. Automatic finding won’t add them back; scanning their folder again will.', confirm: 'Remove from library', danger: true });
  if (!ok) return;
  await call(R.bulk(ids, { remove: true }), one ? `Removed ${one.name}` : `Removed ${ids.length} games`);
  for (const id of ids) ui.sel.delete(id);
  if (ui.view === 'detail' && ids.includes(ui.arg)) go('home');
}
async function uninstallAsk(id) {
  if (ui.view !== 'detail' || ui.arg !== id) go('detail', id);
  await ACT.askUninstall({ dataset: { id } });
  const el = $('.danger'); if (el) el.scrollIntoView({ block: 'center' });
}

const ACT = {
  go: (el) => { if (el.dataset.sort) ui.sort = el.dataset.sort; else if (el.dataset.view === 'games') ui.sort = null; go(el.dataset.view, el.dataset.arg || null); },
  back: () => { const b = ui.back || { view: 'home' }; go(b.view, b.arg); },
  open: (el) => go('detail', el.dataset.id),
  play: async (el) => { const g = byId(el.dataset.id); if (await call(R.play(el.dataset.id))) toast(g.notInstalled ? `Steam will install ${g.name}` : `Starting ${g.name}`); },
  actionsMenu: (el) => R.menu([el.dataset.id]),
  runAction: async (el) => { const g = byId(el.dataset.id); const a = (g.actions || []).find((x) => x.id === el.dataset.aid); if (await call(R.play(g.id, a.id))) toast(`Starting ${a.name}`); },
  stopTiming: (el) => call(R.stopTiming(el.dataset.id)),
  pin: (el) => call(R.feature(S.settings.featuredId === el.dataset.id ? null : el.dataset.id)),
  feature: (el) => call(R.feature(el.dataset.id)),
  locate: (el) => call(R.locate(el.dataset.id)),
  openFolder: (el) => call(R.openFolder(el.dataset.id)),
  shortcut: async (el) => { const g = byId(el.dataset.id); if (await call(R.shortcut(el.dataset.id))) toast(`Shortcut for ${g.name} is on your desktop`); },
  addManual: async () => { const r = await call(R.addManual()); if (r && r.id) { S = await R.state(); go('detail', r.id); } },
  // the top bar's Add games: a menu of the ways to add
  addMenu: (el) => { const b = el.getBoundingClientRect(); R.addMenu({ x: b.left, y: b.bottom + 4 }); },
  addFolder: () => addFolderNow(),
  addFolderStop: () => R.addFolderStop(),
  offerYes: () => call(R.offerDefaults(true), 'Turned on. You can change this any time in Settings.'),
  offerNo: () => call(R.offerDefaults(false)),
  openSite: (el) => call(R.openUrl(el.dataset.url)),
  emuRefresh: async () => {
    toast('Looking for emulators…');
    const r = await call(R.emuRefresh());
    if (r) { toast(r.found ? `Found ${r.found} ${r.found === 1 ? 'emulator' : 'emulators'}` : 'No emulators found. Choose one with Choose program.'); romsRefreshEmus(); }
  },
  setEmuPick: (el) => call(R.emuSet(el.dataset.sys, 'pick')),
  saveEmuArgs: (el) => { const inp = document.querySelector(`[data-emuargs="${CSS.escape(el.dataset.sys)}"]`); if (inp) call(R.emuArgs(el.dataset.sys, inp.value.trim()), 'Saved'); },
  // Add ROMs
  romsPick: async () => {
    const r = await call(R.romsPick());
    if (!r || !r.ok) return;
    ui.roms = romsFresh(r.path);
    romsScan();
  },
  romsRescan: () => romsScan(),
  romsStop: () => R.romsStop(),
  romsOpen: (el) => { ui.roms = romsFresh(el.dataset.path); go('roms'); romsScan(); },
  romsSys: (el) => {
    const r = ui.roms, id = el.dataset.sys;
    r.skip.has(id) ? r.skip.delete(id) : r.skip.add(id);
    r.touched = true;
    render();
  },
  romsWatchToggle: () => { ui.roms.watch = !ui.roms.watch; ui.roms.touched = true; render(); },
  romsUnassign: (el) => { delete ui.roms.assign[el.dataset.dir]; romsScan(); },
  romsEmuPick: async (el) => { const r = await call(R.emuSet(el.dataset.sys, 'pick')); if (r && r.ok) romsRefreshEmus(); },
  romsAdd: async (el) => {
    const r = ui.roms;
    if (!r || !r.res || r.busy) return;
    r.busy = true; el.disabled = true;
    const out = await call(R.romsAdd({ path: r.path, assign: r.assign, skip: [...r.skip], watch: r.watch }));
    r.busy = false;
    if (!out) { render(); return; }
    toast(out.added ? `Added ${romsPlural(out.added, 'game', 'games')}. Box art is on the way.` : 'Saved. Those games were already in your library.');
    ui.roms = null;
    go('games', 's:emulator');
  },
  romsRescanFolder: async (el) => {
    toast('Looking for new ROMs…');
    const r = await call(R.romsRescan(el.dataset.id));
    if (r) toast(r.added ? `Added ${romsPlural(r.added, 'game', 'games')}` : `No new games. ${romsPlural(r.total, 'game', 'games')} in that folder.`);
  },
  romsWatch: (el) => { const on = el.getAttribute('aria-checked') !== 'true'; call(R.romsWatch(el.dataset.id, on), on ? 'Rack will add new ROMs in this folder by themselves' : 'New ROMs here will be added when you scan again'); },
  newCollection: () => { ui.newCollection = true; renderRail(); },
  renameCollection: async (el) => {
    const c = S.collections.find((x) => x.id === el.dataset.id);
    const name = await ask({ title: 'Rename collection', input: { value: c.name }, confirm: 'Rename' });
    if (name) call(R.renameCollection(c.id, name));
  },
  deleteCollection: async (el) => {
    const c = S.collections.find((x) => x.id === el.dataset.id);
    if (!(await ask({ title: `Delete “${c.name}”?`, text: 'The games stay in your library.', confirm: 'Delete collection', danger: true }))) return;
    await call(R.deleteCollection(c.id), 'Collection deleted');
    if (ui.arg === `c:${c.id}`) go('games', 'all');
  },
  modalOk: () => closeModal(true),
  modalCancel: (el, e) => { if (e && e.target.closest('.box') && !e.target.closest('[data-act="modalCancel"].btn')) return; closeModal(false); },

  // grid tools
  view: (el) => call(R.setSettings({ view: el.dataset.v })),
  coverSize: (el) => call(R.setSettings({ coverSize: el.dataset.v })),
  clearFilters: () => { ui.f = { source: '', status: '', genre: '', system: '' }; render(); },
  listSort: (el) => { const k = el.dataset.key; ui.listSort = { key: k, dir: ui.listSort.key === k ? -ui.listSort.dir : (k === 'name' || k === 'source' || k === 'status' ? 1 : -1) }; render(); },
  selClear: () => { ui.sel.clear(); syncSelection(); },
  selFav: () => { const ids = [...ui.sel]; const all = ids.every((id) => (byId(id) || {}).favourite); call(R.bulk(ids, { favourite: !all })); },
  selHide: () => { call(R.bulk([...ui.sel], { hidden: true }), `Hid ${ui.sel.size} games`); ui.sel.clear(); },
  selRemove: () => removeIds([...ui.sel]),

  // details
  draftToggle: (el) => { ui.detail.draft[el.dataset.key] = !ui.detail.draft[el.dataset.key]; render(); },
  setStatus: (el) => call(R.update(el.dataset.id, { status: el.dataset.v })),
  togglePin: (el) => pinToggle([el.dataset.id]),
  unpin: (el) => pinToggle([el.dataset.id], false),
  toggleHidden: (el) => { const g = byId(el.dataset.id); call(R.update(g.id, { hidden: !g.hidden }), g.hidden ? `${g.name} is back in your library` : `${g.name} is hidden. Find it under Lists > Hidden.`); },
  dropCol: (el) => { ui.detail.draft.collections = ui.detail.draft.collections.filter((c) => c !== el.dataset.id); render(); },
  browseExe: async () => { const f = await R.pick('exe'); if (f && !f.error) { ui.detail.draft.exe = f; render(); } },
  save: async () => { const d = ui.detail; if (await call(R.update(d.id, d.draft), 'Changes saved')) { S = await R.state(); d.draft = draftOf(byId(d.id)); render(); } },
  discard: () => { ui.detail.draft = draftOf(byId(ui.detail.id)); render(); },
  askRemove: () => { ui.detail.confirmRemove = true; ui.detail.uninstall = null; render(); },
  askUninstall: async (el) => {
    const d = ui.detail;
    d.confirmRemove = false;
    d.uninstall = { loading: true };
    render();
    const p = await R.uninstallPlan(el.dataset.id);
    if (d.id !== el.dataset.id) return;
    if (p && p.error) { d.uninstall = null; toast(p.error, 'warn'); } else d.uninstall = p;
    render();
  },
  uninstallClose: () => { ui.detail.uninstall = null; render(); },
  uninstall: async (el) => {
    const id = el.dataset.id;
    el.disabled = true;
    const r = await call(R.uninstall(id));
    ui.detail.uninstall = null;
    if (!r) { render(); return; }
    toast(r.text);
    if (r.done) go('home'); else render();
  },
  uninstallCancel: (el) => call(R.uninstallCancel(el.dataset.id)),
  cancelRemove: () => { ui.detail.confirmRemove = false; render(); },
  remove: async (el) => { const g = byId(el.dataset.id); if (await call(R.remove(el.dataset.id), `Removed ${g.name}`)) go('home'); },
  useMatch: async (el) => { const m = ui.detail.matches[Number(el.dataset.i)]; toast('Downloading cover…'); await call(R.setCoverUrl(ui.detail.id, m.url), 'Cover updated'); },
  coverFile: (el) => call(R.setCoverFile(el.dataset.id)),
  coverSearch: (el) => call(R.coverSearch(el.dataset.id)),
  reloadMatches: () => { ui.detail.matches = null; loadMatches(byId(ui.detail.id)); render(); },
  naNew: () => { ui.detail.newAction = { name: '', exe: '', args: '' }; render(); },
  naSuggest: (el) => { const exe = el.dataset.exe; const base = exe.split(/[\\/]/).pop().replace(/\.exe$/i, ''); ui.detail.newAction = { name: base.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2'), exe, args: '' }; render(); },
  naBrowse: async () => { const f = await R.pick('exe'); if (f && !f.error) { const na = ui.detail.newAction; na.exe = f; if (!na.name) na.name = f.split(/[\\/]/).pop().replace(/\.exe$/i, ''); render(); } },
  naCancel: () => { ui.detail.newAction = null; render(); },
  naSave: async (el) => {
    const g = byId(el.dataset.id), na = ui.detail.newAction;
    if (await call(R.update(g.id, { actions: [...(g.actions || []), { name: na.name.trim(), exe: na.exe, args: na.args.trim() }] }), `Added “${na.name.trim()}”`)) { ui.detail.newAction = null; render(); }
  },
  delAction: (el) => { const g = byId(el.dataset.id); call(R.update(g.id, { actions: (g.actions || []).filter((a) => a.id !== el.dataset.aid) })); },
  savesCheck: (el) => loadSaves(el.dataset.id),
  savesBackup: async (el) => { if (await call(R.savesBackup(el.dataset.id))) loadSaves(el.dataset.id); },
  savesRestore: async (el) => {
    const g = byId(el.dataset.id);
    if (!(await ask({ title: `Restore saves for ${g.name}?`, text: 'This replaces the saves on this PC with your last backup. Back up first if you might want the current ones.', confirm: 'Restore saves', danger: true }))) return;
    if (await call(R.savesRestore(g.id))) loadSaves(g.id);
  },
  savesOpen: () => R.savesOpenFolder(),

  // scan
  storeToggle: (el) => { ui.scan.storesOn[el.dataset.key] = ui.scan.storesOn[el.dataset.key] === false; render(); },
  rescanStores: () => scanStores(),
  folderAdd: async () => { const r = await call(R.folderAdd()); if (r && r.id) { S = await R.state(); scanFolder(r.id); } },
  rescan: (el) => scanFolder(el.dataset.id),
  stopScan: (el) => R.stopScan(el.dataset.id),
  folderWatch: (el) => { const on = el.getAttribute('aria-checked') !== 'true'; call(R.folderWatch(el.dataset.id, on), on ? 'Rack will add the games that appear in this folder' : 'New games in this folder will wait for you'); },
  folderRemove: async (el) => {
    for (const c of ui.scan.results[el.dataset.id] || []) ui.scan.checked.delete(c.id);
    delete ui.scan.results[el.dataset.id];
    await call(R.folderRemove(el.dataset.id));
  },
  // ticking changes only that box and the count, so the list stays where it is
  check: (el) => {
    const s = ui.scan.checked, id = el.dataset.id;
    s.has(id) ? s.delete(id) : s.add(id);
    const on = s.has(id);
    el.setAttribute('aria-checked', String(on));
    el.innerHTML = on ? ic('check') : '';
    const f = $('.footerbar');
    if (f) f.innerHTML = footerHTML(scanTotal());
  },
  toggleSkipped: () => { ui.scan.showSkipped = !ui.scan.showSkipped; render(); },
  romNew: () => { ui.scan.romForm = { path: '', emulator: '', exts: '', label: '', args: '"{rom}"' }; render(); },
  romCancel: () => { ui.scan.romForm = null; render(); },
  romPick: async (el) => {
    const f = await R.pick(el.dataset.key === 'path' ? 'folder' : 'exe');
    if (f && !f.error) { ui.scan.romForm[el.dataset.key] = f; if (el.dataset.key === 'path' && !ui.scan.romForm.label) ui.scan.romForm.label = f.split(/[\\/]/).pop().slice(0, 12); render(); }
  },
  romSave: async () => { const r = await call(R.romSave(ui.scan.romForm)); if (r) { ui.scan.romForm = null; toast(`Found ${r.count} games in that ROM folder`); } },
  romRemove: (el) => call(R.romRemove(el.dataset.id)),
  addScanned: async () => {
    const sc = ui.scan;
    const all = Object.values(sc.results).flat();
    const picks = all.filter((c) => sc.checked.has(c.id)).map((c) => ({ id: c.id, exe: sc.exeChoice[c.id] || c.exe }));
    const stores = Object.fromEntries(STORE_ORDER.map((k) => [k, !!(sc.stores && sc.stores[k] && sc.stores[k].installed && sc.stores[k].fresh && sc.storesOn[k] !== false)]));
    const r = await call(R.addScanned({ stores, picks }));
    if (r) {
      toast(r.added ? `Added ${r.added} ${r.added === 1 ? 'game' : 'games'}. Covers are on the way.` : 'Those games were already in your library.');
      ui.scan = { ...ui.scan, stores: null, checked: new Set(), exeChoice: {}, results: {}, progress: {} };
      go('home');
    }
  },

  // found
  foundCheck: (el) => { const s = ui.found.checked, k = el.dataset.key; s.has(k) ? s.delete(k) : s.add(k); render(); },
  foundAdd: async () => { const keys = [...ui.found.checked]; const r = await call(R.foundAdd(keys)); if (r) toast(`Added ${r.added} ${r.added === 1 ? 'game' : 'games'}`); ui.found.checked = null; S = await R.state(); if (!(S.found || []).length) go('home'); else render(); },
  foundIgnore: async () => { const keys = [...ui.found.checked]; await call(R.foundIgnore(keys), `Ignored ${keys.length}`); ui.found.checked = null; },
  foundRecheck: async () => { toast('Checking your stores and folders…'); const r = await call(R.foundCheck()); if (r) toast(r.found ? `${r.found} new ${r.found === 1 ? 'game' : 'games'} waiting for review` : 'Nothing new found'); },

  // setup
  setupToggle: (el) => { ui.setup.on[el.dataset.key] = ui.setup.on[el.dataset.key] === false; render(); },
  setupAdd: async () => {
    const res = ui.setup.res;
    const stores = Object.fromEntries(STORE_ORDER.map((k) => [k, !!(res[k] && res[k].installed && res[k].fresh && ui.setup.on[k] !== false)]));
    const r = await call(R.addScanned({ stores, picks: [] }));
    if (r) { toast(`Added ${r.added} games. Covers are on the way.`); go('home'); }
  },
  setupFolder: async () => { await call(R.setSettings({ setupDone: true })); const r = await call(R.folderAdd()); go('scan'); if (r && r.id) { S = await R.state(); scanFolder(r.id); } },
  setupSkip: async () => { await call(R.setSettings({ setupDone: true })); go('home'); },
  setupRoms: async () => { await call(R.setSettings({ setupDone: true })); ui.roms = romsFresh(); go('roms'); },

  // settings
  theme: (el) => call(R.setSettings({ theme: el.dataset.v })),
  setAccent: (el) => call(R.setSettings({ accent: el.dataset.v })),
  setShade: (el) => call(R.setSettings({ [el.dataset.key]: el.dataset.v })),
  setFont: (el) => call(R.setSettings({ font: el.dataset.v })),
  quickTry: () => R.quickShow(),
  statsPeriod: (el) => { ui.stats.period = el.dataset.v; render(); },
  statsTable: (el) => { ui.stats.table = el.dataset.v === 'table'; render(); },
  effects: () => call(R.setSettings({ effects: S.settings.effects === 'low' ? 'full' : 'low' })),
  wallSource: (el) => setWall({ source: el.dataset.v }),
  hideRow: (el) => { const rows = homeRows(); const r = rows.find((x) => x.id === el.dataset.row); if (r) { r.on = false; saveRows(rows); toast(`Hid ${rowName(r.id)}. Bring it back in Settings › Home.`); } },
  rowToggle: (el) => { const rows = homeRows(); const r = rows.find((x) => x.id === el.dataset.row); if (r) { r.on = !r.on; saveRows(rows); } },
  rowMove: (el) => { const rows = homeRows(), i = rows.findIndex((x) => x.id === el.dataset.row), j = i + Number(el.dataset.d); if (i < 0 || j < 0 || j >= rows.length) return; [rows[i], rows[j]] = [rows[j], rows[i]]; saveRows(rows); },
  rowsReset: () => call(R.setSettings({ homeRows: null })),
  homeLayout: (el) => call(R.setSettings({ homeLayout: el.dataset.v })),
  deskTidy: () => deskTidy(),
  deskClear: () => saveDesk([]),
  wallWhere: (el) => setWall({ where: el.dataset.v }),
  wallToggle: (el) => setWall({ [el.dataset.key]: !wallCfg()[el.dataset.key] }),
  wallPick: async (el) => { const r = await R.wallPick(el.dataset.slot); if (r && r.ok) { wall.listKey = ''; loadWallLists(); } },
  wallClear: (el) => call(R.wallClear(el.dataset.slot)),
  // a theme is a whole look: it brings its own accent and font, which you can change afterwards
  setTheme: (el) => call(R.setSettings({ themeId: el.dataset.v, accent: 'theme', font: 'theme' })),
  whilePlaying: (el) => call(R.setSettings({ whilePlaying: el.dataset.v })),
  setToggle: (el) => call(R.setSettings({ [el.dataset.key]: !S.settings[el.dataset.key] })),
  toggleSource: (el) => call(R.setSettings({ sources: { ...S.settings.sources, [el.dataset.key]: S.settings.sources[el.dataset.key] === false } })),
  saveKey: () => call(R.setSettings({ sgdbKey: $('#sgdb').value.trim() }), $('#sgdb').value.trim() ? 'Key saved. Looking for missing covers.' : 'Key removed'),
  getKey: () => call(R.openUrl('https://www.steamgriddb.com/profile/preferences/api')),
  saveSteamKey: () => call(R.setSettings({ steamApiKey: $('#steamkey').value.trim() }), $('#steamkey').value.trim() ? 'Steam key saved' : 'Steam key removed'),
  getSteamKey: () => call(R.openUrl('https://steamcommunity.com/dev/apikey')),
  refreshOwned: async () => { const r = await call(R.steamOwned()); if (r) toast(r.added ? `Added ${r.added} games you own` : 'Steam library is up to date'); },
  fillArt: () => call(R.setSettings({ fillArt: true }), 'Looking for missing covers'),
  ludusaviDownload: async (el) => { el.disabled = true; const r = await call(R.ludusaviDownload()); if (r) toast(`Ludusavi ${r.version} is ready`); else el.disabled = false; },
  ludusaviPick: () => call(R.ludusaviPick()),
  savesPickDir: () => call(R.savesPickDir()),
  exportLibrary: async () => { const r = await call(R.exportLibrary()); if (r && r.ok) toast(`Saved your library with ${r.covers} covers`); },
  importLibrary: async () => { const r = await call(R.importLibrary()); if (r && r.ok) { toast(`Restored ${r.games} games`); go('home'); } },
  checkUpdates: () => call(R.checkUpdates()),
  installUpdate: () => R.installUpdate(),
  openRelease: () => call(R.openUrl((S.update && S.update.url) || 'https://github.com/Hexnova-Nepal/rack/releases/latest')),
  openData: () => R.openData(),
};

/* ---------- events ---------- */

document.addEventListener('click', (e) => {
  // Ctrl or Shift + click selects games instead of opening them
  const item = e.target.closest('#view [data-gid].tile, #view tr.lrow[data-gid]');
  if (item && (e.ctrlKey || e.metaKey || e.shiftKey) && !e.target.closest('.play, .rowplay')) { e.preventDefault(); selectClick(item.dataset.gid, e); return; }
  const el = e.target.closest('[data-act]');
  if (!el || el.tagName === 'SELECT' || el.tagName === 'INPUT' || el.disabled) return;
  const fn = ACT[el.dataset.act];
  if (fn) {
    e.preventDefault();
    if (item && ui.sel.size && el.dataset.act === 'open') { ui.sel.clear(); renderDock(); }
    fn(el, e);
  }
});
document.addEventListener('dblclick', (e) => {
  const t = e.target.closest('button.hit[data-id], tr.lrow[data-id]');
  if (t && !e.ctrlKey && !e.shiftKey) { const g = byId(t.dataset.id); if (g && !g.missing) ACT.play(t); }
});
document.addEventListener('contextmenu', (e) => {
  const col = e.target.closest('[data-col]');
  if (col) { e.preventDefault(); R.collectionMenu(col.dataset.col); return; }
  const item = e.target.closest('[data-gid]');
  if (item) {
    e.preventDefault();
    const id = item.dataset.gid;
    R.menu(ui.sel.has(id) ? [...ui.sel] : [id]);
  }
});
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.act === 'sort') { ui.sort = el.value; call(R.setSettings({ sort: el.value })); render(); }
  if (el.dataset.act === 'filter') { ui.f[el.dataset.key] = el.value; el.blur(); render(); }
  if (el.dataset.act === 'addCol' && el.value) { ui.detail.draft.collections.push(el.value); el.blur(); render(); }
  if (el.dataset.act === 'exeChoice') ui.scan.exeChoice[el.dataset.id] = el.value;
  // an emulator for a console (Settings, Add ROMs) or for one game; Choose program asks for a file, and cancelling it puts the menu back
  if (el.dataset.act === 'setEmu' || el.dataset.act === 'romsEmu') {
    const sys = el.dataset.sys, v = el.value, roms = el.dataset.act === 'romsEmu';
    el.blur();
    R.emuSet(sys, v).then((r) => { if (r && r.error) toast(r.error, 'warn'); if (roms) romsRefreshEmus(); render(); });
  }
  if (el.dataset.act === 'gameEmu' && el.value !== '__keep') {
    const id = el.dataset.id, v = el.value;
    el.blur();
    R.emuGame(id, v).then((r) => { if (r && r.error) toast(r.error, 'warn'); else if (r && r.ok) toast('Saved'); render(); });
  }
  if (el.dataset.act === 'romsAssign' && el.value) { ui.roms.assign[el.dataset.dir] = el.value; el.blur(); romsScan(); }
  if (el.dataset.act === 'customAccent') call(R.setSettings({ accent: 'custom', accentCustom: el.value }));
  if (el.dataset.act === 'rackCount') call(R.setSettings({ rackCount: Number(el.value) }));
  if (el.dataset.act === 'quickKey') {
    // say it is on only when Windows gave Rack the shortcut; when it didn't, the panel explains
    const key = el.value;
    call(R.setSettings({ quickKey: key })).then(async () => {
      const ok = (await R.state()).app.quickKeyOk !== false;
      if (!key) toast('Quick launch is off'); else if (ok) toast(`Quick launch is on ${key.replace(/\+/g, ' + ')}`);
    });
  }
  if (el.dataset.act === 'wallEvery') { wall.since = 0; setWall({ every: Number(el.value) }); }
  if (el.dataset.act === 'wallRange') setWall({ [el.dataset.key]: Number(el.value) });
  if (el.dataset.act === 'selStatus' && el.value) { call(R.bulk([...ui.sel], { status: el.value === 'none' ? '' : el.value })); el.value = ''; }
  if (el.dataset.act === 'selCollection' && el.value) {
    const v = el.value; el.value = '';
    if (v === '__new') newCollectionFor([...ui.sel]);
    else call(R.bulk([...ui.sel], { addCollection: v }), `Added ${ui.sel.size} games to ${(S.collections.find((c) => c.id === v) || {}).name}`);
  }
});
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.draft) {
    ui.detail.draft[el.dataset.draft] = el.value;
    const g = byId(ui.detail.id), dirty = !sameDraft(ui.detail.draft, draftOf(g));
    for (const b of document.querySelectorAll('[data-act="save"],[data-act="discard"]')) b.disabled = !dirty;
  }
  if (el.dataset.na) { ui.detail.newAction[el.dataset.na] = el.value; const b = $('[data-act="naSave"]'); if (b) b.disabled = !(ui.detail.newAction.name.trim() && ui.detail.newAction.exe); }
  if (el.dataset.rom) ui.scan.romForm[el.dataset.rom] = el.value;
  if (el.dataset.act === 'wallRange') {
    const k = el.dataset.key, v = Number(el.value);
    document.documentElement.style.setProperty(k === 'dim' ? '--wall-dim' : '--wall-blur', k === 'dim' ? String(v / 100) : `${v}px`);
    const out = document.getElementById(`wall-${k}-v`); if (out) out.textContent = k === 'dim' ? `${v}%` : `${v} px`;
  }
  if (el.id === 'search') {
    if (el.value.trim()) { if (ui.view !== 'search') { ui.back = { view: ui.view, arg: ui.arg }; ui.view = 'search'; ui.arg = null; } render(); }
    else if (ui.view === 'search') go(ui.back ? ui.back.view : 'home', ui.back ? ui.back.arg : null);
  }
});

/** Arrow keys move between games by where they sit on screen; Enter plays. */
function moveFocus(from, key) {
  const box = from.closest('.grid, .row, tbody');
  if (!box) return false;
  if (box === vg.box) return vgMove(from.dataset.id, key);
  const items = [...box.querySelectorAll('[data-fk]')];
  const i = items.indexOf(from);
  if (i < 0) return false;
  let next = null;
  if (box.tagName === 'TBODY') next = key === 'ArrowDown' ? items[i + 1] : key === 'ArrowUp' ? items[i - 1] : null;
  else if (key === 'ArrowRight') next = items[i + 1];
  else if (key === 'ArrowLeft') next = items[i - 1];
  else {
    const r = from.getBoundingClientRect(), cx = r.left + r.width / 2;
    const rows = items.map((el) => [el, el.getBoundingClientRect()]).filter(([, b]) => (key === 'ArrowDown' ? b.top > r.bottom - 4 : b.bottom < r.top + 4));
    if (rows.length) {
      const edge = key === 'ArrowDown' ? Math.min(...rows.map(([, b]) => b.top)) : Math.max(...rows.map(([, b]) => b.top));
      next = rows.filter(([, b]) => Math.abs(b.top - edge) < 8).sort((a, b) => Math.abs(a[1].left + a[1].width / 2 - cx) - Math.abs(b[1].left + b[1].width / 2 - cx))[0][0];
    }
  }
  if (next) { next.focus(); next.scrollIntoView({ block: 'nearest' }); return true; }
  return false;
}
document.addEventListener('keydown', (e) => {
  if (ui.modal) { if (e.key === 'Escape') closeModal(false); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') { e.preventDefault(); $('#search').focus(); $('#search').select(); return; }
  if (e.key === 'Escape' && document.activeElement === $('#search')) { $('#search').value = ''; $('#search').dispatchEvent(new Event('input', { bubbles: true })); $('#search').blur(); return; }
  if (e.key === 'Escape' && ui.sel.size) { ui.sel.clear(); syncSelection(); return; }
  const a = document.activeElement;
  const typing = a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && !typing && (ui.view === 'games' || ui.view === 'search')) { e.preventDefault(); for (const id of visibleIds()) ui.sel.add(id); syncSelection(); return; }
  const fk = a && a.closest && a.closest('[data-fk]');
  // the focused game was scrolled out of the page: an arrow key goes back to it
  if (!fk && !typing && vg.lost && vgOn() && e.key.startsWith('Arrow')) {
    const j = vg.list.findIndex((g) => g.id === vg.lost);
    const el = j >= 0 ? vgReveal(j) : null;
    if (el) { e.preventDefault(); el.focus({ preventScroll: true }); }
    return;
  }
  if (!fk || typing) return;
  if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && ui.view === 'games' && fk.closest('.grid')) {
    e.preventDefault();
    const shown = visibleIds(), i = shown.indexOf(fk.dataset.id), j = e.key === 'ArrowLeft' ? i - 1 : i + 1;
    if (i >= 0 && j >= 0 && j < shown.length) reorder([fk.dataset.id], shown[j], e.key === 'ArrowRight');
    return;
  }
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) { if (moveFocus(fk, e.key)) e.preventDefault(); return; }
  if (e.key === 'Enter') { e.preventDefault(); const g = byId(fk.dataset.id); if (g && !g.missing) ACT.play(fk); return; }
  if (e.key === ' ' && fk.tagName === 'TR') { e.preventDefault(); go('detail', fk.dataset.id); }
});
document.addEventListener('dragstart', (e) => e.preventDefault());

// thumbnails under the rack point at their cartridge
document.addEventListener('pointerover', (e) => {
  const t = e.target.closest && e.target.closest('.thumbs button');
  if (t && rackHandle && rackHandle.pick) rackHandle.pick(cartOf(Number(t.dataset.slot)));
});
document.addEventListener('pointerout', (e) => {
  const t = e.target.closest && e.target.closest('.thumbs');
  if (t && !t.contains(e.relatedTarget) && rackHandle && rackHandle.pick) rackHandle.pick(-1);
});

/* ---------- tooltips on chart marks: the value, then what it is ---------- */

const tip = document.createElement('div');
tip.className = 'tip'; tip.hidden = true;
tip.innerHTML = '<b class="num"></b><span></span>';
document.body.appendChild(tip);
function showTip(el) {
  tip.firstChild.textContent = el.dataset.tipv; tip.lastChild.textContent = el.dataset.tipl;
  tip.hidden = false;
  const mark = el.querySelector('.col, .tbar') || el, r = mark.getBoundingClientRect(), t = tip.getBoundingClientRect();
  tip.style.left = `${Math.round(Math.max(8, Math.min(window.innerWidth - t.width - 8, r.left + r.width / 2 - t.width / 2)))}px`;
  tip.style.top = `${Math.round(Math.max(8, (el.classList.contains('colwrap') ? r.top : el.getBoundingClientRect().top) - t.height - 8))}px`;
}
const tipOf = (e) => (e.target.closest ? e.target.closest('[data-tipv]') : null);
document.addEventListener('pointerover', (e) => { const el = tipOf(e); if (el) showTip(el); });
document.addEventListener('pointerout', (e) => { const el = tipOf(e); if (el && !el.contains(e.relatedTarget)) tip.hidden = true; });
document.addEventListener('focusin', (e) => { const el = tipOf(e); if (el && el.matches(':focus-visible')) showTip(el); });
document.addEventListener('focusout', (e) => { if (tipOf(e)) tip.hidden = true; });
$('#view').addEventListener('scroll', () => { tip.hidden = true; }, { passive: true });

/* ---------- dragging ---------- */
// Pointer-based, so it works the same for game tiles, list rows, desktop icons and Home rows.
// A drag starts only after the pointer moves a few pixels, so clicks and double-clicks still work.

const drag = { start: null, active: false, kind: '', ids: [], ghost: null, target: null, mark: null, swallow: false, scroll: 0, x: 0, y: 0 };
const DRAG_PX = 6;
const STATUS_DROPS = ['playing', 'backlog', 'completed', 'dropped'];

document.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || ui.modal || drag.active) return;
  const t = e.target;
  if (!t.closest || t.closest('input, select, textarea, .play, .rowplay, .rowx')) return;
  const grip = t.closest('#view .grip[data-row]');
  const desk = t.closest('#desk .dtile[data-gid]');
  const item = t.closest('#view [data-gid].tile, #view tr.lrow[data-gid]');
  if (grip) drag.start = { x: e.clientX, y: e.clientY, kind: 'row', row: grip.dataset.row };
  else if (desk) { const r = desk.getBoundingClientRect(); drag.start = { x: e.clientX, y: e.clientY, kind: 'desk', id: desk.dataset.gid, dx: e.clientX - r.left, dy: e.clientY - r.top }; }
  else if (item) drag.start = { x: e.clientX, y: e.clientY, kind: 'game', id: item.dataset.gid, grid: !!item.closest('#view .grid') };
});
document.addEventListener('pointermove', (e) => {
  const st = drag.start;
  if (!st) return;
  if (!drag.active) {
    if (Math.hypot(e.clientX - st.x, e.clientY - st.y) < DRAG_PX) return;
    beginDrag(st);
  }
  drag.x = e.clientX; drag.y = e.clientY;
  moveDrag();
});
document.addEventListener('pointerup', () => { if (drag.active) endDrag(true); drag.start = null; });
window.addEventListener('blur', () => { if (drag.active) endDrag(false); drag.start = null; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && drag.active) { e.stopPropagation(); endDrag(false); drag.start = null; } }, true);
// the click that ends a drag doesn't also open the game
document.addEventListener('click', (e) => { if (drag.swallow) { e.stopPropagation(); e.preventDefault(); drag.swallow = false; } }, true);

function beginDrag(st) {
  drag.active = true; drag.kind = st.kind;
  drag.ids = st.kind === 'row' ? [] : st.kind === 'game' && ui.sel.has(st.id) ? [...ui.sel].filter((id) => byId(id)) : [st.id];
  const g = byId(drag.ids[0]);
  const el = document.createElement('div');
  el.className = 'dragghost' + (st.kind === 'desk' ? ' big' : '');
  el.innerHTML = st.kind === 'row'
    ? `<span class="gname">${ic('grip')}${esc(rowName(st.row))}</span>`
    : `${coverHTML(g, { src: false, state: false, w: 60 })}<span class="gname">${esc(g.name)}</span>${drag.ids.length > 1 ? `<b class="badge">${drag.ids.length}</b>` : ''}`;
  document.body.appendChild(el);
  drag.ghost = el;
  document.body.classList.add('dragging');
  if (st.kind === 'desk') { const src = document.querySelector(`#desk .dtile[data-gid="${CSS.escape(st.id)}"]`); if (src) src.classList.add('lifted'); }
  if (st.kind === 'row') { const src = document.querySelector(`#view .shelf[data-row="${CSS.escape(st.row)}"]`); if (src) src.classList.add('lifted'); }
  if (st.kind !== 'row') renderRail(); // shows every status list while dragging, so each can take a drop
  clearInterval(drag.scroll);
  drag.scroll = setInterval(autoScroll, 30);
}

/** What is under the pointer, and what dropping there would do. */
function dropTarget() {
  const st = drag.start, el = document.elementFromPoint(drag.x, drag.y);
  if (!el || !el.closest) return null;
  if (st.kind === 'row') {
    const sh = el.closest('#view .shelf[data-row]');
    if (!sh || sh.dataset.row === st.row) return null;
    const r = sh.getBoundingClientRect();
    return { type: 'row', el: sh, row: sh.dataset.row, after: drag.y > r.top + r.height / 2 };
  }
  const rail = el.closest('#rail button[data-col], #rail button[data-arg], #rail button[data-act="newCollection"], #rail button[data-view="home"]');
  if (rail) {
    const a = rail.dataset.arg || '';
    if (rail.dataset.act === 'newCollection') return { type: 'newcol', el: rail };
    if (rail.dataset.view === 'home') return S.settings.homeLayout === 'desktop' ? { type: 'desk-add', el: rail } : { type: 'rack-add', el: rail };
    if (rail.dataset.col) return { type: 'col', el: rail, col: rail.dataset.col };
    if (a === 'fav') return { type: 'fav', el: rail };
    if (a.startsWith('l:') && (STATUS_DROPS.includes(a.slice(2)) || a === 'l:hidden')) return { type: a === 'l:hidden' ? 'hide' : 'status', el: rail, status: a.slice(2) };
    return null;
  }
  if (st.kind === 'desk' && el.closest('#desk')) return { type: 'desk-move', el: $('#desk') };
  // onto a cartridge (it lifts under the pointer) or its thumbnail: keep the game in that slot
  const thumb = el.closest('#view .thumbs [data-slot]');
  if (thumb) return { type: 'rack', el: thumb, slot: Number(thumb.dataset.slot) };
  if (el.closest('#rack')) return { type: 'rack', el: $('#rack'), slot: rackSlot };
  if (st.kind === 'game' && st.grid) {
    const t = el.closest('#view .grid .tile[data-gid]');
    if (t && !drag.ids.includes(t.dataset.gid)) { const r = t.getBoundingClientRect(); return { type: 'order', el: t, id: t.dataset.gid, after: drag.x > r.left + r.width / 2 }; }
  }
  const shelf = el.closest('#view .shelf[data-drop]');
  if (shelf) {
    const d = shelf.dataset.drop;
    if (d === 'fav') return { type: 'fav', el: shelf };
    if (d.startsWith('c:')) return { type: 'col', el: shelf, col: d.slice(2) };
    if (d.startsWith('l:')) return { type: 'status', el: shelf, status: d.slice(2) };
  }
  return null;
}

/** The desktop cell under the dragged icon's centre. */
function deskCell() {
  const desk = $('#desk'), r = desk.getBoundingClientRect(), st = drag.start;
  const x = drag.x - st.dx - r.left - DESK_PAD + CELL_W / 2, y = drag.y - st.dy - r.top - 8 + CELL_H / 2;
  return [Math.max(0, Math.min(deskCols() - 1, Math.floor(x / CELL_W))), Math.max(0, Math.floor(y / CELL_H))];
}

function moveDrag() {
  const g = drag.ghost;
  if (g) g.style.transform = `translate(${drag.x + 14}px, ${drag.y + 14}px)`;
  const t = dropTarget();
  if (drag.mark) { drag.mark.classList.remove('droptarget', 'drop-before', 'drop-after'); drag.mark = null; }
  const ph = $('#deskspot');
  if (t && t.type === 'desk-move') {
    const [c, r] = deskCell();
    let spot = ph;
    if (!spot) { spot = document.createElement('div'); spot.id = 'deskspot'; spot.className = 'deskspot'; $('#desk').appendChild(spot); }
    spot.style.setProperty('--c', c); spot.style.setProperty('--r', r);
  } else if (ph) ph.remove();
  if (t && t.el && t.type !== 'desk-move') {
    t.el.classList.add(t.type === 'order' || t.type === 'row' ? (t.after ? 'drop-after' : 'drop-before') : 'droptarget');
    drag.mark = t.el;
  }
  drag.target = t;
}

function autoScroll() {
  const v = $('#view');
  if (!v || !drag.active) return;
  const r = v.getBoundingClientRect(), edge = 56;
  const dy = drag.y < r.top + edge ? -(r.top + edge - drag.y) : drag.y > r.bottom - edge ? drag.y - (r.bottom - edge) : 0;
  if (dy) { v.scrollTop += Math.max(-24, Math.min(24, dy / 2)); moveDrag(); }
}

async function endDrag(drop) {
  const t = drop ? drag.target : null, ids = drag.ids, st = drag.start;
  clearInterval(drag.scroll);
  if (drag.ghost) drag.ghost.remove();
  if (drag.mark) drag.mark.classList.remove('droptarget', 'drop-before', 'drop-after');
  const ph = $('#deskspot'); if (ph) ph.remove();
  document.querySelectorAll('.lifted').forEach((x) => x.classList.remove('lifted'));
  document.body.classList.remove('dragging');
  Object.assign(drag, { active: false, ghost: null, mark: null, target: null, swallow: true });
  setTimeout(() => { drag.swallow = false; }, 0);
  const names = () => (ids.length === 1 ? (byId(ids[0]) || {}).name : `${ids.length} games`);
  if (t) {
    if (t.type === 'col') { const c = S.collections.find((x) => x.id === t.col); await call(R.bulk(ids, { addCollection: t.col }), c ? `Added ${names()} to ${c.name}` : ''); }
    else if (t.type === 'fav') await call(R.bulk(ids, { favourite: true }), `Added ${names()} to Favourites`);
    else if (t.type === 'status') await call(R.bulk(ids, { status: t.status }), `Marked ${names()} as ${STATUS_LABEL[t.status].toLowerCase()}`);
    else if (t.type === 'hide') await call(R.bulk(ids, { hidden: true }), `Hid ${names()}`);
    else if (t.type === 'newcol') await newCollectionFor(ids);
    else if (t.type === 'desk-add') deskAdd(ids);
    else if (t.type === 'rack-add') await pinToggle(ids, true);
    else if (t.type === 'rack') { if (ids.length === 1 && t.slot >= 0) await pinAt(ids[0], t.slot); else await pinToggle(ids, true); }
    else if (t.type === 'order') await reorder(ids, t.id, t.after);
    else if (t.type === 'row') moveRow(st.row, t.row, t.after);
    else if (t.type === 'desk-move') {
      const [c, r] = deskCell();
      const items = deskItems(), me = items.find((x) => x.g.id === ids[0]);
      if (me) {
        const other = items.find((x) => x !== me && x.c === c && x.r === r);
        if (other) { other.c = me.c; other.r = me.r; } // dropping on an icon swaps the two
        me.c = c; me.r = r;
        saveDesk(items);
      }
    }
  }
  render();
}

function moveRow(id, target, after) {
  const rows = homeRows(), from = rows.findIndex((r) => r.id === id);
  if (from < 0) return;
  const [row] = rows.splice(from, 1);
  let at = rows.findIndex((r) => r.id === target);
  if (at < 0) return;
  if (after) at++;
  rows.splice(at, 0, row);
  saveRows(rows);
}

/* ---------- start ---------- */

R.onToast(({ text, kind }) => toast(text, kind));
R.onScanProgress((p) => {
  ui.scan.progress[p.id] = p;
  const m = document.querySelector(`.folder[data-folder="${p.id}"] .muted`);
  if (m) m.textContent = progressText(p);
});
R.onState((s) => { S = s; if (ui.view === 'stats') loadStats(); else render(); });
R.onRomsProgress((p) => {
  if (!ui.roms || ui.roms.state !== 'scanning') return;
  ui.roms.progress = p;
  const el = $('#roms-progress');
  if (el) el.textContent = romsProgressText(p);
});
R.onAddFolderProgress((p) => {
  if (p.phase === 'done') return; // the call's own answer tidies up
  ui.adding = { ...p };
  const el = $('#adding-progress');
  if (el && p.phase !== 'start') el.textContent = p.phase === 'roms' ? 'Checking for ROMs' : progressText(p);
  else renderDock();
});
R.onTheme(() => applyAppearance());
R.onGo((v) => (typeof v === 'string' ? go(v) : go(v.view, v.arg)));
R.onMenu(({ action, ids, id, view }) => {
  if (action === 'go') { if (view === 'roms') ui.roms = ui.roms && ui.roms.state === 'scanning' ? ui.roms : romsFresh(); go(view); }
  if (action === 'addFolder') addFolderNow();
  if (action === 'addManual') ACT.addManual();
  if (action === 'open') go('detail', ids[0]);
  if (action === 'deskAdd') deskAdd(ids || []);
  if (action === 'rackPin') pinToggle(ids || []);
  if (action === 'deskRemove') deskRemove(ids || []);
  if (action === 'rowToggle') ACT.rowToggle({ dataset: { row: id } });
  if (action === 'newCollection') newCollectionFor(ids || []);
  if (action === 'remove') removeIds(ids);
  if (action === 'uninstall') uninstallAsk(ids[0]);
  if (action === 'renameCollection') ACT.renameCollection({ dataset: { id } });
  if (action === 'deleteCollection') ACT.deleteCollection({ dataset: { id } });
});

(async () => {
  S = await R.state();
  applyAppearance();
  await figReady.catch(() => null);
  if (!S.settings.setupDone && !S.games.length) ui.view = 'setup';
  render();
})();
