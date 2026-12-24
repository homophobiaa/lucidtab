const TRACKING =
  /^(utm_\w+|gclid|gbraid|wbraid|fbclid|msclkid|yclid|mc_[ce]id|igshid|si|ref|ref_src|ref_url|source|_ga|_gl|spm|cvid|form|ocid)$/i;
const AUTH_HOST =
  /^(accounts|login|signin|auth|sso|id|idp|account|consent|oauth)\.|(^|\.)(t\.co|lnkd\.in|bit\.ly|l\.facebook\.com|out\.reddit\.com|ntp\.msn\.com|doubleclick\.net)$/i;
const AUTH_PATH =
  /\/(log-?in|sign-?in|sign-?up|log-?out|sign-?out|oauth2?|sso|saml|authorize|auth|callback|verify|2fa|mfa|captcha|challenge|reset-password|checkout|payment|redirect|unsubscribe)(\/|$|\?|\.)/i;
const FILE = /\.(zip|exe|msi|dmg|pdf|7z|rar|iso|csv|docx?|xlsx?|pptx?)$/i;
const NOT_TLD =
  /\.(js|ts|jsx|tsx|mjs|json|txt|html?|css|exe|dll|xml|ya?ml|csv|pdf|png|jpe?g|gif|svg|docx?|xlsx?|bat|ps1|php|cpp|log|ini|toml)$/i;

export const hostOf = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^(www\d?|m|mobile)\./, '');
  } catch {
    return '';
  }
};

/** Canonical form used to recognise the same page: no tracking, hash routes kept, no trailing slash. */
export function pageKey(url: string): string {
  try {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol)) return url;
    for (const k of [...u.searchParams.keys()]) if (TRACKING.test(k)) u.searchParams.delete(k);
    u.searchParams.sort();
    const hash = /^#!?\//.test(u.hash) ? u.hash : '';
    const path = u.pathname.replace(/\/(index\.(html?|php))?$/, '');
    const q = u.searchParams.toString();
    const port = u.port ? `:${u.port}` : '';
    return `${hostOf(url)}${port}${path}${q ? `?${q}` : ''}${hash}`;
  } catch {
    return url;
  }
}

export const isRoot = (url: string): boolean => !/[/?#]/.test(pageKey(url));

export function isSearchPage(u: URL): boolean {
  const h = u.hostname;
  return (
    (/(^|\.)google\.[a-z.]+$/.test(h) && /^\/(search|url|imgres|webhp)/.test(u.pathname)) ||
    (/(^|\.)bing\.com$/.test(h) && /^\/(search|images|videos|ck|aclick)/.test(u.pathname)) ||
    (/(^|\.)duckduckgo\.com$/.test(h) && (u.searchParams.has('q') || u.pathname === '/l/')) ||
    (/(^|\.)(yahoo|yandex|ecosia|startpage|brave|baidu)\./.test(h) && /search|^\/s$/.test(u.pathname))
  );
}

/** Pages nobody wants a shortcut to: sign-in hops, searches, downloads, one-off links. */
export function isTemporary(url: string): boolean {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return true;
  }
  if (!/^https?:$/.test(u.protocol)) return true;
  if (AUTH_HOST.test(u.hostname) || AUTH_PATH.test(`${u.pathname}/`) || FILE.test(u.pathname)) return true;
  if (isSearchPage(u)) return true;
  return u.search.length > 160 || /[?&](token|code|state|session_?id|nonce|sig|signature)=/i.test(u.search);
}

/** Turns typed text into an address, or null when it reads as a search. */
export function asAddress(input: string): string | null {
  const s = input.trim();
  if (!s || /\s/.test(s)) return null;
  if (/^(javascript|data|vbscript|blob):/i.test(s)) return null;
  if (
    /^(https?|file|ftp):\/\/\S+/i.test(s) ||
    /^(edge|chrome|brave|opera|vivaldi|about|view-source|chrome-extension|extension):\S+/i.test(s)
  ) {
    try {
      return new URL(s).href;
    } catch {
      return null;
    }
  }
  const m = s.match(/^([^/?#:@]+)(:\d{2,5})?([/?#].*)?$/u);
  if (!m) return null;
  const host = m[1] as string;
  const isLocalHost = /^localhost$/i.test(host);
  const isIp = /^(\d{1,3})(\.\d{1,3}){3}$/.test(host) && host.split('.').every((n) => +n < 256);
  const isDomain =
    /^([\p{L}\p{N}]([\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+(\p{L}{2,}|xn--[a-z0-9-]+)$/iu.test(host) &&
    (m[3] !== undefined || !NOT_TLD.test(host));
  const isIntranet = /^[a-z0-9-]+$/i.test(host) && m[2] !== undefined;
  if (!isLocalHost && !isIp && !isDomain && !isIntranet) return null;
  const scheme = isLocalHost || isIp || isIntranet ? 'http' : 'https';
  try {
    return new URL(`${scheme}://${s}`).href;
  } catch {
    return null;
  }
}

export const prettyUrl = (url: string): string => {
  try {
    return decodeURI(url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''));
  } catch {
    return url;
  }
};

/** Titles that describe an obstacle, not the site. */
const JUNK =
  /^(\d{3}\b.*|(access )?denied.*|forbidden|not found|just a moment.*|attention required.*|error.*|.*prove your humanity.*|.*are you a (human|robot).*|loading.*|untitled.*|redirecting.*|(log|sign) ?in\b.*|new tab)$/i;

const fold = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** A short label from a page title: the site's name for a home page, the subject for a deep page. */
export function shortTitle(title: string, url: string): string {
  const host = hostOf(url);
  const parts = host.split('.');
  const second = parts.length > 2 && (parts.at(-2)?.length ?? 0) <= 3 ? parts.at(-3) : parts.at(-2);
  const brand = second ?? host;
  const clean = title
    .replace(/^\(\d+\+?\)\s*/, '')
    .replace(/^[•●*]\s*/, '')
    .trim();
  const looksLikeUrl =
    !clean || (isRoot(url) && JUNK.test(clean)) || /^https?:\/\//.test(clean) || clean === host;
  const nice = brand.charAt(0).toUpperCase() + brand.slice(1);
  if (looksLikeUrl) return isRoot(url) ? nice || host : prettyUrl(url);
  const seg = clean
    .split(/\s+[|·•–—-]\s+|\s*[|·•—]\s*|:\s+/u)
    .map((x) => x.trim())
    .filter(Boolean);
  const exact = seg.find((x) => [brand, host].some((n) => fold(x) === fold(n)));
  // "Netflix United Kingdom" and "Welcome to Python.org" both contain the name, already well cased.
  const word = clean.split(/[^\p{L}\p{N}]+/u).find((x) => fold(x) === fold(brand));
  const loose = seg.find(
    (x) =>
      x.length <= 24 &&
      (fold(x).includes(fold(brand)) || (fold(brand).includes(fold(x)) && fold(x).length > 3)),
  );
  const branded = exact ?? word ?? loose;
  if (isRoot(url)) {
    if (branded) return branded;
    const first = seg[0] ?? nice;
    return first.length <= 22 ? first : nice;
  }
  return seg.find((x) => x !== (exact ?? loose)) ?? clean;
}
