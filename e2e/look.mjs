/** Choosing a look: quick clicks, direct photo picking, steady buttons, and the living backgrounds. */
import { setSettings, sleep } from './edge.mjs';

export async function look(t, { start, until, doc, clickText }) {
  const { s, p } = await start();
  const motion = (value) => p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value }]);
  await motion('no-preference');
  const setting = async (k) => (await doc(p))[`s.${k}`]?.v;
  const reload = async () => {
    await p.reload();
    await until(() => p.$('.tile'));
  };
  const openSettings = async () => {
    await p.click('.toolbar nav button:last-child');
    await until(() => p.$('.settings'));
    await sleep(500);
  };
  /** Real mouse clicks at the middle of an element, as fast as a hand can make them. */
  const at = (sel, i = 0) =>
    p.$$eval(
      sel,
      (all, n) => {
        const b = all.at(n).getBoundingClientRect();
        return [b.x + b.width / 2, b.y + b.height / 2];
      },
      i,
    );

  await setSettings(p, { preset: 'lucid' });
  await reload();

  // Hovering a corner button must never make its icon smaller, not even for a moment.
  const [hx, hy] = await at('.toolbar nav button', -1);
  const sizes = p.evaluate(
    () =>
      new Promise((ok) => {
        const icon = [...document.querySelectorAll('.toolbar nav button .icon')].at(-1);
        const seen = [];
        const end = performance.now() + 1500;
        const look = () => {
          seen.push(icon.getBoundingClientRect().width);
          if (performance.now() < end) requestAnimationFrame(look);
          else ok(seen);
        };
        look();
      }),
  );
  await p.mouse.move(hx, hy, { steps: 3 });
  const w = await sizes;
  t.ok(
    'a hovered icon only grows',
    Math.min(...w) >= w[0] - 0.05 && w.at(-1) > w[0],
    `${w[0]} to ${w.at(-1)}`,
  );

  await openSettings();
  const swatches = await p.$$eval('.settings .swatch', (e) => e.map((x) => x.getAttribute('aria-label')));
  const picked = [];
  for (const i of [2, 3, 4, 5]) {
    await p.mouse.click(...(await at('.settings .swatch', i)));
    await sleep(60);
    picked.push(
      await p.$$eval('.settings .swatch', (e) =>
        e.findIndex((x) => x.getAttribute('aria-checked') === 'true'),
      ),
    );
  }
  t.eq('every one of four quick colour clicks counts', picked, [2, 3, 4, 5]);
  t.ok('and the last one is kept', await until(() => setting('climate')), swatches[5]);

  // A click while the whole look is still changing.
  const [cx, cy] = await at('.settings .looks button', 1);
  const [dx, dy] = await at('.settings .looks button', 2);
  await p.mouse.click(cx, cy);
  await sleep(80);
  await p.mouse.click(dx, dy);
  t.ok(
    'a second look can be chosen mid-change',
    await until(async () => (await setting('preset')) === 'atmosphere'),
  );
  await sleep(700);

  const count = await p.$$eval('.settings .pictures button', (e) => e.length);
  t.ok('shows all photos at once', count >= 20, count);
  t.ok(
    'and none is broken',
    await until(() =>
      p.$$eval('.settings .pictures img', (e) =>
        e.every((x) => {
          x.loading = 'eager';
          return x.complete && x.naturalWidth > 0;
        }),
      ),
    ),
  );
  const src = await p.$$eval('.settings .pictures button img', (e) => e[7].getAttribute('src'));
  const id = src.match(/art\/(.+)-t\./)[1];
  await p.mouse.click(...(await at('.settings .pictures button', 7)));
  t.ok('one click shows that photo', await until(() => p.$(`.backdrop img[src*="${id}"]`)), id);
  await reload();
  t.ok('and it stays', await until(() => p.$(`.backdrop img[src*="${id}"]`)));

  await openSettings();
  await clickText(p, '.settings button, .settings label', 'Live');
  /** How much of the picture differs between two moments. */
  const moved = async (wait = 500, act) => {
    const grab = () =>
      p.evaluate(
        () =>
          new Promise((ok) =>
            requestAnimationFrame(() => {
              const c = document.querySelector('.backdrop canvas');
              const o = new OffscreenCanvas(64, 36).getContext('2d');
              createImageBitmap(c).then((b) => {
                o.drawImage(b, 0, 0, 64, 36);
                ok([...o.getImageData(0, 0, 64, 36).data]);
              });
            }),
          ),
      );
    const a = await grab();
    await act?.();
    await sleep(wait);
    const b = await grab();
    return a.filter((v, i) => Math.abs(v - b[i]) > 3).length / a.length;
  };
  const stir = async () => {
    for (let i = 0; i < 30; i++) {
      await p.mouse.move(200 + i * 14, 300 + Math.sin(i / 3) * 160);
      await sleep(10);
    }
  };
  const card = await p.evaluate(() => {
    const gl = new OffscreenCanvas(8, 8).getContext('webgl2');
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    return !/swiftshader|basic render|llvmpipe|software/i.test(
      info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '',
    );
  });
  const gpu = await p.evaluate(
    () => !!new OffscreenCanvas(8, 8).getContext('webgl2')?.getExtension('EXT_color_buffer_float'),
  );
  if (!gpu)
    t.ok(
      'without a graphics card the colours remain',
      await until(() => p.$('.backdrop [style*="gradient"]')),
    );
  else if (!card) {
    await until(() => p.$('.backdrop canvas'));
    await sleep(2500);
    t.eq('on the processor alone it holds still', await moved(400, stir), 0);
  } else {
    for (const [i, name] of ['smoke', 'jelly', 'lava', 'silk', 'aurora', 'ink', 'rain'].entries()) {
      if (i) await p.mouse.click(...(await at('.settings .pictures button', i)));
      await until(() => p.$('.backdrop canvas'));
      await sleep(900);
      // The old one leaves when the crossfade ends, which takes longer on a busy computer.
      const count = () => p.$$eval('.backdrop canvas', (e) => e.length);
      await until(async () => (await count()) === 1);
      t.eq(`${name}: one canvas at a time`, await count(), 1);
      const rest = await moved(300);
      const stirred = await moved(300, stir);
      t.ok(
        `${name} answers the pointer`,
        stirred > 0.02 && (name === 'lava' || stirred > rest),
        `${rest.toFixed(3)} / ${stirred.toFixed(3)}`,
      );
    }
    // Three colours of one's own.
    await p.$$eval('.settings .swatches .swatch', (e) => e.at(-1).scrollIntoView({ block: 'center' }));
    await sleep(200);
    await p.mouse.click(...(await at('.settings .swatches .swatch', -1)));
    await until(() => p.$('.settings .wells'));
    await p.$eval('.settings .wells input', (e) => {
      for (const v of ['#881111', '#558822', '#22cc44']) {
        e.value = v;
        e.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
    t.ok('own colours are kept', await until(async () => (await setting('bgLiveA')) === '#22cc44'));
    t.ok(
      'and drawn',
      await until(() =>
        p.$eval('.backdrop .layer:last-child', (e) => e.style.background.includes('34, 204, 68')),
      ),
    );
    await motion('reduce');
    await reload();
    await until(() => p.$('.backdrop canvas'));
    await sleep(900);
    t.eq('holds still with reduced motion', await moved(400, stir), 0);
    await motion('no-preference');
    await reload();
    await until(() => p.$('.backdrop canvas'));
    const frames = () =>
      p.evaluate(
        () =>
          new Promise((ok) => {
            let n = 0;
            const real = WebGL2RenderingContext.prototype.drawArrays;
            WebGL2RenderingContext.prototype.drawArrays = function (...a) {
              n++;
              return real.apply(this, a);
            };
            setTimeout(() => {
              WebGL2RenderingContext.prototype.drawArrays = real;
              ok(n);
            }, 500);
          }),
      );
    const shown = await frames();
    await p.evaluate(() => Object.defineProperty(document, 'hidden', { value: true, configurable: true }));
    await sleep(100);
    t.ok('draws nothing while hidden', shown > 5 && (await frames()) === 0, `${shown} before`);
    await p.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await sleep(100);
    t.ok('and carries on afterwards', (await frames()) > 5);
  }
  t.eq('no console errors', s.errors, []);
  await s.close();
}
