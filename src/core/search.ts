import * as browser from './browser';
import { matchItem } from './fuzzy';
import type { Settings } from './schema';
import { asAddress, hostOf, isSearchPage, pageKey, prettyUrl } from './url';

export type Engine = Settings['seEngine'];
export const ENGINES: Record<'google' | 'bing' | 'duckduckgo', { name: string; url: string }> = {
  google: { name: 'Google', url: 'https://www.google.com/search?q=%s' },
  bing: { name: 'Bing', url: 'https://www.bing.com/search?q=%s' },
  duckduckgo: { name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=%s' },
};
export const engineName = (s: Settings) =>
  s.seEngine === 'default'
    ? 'your default engine'
    : s.seEngine === 'custom'
      ? s.seCustomName
      : ENGINES[s.seEngine].name;

export async function search(text: string, s: Settings, where: browser.Where): Promise<void> {
  if (s.seEngine === 'custom' && s.seCustomUrl)
    return browser.open(s.seCustomUrl.replaceAll('%s', encodeURIComponent(text)), where);
  if (s.seEngine !== 'default' && s.seEngine !== 'custom')
    return browser.open(ENGINES[s.seEngine].url.replace('%s', encodeURIComponent(text)), where);
  return browser.searchDefault(text, where);
}
export const go = (text: string, s: Settings, where: browser.Where) => {
  const url = asAddress(text);
  return url ? browser.open(url, where) : search(text.trim(), s, where);
};

export interface Hint {
  kind: 'go' | 'search' | 'suggest' | 'shortcut' | 'bookmark' | 'history';
  title: string;
  url?: string;
  sub?: string;
  at?: number[];
}

type Provider = Exclude<Settings['seSuggest'], 'off'>;
export const PROVIDERS: Record<Provider, { name: string; origin: string; url: string }> = {
  google: {
    name: 'Google',
    origin: 'https://suggestqueries.google.com/*',
    url: 'https://suggestqueries.google.com/complete/search?client=firefox&q=',
  },
  bing: { name: 'Bing', origin: 'https://api.bing.com/*', url: 'https://api.bing.com/osjson.aspx?query=' },
  duckduckgo: {
    name: 'DuckDuckGo',
    origin: 'https://duckduckgo.com/*',
    url: 'https://duckduckgo.com/ac/?type=list&q=',
  },
};
/** Asks the browser for access to one host, only when the user turns suggestions on. */
export const allowProvider = (p: Provider) => chrome.permissions.request({ origins: [PROVIDERS[p].origin] });

export async function suggestOnline(
  q: string,
  p: Settings['seSuggest'],
  signal: AbortSignal,
): Promise<Hint[]> {
  if (p === 'off' || q.length < 2 || q.length > 80 || asAddress(q)) return [];
  try {
    const r = await fetch(PROVIDERS[p].url + encodeURIComponent(q), {
      signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
    // Google answers in the charset of the UI language, not always UTF-8.
    const cs = /charset=([\w-]+)/i.exec(r.headers.get('content-type') ?? '')?.[1] ?? 'utf-8';
    const data = JSON.parse(new TextDecoder(cs).decode(await r.arrayBuffer()));
    const list: unknown[] = Array.isArray(data?.[1]) ? data[1] : [];
    return list
      .filter((x): x is string => typeof x === 'string' && x.toLowerCase() !== q.toLowerCase())
      .slice(0, 5)
      .map((title) => ({ kind: 'suggest', title }));
  } catch {
    return [];
  }
}

export async function suggestLocal(
  q: string,
  s: Settings,
  tiles: { url: string; title: string }[],
  marks: browser.Bookmark[],
): Promise<Hint[]> {
  const found: (Hint & { score: number })[] = [];
  const add = (kind: Hint['kind'], title: string, url: string, bonus: number) => {
    const sub = prettyUrl(url);
    const m = matchItem(q, title, sub);
    if (m) found.push({ kind, title, url, sub, at: m.at, score: m.score + bonus });
  };
  for (const t of tiles) add('shortcut', t.title, t.url, 45);
  if (s.seBookmarks) for (const b of marks) add('bookmark', b.title, b.url, 12);
  if (s.seHistory)
    for (const h of await browser.searchHistory(q, 40)) {
      try {
        if (!isSearchPage(new URL(h.url)))
          add(
            'history',
            h.title || prettyUrl(h.url),
            h.url,
            Math.min(30, Math.log2(h.visits + 1) * 6 + h.typed * 4),
          );
      } catch {}
    }
  const seen = new Set<string>();
  return found
    .sort((a, b) => b.score - a.score)
    .filter((h) => {
      const k = pageKey(h.url ?? '');
      return !seen.has(k) && seen.add(k);
    })
    .slice(0, 6);
}

/** "git" becomes "github.com" when that is a site the user already visits. */
export function complete(q: string, urls: string[]): string {
  const t = q.toLowerCase();
  if (t.length < 2 || /[\s/:]/.test(t)) return '';
  const host = urls.map(hostOf).find((h) => h.startsWith(t) && h !== t);
  return host ? host.slice(t.length) : '';
}
