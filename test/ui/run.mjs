// Runs every interface test, one after another: node test/ui/run.mjs [name …]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const want = process.argv.slice(2);
const files = fs.readdirSync(here).filter((f) => f.endsWith('.test.mjs') && (!want.length || want.some((w) => f.startsWith(w)))).sort();
let failed = 0;
for (const f of files) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [path.join(here, f)], { encoding: 'utf8' });
  const ok = r.status === 0;
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${f.replace('.test.mjs', '').padEnd(12)} ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  if (!ok) console.log((r.stdout + r.stderr).split('\n').filter(Boolean).slice(-25).map((l) => `     ${l}`).join('\n'));
}
console.log(`\n${files.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
