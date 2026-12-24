/** Opens the built demo the way GitHub Pages serves it, below a folder: npm run demo && node e2e/demo.mjs [url] */
import { createReadStream, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import puppeteer from 'puppeteer-core';
import { browserPath, sleep } from './edge.mjs';

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
};
const server = createServer((q, r) => {
  const path = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replaceAll('\\', '/');
  const file = join('.tmp/demo', path.replace(/^\/lucidtab\//, '/').replace(/\/$/, '/index.html'));
  if (!path.startsWith('/lucidtab/') || path.includes('..') || !existsSync(file))
    return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(r);
});
let url = process.argv[2];
if (!url) {
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  url = `http://127.0.0.1:${server.address().port}/lucidtab/`;
}
let failed = 0;
const ok = (name, pass, note = '') => {
  if (!pass) failed++;
  console.log(`${pass ? '  ok  ' : ' FAIL '} demo: ${name}${pass || !note ? '' : ` (${note})`}`);
};
const until = async (fn, ms = 8000) => {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(80)) {
    const v = await fn().catch(() => false);
    if (v) return v;
  }
  return false;
};
mkdirSync('.tmp', { recursive: true });
const b = await puppeteer.launch({
  executablePath: browserPath,
  pipe: true,
  defaultViewport: { width: 1440, height: 810 },
  args: ['--no-first-run', '--enable-gpu', ...(process.env.BROWSER_ARGS?.split(' ') ?? [])],
});
const p = await b.newPage();
const errors = [];
const outside = new Set();
p.on('pageerror', (e) => errors.push(String(e?.message ?? e)));
p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
p.on('request', (r) => {
  const { origin, protocol } = new URL(r.url());
  if (protocol.startsWith('http') && origin !== new URL(url).origin) outside.add(origin);
});
p.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
// Without a graphics card the page shows the colours alone, as it should.
const live = () => p.$eval('.backdrop .layer', (e) => /gradient/.test(e.style.background));
await p.goto(url, { waitUntil: 'load' });
ok('sites are there', await until(async () => (await p.$$('.tile')).length >= 18));
ok('the introduction opens', await until(() => p.$('.welcome')));
await sleep(900);
await p.screenshot({ path: '.tmp/demo-1.png' });
await p.click('.welcome .look:nth-child(4)');
ok('a living background opens', await until(live));
await sleep(1500);
await p.screenshot({ path: '.tmp/demo-2.png' });
await p.keyboard.press('Escape');
await until(async () => !(await p.$('.welcome')));
await p.keyboard.down('Control');
await p.keyboard.press('k');
await p.keyboard.up('Control');
ok(
  'the palette lists tabs and bookmarks',
  await until(() => p.$eval('.palette', (e) => /Open tabs/.test(e.textContent))),
);
await p.keyboard.press('Escape');
await until(async () => !(await p.$('.palette')));
const [tab] = await Promise.all([
  new Promise((r) => {
    b.once('targetcreated', r);
    setTimeout(r, 5000);
  }),
  p.$eval('.tile > a', (e) => e.click()),
]);
ok('a site opens beside the demo', !!tab && p.url().startsWith(url));
await p.bringToFront();
await p.reload();
ok('changes are kept', await until(live));
await sleep(900);
ok('the introduction stays closed', !(await p.$('.welcome')));
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await sleep(900);
ok('it fits a phone', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
await p.screenshot({ path: '.tmp/demo-3.png' });
ok('nothing is asked of other servers', !outside.size, [...outside].join());
ok('no errors', !errors.length, errors.join(' | '));
await b.close();
server.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
