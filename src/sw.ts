/**
 * The worker sleeps almost always. It exists to reload the extension after an update, at a moment
 * when that disturbs nobody, and to restore LucidTab tabs when the user asked for it.
 */
const isOurs = (url = '') =>
  url.startsWith(chrome.runtime.getURL('')) || /^(edge|chrome):\/\/newtab/.test(url);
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

chrome.runtime.onInstalled.addListener(async () => {
  const { restore } = (await chrome.storage.local.get('restore')) as {
    restore?: { at: number; ids: number[] };
  };
  if (!restore) return;
  await chrome.storage.local.remove('restore');
  if (Date.now() - restore.at > 60_000) return;
  let restored = 0;
  for (const id of restore.ids) {
    try {
      await chrome.tabs.update(id, { url: chrome.runtime.getURL('newtab.html') });
      restored++;
    } catch {
      // The browser closed that tab together with the old version.
    }
  }
  if (!restored) await chrome.tabs.create({});
});
