import type { Pin } from './records';
import { hostOf, pageKey } from './url';

export interface Tile {
  key: string;
  url: string;
  title: string;
  pin?: string;
  icon?: string;
}
type Auto = { key: string; url: string; title: string };
export type Pins = Record<string, Pin>;

/**
 * Combines pins with automatic sites. In automatic order pins lead. In manual order pins keep the
 * slot they were dropped in and automatic sites flow around them.
 */
export function arrange(
  pins: Pins,
  auto: Auto[],
  o: { count: number; order: 'auto' | 'manual'; hidden: (key: string) => boolean; group?: string },
): Tile[] {
  const mine = Object.entries(pins)
    .filter(([, p]) => (o.group ? p.group === o.group : !p.group))
    .sort((a, b) => a[1].slot - b[1].slot || (a[0] < b[0] ? -1 : 1))
    .map(([id, p]) => ({
      slot: p.slot,
      tile: { key: `pin:${id}`, url: p.url, title: p.title, pin: id, icon: p.icon } as Tile,
    }));
  if (o.group) return mine.map((m) => m.tile);

  const taken = new Set(Object.values(pins).map((p) => pageKey(p.url)));
  const free = auto.filter((a) => !taken.has(a.key) && !o.hidden(a.key));
  const total = Math.max(o.count, mine.length);
  if (o.order === 'auto') return [...mine.map((m) => m.tile), ...free].slice(0, total);

  const out: Tile[] = [];
  const queue = [...mine];
  let next = 0;
  while (out.length < total && (queue.length || next < free.length)) {
    const head = queue[0];
    const mustPlace =
      head && (head.slot <= out.length || next >= free.length || total - out.length <= queue.length);
    if (mustPlace) out.push((queue.shift() as (typeof queue)[number]).tile);
    else out.push(free[next++] as Auto);
  }
  return out;
}

/** New slots after dropping `moved` at `index`. Returns only the pins whose slot changes. */
export function reslot(tiles: Tile[], moved: Tile, index: number, movedId: string): Record<string, number> {
  const rest = tiles.filter((t) => t.key !== moved.key);
  rest.splice(Math.max(0, Math.min(index, rest.length)), 0, { ...moved, pin: movedId });
  const out: Record<string, number> = {};
  rest.forEach((t, i) => {
    if (t.pin) out[t.pin] = i;
  });
  return out;
}

export const hiddenMatcher = (keys: Set<string>) => (key: string) =>
  keys.has(key) || keys.has(hostOf(`https://${key}`));
