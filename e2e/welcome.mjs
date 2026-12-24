/** The introduction: once, for new installations only, out of the way, and gone for good when closed. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { launch, sleep, URLS } from './edge.mjs';

export async function welcome(t, { until }) {
  const s = await launch({ welcome: true });
  const p = await s.page();
  const flag = () => p.evaluate(async () => (await chrome.storage.local.get('welcome')).welcome);
  const title = () => p.$eval('.welcome h2', (e) => e.textContent.trim());
  t.ok('a new installation gets it', await until(() => p.$('.welcome')));
  // On a slow computer the page can be there before the worker has noticed the installation.
  await p.evaluate(() => chrome.storage.local.remove('welcome'));
  await p.reload();
  await sleep(900);
  t.ok('nothing shows without the mark', !(await p.$('.welcome')));
  await p.evaluate(() => chrome.storage.local.set({ welcome: 'new' }));
  t.ok('a mark that comes late still counts', await until(() => p.$('.welcome')));
  await sleep(700);
  t.ok('it does not take the focus', await p.evaluate(() => !document.activeElement.closest('.welcome')));

  await p.evaluate(readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8'));
  const barriers = () =>
    p.evaluate(async () =>
      (await axe.run('.welcome', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'] })).violations.map((v) => v.id),
    );
  // Both modes, whatever this computer prefers, and only once nothing is fading any more.
  const inBoth = async (step) => {
    for (const value of ['light', 'dark']) {
      await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value }]);
      await sleep(1200);
      t.eq(`step ${step}, ${value}: no accessibility barriers`, await barriers(), []);
    }
  };
  await inBoth(1);
  const looks = [];
  for (const i of [2, 3, 4, 1]) {
    // A real click, which the page accepts even while the last look is still arriving.
    const [x, y] = await p.$eval(`.welcome .look:nth-child(${i})`, (e) => {
      const b = e.getBoundingClientRect();
      return [b.x + b.width / 2, b.y + b.height / 2];
    });
    await p.mouse.click(x, y);
    await sleep(700);
    looks.push(
      await p.evaluate(
        () =>
          `${document.documentElement.dataset.preset}${document.querySelector('.backdrop canvas') ? '+live' : ''}`,
      ),
    );
  }
  t.eq('each look shows at once', looks, ['editorial', 'atmosphere', 'atmosphere+live', 'lucid']);

  const q = await s.page(URLS.page);
  t.ok('another tab carries on with it', await until(() => q.$('.welcome')));
  await p.bringToFront();

  await p.click('.welcome .primary');
  t.eq('the second step', await title(), 'Reach anything from the keyboard');
  await inBoth(2);
  const ticks = () => p.$$eval('.welcome-tick', (e) => e.map((x) => x.dataset.on));
  await p.keyboard.down('Control');
  await p.keyboard.press('k');
  await p.keyboard.up('Control');
  t.ok('the palette opens over it', await until(() => p.$('.palette')));
  await sleep(500);
  await p.keyboard.press('Escape');
  await until(async () => !(await p.$('.palette')));
  t.ok('closing the palette leaves it open', await p.$('.welcome'));
  await p.evaluate(() => document.activeElement.blur());
  await p.keyboard.type('a');
  t.ok(
    'both keys are ticked off',
    await until(async () => (await ticks()).join() === 'true,true'),
    await ticks(),
  );
  t.eq('typing still searches', await p.$eval('.search input', (e) => e.value[0]), 'a');
  await p.$eval('.search input', (e) => e.blur());

  await p.click('.welcome .primary');
  t.eq('the third step', await title(), 'Your sites appear by themselves');
  await inBoth(3);
  await p.click('.welcome .primary');
  t.ok('Done closes it', await until(async () => !(await p.$('.welcome'))));
  t.ok('in the other tab too', await until(async () => !(await q.$('.welcome'))));
  t.eq('and it is remembered', await flag(), 'done');
  await p.reload();
  await until(() => p.$('.tile'));
  await sleep(900);
  t.ok('it does not come back', !(await p.$('.welcome')));

  // Asked for again, from the palette, and sent away with Escape.
  await p.keyboard.down('Control');
  await p.keyboard.press('k');
  await p.keyboard.up('Control');
  await until(() => p.$('.palette input'));
  await sleep(400);
  await p.keyboard.type('introduction');
  await sleep(400);
  await p.keyboard.press('Enter');
  t.ok('the palette brings it back', await until(() => p.$('.welcome')));
  await sleep(500);
  await p.keyboard.press('Escape');
  t.ok('Escape closes it', await until(async () => !(await p.$('.welcome'))));

  // Settings that came by sync mean the person is not new.
  await p.evaluate(() => chrome.storage.local.set({ welcome: 'new' }));
  await p.reload();
  t.ok('nobody with settings gets it', await until(async () => (await flag()) === 'done'));
  t.ok('not even for a moment', !(await p.$('.welcome')));
  t.eq('no console errors', s.errors, []);
  await s.close();
}
