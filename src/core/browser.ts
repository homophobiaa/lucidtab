/** Thin, failure-tolerant access to browser APIs. Nothing else in the app touches `chrome.*` for data. */
import type { Page } from './rank';
import { BROWSER, IS_OPERA } from './which';

const isEdge = BROWSER.id === 'edge';

export interface BrowserPage {
  id: string;
  name: string;
  path: string;
  words?: string;
}
const settingsPage = {
  id: 'settings',
  name: BROWSER.name ? `${BROWSER.name} settings` : 'Browser settings',
  path: 'settings/',
  words: 'preferences options browser',
};
/** Pages every browser here has under the same address. */
const COMMON: BrowserPage[] = [
  { id: 'extensions', name: 'Extensions', path: 'extensions/', words: 'add-ons plugins' },
  settingsPage,
  { id: 'shortcuts', name: 'Extension shortcuts', path: 'extensions/shortcuts', words: 'keyboard keys' },
  { id: 'flags', name: 'Experiments', path: 'flags/', words: 'flags' },
  { id: 'version', name: 'About this version', path: 'version/', words: 'version build' },
];
const appearance = (words: string): BrowserPage => ({
  id: 'appearance',
  name: 'Browser appearance',
  path: 'settings/appearance',
  words,
});
const privacy: BrowserPage = {
  id: 'privacy',
  name: 'Privacy and security',
  path: 'settings/privacy',
  words: 'clear browsing data tracking',
};
export const PAGES: BrowserPage[] = [
  ...(isEdge
    ? [
        { id: 'favorites', name: 'Favorites', path: 'favorites/', words: 'bookmarks' },
        { id: 'history', name: 'History', path: 'history/all' },
        { id: 'downloads', name: 'Downloads', path: 'downloads/all' },
      ]
    : [
        { id: 'favorites', name: 'Bookmarks', path: 'bookmarks/', words: 'favorites' },
        { id: 'history', name: 'History', path: 'history/' },
        { id: 'downloads', name: 'Downloads', path: 'downloads/' },
      ]),
  appearance(isEdge ? 'theme vertical tabs toolbar' : 'theme toolbar'),
  ...COMMON,
  privacy,
  // The # tells the worker that this one was asked for.
  ...(IS_OPERA ? [{ id: 'start', name: 'Speed Dial', path: 'startpage/#', words: 'start page home' }] : []),
];
const pathOf = (id: string) => PAGES.find((p) => p.id === id)?.path ?? '';
export const pageUrl = (id: string) => (isEdge ? 'edge://' : 'chrome://') + pathOf(id);
/** The address as this browser writes it. */
export const pageAddress = (id: string) => BROWSER.scheme + pathOf(id).replace(/\/?#?$/, '');

const attempt = async <T>(fn: () => Promise<T>, fallback: T): Promise<T> => {
  try {
    return (await fn()) ?? fallback;
  } catch (e) {
    console.debug('LucidTab: browser API unavailable', e);
    return fallback;
  }
};

export type Where = 'here' | 'tab' | 'background' | 'window';
export const whereFrom = (
  e: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; button?: number },
  newTab = false,
): Where =>
  e.shiftKey && !e.ctrlKey && !e.metaKey
    ? 'window'
    : e.button === 1 || e.ctrlKey || e.metaKey
      ? e.shiftKey
        ? 'tab'
        : 'background'
      : newTab
        ? 'tab'
        : 'here';

/** Internal pages refuse ordinary links, so everything goes through the tabs API. */
export async function open(url: string, where: Where = 'here'): Promise<void> {
  if (/^(javascript|data|vbscript):/i.test(url)) return;
  if (typeof chrome === 'undefined' || !chrome.tabs) {
    if (where === 'here') location.href = url;
    else window.open(url, '_blank', 'noopener');
    return;
  }
  if (where === 'window') await chrome.windows.create({ url });
  else if (where === 'here' && document.documentElement.dataset.surface !== 'popup')
    await chrome.tabs.update({ url });
  else if (where === 'here') {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id) await chrome.tabs.update(tab.id, { url });
    window.close();
  } else await chrome.tabs.create({ url, active: where === 'tab' });
}

export async function searchDefault(text: string, where: Where): Promise<void> {
  const disposition = where === 'here' ? 'CURRENT_TAB' : where === 'window' ? 'NEW_WINDOW' : 'NEW_TAB';
  await chrome.search.query({ text, disposition });
}

export const topSites = () => attempt(() => chrome.topSites.get(), []);

const toPage = (h: chrome.history.HistoryItem): Page => ({
  url: h.url ?? '',
  title: h.title ?? '',
  visits: h.visitCount ?? 1,
  typed: h.typedCount ?? 0,
  last: h.lastVisitTime ?? 0,
});
export const historyPages = (days = 90, max = 4000) =>
  attempt(
    async () =>
      (await chrome.history.search({ text: '', startTime: Date.now() - days * 864e5, maxResults: max })).map(
        toPage,
      ),
    [] as Page[],
  );
export const visitTimes = (url: string) =>
  attempt(async () => (await chrome.history.getVisits({ url })).map((v) => v.visitTime ?? 0), [] as number[]);
export const searchHistory = (text: string, max = 30) =>
  attempt(
    async () => (await chrome.history.search({ text, startTime: 0, maxResults: max })).map(toPage),
    [] as Page[],
  );
export const forget = (url: string) => attempt(() => chrome.history.deleteUrl({ url }), undefined);

export interface Bookmark {
  id: string;
  title: string;
  url: string;
  path: string;
}
export const bookmarks = () =>
  attempt(async () => {
    const out: Bookmark[] = [];
    const walk = (n: chrome.bookmarks.BookmarkTreeNode, path: string) => {
      if (n.url && /^(https?|file|edge|chrome|brave|opera|vivaldi):/.test(n.url))
        out.push({ id: n.id, title: n.title || n.url, url: n.url, path });
      for (const c of n.children ?? [])
        walk(c, n.title && n.parentId !== '0' ? (path ? `${path} / ${n.title}` : n.title) : path);
    };
    for (const n of await chrome.bookmarks.getTree()) walk(n, '');
    return out;
  }, [] as Bookmark[]);

export const openTabs = () => attempt(() => chrome.tabs.query({}), [] as chrome.tabs.Tab[]);
export async function focusTab(t: { id?: number; windowId: number }): Promise<void> {
  if (t.id === undefined) return;
  await chrome.tabs.update(t.id, { active: true });
  await chrome.windows.update(t.windowId, { focused: true });
}
export const recentlyClosed = () => attempt(() => chrome.sessions.getRecentlyClosed({ maxResults: 25 }), []);
export const restore = (id?: string) => attempt(() => chrome.sessions.restore(id), undefined);

export const faviconUrl = (url: string, size = 64) =>
  typeof chrome !== 'undefined' && chrome.runtime?.id
    ? `/_favicon/?pageUrl=${encodeURIComponent(url)}&size=${size}`
    : '';
