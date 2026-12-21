// The quick-launch box, and its row in Settings.
import assert from 'node:assert';
import { page, go, done, OUT, enc, calls } from './lib.mjs';

{
  const p = await page('n=120', { w: 640, h: 520, file: 'quick-harness.html' });
  const rows = () => p.evaluate(() => [...document.querySelectorAll('.qrow')].map((r) => ({ name: r.querySelector('b').textContent, sel: r.getAttribute('aria-selected') === 'true' })));
  let r = await rows();
  assert.strictEqual(r.length, 6, 'nothing typed: six games played last');
  assert.ok(r[0].sel, 'the first is chosen');
  assert.strictEqual(await p.evaluate(() => document.activeElement.id), 'q', 'ready to type');
  await p.keyboard.type('hol kn'); await p.waitForTimeout(100);
  r = await rows();
  assert.ok(r.length >= 1 && /^Hollow Knight/.test(r[0].name), `typed letters find the game: ${JSON.stringify(r)}`);
  await p.screenshot({ path: `${OUT}/quick-typed.png` });
  const sizes = await calls(p, 'quickSize');
  const h = await p.evaluate(() => Math.ceil(document.querySelector('#qbox').getBoundingClientRect().height));
  assert.strictEqual(sizes.at(-1)[0], h, 'asks for the height of its content');
  await p.fill('#q', 'ashen'); await p.waitForTimeout(80);
  r = await rows();
  await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowUp');
  assert.ok((await rows())[1].sel, 'arrows move the choice');
  await p.keyboard.press('ArrowUp'); await p.keyboard.press('ArrowUp');
  assert.ok((await rows()).at(-1).sel, 'up from the top wraps to the bottom');
  await p.keyboard.press('ArrowDown');
  await p.keyboard.press('Enter'); await p.waitForTimeout(80);
  const first = await p.evaluate((n) => window.__S.games.find((g) => g.name === n).id, r[0].name);
  assert.deepStrictEqual(await calls(p, 'quickPlay'), [[first]], 'Enter plays the chosen game');
  await p.keyboard.press('Control+Enter'); await p.waitForTimeout(50);
  assert.deepStrictEqual(await calls(p, 'quickOpen'), [[first]]);
  await p.click('.qrow:nth-child(2)'); await p.waitForTimeout(50);
  assert.strictEqual((await calls(p, 'quickPlay')).length, 2);
  assert.strictEqual(await p.evaluate(() => document.activeElement.id), 'q', 'the typing box keeps the keyboard');
  const g3 = await p.evaluate(() => window.__S.games.find((g) => g.id === 'g3').name);
  await p.fill('#q', g3); await p.waitForTimeout(80);
  await p.keyboard.press('Enter'); await p.waitForTimeout(80);
  assert.strictEqual(await p.evaluate(() => document.querySelector('#qhead').textContent), 'The launch file was not found');
  await p.fill('#q', 'qqqq'); await p.waitForTimeout(80);
  assert.ok(/No game matches/.test(await p.evaluate(() => document.querySelector('.qempty').textContent)));
  await p.keyboard.press('Escape');
  assert.strictEqual((await calls(p, 'quickHide')).length, 1);
  await p.evaluate(() => window.__emit('quick:show')); await p.waitForTimeout(100);
  assert.strictEqual(await p.evaluate(() => document.querySelector('#q').value), '');
  await p.close();
}
{ // the box takes the theme the main window last showed
  const p = await page(`n=30&set=${enc({ chrome: { look: { bg: '#f3efe7', raise: '#fffdf8', hover: '#f8f4ec', line: '#dcd4c6', ink: '#24201b', soft: '#534a40', faint: '#6c6256', accent: '#b4441b', accentInk: '#ffffff', dark: false, font: 'arcade' } } })}`, { w: 640, h: 520, file: 'quick-harness.html' });
  const c = await p.evaluate(() => ({ bg: getComputedStyle(document.querySelector('#qbox')).backgroundColor, sel: getComputedStyle(document.querySelector('.qrow[aria-selected="true"]')).backgroundColor, font: document.documentElement.dataset.font }));
  assert.strictEqual(c.bg, 'rgb(255, 253, 248)'); assert.strictEqual(c.sel, 'rgb(180, 68, 27)'); assert.strictEqual(c.font, 'arcade');
  await p.close();
  const e = await page('n=0', { w: 640, h: 520, file: 'quick-harness.html' });
  assert.ok(/library is empty/.test(await e.evaluate(() => document.querySelector('.qempty').textContent)));
  await e.close();
}
{ // Settings: the shortcut, Try it, the warning when Windows refuses it; the main window reports its colours
  const p = await page('n=30');
  const look = await p.evaluate(() => window.__S.settings.chrome && window.__S.settings.chrome.look);
  assert.ok(look && /^#/.test(look.raise) && look.font === 'rack' && look.dark === true, `the main window reports its colours: ${JSON.stringify(look)}`);
  await go(p, 'settings'); await p.waitForTimeout(300);
  await p.selectOption('[data-act="quickKey"]', 'Alt+Space'); await p.waitForTimeout(200);
  assert.strictEqual(await p.evaluate(() => window.__S.settings.quickKey), 'Alt+Space');
  await p.click('[data-act="quickTry"]');
  assert.strictEqual((await calls(p, 'quickShow')).length, 1);
  await p.evaluate(() => { window.__S.app.quickKeyOk = false; window.__push(); }); await p.waitForTimeout(200);
  assert.ok(/another program is probably using it/.test(await p.evaluate(() => [...document.querySelectorAll('.panel')].find((x) => /Quick launch/.test(x.textContent)).textContent)));
  await p.selectOption('[data-act="quickKey"]', ''); await p.waitForTimeout(200);
  assert.strictEqual(await p.evaluate(() => window.__S.settings.quickKey), '');
  await p.close();
}
await done('QUICK');
