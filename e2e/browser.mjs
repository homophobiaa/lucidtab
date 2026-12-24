/** The page must speak the language of the browser it is in, and never name another. */
import { browserName, setSettings, sleep, URLS } from './edge.mjs';

const ALL = ['Edge', 'Chrome', 'Brave', 'Vivaldi', 'Opera'];

export async function browser(t, { start, until, doc, combo, clickText }) {
  const { s, p } = await start();
  t.note(
    'introduces itself as',
    await p.evaluate(async () => {
      const own = Object.keys((await chrome.tabs.query({}))[0] ?? {}).filter((k) =>
        /viv|opera|brave/i.test(k),
      );
      const brands = navigator.userAgentData?.brands.map((b) => b.brand).join(' + ');
      return `${brands}; tab data: ${own.join(' ') || 'usual'}; ${document.visibilityState}, focus ${document.hasFocus()}`;
    }),
  );
  const others = ALL.filter((n) => !browserName.startsWith(n));
  const foreign = (page) =>
    page.evaluate((names) => {
      const texts = [document.body.textContent];
      for (const e of document.querySelectorAll('[aria-label], [title], [placeholder], [data-tip]'))
        for (const a of ['aria-label', 'title', 'placeholder', 'data-tip'])
          texts.push(e.getAttribute(a) ?? '');
      return names.filter((n) => new RegExp(`\\b${n}\\b`).test(texts.join('\n')));
    }, others);
  const word = browserName === 'Edge' ? /favorites/i : /bookmarks/i;
  const wrong = browserName === 'Edge' ? /bookmarks/i : /favorites/i;

  await setSettings(p, {
    tools: ['favorites', 'history', 'downloads', 'extensions', 'appearance', 'settings'],
  });
  await p.reload();
  await until(() => p.$('.tile'));
  await sleep(400);
  const labels = await p.$$eval('.toolbar nav button', (e) => e.map((x) => x.getAttribute('aria-label')));
  t.ok(
    `the button says ${browserName} settings`,
    labels.includes(`${browserName} settings`),
    labels.join(', '),
  );
  t.eq('no other browser is named on the page', await foreign(p), []);

  await p.click('.toolbar nav button:last-child');
  await until(() => p.$('.settings'));
  await sleep(400);
  const found = [];
  let text = '';
  for (const n of await p.$$eval('.settings-nav button', (e) => e.map((x) => x.textContent.trim()))) {
    if (/LucidTab/.test(n)) continue;
    await clickText(p, '.settings-nav button', n);
    await sleep(250);
    await p.$$eval('.settings details', (e) =>
      e.forEach((d) => {
        d.open = true;
      }),
    );
    text += await p.$eval('.settings', (e) => e.textContent);
    found.push(...(await foreign(p)));
  }
  t.eq('nor anywhere in Settings', found, []);
  t.ok('saved pages have their usual name', word.test(text) && !wrong.test(text));
  await p.keyboard.press('Escape');
  await sleep(400);

  await combo(p, 'Control', 'k');
  await until(() => p.$('.palette'));
  await p.keyboard.type('settings');
  t.ok(
    'the palette offers them too',
    await until(() => p.$eval('.palette', (e, n) => e.textContent.includes(`${n} settings`), browserName)),
  );
  t.eq('and names no other browser', await foreign(p), []);

  const tool = async (i) => {
    const q = await s.page();
    await until(() => q.$('.toolbar nav button'));
    await sleep(300);
    await q.evaluate((n) => document.querySelectorAll('.toolbar nav button')[n].click(), i);
    await sleep(1500);
    const r = [q.url(), await q.title().catch(() => '')];
    await q.close().catch(() => {});
    return r;
  };
  for (const [i, name] of labels.slice(0, 6).entries()) {
    const [url, title] = await tool(i);
    t.ok(
      `${name} opens`,
      /^(edge|chrome|brave|vivaldi|opera):\/\//.test(url) && !/newtab|error/.test(url),
      `${url} ${title}`,
    );
  }

  const before = (await s.browser.pages()).length;
  await p.evaluate(() => chrome.tabs.create({}));
  const fresh = await until(async () => {
    const all = await s.browser.pages();
    if (all.length <= before) return;
    for (const x of all.slice(before)) if (await x.$('.search').catch(() => null)) return x;
  });
  t.ok('a new tab is LucidTab', fresh, (await s.browser.pages()).map((x) => x.url()).join(' '));
  if (browserName.startsWith('Opera')) {
    await p.bringToFront();
    await p.evaluate(() => chrome.tabs.create({ url: 'chrome://startpage/#' }));
    await sleep(1200);
    t.ok(
      'Speed Dial still opens when asked for',
      (await s.browser.pages()).some((x) => /startpage/.test(x.url()) && !x.url().startsWith(URLS.page)),
    );
  }
  // "Use my location": a real answer through the browser, then a refusal.
  await p.bringToFront();
  await setSettings(p, { weather: true });
  await p.setGeolocation({ latitude: 51.5, longitude: -0.13 });
  const weather = async () => {
    await p.reload();
    await until(() => p.$('.tile'));
    await p.click('.toolbar nav button:last-child');
    await until(() => p.$('.settings'));
    await sleep(400);
    await clickText(p, '.settings-nav button', 'Clock');
    await sleep(300);
  };
  await weather();
  await clickText(p, '.place button', 'Use my location');
  const place = await until(async () => (await doc(p))['s.wxPlace']?.v, 25000);
  t.ok(
    'Use my location finds you',
    place?.name === 'Current location' && place.lat === 51.5 && place.lon === -0.13,
    JSON.stringify(place),
  );
  await setSettings(p, { weather: true });
  await weather();
  await p.evaluate(() => {
    navigator.geolocation.getCurrentPosition = (_, no) => setTimeout(() => no({ code: 1 }), 300);
  });
  await clickText(p, '.place button', 'Use my location');
  t.ok('shows that it is looking', await until(() => p.$('.place button:disabled'), 250));
  t.ok(
    'says when location is blocked',
    await until(() => p.$eval('.settings', (e) => /Location is blocked/.test(e.textContent))),
  );
  t.eq('no console errors', s.errors, []);
  await s.close();
}
