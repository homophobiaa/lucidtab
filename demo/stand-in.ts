/**
 * Stands in for the browser on an ordinary web page: example sites, tabs and bookmarks, and storage that stays in
 * this tab's own browser. Nothing of the visitor is read, and nothing is sent.
 */
export {};

const HOUR = 36e5;
const DAY = 864e5;
const now = Date.now();
const SITES: [url: string, title: string][] = [
  ['https://github.com/', 'GitHub'],
  ['https://www.youtube.com/', 'YouTube'],
  ['https://www.wikipedia.org/', 'Wikipedia'],
  ['https://developer.mozilla.org/', 'MDN Web Docs'],
  ['https://news.ycombinator.com/', 'Hacker News'],
  ['https://www.figma.com/', 'Figma'],
  ['https://stackoverflow.com/', 'Stack Overflow'],
  ['https://www.reddit.com/', 'Reddit'],
  ['https://open.spotify.com/', 'Spotify'],
  ['https://linear.app/', 'Linear'],
  ['https://www.theverge.com/', 'The Verge'],
  ['https://www.bbc.com/', 'BBC'],
  ['https://archive.org/', 'Internet Archive'],
  ['https://www.nasa.gov/', 'NASA'],
  ['https://www.typescriptlang.org/', 'TypeScript'],
  ['https://nodejs.org/', 'Node.js'],
  ['https://www.python.org/', 'Python'],
  ['https://www.are.na/', 'Are.na'],
  ['https://arstechnica.com/', 'Ars Technica'],
  ['https://www.imdb.com/', 'IMDb'],
];
const PAGES: [string, string][] = [
  ['https://en.wikipedia.org/wiki/Aurora', 'Aurora - Wikipedia'],
  ['https://en.wikipedia.org/wiki/Fluid_dynamics', 'Fluid dynamics - Wikipedia'],
  ['https://developer.mozilla.org/en-US/docs/Web/API/WebGL2RenderingContext', 'WebGL2RenderingContext - MDN'],
  ['https://www.nasa.gov/image-of-the-day/', 'Image of the Day - NASA'],
];
const often = (i: number) => Math.max(3, 24 - i);
const visits = (i: number) =>
  Array.from({ length: often(i) }, (_, n) => now - n * DAY * (1 + i / 12) - (i + 1) * HOUR);
const seen = [
  ...SITES.map(([url, title], i) => ({
    id: `s${i}`,
    url,
    title,
    visitCount: often(i),
    typedCount: 2,
    lastVisitTime: visits(i)[0],
  })),
  ...PAGES.map(([url, title], i) => ({
    id: `p${i}`,
    url,
    title,
    visitCount: 1,
    typedCount: 0,
    lastVisitTime: now - (i + 2) * DAY,
  })),
];
const mark = (id: number, i: number) => ({ id: String(id), title: SITES[i]?.[1] ?? '', url: SITES[i]?.[0] });
let tabs = [2, 3, 5].map((i, n) => ({
  id: n + 1,
  windowId: 1,
  url: SITES[i]?.[0],
  title: SITES[i]?.[1],
  lastAccessed: now - n * HOUR,
}));

const say = (text: string) => {
  const p = document.querySelector('.demo-bar p');
  if (p) p.textContent = text;
};
/** Sites open beside the demo. Pages of the browser itself cannot be reached from the web. */
const go = async (url?: string) => {
  if (!url) return {};
  if (/^https?:/.test(url)) window.open(url, '_blank', 'noopener');
  else say('Once installed, this opens a page of your browser.');
  return {};
};

const STORE = 'lt.demo';
type Changes = Record<string, { oldValue?: unknown; newValue?: unknown }>;
const listeners = new Set<(c: Changes, area: string) => void>();
let store: Record<string, unknown> = { welcome: 'new' };
try {
  store = JSON.parse(localStorage.getItem(STORE) ?? '') ?? store;
} catch {
  // The first visit.
}
const change = (next: Record<string, unknown>) => {
  const c: Changes = {};
  for (const [k, v] of Object.entries(next)) {
    c[k] = { oldValue: store[k], newValue: v };
    if (v === undefined) delete store[k];
    else store[k] = v;
  }
  try {
    localStorage.setItem(STORE, JSON.stringify(store));
  } catch {
    // Without storage the demo simply forgets.
  }
  for (const f of listeners) f(c, 'local');
};
const local = {
  get: async (k?: string | string[]) => {
    const keys = k === undefined || k === null ? Object.keys(store) : [k].flat();
    return structuredClone(Object.fromEntries(keys.filter((x) => x in store).map((x) => [x, store[x]])));
  },
  set: async (v: Record<string, unknown>) => change(structuredClone(v)),
  remove: async (k: string | string[]) => change(Object.fromEntries([k].flat().map((x) => [x, undefined]))),
};

const standIn = {
  storage: { local, onChanged: { addListener: (f: (c: Changes, area: string) => void) => listeners.add(f) } },
  history: {
    search: async ({ text }: { text: string }) =>
      seen.filter((h) => `${h.title} ${h.url}`.toLowerCase().includes(text.toLowerCase())),
    getVisits: async ({ url }: { url: string }) => {
      const i = SITES.findIndex(([u]) => u === url);
      return i < 0 ? [] : visits(i).map((visitTime) => ({ visitTime }));
    },
    deleteUrl: async ({ url }: { url: string }) => {
      seen.splice(0, seen.length, ...seen.filter((h) => h.url !== url));
    },
  },
  topSites: { get: async () => SITES.slice(0, 8).map(([url, title]) => ({ url, title })) },
  bookmarks: {
    getTree: async () => [
      {
        id: '0',
        title: '',
        children: [
          {
            id: '1',
            parentId: '0',
            title: '',
            children: [
              {
                id: '10',
                parentId: '1',
                title: 'Reading',
                children: [mark(11, 4), mark(12, 10), mark(13, 18)],
              },
              { id: '20', parentId: '1', title: 'Work', children: [mark(21, 0), mark(22, 5), mark(23, 9)] },
            ],
          },
        ],
      },
    ],
  },
  tabs: {
    query: async () => tabs,
    update: async (a: number | { url?: string }, b?: { url?: string }) =>
      go(typeof a === 'number' ? (b?.url ?? tabs.find((t) => t.id === a)?.url) : a.url),
    create: async ({ url }: { url?: string }) => go(url),
    remove: async (id: number) => {
      tabs = tabs.filter((t) => t.id !== id);
    },
  },
  windows: { create: async (o: { url?: string }) => go(o?.url), update: async () => ({}) },
  sessions: {
    getRecentlyClosed: async () => [
      { tab: { sessionId: 'a', url: PAGES[0]?.[0], title: PAGES[0]?.[1] } },
      { tab: { sessionId: 'b', url: PAGES[3]?.[0], title: PAGES[3]?.[1] } },
    ],
    restore: async (id?: string) => go(PAGES[id === 'b' ? 3 : 0]?.[0]),
  },
  search: {
    query: async ({ text }: { text: string }) => go(`https://duckduckgo.com/?q=${encodeURIComponent(text)}`),
  },
  permissions: { request: async () => false, contains: async () => false },
  commands: { getAll: async () => [] },
};
Object.defineProperty(globalThis, 'chrome', { value: standIn, configurable: true, writable: true });
