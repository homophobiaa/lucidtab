/**
 * Records the README animation from the real extension: node e2e/film.mjs [out.webp]
 * Needs the demo profile (node e2e/seed.mjs), which holds public sites only. Look at the result before publishing it.
 */
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { launch, setSettings, sleep, URLS } from './edge.mjs';

const out = process.argv[2] ?? 'docs/images/lucidtab.webp';
const FPS = 18;
const WIDTH = 960;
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
// A headless browser draws no pointer.
await p.evaluate(() => {
  const c = document.createElement('div');
  c.innerHTML =
    '<svg width="22" height="28" viewBox="0 0 22 28"><path d="M2 2v20l5-4.6 3.4 7.8 3.6-1.6-3.4-7.6 7-.4L2 2Z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  Object.assign(c.style, { position: 'fixed', left: 0, top: 0, zIndex: 999, pointerEvents: 'none' });
  document.documentElement.append(c);
  addEventListener(
    'pointermove',
    (e) => {
      c.style.transform = `translate(${e.clientX - 2}px, ${e.clientY - 2}px)`;
    },
    true,
  );
});
let [mx, my] = [900, 600];
await p.mouse.move(mx, my);

const cdp = await p.createCDPSession();
const frames = [];
cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
  frames.push({ at: metadata.timestamp, data });
  void cdp.send('Page.screencastFrameAck', { sessionId });
});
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

await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 95, everyNthFrame: 1 });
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
await cdp.send('Page.stopScreencast');
await s.close();

// Frames arrive when something changed; the film needs them evenly spaced.
const t0 = frames[0].at;
const n = Math.floor((frames.at(-1).at - t0) * FPS);
let j = 0;
const even = Array.from({ length: n }, (_, i) => {
  while (j + 1 < frames.length && frames[j + 1].at - t0 <= i / FPS) j++;
  return Buffer.from(frames[j].data, 'base64');
});
const small = await Promise.all(
  even.map((f) => sharp(f).resize({ width: WIDTH }).png({ compressionLevel: 1 }).toBuffer()),
);
const film = await sharp(small, { join: { animated: true } })
  .webp({ quality: 70, effort: 4, loop: 0, delay: small.map(() => Math.round(1000 / FPS)) })
  .toBuffer();
writeFileSync(out, film);
// A contact sheet, to check every second of it by eye.
const pick = small.filter((_, i) => i % 18 === 0);
await sharp({
  create: { width: 480 * 4, height: 270 * Math.ceil(pick.length / 4), channels: 3, background: '#000' },
})
  .composite(
    await Promise.all(
      pick.map(async (f, i) => ({
        input: await sharp(f).resize(480, 270).toBuffer(),
        left: (i % 4) * 480,
        top: Math.floor(i / 4) * 270,
      })),
    ),
  )
  .jpeg({ quality: 85 })
  .toFile('.tmp/film.jpg');
console.log(
  `${frames.length} frames seen, ${n} kept, ${(n / FPS).toFixed(1)} s, ${(film.length / 1e6).toFixed(2)} MB`,
);
console.log(s.errors.length ? s.errors : 'no console errors');
