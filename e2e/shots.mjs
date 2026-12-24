/** Screenshots for design review. node e2e/shots.mjs [out] [name-filter] */
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, setSettings, sleep, URLS } from './edge.mjs';

const out = process.argv[2] ?? '.tmp/shots';
const filter = process.argv[3] ?? '';
mkdirSync(out, { recursive: true });
const D = [1920, 1000];
const S = [
  ['lucid-ember', D, { climate: 'ember' }],
  ['lucid-moon', D, { climate: 'moon' }],
  ['lucid-noon-light', D, { climate: 'noon', mode: 'light' }],
  ['lucid-laptop', [1366, 650], { climate: 'dawn' }],
  ['editorial-dark', D, { preset: 'editorial', rotate: 'off', artId: 'pourville' }],
  [
    'editorial-light',
    D,
    { preset: 'editorial', mode: 'light', palette: 'oxblood', rotate: 'off', artId: 'red-fuji' },
  ],
  ['editorial-abstract', D, { preset: 'editorial', mode: 'light', palette: 'marigold', artKind: 'abstract' }],
  [
    'editorial-laptop',
    [1366, 650],
    { preset: 'editorial', palette: 'moss', rotate: 'off', artId: 'wilderness' },
  ],
  ['atmosphere-dark', D, { preset: 'atmosphere', rotate: 'off', bgPhoto: 'mesquite' }],
  ['atmosphere-light', D, { preset: 'atmosphere', mode: 'light', rotate: 'off', bgPhoto: 'fuji' }],
  ['atmosphere-laptop', [1366, 650], { preset: 'atmosphere', rotate: 'off', bgPhoto: 'lofoten' }],
  ['atmosphere-live', D, { preset: 'atmosphere', bgKind: 'live', bgLive: 'jelly', bgLiveColor: 'orchid' }],
  ['atmosphere-smoke', D, { preset: 'atmosphere', bgKind: 'live', bgLive: 'smoke', bgLiveColor: 'ocean' }],
  ['lucid-ultrawide', [3440, 1300], { climate: 'noon' }],
  ['editorial-ultrawide', [3440, 1300], { preset: 'editorial', rotate: 'off', artId: 'pink-cloud' }],
  ['lucid-search', D, { climate: 'moss' }, 'search'],
  ['lucid-palette', D, { climate: 'dawn' }, 'palette'],
  ['editorial-search', D, { preset: 'editorial', rotate: 'off', artId: 'redon' }, 'search'],
  ['lucid-settings', D, { climate: 'moon' }, 'settings'],
  [
    'editorial-settings',
    D,
    { preset: 'editorial', mode: 'light', palette: 'lilac', rotate: 'off', artId: 'pourville' },
    'settings',
  ],
  ['atmosphere-settings', D, { preset: 'atmosphere', rotate: 'off', bgPhoto: 'alps' }, 'settings'],
  ['lucid-menu', D, { climate: 'mono' }, 'menu'],
  ['lucid-60', D, { climate: 'noon', mode: 'light', scCount: 60, scSize: 'small' }],
  ['lucid-narrow', [760, 900], { climate: 'ember' }],
  ['editorial-narrow', [760, 900], { preset: 'editorial' }],
].filter(([n]) => n.includes(filter));

const WX = {
  at: Date.now(),
  place: '51.51,-0.13',
  temp: 3.4,
  feels: 0.2,
  code: 2,
  day: true,
  wind: 11,
  hours: Array.from({ length: 13 }, (_, i) => ({
    t: `2026-12-24T${String(9 + i).padStart(2, '0')}:00`,
    temp: 3 + Math.sin(i / 3) * 4,
    code: [2, 3, 61, 1][i % 4],
    day: i < 8,
  })),
  days: Array.from({ length: 5 }, (_, i) => ({
    t: `2026-12-${24 + i}`,
    min: -4 + i,
    max: 5 + ((i * 3) % 4),
    code: [2, 61, 73, 0, 3][i],
    rain: [0, 70, 45, 0, 10][i],
  })),
};

async function shard(list, n) {
  if (!list.length) return [];
  // Edge locks its profile, so each worker gets a copy.
  const profile = join(tmpdir(), `lt-shot-${n}`);
  rmSync(profile, { recursive: true, force: true });
  cpSync('.tmp/demo-profile', profile, {
    recursive: true,
    filter: (f) => !/Cache|Crashpad|lockfile|Safe Browsing/.test(f),
  });
  const s = await launch({ profile });
  const p = await s.page(URLS.page);
  await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
  await sleep(700);
  await p.evaluate(() => localStorage.removeItem('lt.sites'));
  await p.evaluate((w) => localStorage.setItem('lt.weather', JSON.stringify(w)), WX);
  await p.reload();
  await sleep(900);
  for (const [name, size, set, state] of list) {
    await p.setViewport({ width: size[0], height: size[1], deviceScaleFactor: 1 });

    await setSettings(p, {
      weather: true,
      wxPlace: { name: 'London', lat: 51.51, lon: -0.13 },
      clockHours: '24',
      ...set,
    });
    await p.reload({ waitUntil: 'load' });
    await sleep(1500);
    if (state === 'search') {
      await p.click('.search input');
      await p.type('.search input', 'no', { delay: 60 });
    }
    if (state === 'palette') {
      await p.keyboard.down('Control');
      await p.keyboard.press('k');
      await p.keyboard.up('Control');
      await sleep(500);
      await p.keyboard.type('ne', { delay: 60 });
    }
    if (state === 'settings') await p.click('.toolbar nav button:last-child');
    if (state === 'menu') await p.click('.tile:nth-child(9) > a', { button: 'right' });
    if (state) await sleep(1300);
    await p.screenshot({ path: `${out}/${name}.png` });
  }
  await s.close();
  return s.errors;
}
const N = 3;
const errors = (
  await Promise.all(
    Array.from({ length: N }, (_, i) =>
      shard(
        S.filter((_, j) => j % N === i),
        i,
      ),
    ),
  )
).flat();
console.log(S.length, 'shots;', errors.length ? errors : 'no console errors');
