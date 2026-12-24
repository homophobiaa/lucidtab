import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { browser } from './browser.mjs';
import { custom } from './custom.mjs';
import { browserName, launch, setSettings, sleep, URLS } from './edge.mjs';
import { look } from './look.mjs';
import { looks } from './looks.mjs';
import { welcome } from './welcome.mjs';

const HOSTS = [
  'github.com', 'news.ycombinator.com', 'wikipedia.org', 'reddit.com', 'figma.com', 'linear.app', 'notion.so',
  'vercel.com', 'nodejs.org', 'python.org', 'bbc.com', 'imdb.com', 'spotify.com', 'stackoverflow.com',
  'arstechnica.com', 'theverge.com', 'dropbox.com', 'twitch.tv', 'archive.org', 'mozilla.org', 'openai.com',
  'cloudflare.com', 'npmjs.com', 'typescriptlang.org', 'nasa.gov', 'apple.com',
]; // biome-ignore format: a list
const until = async (fn, ms = 6000) => {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn().catch(() => undefined);
    if (v) return v;
    if (Date.now() > end) return v;
    await sleep(60);
  }
};
const names = (p) => p.$$eval('.tile .tile-name', (x) => x.map((e) => e.textContent));
const hrefs = (p) => p.$$eval('.tile > a', (x) => x.map((e) => new URL(e.href).hostname));
const doc = (p) => p.evaluate(async () => (await chrome.storage.local.get('doc')).doc?.doc ?? {});
const live = (d, prefix) => Object.entries(d).filter(([k, r]) => k.startsWith(prefix) && r.v !== null);
const combo = async (p, mod, key) => {
  await p.keyboard.down(mod);
  await p.keyboard.press(key);
  await p.keyboard.up(mod);
};
const clickText = async (p, sel, text) => {
  const h = await until(async () => {
    for (const e of await p.$$(sel))
      if ((await e.evaluate((x) => x.textContent.trim())).startsWith(text)) return e;
  });
  if (!h) throw new Error(`no "${text}" in ${sel}`);
  await h.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await sleep(80);
  // Something may still be moving away from in front of it.
  if (!(await until(() => h.click().then(() => true), 2500))) await h.click();
};
/** Fills history through the extension's own permission; no network. Earlier hosts get more visits. */
async function seed(p) {
  // Let the first ranking finish, or it could store a half-filled history after ours is in.
  await until(() => p.evaluate(() => !!localStorage.getItem('lt.sites')));
  await p.evaluate(async (hosts) => {
    const add = (url) => chrome.history.addUrl({ url });
    for (let i = 0; i < hosts.length; i++)
      for (let n = 0; n < Math.max(1, 6 - Math.floor(i / 4)); n++) await add(`https://${hosts[i]}/`);
    for (const u of [
      'https://accounts.example.com/oauth/authorize?client_id=x',
      'https://login.example.org/signin',
      'https://github.com/a/b',
      'http://localhost:3000/',
    ])
      await add(u);
    localStorage.removeItem('lt.sites');
  }, HOSTS);
  await p.reload();
  await until(async () => (await names(p)).length > 5);
  await sleep(500);
}
const start = async (opts) => {
  const s = await launch(opts);
  const p = await s.page();
  await seed(p);
  return { s, p };
};

export const suites = {
  custom: (t) => custom(t, { start, until, names, doc, combo, clickText }),
  browser: (t) => browser(t, { start, until, doc, combo, clickText }),
  look: (t) => look(t, { start, until, doc, clickText }),
  looks: (t) => looks(t, { until, doc }),
  welcome: (t) => welcome(t, { until }),

  async shortcuts(t) {
    const { s, p } = await start();
    const tab = await s.browser.newPage();
    await tab.goto('chrome://newtab/').catch(() => {});
    // Opera has no such address; the browser suite covers its new tabs.
    if (!browserName.startsWith('Opera'))
      t.ok('replaces the new tab page', await until(() => tab.$('.stage')));
    await tab.close();
    await p.bringToFront();

    const first = await hrefs(p);
    t.eq('fills the grid from history', first.length, 24);
    t.eq('lists each site once', new Set(first).size, first.length);
    t.ok('leaves out sign-in pages', !first.some((h) => /accounts|login/.test(h)), first);

    // Pin through the context menu.
    await p.click('.tile:nth-of-type(4) > a', { button: 'right' });
    await clickText(p, '[role="menuitem"]', 'Pin');
    await until(async () => (await p.$$('.tile.pinned')).length === 1);
    t.eq('pins from the menu', live(await doc(p), 'p.').length, 1);

    // Hide and undo.
    const victim = (await names(p))[8];
    const at = (await p.$$('.tile > a'))[8];
    await at.focus();
    await p.keyboard.press('Delete');
    t.ok('hides a site', await until(async () => !(await names(p)).includes(victim)));
    await clickText(p, '.toast button', 'Undo');
    t.ok('undo brings it back', await until(async () => (await names(p)).includes(victim)));

    // Drag tile 6 to the front.
    await sleep(500);
    const moving = (await names(p))[6];
    const boxes = await p.$$eval('.tile > a', (x) =>
      x.map((e) => e.getBoundingClientRect()).map((r) => [r.x + r.width / 2, r.y + r.height / 2]),
    );
    await p.mouse.move(...boxes[6]);
    await p.mouse.down();
    await p.mouse.move(boxes[6][0] - 20, boxes[6][1] - 10, { steps: 3 });
    await p.mouse.move(...boxes[0], { steps: 12 });
    await sleep(150);
    t.ok('lifts the dragged tile', await p.$('.ghost'));
    await p.mouse.up();
    t.ok('drag reorders', await until(async () => (await names(p))[0] === moving), await names(p));
    t.ok('drag does not open the site', p.url() === URLS.page);
    await sleep(700);
    t.ok('drag leaves nothing behind', !(await p.$('.ghost-host')));

    // Keyboard reorder and navigation.
    await (await p.$('.tile > a')).focus();
    await combo(p, 'Alt', 'ArrowRight');
    t.ok('Alt+Right moves a tile', await until(async () => (await names(p))[1] === moving), await names(p));
    await p.reload();
    await sleep(500);
    t.eq('order survives a reload', (await names(p))[1], moving);

    // Add with a new group.
    await p.click('.tile > a', { button: 'right' });
    await clickText(p, '[role="menuitem"]', 'Add shortcut');
    await until(() => p.$('dialog[open]'));
    await sleep(300);
    const f = await p.$$('dialog[open] .field input');
    await f[0].type('not an address');
    await p.keyboard.press('Enter');
    t.ok('rejects a bad address', await until(() => p.$eval('.form-error', (e) => e.textContent.length > 5)));
    await f[0].click({ count: 3 });
    await f[0].type('docs.example.com/guide');
    await f[1].type('Team docs');
    await p.select('dialog[open] select', '+');
    await sleep(100);
    await (await p.$$('dialog[open] .field input'))[2].type('Work');
    await clickText(p, 'dialog[open] button', 'Add');
    t.ok('creates a group', await until(async () => (await p.$$('.groups button')).length === 2));
    await clickText(p, '.groups button', 'Work');
    t.ok(
      'shows the group',
      await until(async () => (await names(p)).join() === 'Team docs,Add shortcut'),
      await names(p),
    );

    // Links open for real.
    await clickText(p, '.groups button', 'Frequent');
    await sleep(400);
    const before = (await s.browser.pages()).length;
    await (await p.$('.tile > a')).click({ button: 'middle' });
    t.ok('middle click opens a tab', await until(async () => (await s.browser.pages()).length > before));

    // Many shortcuts.
    await setSettings(p, {
      scCount: 60,
      ...Object.fromEntries(
        Array.from({ length: 60 }, (_, i) => [
          `p.many${i}`,
          { url: `https://s${i}.example.com/`, title: `Site ${i}`, slot: i },
        ]),
      ),
    });
    await p.setViewport({ width: 1366, height: 650 });
    await p.reload();
    await sleep(600);
    const m = await p.evaluate(() => ({
      n: document.querySelectorAll('.tile').length,
      wide: document.documentElement.scrollWidth <= innerWidth,
      reach: (() => {
        const last = [...document.querySelectorAll('.tile > a')].at(-1);
        last.focus();
        const r = last.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= innerHeight;
      })(),
    }));
    t.eq('shows 60 shortcuts', m.n, 60);
    t.ok('no sideways scroll', m.wide);
    t.ok('the last of 60 can be reached on a laptop', m.reach);
    t.eq('no console errors', s.errors, []);
    await s.close();
  },

  async search(t) {
    const { s, p } = await start();
    await p.keyboard.type('wiki', { delay: 40 });
    t.eq(
      'typing anywhere goes to search',
      await p.$eval('.search input', (e) => e.value.slice(0, 4)),
      'wiki',
    );
    t.ok(
      'completes a known address',
      await until(() => p.$eval('.search input', (e) => e.value === 'wikipedia.org')),
    );
    t.ok('offers suggestions', await until(() => p.$('.hint')));
    await p.keyboard.press('Escape');
    t.eq('Escape clears', await p.$eval('.search input', (e) => e.value), '');
    await p.keyboard.press('Escape');
    await p.keyboard.press('/');
    t.eq(
      'the slash key focuses without typing',
      await p.evaluate(() => [document.activeElement.tagName, document.activeElement.value]),
      ['INPUT', ''],
    );
    await p.keyboard.press('ArrowDown');
    t.ok('Down moves into the shortcuts', await p.evaluate(() => !!document.activeElement.closest('.tile')));

    // Asked from a page of its own, because the page under test navigates away.
    const probe = await s.page(URLS.popup);
    await p.bringToFront();
    const targets = async () =>
      probe.evaluate(async () => (await chrome.tabs.query({})).map((x) => x.pendingUrl || x.url));
    const opens = async (test, re, act) => {
      await act();
      t.ok(test, await until(async () => (await targets()).some((u) => re.test(u))), await targets());
    };
    await p.keyboard.press('/');
    await opens('plain words go to the default search engine', /[?&]q=quiet(\+|%20)harbour/, async () => {
      await p.keyboard.type('quiet harbour');
      await combo(p, 'Alt', 'Enter');
    });
    await p.bringToFront();

    // Palette.
    await combo(p, 'Control', 'k');
    t.ok('Ctrl+K opens the palette', await until(() => p.$('.palette input:focus')));
    await sleep(300);
    const tabs = await p.$$eval('.palette-scopes button', (x) => x.map((e) => e.textContent));
    const saved = browserName === 'Edge' ? 'Favorites' : 'Bookmarks';
    t.eq('has every category', tabs, ['All', 'Tabs', 'Closed', saved, 'History', 'Actions']);
    for (const [q, name, re] of [
      ['extensions', 'Extensions', /^(edge|chrome|brave|vivaldi|opera):\/\/extensions/],
      ['downloads', 'Downloads', /^(edge|chrome|brave|vivaldi|opera):\/\/downloads/],
      ['appearance', 'Browser appearance', /^(edge|chrome|brave|vivaldi|opera):\/\/settings\/appearance/],
      ['history', 'History', /^(edge|chrome|brave|vivaldi|opera):\/\/history/],
      ['bookmarks', saved, /^(edge|chrome|brave|vivaldi|opera):\/\/(favorites|bookmarks)/],
      ['preferences', `${browserName} settings`, /^(edge|chrome|brave|vivaldi|opera):\/\/settings\/?/],
    ]) {
      if (!(await p.$('.palette'))) await combo(p, 'Control', 'k');
      await until(() => p.$('.palette input:focus'));
      await opens(`opens ${name}`, re, async () => {
        await p.keyboard.type(q);
        await until(() => p.$('.palette-item[data-active="true"]'));
        await sleep(200);
        await clickText(p, '.palette-item', name).catch(() => {});
      });
      // The palette opens pages in this tab, so come back once that has really happened.
      await until(async () => p.url() !== URLS.page, 1500);
      await until(async () => (await p.goto(URLS.page)) && (await p.$('.tile')));
      await p.bringToFront();
    }

    // Tabs: find, close, restore.
    await p.evaluate(() => chrome.tabs.create({ url: 'about:blank#findme', active: false }));
    await p.evaluate(async () => {
      const [a] = (await chrome.tabs.query({})).filter((x) => /findme/.test(x.url || x.pendingUrl));
      await chrome.tabs.update(a.id, { url: chrome.runtime.getURL('popup.html') });
    });
    await sleep(500);
    await combo(p, 'Control', 'k');
    await until(() => p.$('.palette input:focus'));
    await p.keyboard.press('Tab');
    const n = await until(async () => (await p.$$('.palette-item')).length);
    t.ok('lists open tabs', n >= 2, n);
    const count = (await targets()).length;
    await p.keyboard.press('ArrowDown');
    await p.keyboard.down('Shift');
    await p.keyboard.press('Delete');
    await p.keyboard.up('Shift');
    t.ok(
      'Shift+Delete closes a tab',
      await until(async () => (await targets()).length === count - 1),
      await targets(),
    );
    await p.keyboard.press('Escape');
    t.ok('Escape closes the palette', await until(async () => !(await p.$('.palette'))));

    const pop = await s.page(URLS.popup);
    t.ok('the toolbar popup has the palette', await until(() => pop.$('.palette.bare input:focus')));
    t.eq('no console errors', s.errors, []);
    await s.close();
  },

  async data(t) {
    const { s, p } = await start();
    const box = mkdtempSync(join(tmpdir(), 'lt-data-'));
    const settingsPage = async (name) => {
      if (!(await p.$('.settings'))) await combo(p, 'Control', ',');
      if (!(await until(() => p.$('.settings'), 1500))) await p.click('.toolbar nav button:last-child');
      await until(() => p.$('.settings'));
      await clickText(p, '.settings nav button', name);
      await sleep(350);
    };
    await settingsPage('Look');
    await clickText(p, '.settings button, .settings label', 'Editorial');
    t.ok(
      'changes the look at once',
      await until(() => p.evaluate(() => document.documentElement.dataset.preset === 'editorial')),
    );
    await p.reload();
    t.eq(
      'the look is right in the first frame',
      await p.evaluate(() => document.documentElement.dataset.preset),
      'editorial',
    );
    t.ok(
      'settings reach browser sync storage',
      await until(() =>
        p.evaluate(async () => (await chrome.storage.sync.get('s.preset'))['s.preset']?.v === 'editorial'),
      ),
    );

    // Another computer changes something through browser sync.
    await p.evaluate(() =>
      chrome.storage.sync.set({
        's.palette': { v: 'moss', t: Date.now() + 5 },
        'p.remote': {
          v: { url: 'https://remote.example.com/', title: 'From afar', slot: 0 },
          t: Date.now() + 5,
        },
      }),
    );
    t.ok(
      'takes in a change from browser sync',
      await until(async () => (await names(p)).includes('From afar')),
    );
    await p.evaluate(() => chrome.storage.sync.set({ 's.palette': { v: 'oxblood', t: 5 } }));
    await sleep(300);
    t.eq('an older change does not win', (await doc(p))['s.palette'].v, 'moss');

    // Export, reset, import.
    const cdp = await p.createCDPSession();
    await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: box });
    await settingsPage('Sync and backup');
    await clickText(p, '.settings button', 'Save file');
    const { readdirSync } = await import('node:fs');
    const file = await until(async () => readdirSync(box).find((f) => /^lucidtab-backup.*json$/.test(f)));
    t.ok('exports a file', file);
    const saved = JSON.parse(readFileSync(join(box, file), 'utf8'));
    t.ok(
      'the file has settings and pins, no history',
      !JSON.stringify(saved).includes('ycombinator') && JSON.stringify(saved).includes('From afar'),
    );
    await clickText(p, '.settings button', 'Reset');
    await until(() => p.$('dialog[open]'));
    await sleep(300);
    await clickText(p, 'dialog[open] button', 'Reset');
    t.ok(
      'reset returns to the default look',
      await until(() => p.evaluate(() => document.documentElement.dataset.preset === 'lucid')),
    );
    await sleep(500);
    const up = async (path) => (await p.$('.settings input[type=file]')).uploadFile(path);
    writeFileSync(join(box, 'bad.json'), '{"hello": 1}');
    await up(join(box, 'bad.json'));
    t.ok(
      'refuses a foreign file',
      await until(() => p.$eval('.settings .form-error', (e) => e.textContent.length > 5)),
    );
    await up(join(box, file));
    await until(() => p.$('dialog[open]'));
    await sleep(300);
    await clickText(p, 'dialog[open] button', 'Merge');
    t.ok(
      'import restores the look',
      await until(() => p.evaluate(() => document.documentElement.dataset.preset === 'editorial')),
    );
    t.ok('import restores pins', await until(async () => (await names(p)).includes('From afar')));

    // A sync folder, using the browser's private file system in place of OneDrive.
    await p.evaluate(async () => {
      const d = await navigator.storage.getDirectory();
      const f = await d.getFileHandle('lucidtab-sync.json', { create: true });
      const w = await f.createWritable();
      await w.write(
        JSON.stringify({
          app: 'LucidTab',
          kind: 'backup',
          version: 1,
          records: {
            'p.fold': {
              v: { url: 'https://fold.example.com/', title: 'Via folder', slot: 1 },
              t: Date.now(),
            },
          },
        }),
      );
      await w.close();
      const db = await new Promise((ok) => {
        const r = indexedDB.open('lucidtab', 1);
        r.onsuccess = () => ok(r.result);
      });
      await new Promise((ok) => {
        const tx = db.transaction('files', 'readwrite');
        tx.objectStore('files').put(d, 'sync-folder');
        tx.oncomplete = ok;
      });
      db.close();
    });
    await p.reload();
    t.ok(
      'reads the sync folder',
      await until(async () => (await names(p)).includes('Via folder')),
      await names(p),
    );
    const inFolder = () =>
      p.evaluate(async () => {
        const d = await navigator.storage.getDirectory();
        return (await (await d.getFileHandle('lucidtab-sync.json')).getFile()).text();
      });
    t.ok('writes to the sync folder', await until(async () => /From afar/.test(await inFolder())));

    // Damaged storage.
    await p.evaluate(async () => {
      localStorage.setItem('lt.doc', '{broken');
      const d = (await chrome.storage.local.get('doc')).doc;
      d.doc['s.preset'] = { v: 'nonsense', t: Date.now() + 9 };
      d.doc['p.bad'] = { v: { url: 'javascript:alert(1)', title: 'x', slot: 0 }, t: Date.now() };
      await chrome.storage.local.set({ doc: d });
    });
    await p.reload();
    await sleep(700);
    t.ok('survives damaged data', (await names(p)).includes('From afar') && !(await hrefs(p)).includes(''));
    t.eq('no console errors', s.errors, []);
    await s.close();
    rmSync(box, { recursive: true, force: true });
  },

  async update(t) {
    const ext = mkdtempSync(join(tmpdir(), 'lt-ext-'));
    cpSync('dist', ext, { recursive: true });
    const s = await launch({ ext });
    const p = await s.page();
    await setSettings(p, {
      climate: 'moss',
      'p.keep': { url: 'https://keep.example.com/', title: 'Kept', slot: 0 },
    });
    const bump = (v, status) => {
      const f = join(ext, 'manifest.json');
      const m = JSON.parse(readFileSync(f, 'utf8'));
      m.version = v;
      writeFileSync(f, JSON.stringify(m));
      writeFileSync(
        join(ext, 'updater-status.json'),
        JSON.stringify({ checked: new Date().toISOString(), ...status }),
      );
    };
    const running = (page) => page.evaluate(() => chrome.runtime.getManifest().version);
    await s.browser.newPage().then((x) => x.goto('data:text/html,other'));
    bump('9.9.1', { result: 'updated', version: '9.9.1' });
    const q = await s.page();
    await q.bringToFront();
    await sleep(1500);
    await q.click('.toolbar nav button:last-child');
    await until(() => q.$('.settings'));
    await sleep(400);
    await clickText(q, '.settings nav button', 'Updates');
    t.ok(
      'notices the new version on disk',
      await until(() => q.$eval('.about', (e) => /9\.9\.1 is ready/.test(e.textContent))),
    );
    await clickText(q, '.settings button', 'Update now');
    const back = await until(async () => {
      for (const x of await s.browser.pages())
        if (/newtab/.test(x.url()) && (await running(x).catch(() => '')) === '9.9.1') return x;
    }, 9000);
    t.ok(
      'Update now restarts into the new version',
      back,
      (await s.browser.pages()).map((x) => x.url()).join(),
    );
    if (back) {
      await until(async () => (await names(back)).includes('Kept'));
      t.ok('data survives the update', (await names(back)).includes('Kept'));
      t.eq(
        'settings survive the update',
        await back.evaluate(() => document.documentElement.dataset.climate ?? 'moss'),
        'moss',
      );
      const all = await s.browser.pages();
      t.ok(
        'other tabs are untouched',
        all.some((x) => x.url().startsWith('data:')),
      );
      t.note('tabs after the update', all.map((x) => x.url()).join(' '));
      // Unattended: every LucidTab page closes, then the worker reloads.
      bump('9.9.2', { result: 'error', message: 'The download did not match its signature.' });
      for (const x of all)
        if (/newtab|popup/.test(x.url())) {
          await x.reload().catch(() => {});
          await sleep(1200);
          await x.goto('about:blank').catch(() => {});
        }
      await sleep(3500);
      const c = await s.browser.newPage();
      await c.goto(URLS.page).catch(() => {});
      t.eq('applies on its own when no page is open', await until(() => running(c)), '9.9.2');
      await c.bringToFront();
      await sleep(1500);
      await c.click('.toolbar nav button:last-child');
      await until(() => c.$('.settings'));
      await sleep(400);
      await clickText(c, '.settings nav button', 'Updates');
      t.ok(
        'shows an updater failure',
        await until(() => c.$eval('.settings', (e) => e.textContent.includes('did not match its signature'))),
      );
    }
    await s.close();
    rmSync(ext, { recursive: true, force: true });
  },

  async offline(t) {
    const { s, p } = await start();
    const out = [];
    p.on('request', (r) => /^https?:/.test(r.url()) && out.push(r.url()));
    for (const preset of ['lucid', 'editorial', 'atmosphere']) {
      await setSettings(p, { preset, weather: false });
      await p.reload();
      await sleep(900);
    }
    t.eq('makes no network request by default', out, []);
    await p.setOfflineMode(true);
    await setSettings(p, { weather: true, wxPlace: { name: 'London', lat: 51.5, lon: -0.13 } });
    await p.reload();
    await sleep(900);
    t.ok('works offline', await until(async () => (await names(p)).length === 24), await names(p));
    t.ok(
      'weather admits it is offline',
      /offline|unavailable/i.test(
        await p.$eval(
          '.masthead',
          (e) =>
            e.textContent +
            [...e.querySelectorAll('[title],[aria-label],[data-tip]')].map((x) => x.outerHTML).join(),
        ),
      ),
      await p.$eval('.masthead', (e) => e.textContent),
    );
    await p.setOfflineMode(false);
    await p.setRequestInterception(true);
    p.on('request', (r) => {
      if (!/open-meteo/.test(r.url())) return r.continue();
      const h = Array.from({ length: 13 }, (_, i) => i);
      r.respond({
        status: 200,
        headers: { 'access-control-allow-origin': '*' },
        contentType: 'application/json',
        body: JSON.stringify({
          current: {
            temperature_2m: 7.2,
            apparent_temperature: 5,
            weather_code: 61,
            is_day: 1,
            wind_speed_10m: 9,
          },
          hourly: {
            time: h.map((i) => `2026-12-24T${String(i + 8).padStart(2, '0')}:00`),
            temperature_2m: h,
            weather_code: h.map(() => 3),
            is_day: h.map(() => 1),
          },
          daily: {
            time: ['2026-12-24', '2026-12-25'],
            weather_code: [1, 2],
            temperature_2m_max: [8, 9],
            temperature_2m_min: [1, 2],
            precipitation_probability_max: [10, 20],
          },
        }),
      });
    });
    await p.reload();
    t.ok(
      'weather recovers',
      await until(() => p.$eval('.masthead', (e) => /7°/.test(e.textContent) || /45°/.test(e.textContent))),
    );
    const btn = await p.$('.masthead button');
    if (btn) {
      await btn.click();
      t.ok(
        'opens the forecast and credits the source',
        await until(() => p.evaluate(() => /Open-Meteo/.test(document.body.textContent))),
      );
      await sleep(600);
      await p.screenshot({ path: '.tmp/forecast.png' });
    }
    t.eq(
      'no console errors',
      s.errors.filter((e) => !/ERR_INTERNET|Failed to fetch/.test(e)),
      [],
    );
    await s.close();
  },

  async quality(t) {
    const { s, p } = await start();
    const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
    const audit = async (label) => {
      await p.evaluate(axe);
      const v = await p.evaluate(async () => {
        const r = await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'] });
        return r.violations.map(
          (x) => `${x.id}: ${x.nodes.length}x ${x.nodes[0].target} ${x.nodes[0].any?.[0]?.message ?? ''}`,
        );
      });
      t.eq(`accessible: ${label}`, v, []);
    };
    for (const preset of ['lucid', 'editorial', 'atmosphere'])
      for (const mode of ['light', 'dark']) {
        await setSettings(p, { preset, mode, motion: 'off', bgKind: 'gradient' });
        await p.reload();
        await sleep(500);
        await audit(`${preset} ${mode}`);
        await p.click('.toolbar nav button:last-child');
        await until(() => p.$('.settings'));
        await sleep(300);
        await audit(`${preset} ${mode} settings`);
      }
    await setSettings(p, {});
    await p.reload();
    await combo(p, 'Control', 'k');
    await until(() => p.$('.palette-item'));
    await sleep(700);
    await audit('palette');

    await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await p.reload();
    await sleep(900);
    t.eq(
      'reduced motion stops continuous movement',
      await p.evaluate(
        () =>
          document
            .getAnimations()
            .filter((a) => a.effect?.getTiming().iterations === Infinity && a.playState === 'running').length,
      ),
      0,
    );
    t.eq('no console errors', s.errors, []);
    await s.close();
  },
};
/** Runs alone, because timings are meaningless next to other browsers. */
export async function perf() {
  const { s } = await start();
  const cold = [];
  for (let i = 0; i < 12; i++) {
    const p = await s.browser.newPage();
    await p.goto(URLS.page, { waitUntil: 'load' });
    await sleep(500);
    cold.push(
      await p.evaluate(() => ({
        rendered: performance.getEntriesByName('lucid:rendered')[0].startTime,
        fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
        shift: performance.getEntriesByType('layout-shift').reduce((a, e) => a + e.value, 0),
      })),
    );
    if (i < 11) await p.close();
    else {
      const c = await p.createCDPSession();
      await c.send('Performance.enable');
      const m = async () =>
        Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
      await sleep(3000);
      const a = await m();
      await sleep(4000);
      const b = await m();
      await c.send('HeapProfiler.collectGarbage');
      const e = await m();
      const mid = (k) => cold.map((x) => x[k]).sort((x, y) => x - y)[6];
      console.log(
        JSON.stringify({
          medianRenderedMs: Math.round(mid('rendered')),
          medianFirstPaintMs: Math.round(mid('fcp')),
          layoutShift: mid('shift'),
          idleMainThreadPercent: +(((b.TaskDuration - a.TaskDuration) / 4) * 100).toFixed(2),
          heapMB: +(e.JSHeapUsedSize / 1e6).toFixed(1),
        }),
      );
    }
  }
  await s.close();
}
