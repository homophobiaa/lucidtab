/**
 * Records the README animation from the real extension: node e2e/film.mjs [out.webp]
 * Needs the demo profile (node e2e/seed.mjs), which holds public sites only. Look at the result before publishing it.
 */
import { launch, setSettings, sleep, URLS } from './edge.mjs';
import { encode, pointer, record } from './record.mjs';

const out = process.argv[2] ?? 'docs/images/lucidtab.webp';
const s = await launch({ profile: '.tmp/demo-profile', size: [1280, 720], args: ['--enable-gpu'] });
const p = await s.page(URLS.page);
for (const x of await s.browser.pages()) if (x.url() === 'about:blank') await x.close();
await p.emulateMediaFeatures([
  { name: 'prefers-reduced-motion', value: 'no-preference' },
  { name: 'prefers-color-scheme', value: 'dark' },
]);
const base = { clockHours: '24', bgKind: 'live', bgLive: 'smoke', bgLiveColor: 'sunset', scCount: 18 };
const live = (bgLive, bgLiveColor) => setSettings(p, { ...base, preset: 'atmosphere', bgLive, bgLiveColor });
await setSettings(p, { ...base, climate: 'ember' });
await p.reload();
await p.waitForSelector('.tile');
await sleep(2600);
await pointer(p);
let [mx, my] = [900, 600];
await p.mouse.move(mx, my);

const rec = await record(p);
/** Follows a path for `ms`, eased, in real time. */
const glide = async (ms, path) => {
  const t0 = performance.now();
  for (;;) {
    const k = Math.min(1, (performance.now() - t0) / ms);
    [mx, my] = path(k * k * (3 - 2 * k));
    await p.mouse.move(mx, my);
    if (k === 1) return;
    await sleep(8);
  }
};
const to = (ms, x, y) => {
  const [a, b] = [mx, my];
  return glide(ms, (k) => [a + (x - a) * k, b + (y - b) * k]);
};
const loops = (ms, turns, rx, ry, cx = 640, cy = 380) => {
  const [a, b] = [mx, my];
  return glide(ms, (k) => {
    const w = k * turns * Math.PI * 2;
    const j = Math.min(1, k * 6);
    return [a * (1 - j) + (cx + Math.cos(w) * rx) * j, b * (1 - j) + (cy + Math.sin(w * 1.5) * ry) * j];
  });
};

await rec.start();
await to(900, 420, 470);
await to(600, 700, 500);
await p.keyboard.down('Control');
await p.keyboard.press('k');
await p.keyboard.up('Control');
await sleep(260);
await p.keyboard.type('atmos', { delay: 70 });
await sleep(550);
await p.keyboard.press('Enter');
await sleep(500);
await loops(3000, 1.6, 420, 210);
await live('aurora', 'forest');
await sleep(500);
await loops(2300, 0.9, 460, 180, 640, 330);
await live('rain', 'orchid');
await sleep(600);
await loops(2300, 1.1, 430, 190, 640, 400);
await live('ink', 'ocean');
await sleep(500);
await loops(2500, 1.3, 430, 220, 640, 330);
await sleep(300);
const frames = await rec.stop();
await s.close();
console.log(await encode(frames, out, { fps: 18, width: 960, quality: 78, sheet: '.tmp/film.jpg' }));
console.log(s.errors.length ? s.errors : 'no console errors');
