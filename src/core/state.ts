import { computed, signal } from '@preact/signals';
import {
  DOC_VERSION,
  type Doc,
  type Group,
  merge,
  migrate,
  type Pin,
  type Rec,
  sanitize,
  shareable,
} from './records';
import { DEFAULTS, isKey, isValid, type Key, type Settings } from './schema';
import { hiddenMatcher } from './tiles';

/**
 * State lives in memory as signals. `storage.local` is the durable copy, and a `localStorage` snapshot
 * makes the first frame synchronous. Browser sync is a replica reached through the same merge.
 */
const SNAP = 'lt.doc';
const has = typeof chrome !== 'undefined' && !!chrome.storage?.local;

function readSnapshot(): Doc {
  try {
    const s = JSON.parse(localStorage.getItem(SNAP) ?? 'null');
    return s ? sanitize(migrate(s.doc, s.version)) : {};
  } catch {
    return {};
  }
}

export const doc = signal<Doc>(readSnapshot());
export const syncState = signal<{ ok: boolean; message: string; at?: number }>({ ok: true, message: '' });

const part = <T>(d: Doc, prefix: string): Record<string, T> => {
  const out: Record<string, T> = {};
  for (const [k, r] of Object.entries(d))
    if (k.startsWith(prefix) && r.v !== null) out[k.slice(2)] = r.v as T;
  return out;
};

export const settings = computed<Settings>(() => {
  const own: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(part<unknown>(doc.value, 's.')))
    if (isKey(k) && isValid(k, v)) own[k] = v;
  return { ...DEFAULTS, ...own } as Settings;
});
export const pins = computed(() => part<Pin>(doc.value, 'p.'));
export const groups = computed(() =>
  Object.entries(part<Group>(doc.value, 'g.'))
    .map(([id, g]) => ({ id, ...g }))
    .sort((a, b) => a.order - b.order),
);
export const hidden = computed(() => part<string>(doc.value, 'h.'));
export const isHidden = computed(() => hiddenMatcher(new Set(Object.keys(hidden.value))));
export const isCustom = (k: Key): boolean => {
  const r = doc.value[`s.${k}`];
  return !!r && r.v !== null;
};

const persistSnapshot = () => {
  try {
    localStorage.setItem(SNAP, JSON.stringify({ version: DOC_VERSION, doc: doc.value }));
  } catch {
    // The snapshot is an optimisation; storage.local still has everything.
  }
};

let saving: Promise<void> = Promise.resolve();
function persist(): void {
  persistSnapshot();
  if (!has) return;
  saving = saving
    .then(async () => {
      // Another tab may have written since: merge before replacing.
      const cur = (await chrome.storage.local.get('doc')).doc as { doc: Doc } | undefined;
      const { doc: next } = merge(doc.value, sanitize(cur?.doc));
      await chrome.storage.local.set({ doc: { version: DOC_VERSION, doc: next } });
    })
    .catch((e) => console.warn('LucidTab: saving failed', e));
}

const listeners = new Set<() => void>();
/** Called after a change made on this device (used by the sync folder). */
export const onLocalChange = (fn: () => void) => listeners.add(fn);

let dirty = new Set<string>();
let timer = 0;

export function write(changes: Record<string, unknown>): void {
  const next = { ...doc.value };
  for (const [k, v] of Object.entries(changes)) {
    next[k] = { v, t: Math.max(Date.now(), (next[k]?.t ?? 0) + 1) };
    dirty.add(k);
  }
  doc.value = next;
  persist();
  clearTimeout(timer);
  timer = window.setTimeout(flush, 900);
  for (const fn of listeners) fn();
}

export const set = <K extends Key>(k: K, v: Settings[K]) =>
  write({ [`s.${k}`]: JSON.stringify(v) === JSON.stringify(DEFAULTS[k]) ? null : v });
export const reset = (...keys: Key[]) =>
  write(Object.fromEntries(keys.filter(isCustom).map((k) => [`s.${k}`, null])));

const newId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(36).padStart(2, '0')).join('');
/** Adds a record of a kind that has its own module. */
export function addRecord(prefix: 'l.', v: unknown): string {
  const id = newId();
  write({ [prefix + id]: v });
  return id;
}
export function addPin(p: Pin, id = newId()): string {
  write({ [`p.${id}`]: p });
  return id;
}
export const patchPin = (id: string, p: Partial<Pin>) => {
  const cur = pins.value[id];
  if (cur) write({ [`p.${id}`]: { ...cur, ...p } });
};
export const removePin = (id: string) => write({ [`p.${id}`]: null });
export const applySlots = (slots: Record<string, number>) =>
  write(
    Object.fromEntries(
      Object.entries(slots)
        .filter(([id, slot]) => pins.value[id] && pins.value[id]?.slot !== slot)
        .map(([id, slot]) => [`p.${id}`, { ...pins.value[id], slot }]),
    ),
  );
export const hide = (key: string, title: string) =>
  write({ [`h.${key.slice(0, 250)}`]: title.slice(0, 200) });
export const unhide = (key: string) => write({ [`h.${key.slice(0, 250)}`]: null });
export function addGroup(name: string): string {
  const id = newId();
  write({ [`g.${id}`]: { name: name.slice(0, 60), order: groups.value.length } });
  return id;
}
export const renameGroup = (id: string, name: string) => {
  const g = groups.value.find((x) => x.id === id);
  if (g) write({ [`g.${id}`]: { name: name.slice(0, 60), order: g.order } });
};
/** Shortcuts of a removed group go back to the main set. */
export const removeGroup = (id: string) =>
  write({
    [`g.${id}`]: null,
    ...Object.fromEntries(
      Object.entries(pins.value)
        .filter(([, p]) => p.group === id)
        .map(([pid, p]) => [`p.${pid}`, { ...p, group: undefined }]),
    ),
  });

/** Brings in records from elsewhere. Returns how many were newer than ours. */
export function absorb(theirs: Doc): number {
  const { doc: next, changed } = merge(doc.value, theirs);
  if (changed.length) {
    doc.value = next;
    persist();
  }
  return changed.length;
}

/** Import wins over what is here, because the user asked for it. */
export function replaceWith(incoming: Doc, keepRest: boolean): void {
  const changes: Record<string, unknown> = {};
  if (!keepRest) for (const [k, r] of Object.entries(doc.value)) if (r.v !== null) changes[k] = null;
  for (const [k, r] of Object.entries(incoming)) changes[k] = r.v;
  write(changes);
}

// ---- Browser sync -------------------------------------------------------------------------------

const syncOn = () => has && !!chrome.storage.sync && settings.value.browserSync;

async function push(keys: string[]): Promise<void> {
  const out = shareable(Object.fromEntries(keys.map((k) => [k, doc.value[k]]).filter(([, r]) => r)) as Doc);
  if (!Object.keys(out).length) return;
  try {
    await chrome.storage.sync.set(out);
    syncState.value = { ok: true, message: '', at: Date.now() };
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e);
    syncState.value = {
      ok: false,
      message: /quota/i.test(m)
        ? 'Browser sync is full. Everything is still saved on this computer; removing custom icons frees space.'
        : `Browser sync failed: ${m}`,
    };
  }
}

async function flush(): Promise<void> {
  const keys = [...dirty];
  dirty = new Set();
  if (syncOn()) await push(keys);
}

export async function connectSync(): Promise<void> {
  if (!syncOn()) return;
  try {
    const remote = sanitize(await chrome.storage.sync.get());
    absorb(remote);
    const { changed } = merge(remote, shareable(doc.value));
    if (changed.length) await push(changed);
  } catch (e) {
    syncState.value = {
      ok: false,
      message: `Browser sync is unavailable: ${e instanceof Error ? e.message : e}`,
    };
  }
}

export async function hydrate(): Promise<void> {
  if (!has) return;
  const cur = (await chrome.storage.local.get('doc')).doc as { version: number; doc: Doc } | undefined;
  if (cur) {
    const { doc: next, changed } = merge(doc.value, sanitize(migrate(cur.doc, cur.version)));
    if (changed.length) doc.value = next;
    persistSnapshot();
  }
  chrome.storage.onChanged.addListener((c, area) => {
    if (area === 'local' && c.doc?.newValue) {
      const { doc: next, changed } = merge(doc.value, sanitize((c.doc.newValue as { doc: Doc }).doc));
      if (changed.length) {
        doc.value = next;
        persistSnapshot();
      }
    } else if (area === 'sync' && syncOn()) {
      const incoming: Record<string, Rec> = {};
      for (const [k, v] of Object.entries(c)) if (v.newValue) incoming[k] = v.newValue as Rec;
      absorb(sanitize(incoming));
    }
  });
  addEventListener('pagehide', () => {
    if (dirty.size) void flush();
  });
  await connectSync();
}
