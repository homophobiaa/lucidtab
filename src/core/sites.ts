import { computed, signal } from '@preact/signals';
import * as browser from './browser';
import { rank, type Site, shortlist, steady } from './rank';
import { groups, isHidden, pins, settings } from './state';
import { arrange } from './tiles';

const KEY = 'lt.sites';
type Cache = { at: number; sites: Site[] };
const read = (): Cache => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '') as Cache;
  } catch {
    return { at: 0, sites: [] };
  }
};
const cached = read();

export const sites = signal<Site[]>(cached.sites);
export const activeGroup = signal('');
export const ready = signal(cached.at > 0);

export const tiles = computed(() => {
  const s = settings.value;
  const g = groups.value.some((x) => x.id === activeGroup.value) ? activeGroup.value : '';
  return arrange(pins.value, s.scAuto ? sites.value : [], {
    count: s.scCount,
    order: s.scOrder,
    hidden: isHidden.value,
    group: g || undefined,
  });
});

/**
 * Re-ranks after the page is idle. The new order is used by the *next* tab: tiles never move under
 * the pointer. Only an empty page is filled in immediately.
 */
export async function refresh(force = false): Promise<void> {
  const now = Date.now();
  const prev = read();
  if (!force && now - prev.at < 60_000 && prev.sites.length) return;
  const [pages, top] = await Promise.all([browser.historyPages(), browser.topSites()]);
  const detail = shortlist(pages, now);
  const times = await Promise.all(detail.map((p) => browser.visitTimes(p.url)));
  const known = new Map(detail.map((p, i) => [p.url, times[i]]));
  const ranked = rank(
    pages.map((p) => ({ ...p, times: known.get(p.url) })),
    top,
    now,
  );
  const next = steady(
    ranked,
    prev.sites.map((s) => s.key),
  );
  localStorage.setItem(KEY, JSON.stringify({ at: now, sites: next }));
  if (force || !sites.value.length) sites.value = next;
  ready.value = true;
}
