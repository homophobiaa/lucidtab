/** Looks somebody has put together and named. Each is one record, so they sync and merge like everything else. */
import { computed } from '@preact/signals';
import type { Look } from './records';
import { DEFAULTS, isValid, LOOK_KEYS, type Settings } from './schema';
import { addRecord, doc, settings, write } from './state';

export const MAX_LOOKS = 12;
export type Saved = { id: string; name: string; s: Partial<Settings> };

/** Keeps what this version understands; a newer one may have saved more. */
export const readLook = (l: Look): Partial<Settings> =>
  Object.fromEntries(LOOK_KEYS.filter((k) => k in l.s && isValid(k, l.s[k])).map((k) => [k, l.s[k]]));

export const looks = computed<Saved[]>(() =>
  Object.entries(doc.value)
    .filter(([k, r]) => k.startsWith('l.') && r.v !== null)
    .map(([k, r]) => ({ id: k.slice(2), look: r.v as Look }))
    .sort((a, b) => a.look.at - b.look.at || a.id.localeCompare(b.id))
    .map(({ id, look }) => ({ id, name: look.name, s: readLook(look) })),
);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export const isActive = (l: Saved, now: Settings): boolean =>
  LOOK_KEYS.every((k) => same(l.s[k] ?? DEFAULTS[k], now[k]));

export function saveLook(name: string): string {
  const now = settings.peek();
  const s = Object.fromEntries(LOOK_KEYS.filter((k) => !same(now[k], DEFAULTS[k])).map((k) => [k, now[k]]));
  return addRecord('l.', { name: name.trim().slice(0, 40), at: Date.now(), s } satisfies Look);
}
/** Everything the look does not mention goes back to its default, so it is the same every time. */
export function applyLook(l: Saved): void {
  const now = settings.peek();
  const changed = LOOK_KEYS.filter((k) => !same(l.s[k] ?? DEFAULTS[k], now[k]));
  if (changed.length) write(Object.fromEntries(changed.map((k) => [`s.${k}`, l.s[k] ?? null])));
}
/** Returns the way back. */
export function removeLook(id: string): () => void {
  const v = doc.peek()[`l.${id}`]?.v;
  write({ [`l.${id}`]: null });
  return () => write({ [`l.${id}`]: v });
}
