import { IS_OPERA, isStartPage } from './core/which';

/**
 * The worker sleeps almost always. It exists to reload the extension after an update, at a moment
 * when that disturbs nobody, to restore LucidTab tabs when the user asked for it, and to notice a new installation.
 */
const isOurs = (url = '') =>
  url.startsWith(chrome.runtime.getURL('')) || /^(edge|chrome|brave|vivaldi):\/\/newtab/.test(url);
const OURS = IS_OPERA ? chrome.runtime.getURL('newtab.html') : 'chrome://newtab/';
const pages = () =>
  chrome.runtime.getContexts({ contextTypes: ['TAB', 'POPUP'] as chrome.runtime.ContextType[] });

async function differs(): Promise<boolean> {
  try {
    const m = await (await fetch(`/manifest.json?${Date.now()}`, { cache: 'no-store' })).json();
    return m.version !== chrome.runtime.getManifest().version;
  } catch {
    return false;
  }
}

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (sender.id !== chrome.runtime.id) return;
  if (m?.type === 'maybe-reload') {
    // Give a page that is only being refreshed time to come back.
    setTimeout(async () => {
      if ((await pages()).length === 0 && (await differs())) chrome.runtime.reload();
    }, 1500);
  } else if (m?.type === 'reload-now') {
    (async () => {
      if (!(await differs())) return reply(false);
      const ids = (await chrome.tabs.query({})).filter((t) => isOurs(t.url)).map((t) => t.id);
      await chrome.storage.local.set({ restore: { at: Date.now(), ids } });
      chrome.runtime.reload();
    })();
    return true;
  }
  return;
});

if (IS_OPERA) {
  const take = (t: chrome.tabs.Tab) => {
    if (t.id !== undefined && isStartPage(t.pendingUrl || t.url))
      void chrome.tabs.update(t.id, { url: OURS }).catch(() => {});
  };
  chrome.tabs.onCreated.addListener(take);
  // The tab Opera opens with exists before the worker does.
  chrome.runtime.onStartup.addListener(async () => {
    for (const t of await chrome.tabs.query({ active: true })) take(t);
  });
}

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason === 'install' && !(await chrome.storage.local.get('welcome')).welcome)
    await chrome.storage.local.set({ welcome: 'new' });
  const { restore } = (await chrome.storage.local.get('restore')) as {
    restore?: { at: number; ids: number[] };
  };
  if (!restore) return;
  await chrome.storage.local.remove('restore');
  if (Date.now() - restore.at > 60_000) return;
  let restored = 0;
  for (const id of restore.ids) {
    try {
      await chrome.tabs.update(id, { url: OURS });
      restored++;
    } catch {
      // The browser closed that tab together with the old version.
    }
  }
  if (!restored) await chrome.tabs.create(IS_OPERA ? { url: OURS } : {});
});
