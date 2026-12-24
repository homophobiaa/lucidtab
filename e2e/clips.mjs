/**
 * Records the short README clips: every living background, and switching between saved looks.
 * node e2e/clips.mjs [name,name]   Needs the demo profile, like film.mjs. Look at .tmp/clips before publishing.
 */
import { mkdirSync } from 'node:fs';
import { launch, setSettings, sleep, URLS } from './edge.mjs';
import { encode, pointer, record } from './record.mjs';

const SCENES = {
  smoke: 'sunset',
  jelly: 'orchid',
  lava: 'sunset',
  silk: 'ocean',
  aurora: 'forest',
  ink: 'ocean',
  rain: 'orchid',
  own: 'own',
};
const only = process.argv[2]?.split(',');
const wanted = (n) => !only || only.includes(n);
mkdirSync('.tmp/clips', { recursive: true });
mkdirSync('docs/images/live', { recursive: true });
const s = await launch({ profile: '.tmp/demo-profile', size: [1280, 720], args: ['--enable-gpu'] });
const p = await s.page(URLS.page);
await p.emulateMediaFeatures([
  { name: 'prefers-reduced-motion', value: 'no-preference' },
  { name: 'prefers-color-scheme', value: 'dark' },
]);
const base = { clockHours: '24', scCount: 18, preset: 'atmosphere', bgKind: 'live' };
const jobs = [];
for (const [name, bgLiveColor] of Object.entries(SCENES).filter(([n]) => wanted(n))) {
  const own = { bgLive: 'smoke', bgLiveA: '#16b8a6', bgLiveB: '#f0438c', bgLiveC: '#ffd166' };
  await setSettings(p, { ...base, bgLive: name, bgLiveColor, ...(name === 'own' ? own : {}) });
  await p.reload();
  await p.waitForSelector('.backdrop canvas');
  await p.addStyleTag({ content: '.stage, .scrim { visibility: hidden }' });
  await pointer(p);
  const at = (a) => [640 + Math.cos(a) * 380, 380 + Math.sin(a * 2) * 210];
  await p.mouse.move(...at(0));
  await sleep(900);
  const rec = await record(p);
  await rec.start();
  for (const t0 = performance.now(); ; ) {
    const k = (performance.now() - t0) / 4600;
    if (k >= 1) break;
    await p.mouse.move(...at(k * Math.PI * 2.2));
    await sleep(8);
  }
  const opts = { fps: 15, width: 480, quality: 58, loop: true, sheet: `.tmp/clips/${name}.jpg` };
  jobs.push(await encode(await rec.stop(), `docs/images/live/${name}.webp`, opts));
}
if (wanted('looks')) {
  const look = (name, at, v) => ({ [`l.${name}`]: { name, at, s: v } });
  await setSettings(p, {
    clockHours: '24',
    scCount: 18,
    climate: 'ember',
    ...look('Focus', 1, { climate: 'ember' }),
    ...look('Reading', 2, { preset: 'editorial', palette: 'moss' }),
    ...look('Evening', 3, { preset: 'atmosphere', bgKind: 'live', bgLive: 'aurora', bgLiveColor: 'orchid' }),
    ...look('Weekend', 4, { preset: 'atmosphere', bgPhoto: 'mesquite', rotate: 'off' }),
  });
  await p.setViewport({ width: 1440, height: 810 });
  await p.reload();
  await p.waitForSelector('.tile');
  await p.click('.toolbar nav button:last-child');
  await sleep(1800);
  await pointer(p);
  let from = [1180, 420];
  await p.mouse.move(...from);
  const rec = await record(p);
  await rec.start();
  for (const i of [1, 2, 3, 0]) {
    const to = await p.$$eval(
      '.saved-pick',
      (e, i) => {
        const b = e[i].getBoundingClientRect();
        return [b.x + b.width * 0.6, b.y + b.height * 0.45];
      },
      i,
    );
    for (let k = 0; k <= 40; k++) {
      const e = (k / 40) ** 2 * (3 - k / 20);
      await p.mouse.move(from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e);
      await sleep(9);
    }
    from = to;
    await p.mouse.click(...to);
    await sleep(1700);
  }
  const opts = { fps: 18, width: 960, quality: 68, sheet: '.tmp/clips/looks.jpg' };
  jobs.push(await encode(await rec.stop(), 'docs/images/looks.webp', opts));
}
console.log(jobs.join('\n'));
console.log(s.errors.length ? s.errors : 'no console errors');
await s.close();
