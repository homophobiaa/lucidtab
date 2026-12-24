/** Own pictures and video, own keys, own search engine, and every window size. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { setSettings, sleep, URLS } from './edge.mjs';

const SCREENS = [
  [3840, 2160, 1, '4K at 100%'],
  [1536, 730, 1.25, 'a 125% laptop'],
  [1280, 600, 1.5, '150% zoom'],
  [640, 700, 2, 'half a screen'],
  [420, 640, 2, 'a very narrow window'],
];

/** Draws a real PNG and records a real WebM in the page, so no binary fixtures are needed. */
const makeMedia = async () => {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 360;
  const g = c.getContext('2d');
  const b64 = async (blob) => {
    let r = '';
    for (const x of new Uint8Array(await blob.arrayBuffer())) r += String.fromCharCode(x);
    return btoa(r);
  };
  const paint = (hue) => {
    g.fillStyle = `hsl(${hue} 50% 40%)`;
    g.fillRect(0, 0, 640, 360);
  };
  paint(150);
  const image = await b64(await new Promise((ok) => c.toBlob(ok, 'image/png')));
  document.body.append(c);
  let video = new Blob();
  // A busy machine may deliver no frames at first, which gives an empty file.
  for (let n = 0; n < 5 && video.size < 1500; n++) {
    const stream = c.captureStream(0);
    const rec = new MediaRecorder(stream, { mimeType: 'video/webm' });
    const parts = [];
    rec.ondataavailable = (e) => parts.push(e.data);
    rec.start();
    for (let i = 0; i < 15; i++) {
      paint(i * 12);
      stream.getVideoTracks()[0].requestFrame();
      await new Promise((ok) => setTimeout(ok, 50));
    }
    await new Promise((ok) => {
      rec.onstop = ok;
      rec.stop();
    });
    video = new Blob(parts);
  }
  c.remove();
  return { image, video: await b64(video) };
};

export async function custom(t, { start, until, names, doc, combo, clickText }) {
  const { s, p } = await start();
  // Build machines often ask for reduced motion, which holds videos still on purpose.
  const motion = (value) => p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value }]);
  await motion('no-preference');
  const box = resolve('.tmp/media');
  mkdirSync(box, { recursive: true });
  const made = await p.evaluate(makeMedia);
  writeFileSync(join(box, 'a.png'), Buffer.from(made.image, 'base64'));
  writeFileSync(join(box, 'a.webm'), Buffer.from(made.video, 'base64'));
  writeFileSync(join(box, 'broken.png'), 'not a picture');

  const reload = async () => {
    await p.reload();
    await until(() => p.$('.tile'));
  };
  const openSettings = async () => {
    await p.click('.toolbar nav button:last-child');
    await until(() => p.$('.settings'));
    await sleep(400);
  };
  const pick = async (kind, file) => {
    await clickText(p, '.settings button, .settings label', kind);
    const input = await until(() => p.$(`.settings input[type=file][accept*="${kind.toLowerCase()}"]`));
    await input.uploadFile(join(box, file));
  };
  const shown = () =>
    p.evaluate(() =>
      [...document.querySelectorAll('img, video, [style*="blob:"]')].some((e) =>
        /blob:/.test(`${e.currentSrc ?? ''}${e.getAttribute('style') ?? ''}`),
      ),
    );

  await setSettings(p, { preset: 'atmosphere' });
  await reload();
  await openSettings();
  await pick('Image', 'a.png');
  t.ok('uses your own image', await until(shown));
  await reload();
  t.ok('keeps it after a reload', await until(shown));
  await openSettings();
  await pick('Image', 'broken.png');
  const says = (re) => p.evaluate((r) => new RegExp(r, 'i').test(document.body.textContent), re);
  t.ok('explains an unreadable image', await until(() => says('could not|cannot be|not be')));
  await pick('Video', 'a.webm');
  const player = () =>
    p.evaluate(() => {
      const e = [...document.querySelectorAll('video')].find((x) => x.videoWidth);
      return e && { muted: e.muted, loop: e.loop, playing: !e.paused };
    });
  await until(async () => (await player())?.playing);
  t.eq('plays your own video, muted', await until(player), { muted: true, loop: true, playing: true });
  await motion('reduce');
  await reload();
  t.eq('holds it still with reduced motion', await until(player), {
    muted: true,
    loop: true,
    playing: false,
  });
  await motion('no-preference');
  await reload();
  await openSettings();

  await clickText(p, '.settings nav button', 'Keyboard');
  await sleep(400);
  const press = async (mod, key) => {
    await (await p.$('.settings button.key')).click();
    await combo(p, mod, key);
    await sleep(80);
  };
  await press('Control', 't');
  t.ok('refuses a key the browser owns', await until(() => says('belongs to the browser')));
  await p.keyboard.press('Escape');
  await sleep(100);
  if (!(await p.$('.settings'))) {
    await openSettings();
    await clickText(p, '.settings nav button', 'Keyboard');
    await sleep(300);
  }
  await press('Alt', 'p');
  t.ok('takes another', await until(async () => (await doc(p))['s.keyPalette']?.v === 'Alt+P'));
  await reload();
  await combo(p, 'Alt', 'p');
  t.ok('and uses it', await until(() => p.$('.palette')));

  await setSettings(p, { seEngine: 'custom', seCustomUrl: 'https://find.example.com/?s=%s' });
  await reload();
  const probe = await s.page(URLS.popup);
  await p.bringToFront();
  await p.click('.search input');
  await p.keyboard.type('a & b');
  await combo(p, 'Alt', 'Enter');
  const urls = () =>
    probe.evaluate(async () => (await chrome.tabs.query({})).map((x) => x.pendingUrl || x.url));
  t.ok(
    'custom engine, safely encoded',
    await until(async () =>
      (await urls()).some((u) => /find\.example\.com\/\?s=a(%20|\+)%26(%20|\+)b$/.test(u)),
    ),
    await urls(),
  );
  await p.bringToFront();

  for (const preset of ['lucid', 'editorial', 'atmosphere'])
    for (const [width, height, deviceScaleFactor, name] of SCREENS) {
      await p.setViewport({ width, height, deviceScaleFactor });
      await setSettings(p, { preset, motion: 'off' });
      await p.reload();
      await until(async () => (await names(p)).length === 24);
      await sleep(150);
      const r = await p.evaluate(() => {
        const last = [...document.querySelectorAll('.tile > a')].at(-1);
        last.scrollIntoView({ block: 'center' });
        const b = last.getBoundingClientRect();
        const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
        return { over: document.documentElement.scrollWidth - innerWidth, hit: !!hit?.closest('.tile') };
      });
      t.ok(`${preset} fits ${name}`, r.over <= 0 && r.hit, JSON.stringify(r));
    }
  // With settings open beside the page, a small window must not cut the search field off.
  for (const preset of ['lucid', 'atmosphere']) {
    await p.setViewport({ width: 980, height: 700, deviceScaleFactor: 1 });
    await setSettings(p, { preset, motion: 'off' });
    await reload();
    await openSettings();
    await sleep(500);
    const [left, right, sheet] = await p.evaluate(() => {
      const b = document.querySelector('.search-field').getBoundingClientRect();
      return [b.left, b.right, document.querySelector('.settings').getBoundingClientRect().left];
    });
    t.ok(
      `${preset}: search stays whole beside settings`,
      left >= 0 && right <= sheet,
      `${left} to ${right} of ${sheet}`,
    );
  }
  t.eq('no console errors', s.errors, []);
  await s.close();
}
