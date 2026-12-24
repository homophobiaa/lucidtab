/**
 * For browsers that wrap pages in a window of their own (Vivaldi): opens tabs through the browser itself and reads what
 * they show. No keyboard or mouse. node e2e/smoke.mjs
 */
import { browserName, ID, launch, sleep } from './edge.mjs';

const results = [];
const ok = (name, pass, detail = '') => {
  results.push(!!pass);
  console.log(`${pass ? '  ok  ' : ' FAIL '} ${name}${detail ? ` (${detail})` : ''}`);
};
const s = await launch({ protocolTimeout: 20_000 });
const targets = () => s.browser.targets().map((t) => `${t.type()} ${t.url()}`);
try {
  const sw = await (
    await s.browser.waitForTarget((t) => t.type() === 'service_worker' && t.url().includes(ID))
  ).worker();
  const open = (url) => sw.evaluate((u) => chrome.tabs.create(u ? { url: u } : {}).then(() => 0), url);
  await sleep(8000);
  await open();
  await sleep(6000);
  const info = await sw.evaluate(async () => {
    const tabs = await chrome.tabs.query({});
    return {
      urls: tabs.map((t) => t.pendingUrl || t.url),
      own: [...new Set(tabs.flatMap((t) => Object.keys(t)))].filter((k) => /viv/i.test(k)),
      brands: navigator.userAgentData?.brands.map((b) => b.brand),
    };
  });
  console.log(JSON.stringify(info), '\n', targets().join('\n '));
  if (process.env.PROBE)
    console.log(
      'PROBE',
      JSON.stringify(
        await sw.evaluate(async () => {
          const t = await chrome.tabs.query({});
          const w = await chrome.windows.getAll({ populate: true });
          const [root] = await chrome.bookmarks.getTree();
          return {
            ua: navigator.userAgent,
            high: await navigator.userAgentData.getHighEntropyValues(['fullVersionList', 'uaFullVersion']),
            tab: t.at(-1),
            window: { ...w[0], tabs: w[0].tabs.length },
            root: root.children.map((c) => ({ ...c, children: c.children?.length })),
            chrome: Object.keys(chrome),
            settings: await chrome.runtime.getPlatformInfo(),
          };
        }),
      ),
    );
  const find = async (re) => {
    for (const t of s.browser.targets())
      if (re.test(t.url()) && !['service_worker', 'browser'].includes(t.type())) {
        const p = await t.asPage().catch(() => null);
        if (p) return p;
      }
  };
  const ours = await find(new RegExp(`${ID}/newtab|(chrome|vivaldi)://newtab`));
  ok('a new tab is LucidTab', ours && (await ours.evaluate(() => !!document.querySelector('.stage'))));
  const page = await ours.evaluate(() => ({
    labels: [...document.querySelectorAll('.toolbar nav button')].map((e) => e.getAttribute('aria-label')),
    visible: document.visibilityState,
    drawn: performance.getEntriesByName('first-contentful-paint').length,
  }));
  console.log(JSON.stringify(page));
  ok('it is drawn', page.visible === 'visible' && page.drawn);
  // The settings page lists every name and word.
  await sw.evaluate(() => chrome.storage.local.get('doc'));
  const text = await ours.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    document.querySelector('.toolbar nav button:last-child').click();
    await wait(1200);
    let all = '';
    for (const b of document.querySelectorAll('.settings-nav button')) {
      b.click();
      await wait(300);
      all += document.querySelector('.settings').textContent;
    }
    return all;
  });
  ok(`Settings speaks of ${browserName} settings`, text.includes(`${browserName} settings`));
  const others = ['Edge', 'Chrome', 'Brave', 'Vivaldi', 'Opera'].filter((n) => !browserName.startsWith(n));
  ok(
    'and names no other browser',
    !others.some((n) => new RegExp(`${n}\\b`).test(text)),
    others.filter((n) => new RegExp(`${n}\\b`).test(text)).join(),
  );
  for (const path of [
    'bookmarks/',
    'history/',
    'downloads/',
    'extensions/',
    'settings/appearance',
    'settings/',
    'settings/privacy',
    'extensions/shortcuts',
    'flags/',
    'version/',
  ]) {
    const before = new Set(targets());
    await open(`chrome://${path}`);
    await sleep(2200);
    const now = await sw.evaluate(async () =>
      (await chrome.tabs.query({ active: true })).map((t) => t.pendingUrl || t.url),
    );
    ok(
      `chrome://${path}`,
      targets().some((t) => !before.has(t)),
      `${now.join(' ')} | ${targets()
        .filter((t) => !before.has(t))
        .join(' ; ')}`,
    );
  }
} catch (e) {
  ok('ran to the end', false, String(e));
  console.log(targets().join('\n '));
}
const bad = results.filter((x) => !x).length;
console.log(`${results.length - bad} passed, ${bad} failed`);
if (!process.env.KEEP_OPEN) await s.close();
process.exit(bad ? 1 : 0);
