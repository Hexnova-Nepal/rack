// The Play stats screen.
import assert from 'node:assert';
import { page, go, done, OUT, enc } from './lib.mjs';

{
  const p = await page('n=120');
  await go(p, 'stats'); await p.waitForTimeout(500);
  const kpis = await p.evaluate(() => [...document.querySelectorAll('.kpi')].map((k) => [k.querySelector('b').textContent, k.querySelector('span').textContent]));
  assert.strictEqual(kpis.length, 4);
  const sum = await p.evaluate(async () => {
    const { summarise, span } = await import('./stats.mjs');
    const d = summarise((await window.rack.stats()).sessions, 'days');
    return { total: span(d.total), top: d.top[0].id, sessions: d.sessions };
  });
  assert.strictEqual(kpis[0][0], sum.total);
  assert.strictEqual(kpis[2][0], String(sum.sessions));
  assert.strictEqual(await p.evaluate(() => document.querySelector('.toprow').dataset.id), sum.top, 'most played first');
  assert.strictEqual(await p.evaluate(() => document.querySelectorAll('.chart:not(.small) .colwrap').length), 30, 'thirty days');
  await p.screenshot({ path: `${OUT}/stats-days.png` });
  const idx = await p.evaluate(() => [...document.querySelectorAll('.chart:not(.small) .colwrap')].findIndex((c) => c.dataset.tipv !== 'Nothing played'));
  await p.locator('.chart:not(.small) .colwrap').nth(idx).hover(); await p.waitForTimeout(100);
  const tip = await p.evaluate(() => ({ hidden: document.querySelector('.tip').hidden, v: document.querySelector('.tip b').textContent }));
  assert.ok(!tip.hidden && /h|min/.test(tip.v), JSON.stringify(tip));
  await p.click('[data-act="statsPeriod"][data-v="weeks"]'); await p.waitForTimeout(200);
  assert.strictEqual(await p.evaluate(() => document.querySelectorAll('.chart:not(.small) .colwrap').length), 12);
  await p.click('[data-act="statsPeriod"][data-v="months"]'); await p.waitForTimeout(200);
  await p.click('[data-act="statsTable"][data-v="table"]'); await p.waitForTimeout(200);
  assert.strictEqual(await p.evaluate(() => document.querySelectorAll('#stats-table tbody tr').length), 12);
  await p.click('[data-act="statsTable"][data-v="chart"]'); await p.waitForTimeout(100);
  await p.click('.toprow'); await p.waitForTimeout(250);
  assert.ok(await p.evaluate(() => !!document.querySelector('[data-act="save"]')), 'a most-played row opens the game');
  await p.close();
}
{
  const p = await page(`n=120&set=${enc({ theme: 'light', accent: 'sky' })}`, { w: 1100, h: 760 });
  await go(p, 'stats'); await p.waitForTimeout(500);
  const over = await p.evaluate(() => { const v = document.querySelector('#view'); return v.scrollWidth - v.clientWidth; });
  assert.ok(over <= 1, `nothing spills sideways: ${over}`);
  await p.close();
  const e = await page('n=0');
  await go(e, 'stats'); await e.waitForTimeout(400);
  assert.ok(/No play time yet/.test(await e.evaluate(() => document.querySelector('#view').textContent)));
  await e.close();
}
await done('STATS');
