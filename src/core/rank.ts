/**
 * On-device ranking of frequently used sites.
 *
 * Each visit is worth 1, halves every 14 days, and counts at most 3 times per day, so a site used on
 * many days beats one that was refreshed all afternoon. Pages are grouped by host; a page that is
 * itself a habit (a specific document or repository) can earn its own place beside the site.
 */
import { hostOf, isRoot, isTemporary, pageKey, shortTitle } from './url';

const DAY = 864e5;
const HALF_LIFE = 14 * DAY;
const decay = (age: number) => 0.5 ** (Math.max(0, age) / HALF_LIFE);

export interface Page {
  url: string;
  title: string;
  visits: number;
  typed: number;
  last: number;
  /** Individual visit times, when they were worth fetching. */
  times?: number[];
}
export interface Site {
  key: string;
  url: string;
  title: string;
  score: number;
}

export function pageScore(p: Page, now: number): { score: number; days: number } {
  if (p.times?.length) {
    const perDay = new Map<number, number>();
    let score = 0;
    for (const t of [...p.times].sort((a, b) => b - a)) {
      const day = Math.floor(t / DAY);
      const n = perDay.get(day) ?? 0;
      perDay.set(day, n + 1);
      if (n < 3) score += decay(now - t) * (n === 0 ? 1 : 0.35);
    }
    return { score: score * (1 + Math.min(p.typed, 10) * 0.04), days: perDay.size };
  }
  // Without details, assume repeat visits were spread out and discount them.
  return { score: Math.sqrt(p.visits) * decay(now - p.last), days: Math.min(p.visits, 3) };
}

/** Which pages deserve a detailed look at their visits. */
export const shortlist = (pages: Page[], now: number, n = 80): Page[] =>
  pages
    .filter((p) => !isTemporary(p.url))
    .map((p) => ({ p, s: (p.visits + p.typed * 2) * decay(now - p.last) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, n)
    .map((x) => x.p);

export function rank(pages: Page[], top: { url: string; title: string }[], now: number, limit = 90): Site[] {
  type Entry = Page & { key: string; score: number; days: number };
  const byKey = new Map<string, Entry>();
  for (const p of pages) {
    if (isTemporary(p.url)) continue;
    const key = pageKey(p.url);
    const s = pageScore(p, now);
    const prev = byKey.get(key);
    if (!prev) byKey.set(key, { ...p, key, ...s });
    else {
      const newer = p.last > prev.last ? p : prev;
      byKey.set(key, {
        ...prev,
        url: newer.url,
        title: newer.title || prev.title,
        last: newer.last,
        score: prev.score + s.score,
        days: Math.max(prev.days, s.days),
      });
    }
  }

  const hosts = new Map<string, Entry[]>();
  for (const e of byKey.values()) {
    const h = e.key.split(/[/?#]/)[0] as string;
    const list = hosts.get(h);
    if (list) list.push(e);
    else hosts.set(h, [e]);
  }

  const sites: Site[] = [];
  const extras: Site[] = [];
  for (const [host, list] of hosts) {
    list.sort((a, b) => b.score - a.score);
    const best = list[0] as Entry;
    const total = list.reduce((n, e) => n + e.score, 0);
    const root = list.find((e) => isRoot(e.url));
    let main: { key: string; url: string; title: string };
    if (root && root.score >= total * 0.12) main = root;
    else if (best.score >= total * 0.45) main = best;
    else main = { key: host, url: `${new URL(best.url).origin}/`, title: root?.title ?? '' };
    sites.push({ key: main.key, url: main.url, title: shortTitle(main.title, main.url), score: total });
    for (const e of list.slice(0, 4))
      if (e.key !== main.key && !isRoot(e.url) && e.days >= 4 && e.score >= Math.max(2, total * 0.25))
        extras.push({ key: e.key, url: e.url, title: shortTitle(e.title, e.url), score: e.score * 0.8 });
  }

  // The browser's own list confirms sites, and is all there is when history is empty or cleared.
  const max = Math.max(1, ...sites.map((s) => s.score));
  top.forEach((t, i) => {
    if (isTemporary(t.url)) return;
    const host = hostOf(t.url);
    const hit = sites.find((s) => hostOf(s.url) === host);
    const bonus = 0.12 * max * (1 - i / (top.length + 1));
    if (hit) hit.score += bonus;
    else
      sites.push({ key: pageKey(t.url), url: t.url, title: shortTitle(t.title, t.url), score: bonus * 0.2 });
  });

  return [...sites, ...extras].sort((a, b) => b.score - a.score).slice(0, limit);
}

/**
 * Keeps positions steady so muscle memory works: a site only overtakes another when it is clearly
 * ahead, not because of one extra visit.
 */
export function steady(next: Site[], previous: string[], margin = 1.3): Site[] {
  const score = new Map(next.map((s) => [s.key, s]));
  const kept = previous.map((k) => score.get(k)).filter((s): s is Site => !!s);
  const known = new Set(kept.map((s) => s.key));
  const out = [...kept, ...next.filter((s) => !known.has(s.key))];
  for (let i = 1; i < out.length; i++) {
    const cur = out[i] as Site;
    let j = i;
    while (j > 0 && cur.score > (out[j - 1] as Site).score * margin) {
      out[j] = out[j - 1] as Site;
      j--;
    }
    out[j] = cur;
  }
  return out;
}
