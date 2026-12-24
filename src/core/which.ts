/** Which browser this is, so that every name, word and page matches the one in use. */
export type BrowserId = 'edge' | 'chrome' | 'brave' | 'opera' | 'operagx' | 'vivaldi' | 'other';
export interface Browser {
  id: BrowserId;
  /** Empty when unknown; use `subject` and `settings` in sentences and labels. */
  name: string;
  /** The start of a sentence: "Chrome" or "Your browser". */
  subject: string;
  /** The browser's own address scheme, for display. */
  scheme: string;
  /** What it calls saved pages. */
  bookmarks: 'Bookmarks' | 'Favorites';
}
const NAMES: Record<BrowserId, string> = {
  edge: 'Edge',
  chrome: 'Chrome',
  brave: 'Brave',
  opera: 'Opera',
  operagx: 'Opera GX',
  vivaldi: 'Vivaldi',
  other: '',
};
const SCHEMES: Partial<Record<BrowserId, string>> = {
  edge: 'edge://',
  brave: 'brave://',
  opera: 'opera://',
  operagx: 'opera://',
  vivaldi: 'vivaldi://',
};

export function identify(ua: string, brands: string[] = [], brave = false, vivaldi = false): Browser {
  const has = (r: RegExp) => r.test(ua) || brands.some((b) => r.test(b));
  const id: BrowserId = has(/\bEdg\/|Microsoft Edge/)
    ? 'edge'
    : has(/Opera GX/)
      ? 'operagx'
      : has(/\bOPR\/|^Opera/)
        ? 'opera'
        : vivaldi || has(/Vivaldi/)
          ? 'vivaldi'
          : brave || has(/Brave/)
            ? 'brave'
            : brands.includes('Google Chrome')
              ? 'chrome'
              : 'other';
  return {
    id,
    name: NAMES[id],
    subject: NAMES[id] || 'Your browser',
    scheme: SCHEMES[id] ?? 'chrome://',
    bookmarks: id === 'edge' ? 'Favorites' : 'Bookmarks',
  };
}

type Nav = Navigator & { userAgentData?: { brands: { brand: string }[] }; brave?: unknown };
const nav = (typeof navigator === 'undefined' ? { userAgent: '' } : navigator) as Nav;
const KNOWN = 'lt.browser';
const remembered = () => {
  try {
    return localStorage.getItem(KNOWN);
  } catch {
    return null;
  }
};
export const BROWSER = identify(
  nav.userAgent,
  nav.userAgentData?.brands.map((b) => b.brand),
  !!nav.brave,
  remembered() === 'vivaldi',
);
/**
 * Vivaldi introduces itself as Google Chrome, but its bookmark folders have a field no other
 * browser knows. Found out once, on the very first
 * page, which then starts again with the right names.
 */
export async function unmask(): Promise<void> {
  if (BROWSER.id !== 'chrome' && BROWSER.id !== 'other') return;
  const [root] = await chrome.bookmarks.getTree().catch(() => []);
  if (!root?.children?.some((c) => 'trash' in c)) return;
  localStorage.setItem(KNOWN, 'vivaldi');
  if (remembered() === 'vivaldi') location.reload();
}
/** Opera ignores an extension's new tab page, so the worker puts LucidTab there itself. */
export const IS_OPERA = BROWSER.id === 'opera' || BROWSER.id === 'operagx';
/** Opera's own start page, as a fresh tab shows it. An address with a # was asked for on purpose. */
export const isStartPage = (url = '') => /^(chrome|opera):\/\/startpage(shared)?\/?$/.test(url);
