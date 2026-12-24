/** Looks of one's own: saved, used, removed, brought back. And the controls of the living backgrounds. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { launch, setSettings, sleep } from './edge.mjs';

export async function looks(t, { until, doc }) {
  const s = await launch({ args: ['--enable-gpu'] });
  const p = await s.page();
  const setting = async (k) => (await doc(p))[`s.${k}`]?.v ?? null;
  const preset = () => p.evaluate(() => document.documentElement.dataset.preset);
  const openLook = async () => {
    await p.keyboard.down('Control');
    await p.keyboard.press(',');
    await p.keyboard.up('Control');
    await until(() => p.$('.settings .saved'));
    await sleep(500);
  };
  const names = () => p.$$eval('.saved-pick > span:last-child', (e) => e.map((x) => x.textContent));
  const save = async (name) => {
    await p.$eval('.saved-add', (e) => e.click());
    await until(() => p.$('.saved-new input'));
    t.ok(
      `the name field is ready for ${name}`,
      await until(() => p.evaluate(() => !!document.activeElement.closest('.saved-new'))),
    );
    await p.keyboard.type(name);
    await p.keyboard.press('Enter');
    await until(async () => (await names()).includes(name));
  };
  await setSettings(p, { preset: 'editorial', palette: 'moss', mode: 'dark', textScale: 1.1 });
  await p.reload();
  await openLook();
  await save('Work');
  t.eq('a look is saved', await names(), ['Work']);
  t.eq('it shows as the one in use', await p.$eval('.saved-pick', (e) => e.ariaPressed), 'true');
  t.ok(
    'text size stays out of it',
    !('textScale' in Object.entries(await doc(p)).find(([k]) => k.startsWith('l.'))[1].v.s),
  );

  await p.$eval('.look[data-look="lucid"]', (e) => e.click());
  await until(async () => (await preset()) === 'lucid');
  t.eq('no longer in use after a change', await p.$eval('.saved-pick', (e) => e.ariaPressed), 'false');
  await sleep(600);
  await save('Evening');
  await p.$$eval('.saved-pick', (e) => e[0].click());
  t.ok('using it brings the look back', await until(async () => (await preset()) === 'editorial'));
  t.eq('with its colour', await setting('palette'), 'moss');
  t.eq('and leaves the text size alone', await setting('textScale'), 1.1);
  await sleep(600);
  await p.$$eval('.saved-pick', (e) => e[1].click());
  t.ok(
    'what a look does not name goes back to normal',
    await until(async () => (await setting('palette')) === 'moss' && (await preset()) === 'lucid'),
  );

  await p.$$eval('.saved-look .icon-button', (e) => e[1].click());
  t.ok('a look can be removed', await until(async () => (await names()).join() === 'Work'));
  await until(() => p.$('.toast button'));
  await p.$eval('.toast button', (e) => e.click());
  t.ok('and brought back', await until(async () => (await names()).join() === 'Work,Evening'));

  await p.reload();
  await until(() => p.$('.tile'));
  await p.keyboard.down('Control');
  await p.keyboard.press('k');
  await p.keyboard.up('Control');
  await until(() => p.$('.palette input'));
  await sleep(400);
  await p.keyboard.type('work');
  await sleep(400);
  t.ok(
    'the palette offers it',
    (await p.$eval('.palette', (e) => e.textContent)).includes('Use your look “Work”'),
  );
  await p.keyboard.press('Escape');

  // Unplugged: a lighter picture, unless told otherwise.
  const width = async (charging, saveBattery) => {
    const q = await s.browser.newPage();
    await q.evaluateOnNewDocument((charging) => {
      navigator.getBattery = async () => ({ charging });
    }, charging);
    await q.goto(p.url());
    await setSettings(q, { preset: 'atmosphere', bgKind: 'live', bgLive: 'silk', saveBattery });
    await q.reload();
    await until(() => q.$('.backdrop canvas'));
    await sleep(900);
    const w = await q.$eval('.backdrop canvas', (c) => c.width);
    await q.close();
    return w;
  };
  const gpu = await p.evaluate(() => {
    const gl = new OffscreenCanvas(8, 8).getContext('webgl2');
    const i = gl?.getExtension('WEBGL_debug_renderer_info');
    return (
      !!gl?.getExtension('EXT_color_buffer_float') &&
      !/swiftshader|basic render|llvmpipe|software/i.test(i ? gl.getParameter(i.UNMASKED_RENDERER_WEBGL) : '')
    );
  });
  if (gpu) {
    const [plugged, saving, told] = [
      await width(true, true),
      await width(false, true),
      await width(false, false),
    ];
    t.eq('on battery the picture is lighter', saving, Math.round(plugged * 0.75));
    t.eq('unless saving is off', told, plugged);
  }
  await setSettings(p, { preset: 'atmosphere', bgKind: 'live' });
  await p.reload();
  await openLook();
  await p.evaluate(readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8'));
  for (const value of ['light', 'dark']) {
    await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value }]);
    await sleep(900);
    const bad = await p.evaluate(async () =>
      (await axe.run('.settings', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'] })).violations.map(
        (v) => `${v.id} ${v.nodes.map((n) => n.target)}`,
      ),
    );
    t.eq(`${value}: no accessibility barriers`, bad, []);
  }
  t.eq('no console errors', s.errors, []);
  await s.close();
}
