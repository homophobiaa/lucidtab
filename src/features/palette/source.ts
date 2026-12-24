import {
  bookmarks,
  focusTab,
  forget,
  open,
  openTabs,
  PAGES,
  pageAddress,
  pageUrl,
  recentlyClosed,
  restore,
  searchHistory,
  type Where,
} from '../../core/browser';
import { matchItem } from '../../core/fuzzy';
import { applyLook, isActive, looks as saved } from '../../core/looks';
import { engineName, go } from '../../core/search';
import { refresh, tiles } from '../../core/sites';
import { set, settings } from '../../core/state';
import { asAddress, pageKey, prettyUrl } from '../../core/url';
import { BROWSER } from '../../core/which';
import type { IconName } from '../../ui/icons';

export const SCOPES = ['all', 'tabs', 'closed', 'bookmarks', 'history', 'actions'] as const;
export type Scope = (typeof SCOPES)[number];
export const SCOPE_NAMES: Record<Scope, string> = {
  all: 'All',
  tabs: 'Tabs',
  closed: 'Closed',
  bookmarks: BROWSER.bookmarks,
  history: 'History',
  actions: 'Actions',
};
export interface Item {
  id: string;
  group: string;
  title: string;
  sub?: string;
  icon?: IconName;
  url?: string;
  words?: string;
  hint?: string;
  at?: number[];
  score?: number;
  run: (where: Where) => void | Promise<unknown>;
  /** Secondary action: close a tab, forget a page. */
  remove?: { label: string; run: () => Promise<unknown> };
}
export interface Actions {
  newtab: boolean;
  openSettings: (section?: string) => void;
  addShortcut: () => void;
  nextBackground: () => void;
  showWelcome: () => void;
}

const siteItem = (
  id: string,
  group: string,
  title: string,
  url: string,
  extra: Partial<Item> = {},
): Item => ({
  id,
  group,
  title: title || prettyUrl(url),
  sub: prettyUrl(url),
  url,
  run: (w) => open(url, w),
  ...extra,
});

export function actionItems(a: Actions): Item[] {
  const s = settings.value;
  const act = (id: string, title: string, icon: IconName, run: Item['run'], words = ''): Item => ({
    id,
    group: 'Actions',
    title,
    icon,
    run,
    words,
  });
  const own = a.newtab
    ? [
        act('add', 'Add shortcut', 'plus', a.addShortcut, 'new site pin'),
        act('next-bg', 'Next background', 'next', a.nextBackground, 'wallpaper picture art change'),
        act(
          'settings',
          'LucidTab settings',
          'settings',
          () => a.openSettings(),
          'preferences customise customize options',
        ),
        act('look', 'Change look', 'appearance', () => a.openSettings('look'), 'preset theme background'),
        act('welcome', 'Show the introduction', 'keyboard', a.showWelcome, 'welcome help tour start keys'),
        act('refresh', 'Refresh shortcuts now', 'sync', () => refresh(true), 'update sites rank'),
      ]
    : [
        act(
          'settings',
          'LucidTab settings',
          'settings',
          () => open(chrome.runtime.getURL('newtab.html#settings'), 'tab'),
          'preferences options',
        ),
      ];
  const looks = (['lucid', 'editorial', 'atmosphere'] as const)
    .filter((p) => p !== s.preset)
    .map((p) =>
      act(
        `preset-${p}`,
        `Use the ${p[0]?.toUpperCase()}${p.slice(1)} look`,
        'image',
        () => set('preset', p),
        'preset theme',
      ),
    );
  const mine = saved.value
    .filter((l) => !isActive(l, s))
    .map((l) =>
      act(
        `look-${l.id}`,
        `Use your look “${l.name}”`,
        'appearance',
        () => applyLook(l),
        'saved preset theme',
      ),
    );
  const modes = (['auto', 'light', 'dark'] as const)
    .filter((m) => m !== s.mode)
    .map((m) =>
      act(
        `mode-${m}`,
        { auto: 'Follow the system colour mode', light: 'Light mode', dark: 'Dark mode' }[m],
        m === 'light' ? 'clear' : 'moon',
        () => set('mode', m),
        'theme colour color',
      ),
    );
  const win = [
    act('new-window', 'New window', 'window', () => chrome.windows.create({}), 'open'),
    act(
      'new-private',
      'New private window',
      'shield',
      () => chrome.windows.create({ incognito: true }),
      'inprivate incognito',
    ),
    act('restore', 'Reopen closed tab', 'restore', () => restore(), 'undo restore last'),
  ];
  const pages = PAGES.map((p): Item => {
    const icon: IconName = (
      ['favorites', 'history', 'downloads', 'extensions', 'appearance', 'settings'] as string[]
    ).includes(p.id)
      ? (p.id as IconName)
      : p.id === 'privacy'
        ? 'shield'
        : p.id === 'shortcuts'
          ? 'keyboard'
          : 'globe';
    return {
      id: `page-${p.id}`,
      group: 'Browser',
      title: p.name,
      sub: pageAddress(p.id),
      icon,
      words: p.words,
      run: (w) => open(pageUrl(p.id), w),
    };
  });
  return [...own, ...mine, ...looks, ...modes, ...win, ...pages];
}

export interface Loaded {
  tabs: Item[];
  closed: Item[];
  marks: Item[];
}
/** Read once per opening; everything after that is in memory. */
export async function loadAll(): Promise<Loaded> {
  const [tabs, closed, marks] = await Promise.all([openTabs(), recentlyClosed(), bookmarks()]);
  const self = typeof chrome !== 'undefined' && chrome.runtime?.id ? chrome.runtime.getURL('') : '';
  return {
    tabs: tabs
      .filter(
        (t) =>
          t.url &&
          !(self && t.url.startsWith(self)) &&
          !/^(edge|chrome|brave|vivaldi):\/\/newtab/.test(t.url),
      )
      .sort((a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0))
      .map((t) =>
        siteItem(`tab-${t.id}`, 'Open tabs', t.title ?? '', t.url as string, {
          hint: 'Switch',
          run: () => focusTab({ id: t.id, windowId: t.windowId }),
          remove: { label: 'Close tab', run: () => chrome.tabs.remove(t.id as number) },
        }),
      ),
    closed: closed.flatMap((c, i) => {
      if (c.tab?.url)
        return /newtab/.test(c.tab.url)
          ? []
          : [
              siteItem(`closed-${c.tab.sessionId ?? i}`, 'Recently closed', c.tab.title ?? '', c.tab.url, {
                hint: 'Reopen',
                run: () => restore(c.tab?.sessionId),
              }),
            ];
      const n = c.window?.tabs?.length ?? 0;
      return n
        ? [
            {
              id: `closed-w-${c.window?.sessionId ?? i}`,
              group: 'Recently closed',
              title: `Window with ${n} tab${n > 1 ? 's' : ''}`,
              sub: c.window?.tabs
                ?.map((t) => t.title)
                .slice(0, 3)
                .join(', '),
              icon: 'window' as const,
              hint: 'Reopen',
              run: () => restore(c.window?.sessionId),
            },
          ]
        : [];
    }),
    marks: marks.map((b) => siteItem(`mark-${b.id}`, BROWSER.bookmarks, b.title, b.url, { words: b.path })),
  };
}

const WEIGHT: Record<string, number> = {
  'Open tabs': 16,
  Shortcuts: 14,
  Actions: 8,
  Browser: 8,
  [BROWSER.bookmarks]: 5,
  'Recently closed': 2,
  History: 0,
};

export async function find(query: string, scope: Scope, l: Loaded, a: Actions): Promise<Item[]> {
  const q = query.trim();
  const actions = actionItems(a);
  const sites = tiles.value.map((t) => siteItem(`site-${t.key}`, 'Shortcuts', t.title, t.url));
  const history =
    scope === 'history' || (scope === 'all' && q.length > 1)
      ? (await searchHistory(q, scope === 'history' ? 120 : 30)).map((h) =>
          siteItem(`hist-${h.url}`, 'History', h.title, h.url, {
            remove: { label: 'Remove from history', run: () => forget(h.url) },
          }),
        )
      : [];
  const pool = {
    all: [...l.tabs, ...sites, ...actions, ...l.marks, ...l.closed, ...history],
    tabs: l.tabs,
    closed: l.closed,
    bookmarks: l.marks,
    history,
    actions,
  }[scope];

  if (!q) {
    if (scope !== 'all') return pool.slice(0, 200);
    const starter = [
      'settings',
      'look',
      'next-bg',
      'add',
      'page-history',
      'page-downloads',
      'page-extensions',
      'page-settings',
    ];
    return [
      ...l.tabs.slice(0, 5),
      ...l.closed.slice(0, 3),
      ...starter
        .map((id) => actions.find((x) => x.id === id))
        .filter((x): x is Item => !!x)
        .map((x) => ({ ...x, group: 'Actions' })),
    ];
  }
  const seen = new Set<string>();
  const hits = pool
    .map((it) => {
      const m = matchItem(q, it.title, it.sub);
      const w = it.words ? matchItem(q, it.words) : null;
      const score = Math.max(m?.score ?? 0, (w?.score ?? 0) * 0.7);
      return score
        ? {
            ...it,
            at: m && m.score >= (w?.score ?? 0) * 0.7 ? m.at : undefined,
            score: score + (scope === 'all' ? (WEIGHT[it.group] ?? 0) : 0),
          }
        : null;
    })
    .filter((x) => x !== null)
    .sort((x, y) => y.score - x.score)
    .filter((x) => {
      if (!x.url || scope !== 'all') return true;
      const k = pageKey(x.url);
      return !seen.has(k) && seen.add(k);
    });
  // Keep categories together, ordered by their best result.
  const byGroup = new Map<string, Item[]>();
  for (const h of hits) {
    const g = byGroup.get(h.group) ?? [];
    if (g.length < (scope === 'all' ? 5 : 100)) g.push(h);
    byGroup.set(h.group, g);
  }
  const url = asAddress(q);
  const web: Item = url
    ? { id: 'go', group: 'Web', title: `Go to ${prettyUrl(url)}`, icon: 'arrow', run: (w) => open(url, w) }
    : {
        id: 'web',
        group: 'Web',
        title: `Search for “${q}”`,
        sub: engineName(settings.value),
        icon: 'search',
        run: (w) => go(q, settings.value, w),
      };
  const found = [...byGroup.values()].flat();
  return url && scope === 'all' ? [web, ...found] : scope === 'all' ? [...found, web] : found;
}
