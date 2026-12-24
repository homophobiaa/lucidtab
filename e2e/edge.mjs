/** Drives the installed Edge, or the browser in BROWSER, with a throwaway profile. Never touches the user's own profile. */
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import puppeteer from 'puppeteer-core';

const CANDIDATES = [
  process.env.BROWSER,
  `${process.env['ProgramFiles(x86)']}\\Microsoft\\Edge\\Application\\msedge.exe`,
  `${process.env.ProgramFiles}\\Microsoft\\Edge\\Application\\msedge.exe`,
  '/usr/bin/microsoft-edge',
  '/usr/bin/google-chrome',
];
export const browserPath = CANDIDATES.find((p) => p && existsSync(p));
const file = (browserPath ?? '').replaceAll('\\', '/').toLowerCase();
export const browserName =
  [
    ['msedge', 'Edge'],
    ['microsoft-edge', 'Edge'],
    ['brave', 'Brave'],
    ['vivaldi', 'Vivaldi'],
    ['opera gx', 'Opera GX'],
    ['opera', 'Opera'],
    ['chrome', 'Chrome'],
  ].find(([k]) => file.includes(k))?.[1] ?? '';
export const ID = 'hjeicciaecnimoapfoomfobagpppiomj';
export const URLS = {
  page: `chrome-extension://${ID}/newtab.html`,
  popup: `chrome-extension://${ID}/popup.html`,
};
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch({
  ext = 'dist',
  profile,
  size = [1920, 1080],
  dpr = 1,
  args = [],
  protocolTimeout = 60_000,
  /** Leaves the introduction for new users in place. */
  welcome = false,
  // Some browsers only work properly in a window of their own.
  headless = !process.env.HEADFUL,
} = {}) {
  const temp = !profile;
  const userDataDir = profile ? resolve(profile) : mkdtempSync(join(tmpdir(), 'lucidtab-e2e-'));
  mkdirSync(userDataDir, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: browserPath,
    headless,
    pipe: true,
    protocolTimeout,
    enableExtensions: true,
    userDataDir,
    defaultViewport: { width: size[0], height: size[1], deviceScaleFactor: dpr },
    args: [
      '--no-first-run',
      '--no-default-browser-check',
      '--hide-scrollbars',
      '--mute-audio',
      '--lang=en-GB',
      ...(process.env.BROWSER_ARGS?.split(' ') ?? []),
      ...args,
    ],
  });
  if (process.env.BROWSER) {
    // As in a real installation. Without Developer mode, browsers switch unpacked extensions off on a reload.
    const x = await browser.newPage();
    await x.goto('chrome://extensions/');
    await x.waitForFunction(() => !!chrome.developerPrivate, { timeout: 5000 });
    await x.evaluate(() => chrome.developerPrivate.updateProfileConfiguration({ inDeveloperMode: true }));
    await x.close();
  }
  await browser.installExtension(resolve(ext));
  if (!welcome) {
    const sw = await browser.waitForTarget((t) => t.type() === 'service_worker' && t.url().includes(ID));
    await (await sw.worker()).evaluate(async () => {
      for (let i = 0; i < 40 && !(await chrome.storage.local.get('welcome')).welcome; i++)
        await new Promise((r) => setTimeout(r, 50));
      await chrome.storage.local.set({ welcome: 'done' });
    });
  }
  const errors = [];
  const watch = (page) => {
    // The browser's own pages have errors of their own.
    const ours = () => /^(chrome-extension:|about:)/.test(page.url());
    page.on('pageerror', (e) => ours() && errors.push(String(e?.message ?? e)));
    page.on('console', (m) => {
      if (ours() && m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text());
    });
    return page;
  };
  return {
    browser,
    errors,
    async page(url = URLS.page) {
      const p = watch(await browser.newPage());
      await p.goto(url, { waitUntil: 'load' });
      return p;
    },
    async close() {
      await browser.close().catch(() => {});
      if (temp) {
        await sleep(300);
        try {
          rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5 });
        } catch {}
      }
    },
  };
}
/** Writes settings the way the app does. */
export const setSettings = (page, s) =>
  page.evaluate(async (s) => {
    const t = Date.now();
    const cur = (await chrome.storage.local.get('doc')).doc?.doc ?? {};
    // Start from defaults: whatever an earlier step set is explicitly cleared.
    for (const k of Object.keys(cur)) cur[k] = { v: null, t };
    for (const [k, v] of Object.entries(s)) cur[k.includes('.') ? k : `s.${k}`] = { v, t };
    await chrome.storage.local.set({ doc: { version: 1, doc: cur } });
    localStorage.setItem('lt.doc', JSON.stringify({ version: 1, doc: cur }));
  }, s);
