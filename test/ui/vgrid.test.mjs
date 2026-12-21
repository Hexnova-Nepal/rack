// The grid and list draw only what is on screen: scrolling, keeping place, keyboard, selection, reorder by drag, resize.
import assert from 'node:assert';
import { page, go, done, OUT, enc } from './lib.mjs';

const info = (p) => p.evaluate(() => {
  const v = document.querySelector('#view'), box = document.querySelector('#vgrid') || document.querySelector('#vrows');
  const items = [...box.children];
  const vr = v.getBoundingClientRect();
  const seen = items.filter((el) => { const r = el.getBoundingClientRect(); return r.bottom > vr.top && r.top < vr.bottom; });
  return { n: items.length, first: items[0] && items[0].dataset.gid, last: items.at(-1) && items.at(-1).dataset.gid, seen: seen.length, seenFirst: seen[0] && seen[0].dataset.gid, scrollH: v.scrollHeight, top: v.scrollTop, h: v.clientHeight,
    cols: box.id === 'vgrid' ? getComputedStyle(box).gridTemplateColumns.split(' ').length : 1 };
});
const order = (p) => p.evaluate(() => [...window.__S.games].filter((g) => !g.hidden && !g.notInstalled).sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0) || a.name.localeCompare(b.name, undefined, { numeric: true })).map((g) => g.id));

{ // grid: few tiles drawn, full height, right games at each scroll position
  const p = await page('n=2000');
  await go(p, 'games', 'all'); await p.waitForTimeout(300);
  let i = await info(p);
  const ids = await order(p);
  assert.ok(i.n < 80, `only a screenful is drawn: ${i.n}`);
  assert.strictEqual(i.first, ids[0], 'starts with the first game');
  const rows = Math.ceil(ids.length / i.cols);
  const rowH = await p.evaluate(() => { const t = document.querySelector('#vgrid .tile'); return t.getBoundingClientRect().height + 22; });
  assert.ok(Math.abs(i.scrollH - rows * rowH) < 400, `full height kept: ${i.scrollH} vs ${rows * rowH}`);
  await p.evaluate(() => { const v = document.querySelector('#view'); v.scrollTop = v.scrollHeight / 2; });
  await p.waitForTimeout(200);
  i = await info(p);
  const idx = ids.indexOf(i.seenFirst);
  assert.ok(idx > 700 && idx < 1300, `the middle of the list is showing: ${idx}`);
  assert.strictEqual(idx % i.cols, 0, 'rows start on a column boundary');
  assert.ok(i.seen >= i.cols * 3, `the view is full of tiles: ${i.seen}`);
  await p.screenshot({ path: `${OUT}/vgrid-middle.png` });
  const before = await info(p);
  await p.evaluate(() => window.__push()); await p.waitForTimeout(200);
  const after = await info(p);
  assert.strictEqual(after.top, before.top, 'scroll position kept after a change');
  assert.strictEqual(after.seenFirst, before.seenFirst, 'same games after a change');
  await p.evaluate(() => { const v = document.querySelector('#view'); v.scrollTop = v.scrollHeight; });
  await p.waitForTimeout(200);
  i = await info(p);
  assert.strictEqual(i.last, ids.at(-1), 'the last game is drawn at the end');
  for (let k = 0; k < 30; k++) {
    await p.mouse.move(800, 500); await p.mouse.wheel(0, -700); await p.waitForTimeout(40);
    const s = await info(p);
    assert.ok(s.seen >= s.cols * 2, `no hole while scrolling (step ${k}): ${s.seen}`);
  }
  const colsBefore = (await info(p)).cols;
  await p.setViewportSize({ width: 1100, height: 760 }); await p.waitForTimeout(300);
  i = await info(p);
  assert.ok(i.cols < colsBefore, 'fewer columns in a narrower window');
  assert.ok(i.seen >= i.cols * 2 && ids.indexOf(i.seenFirst) % i.cols === 0, 'redrawn for the new columns');
  await p.click('[data-act="coverSize"][data-v="l"]'); await p.waitForTimeout(300);
  const big = await info(p);
  assert.ok(big.cols < i.cols && big.seen >= big.cols * 2, 'large covers: fewer columns, still full');
  await p.close();
}
{ // keyboard: arrows cross into games that were not drawn; a focused game scrolled away is found again
  const p = await page('n=2000');
  await go(p, 'games', 'all'); await p.waitForTimeout(300);
  const ids = await order(p);
  const cols = (await info(p)).cols;
  await p.focus(`[data-fk="t:${ids[0]}"]`);
  for (let k = 0; k < 12; k++) await p.keyboard.press('ArrowDown');
  let f = await p.evaluate(() => document.activeElement.dataset.id);
  assert.strictEqual(f, ids[12 * cols], 'twelve rows down');
  assert.ok((await info(p)).top > 1000, 'the view followed the focus');
  await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowLeft');
  f = await p.evaluate(() => document.activeElement.dataset.id);
  assert.strictEqual(f, ids[12 * cols + 1]);
  for (let k = 0; k < 3; k++) await p.keyboard.press('ArrowUp');
  f = await p.evaluate(() => document.activeElement.dataset.id);
  assert.strictEqual(f, ids[9 * cols + 1], 'three rows up');
  await p.evaluate(() => { document.querySelector('#view').scrollTop = 60000; }); await p.waitForTimeout(200);
  assert.strictEqual(await p.evaluate(() => document.activeElement.tagName), 'BODY', 'focus left the page with the tile');
  await p.keyboard.press('ArrowDown'); await p.waitForTimeout(100);
  f = await p.evaluate(() => document.activeElement.dataset.id);
  assert.strictEqual(f, ids[9 * cols + 1], 'the arrow key went back to the focused game');
  await p.keyboard.press('ArrowDown');
  f = await p.evaluate(() => document.activeElement.dataset.id);
  assert.strictEqual(f, ids[10 * cols + 1], 'and carries on from there');
  await p.close();
}
{ // selection: shift-click across games that are not drawn, Ctrl+A
  const p = await page('n=2000');
  await go(p, 'games', 'all'); await p.waitForTimeout(300);
  const ids = await order(p);
  await p.click(`.tile[data-gid="${ids[2]}"] .hit`, { modifiers: ['Control'] });
  await p.evaluate(() => { document.querySelector('#view').scrollTop = 9000; }); await p.waitForTimeout(200);
  const far = (await info(p)).seenFirst;
  await p.click(`.tile[data-gid="${far}"] .hit`, { modifiers: ['Shift'] });
  let sel = await p.evaluate(() => document.querySelector('.selbar b').textContent);
  assert.strictEqual(sel, `${ids.indexOf(far) - 2 + 1} selected`, `range covers the games in between: ${sel}`);
  await p.keyboard.press('Escape');
  await p.evaluate(() => document.querySelector('#view').focus());
  await p.keyboard.press('Control+a');
  sel = await p.evaluate(() => document.querySelector('.selbar b').textContent);
  assert.strictEqual(sel, `${ids.length} selected`, `Ctrl+A selects every game: ${sel}`);
  await p.close();
}
{ // drag to reorder
  const p = await page('n=300');
  await go(p, 'games', 'all'); await p.waitForTimeout(300);
  const ids = await order(p);
  const a = await p.locator(`.tile[data-gid="${ids[1]}"]`).boundingBox(), b = await p.locator(`.tile[data-gid="${ids[4]}"]`).boundingBox();
  await p.mouse.move(a.x + a.width / 2, a.y + 60); await p.mouse.down();
  await p.mouse.move(a.x + a.width / 2 + 20, a.y + 70, { steps: 3 });
  await p.mouse.move(b.x + b.width * 0.8, b.y + 60, { steps: 6 });
  await p.mouse.up(); await p.waitForTimeout(400);
  const now = await p.evaluate(() => [...document.querySelectorAll('#vgrid .tile')].slice(0, 6).map((t) => t.dataset.gid));
  assert.deepStrictEqual(now.slice(0, 5), [ids[0], ids[2], ids[3], ids[4], ids[1]], `moved after the fifth game: ${now}`);
  await p.close();
}
{ // list view
  const p = await page(`n=2000&set=${enc({ view: 'list' })}`);
  await go(p, 'games', 'all'); await p.waitForTimeout(300);
  let i = await info(p);
  assert.ok(i.n < 80 && i.seen > 8, `a screenful of rows: ${i.n}`);
  await p.evaluate(() => { const v = document.querySelector('#view'); v.scrollTop = v.scrollHeight / 2; }); await p.waitForTimeout(200);
  i = await info(p);
  assert.ok(i.seen > 8, `rows in the middle: ${i.seen}`);
  await p.focus(`tr.lrow[data-gid="${i.seenFirst}"]`);
  for (let k = 0; k < 40; k++) await p.keyboard.press('ArrowDown');
  const vis = await p.evaluate(() => { const r = document.activeElement.getBoundingClientRect(), v = document.querySelector('#view').getBoundingClientRect(); return r.top >= v.top && r.bottom <= v.bottom + 1; });
  assert.ok(vis, 'the focused row is in view');
  await p.click('[data-act="listSort"][data-key="total"]'); await p.waitForTimeout(200);
  await p.evaluate(() => { document.querySelector('#view').scrollTop = 0; }); await p.waitForTimeout(150);
  const want = await p.evaluate(() => [...window.__S.games].filter((g) => !g.hidden).sort((a, b) => b.total - a.total)[0].id);
  assert.strictEqual(await p.evaluate(() => document.querySelector('tr.lrow').dataset.gid), want, 'sorted by time played');
  await p.close();
}
{ // search results, small libraries and empty lists
  const p = await page('n=2000');
  await p.fill('#search', 'ashen'); await p.waitForTimeout(300);
  assert.ok(/^\d+ games$/.test(await p.evaluate(() => document.querySelector('.gridhead span').textContent)));
  assert.ok((await info(p)).n > 0, 'results drawn');
  await p.fill('#search', 'zzzz'); await p.waitForTimeout(300);
  assert.ok(await p.evaluate(() => !!document.querySelector('.empty')), 'no results message');
  await p.close();
  const q = await page('n=5');
  await go(q, 'games', 'all'); await q.waitForTimeout(300);
  assert.strictEqual((await info(q)).n, 5, 'a small library draws all of it');
  await q.close();
}
await done('VGRID');
