// Every screen draws without errors; small covers; reduce effects; the main looks.
import assert from 'node:assert';
import { page, go, done, OUT, enc } from './lib.mjs';

{
  const p = await page('n=60&found=2&folders=1');
  await p.screenshot({ path: `${OUT}/home.png` });
  assert.ok(await p.evaluate(() => !!document.querySelector('#rack svg')), 'the rack is drawn');
  assert.ok(await p.evaluate(() => document.querySelectorAll('.shelf .tile').length > 5), 'shelves have tiles');
  for (const [v, a] of [['games', 'all'], ['games', 'fav'], ['games', 'l:playing'], ['games', 'c:col1'], ['games', 's:steam'], ['found', ''], ['scan', ''], ['settings', ''], ['stats', '']]) {
    await go(p, v, a); await p.waitForTimeout(250);
    assert.ok(await p.evaluate(() => document.querySelector('#view').children.length > 0), `${v} ${a} drew`);
  }
  await go(p, 'games', 'all'); await p.waitForTimeout(200);
  await p.click('#vgrid .tile .hit'); await p.waitForTimeout(300);
  assert.ok(await p.evaluate(() => !!document.querySelector('[data-act="save"]')), 'details opened');
  await p.screenshot({ path: `${OUT}/detail.png` });
  await p.close();
}
{ // which picture a cover asks for: the small copy, or the full one on a dense screen with large covers
  const p = await page('n=60');
  await p.evaluate(() => { window.RACK_THUMB_BASE = 'thumb/'; window.__push(); }); await p.waitForTimeout(200);
  await go(p, 'games', 'all'); await p.waitForTimeout(200);
  let src = await p.evaluate(() => document.querySelector('#vgrid .tile img').getAttribute('src'));
  assert.ok(src.startsWith('thumb/'), `a tile draws the small copy: ${src}`);
  await p.close();
  const q = await page(`n=60&set=${enc({ coverSize: 'l' })}`, { scale: 2 });
  await q.evaluate(() => { window.RACK_THUMB_BASE = 'thumb/'; window.__push(); }); await q.waitForTimeout(200);
  await go(q, 'games', 'all'); await q.waitForTimeout(200);
  src = await q.evaluate(() => document.querySelector('#vgrid .tile img').getAttribute('src'));
  assert.ok(src.startsWith('covers/'), `large covers on a 200% screen draw the full picture: ${src}`);
  await q.close();
}
{ // reduce effects
  const p = await page(`n=60&heroes=1&set=${enc({ wallpaper: { source: 'art', follow: true, dim: 60, blur: 8, where: 'all', every: 15, byTime: false, folder: '', times: {} } })}`, { wait: 2200 });
  const fx = () => p.evaluate(() => ({ wall: document.documentElement.dataset.wall, eff: document.documentElement.dataset.effects, rail: getComputedStyle(document.querySelector('.rail')).backdropFilter, tr: getComputedStyle(document.querySelector('.tile .cover')).transitionDuration }));
  let s = await fx();
  assert.strictEqual(s.wall, 'on'); assert.strictEqual(s.eff, 'full');
  assert.ok(/blur/.test(s.rail), `blur behind the sidebar: ${s.rail}`);
  await go(p, 'settings'); await p.waitForTimeout(300);
  await p.click('[data-act="effects"]'); await p.waitForTimeout(300);
  assert.strictEqual(await p.evaluate(() => document.querySelector('[data-act="effects"]').getAttribute('aria-checked')), 'true');
  await go(p, 'home'); await p.waitForTimeout(1500);
  s = await fx();
  assert.strictEqual(s.eff, 'low');
  assert.strictEqual(s.rail, 'none', `no blur behind the sidebar: ${s.rail}`);
  assert.strictEqual(s.tr, '0s', 'no hover lift');
  await p.close();
}
{ // desktop layout, list view in light, a ready-made theme, the first-run screen
  for (const [q, name] of [[`n=60&set=${enc({ homeLayout: 'desktop' })}`, 'desktop'], [`n=60&set=${enc({ view: 'list', theme: 'light' })}`, 'light'], [`n=60&set=${enc({ themeId: 'synthwave', accent: 'theme', font: 'theme' })}`, 'synthwave'], [`n=0&set=${enc({ setupDone: false })}`, 'setup']]) {
    const p = await page(q);
    if (name === 'light') { await go(p, 'games', 'all'); await p.waitForTimeout(250); }
    await p.screenshot({ path: `${OUT}/look-${name}.png` });
    await p.close();
  }
}
await done('SMOKE');
