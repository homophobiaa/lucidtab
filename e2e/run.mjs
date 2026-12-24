/** Functional tests in real Edge with throwaway profiles. node e2e/run.mjs [suite] */
import { mkdirSync, writeFileSync } from 'node:fs';
import { suites } from './suites.mjs';

const only = process.argv.slice(2);
const names = Object.keys(suites).filter((n) => !only.length || only.includes(n));
mkdirSync('.tmp', { recursive: true });

const results = [];
async function runSuite(name) {
  const t0 = Date.now();
  const add = (test, ok, detail = '') => results.push({ suite: name, test, ok: !!ok, detail });
  const t = {
    ok: (test, v, detail = '') => add(test, v, v ? '' : String(detail)),
    eq: (test, a, b) => {
      const same = JSON.stringify(a) === JSON.stringify(b);
      add(test, same, same ? '' : `got ${JSON.stringify(a)}, expected ${JSON.stringify(b)}`);
    },
    note: (test, detail) => add(test, true, detail),
  };
  try {
    await suites[name](t);
  } catch (e) {
    add(
      'ran to the end',
      false,
      e.stack
        ?.split('\n')
        .filter((l) => !/node_modules/.test(l))
        .slice(0, 4)
        .join(' | '),
    );
  }
  console.log(`${name}: ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
// Three browsers at a time: enough to be quick, few enough to keep timings honest.
const queue = [...names];
await Promise.all(
  Array.from({ length: 3 }, async () => {
    for (let n = queue.shift(); n; n = queue.shift()) await runSuite(n);
  }),
);
for (const r of results)
  console.log(`${r.ok ? '  ok  ' : ' FAIL '} ${r.suite}: ${r.test}${r.detail ? ` (${r.detail})` : ''}`);
const failed = results.filter((r) => !r.ok).length;
console.log(`${results.length - failed} passed, ${failed} failed`);
writeFileSync('.tmp/e2e.json', JSON.stringify(results, null, 1));
process.exit(failed ? 1 : 0);
