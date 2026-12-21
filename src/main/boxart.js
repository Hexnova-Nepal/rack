// Box art for ROM games, from the libretro thumbnail collection (github.com/libretro-thumbnails).
// Each console has its own collection, with one picture per game named the way No-Intro and Redump
// name the games: "Super Mario World (USA).png". Rack fetches the list of names once a month and
// picks the picture whose name matches the game best.
'use strict';
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const { system } = require('./systems');
const { romName } = require('./roms');

const MONTH = 30 * 864e5;
const API = 'https://api.github.com/repos/libretro-thumbnails';
const RAW = 'https://raw.githubusercontent.com/libretro-thumbnails';
const SITE = 'https://thumbnails.libretro.com';

/** libretro writes these characters in names as _ */
const safe = (s) => String(s).replace(/[&*/:`<>?\\|"]/g, '_');
/** A title reduced to letters and digits, to compare names written differently. */
const key = (title) => String(title || '').toLowerCase().replace(/&/g, 'and').replace(/^the\s+/, '').replace(/[^a-z0-9]/g, '');
const REGIONS = ['usa', 'world', 'europe', 'uk', 'australia', 'canada', 'japan', 'korea', 'asia'];
const JUNK = /^(beta|proto|prototype|demo|sample|kiosk|program|pirate|unl|aftermarket|alt|debug|preview|promo)\b/i;

/**
 * The best picture for a game among a collection's names (without ".png"); null when none fits.
 * base is the game's file name without its type; region is the region the file says, if any.
 */
function choose(names, base, { title, region } = {}) {
  if (!names || !names.length) return null;
  const exact = safe(base);
  if (names.includes(exact)) return exact;
  const want = key(title || romName(base).title);
  if (!want) return null;
  const mine = String(region || '').toLowerCase();
  let best = null, bestScore = -Infinity;
  for (const n of names) {
    const r = romName(n);
    if (key(r.title) !== want) continue;
    const tags = r.tags.map((t) => t.toLowerCase());
    let score = 0;
    if (r.disc && r.disc !== 1) score -= 5;
    if (tags.some((t) => JUNK.test(t))) score -= 100;
    const regions = tags.flatMap((t) => t.split(/,\s*/));
    if (mine && regions.includes(mine)) score += 50;
    const i = Math.min(...regions.map((t) => REGIONS.indexOf(t)).filter((x) => x >= 0), 99);
    score += 20 - Math.min(i, 20);
    score -= tags.length;
    if (score > bestScore) { best = n; bestScore = score; }
  }
  return best;
}

class BoxArt {
  /** fetch: like window.fetch. dir: where the name lists are kept. */
  constructor({ fetch, dir }) {
    this.fetch = fetch;
    this.dir = dir;
    this.lists = new Map(); // system -> Promise<names>
  }

  repo(sys) { const s = system(sys); return s && s.art ? s.art.replace(/ /g, '_') : null; }

  async json(url) {
    const res = await this.fetch(url, { headers: { Accept: 'application/vnd.github+json' } });
    if (!res.ok) throw new Error(`${res.status}`);
    return res.json();
  }

  /** The picture names of a system's collection, from GitHub's list or libretro's own server. */
  async download(sys) {
    const repo = this.repo(sys);
    for (const branch of ['master', 'main']) {
      try {
        const root = await this.json(`${API}/${repo}/git/trees/${branch}`);
        const sub = (root.tree || []).find((t) => t.path === 'Named_Boxarts' && t.type === 'tree');
        if (!sub) continue;
        const list = await this.json(`${API}/${repo}/git/trees/${sub.sha}`);
        const names = (list.tree || []).filter((t) => t.type === 'blob' && /\.png$/i.test(t.path)).map((t) => t.path.replace(/\.png$/i, ''));
        if (names.length) return { names, branch };
      } catch { /* the next branch, or libretro's server */ }
    }
    const res = await this.fetch(`${SITE}/${encodeURIComponent(system(sys).art)}/Named_Boxarts/`);
    if (!res.ok) throw new Error(`${res.status}`);
    const html = await res.text();
    const names = [...html.matchAll(/href="([^"?]+?)\.png"/gi)].map((m) => { try { return decodeURIComponent(m[1]); } catch { return m[1]; } });
    if (!names.length) throw new Error('empty');
    return { names, branch: 'master', site: true };
  }

  /** The names, from this month's copy on disk when there is one. */
  names(sys) {
    if (!this.repo(sys)) return Promise.resolve({ names: [] });
    if (this.lists.has(sys)) return this.lists.get(sys);
    const file = path.join(this.dir, `${sys}.json`);
    const job = (async () => {
      let old = null;
      try { old = JSON.parse(await fsp.readFile(file, 'utf8')); } catch { /* none yet */ }
      if (old && Date.now() - old.at < MONTH && Array.isArray(old.names)) return old;
      try {
        const got = { at: Date.now(), ...(await this.download(sys)) };
        await fsp.mkdir(this.dir, { recursive: true });
        await fsp.writeFile(file, JSON.stringify(got));
        return got;
      } catch {
        setTimeout(() => this.lists.delete(sys), 3600e3).unref?.(); // try again in an hour
        return old || { names: [] };
      }
    })();
    this.lists.set(sys, job);
    return job;
  }

  /**
   * Where a game's box art can be downloaded from, best first: [url, ...], or [] when the collection
   * has nothing for it. game: { system, rom, name, region }.
   */
  async urls(game) {
    const repo = this.repo(game.system);
    if (!repo) return [];
    const base = path.basename(String(game.rom || game.name || '').replace(/\\/g, '/')).replace(/\.[a-z0-9]+$/i, '');
    const folderGame = /^(eboot\.bin|.*\.rpx)$/i.test(path.basename(String(game.rom || '')));
    const list = await this.names(game.system);
    let name = choose(list.names, folderGame ? game.name : base, { title: game.name, region: game.region });
    if (!name && !list.names.length && !folderGame) name = safe(base); // no list today: try the file's own name
    if (!name) return [];
    const file = encodeURIComponent(`${name}.png`);
    return [
      `${RAW}/${repo}/${list.branch || 'master'}/Named_Boxarts/${file}`,
      `${SITE}/${encodeURIComponent(system(game.system).art)}/Named_Boxarts/${file}`,
    ];
  }

  /** Downloads a game's box art with covers.download; returns the file name or null. */
  async fetchCover(game, covers) {
    for (const u of await this.urls(game)) {
      try { return await covers.download(u, game.id, undefined, { minWidth: 100 }); } catch { /* the next */ }
    }
    return null;
  }
}

module.exports = { BoxArt, choose, safe };
