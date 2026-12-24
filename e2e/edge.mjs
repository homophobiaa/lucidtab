/** Drives the installed Edge with a throwaway profile. Never touches the user's own profile. */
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
  headless = true,
} = {}) {
  const temp = !profile;
  const userDataDir = profile ? resolve(profile) : mkdtempSync(join(tmpdir(), 'lucidtab-e2e-'));
  mkdirSync(userDataDir, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: browserPath,
    headless,
    pipe: true,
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
  await browser.installExtension(resolve(ext));
  const errors = [];
  const watch = (page) => {
    page.on('pageerror', (e) => errors.push(String(e?.message ?? e)));
    page.on('console', (m) => {
      if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text());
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
