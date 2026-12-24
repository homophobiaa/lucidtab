/** Looks at the living backgrounds: at rest, stirred, and how fast they draw. node e2e/live.mjs [name] [--thumbs] */
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';
import { launch, setSettings, sleep } from './edge.mjs';

const thumbs = process.argv.includes('--thumbs');
const only = process.argv[2]?.startsWith('--') ? undefined : process.argv[2];
const COLOR = {
  smoke: 'sunset',
  jelly: 'orchid',
  lava: 'sunset',
  silk: 'ocean',
  aurora: 'forest',
  ink: 'ocean',
  rain: 'sunset',
};
mkdirSync('.tmp/live', { recursive: true });
const s = await launch({ size: [1600, 900], args: ['--enable-gpu'] });
const p = await s.page();
await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
for (const name of Object.keys(COLOR).filter((n) => !only || only.split(',').includes(n))) {
  await setSettings(p, { preset: 'atmosphere', bgKind: 'live', bgLive: name, bgLiveColor: COLOR[name] });
  await p.reload();
  await p.waitForSelector('.backdrop canvas');
  await sleep(1500);
  if (thumbs) await p.addStyleTag({ content: '.stage, .scrim { visibility: hidden }' });
  await p.screenshot({ path: `.tmp/live/${name}-rest.png` });
  const fps = p.evaluate(
    () =>
      new Promise((ok) => {
        let n = 0;
        const t = performance.now();
        const f = () => {
          if (performance.now() - t > 1500) return ok(Math.round(n / 1.5));
          n++;
          requestAnimationFrame(f);
        };
        f();
      }),
  );
  for (let i = 0; i <= 110; i++) {
    const a = i / 13;
    await p.mouse.move(800 + Math.cos(a) * (240 + i * 3), 470 + Math.sin(a * 1.6) * 300);
    await sleep(8);
  }
  await p.screenshot({ path: `.tmp/live/${name}-stirred.png` });
  if (thumbs)
    await sharp(`.tmp/live/${name}-stirred.png`)
      .resize(420, 236)
      .webp({ quality: 78 })
      .toFile(`public/art/live-${name}.webp`);
  const c = await p.$eval('.backdrop canvas', (c) => {
    const gl = c.getContext('webgl2');
    const d = gl.getExtension('WEBGL_debug_renderer_info');
    return `${c.width}x${c.height} ${d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : ''}`;
  });
  console.log(name, await fps, 'fps', c);
}
console.log(s.errors.length ? s.errors : 'no console errors');
await s.close();
