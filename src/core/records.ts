/**
 * User data as independent records. Every transport (browser sync, sync folder, backup) uses the
 * same per-record, last-write-wins merge, so two computers can change different things without
 * either losing work.
 *
 *   s.<setting>  a setting that differs from its default
 *   p.<id>       a pinned shortcut
 *   g.<id>       a group
 *   h.<key>      a hidden site
 *   l.<id>       a saved look
 */
import { isKey, isLocal, isValid } from './schema';

export const DOC_VERSION = 1;
export interface Rec {
  /** null marks a deletion, kept for a while so that it reaches other devices. */
  v: unknown;
  t: number;
}
export type Doc = Record<string, Rec>;

export interface Pin {
  url: string;
  title: string;
  slot: number;
  group?: string;
  /** Small data URL chosen by the user. */
  icon?: string;
}
export interface Group {
  name: string;
  order: number;
}

export interface Look {
  name: string;
  /** When it was saved, which is also its place in the list. */
  at: number;
  /** The settings that differ from their defaults. */
  s: Record<string, unknown>;
}

export const MAX_ICON = 6500;
const TOMBSTONE_LIFE = 120 * 864e5;
const DAY = 864e5;

export const isWebUrl = (u: unknown): u is string => {
  if (typeof u !== 'string' || u.length > 2000) return false;
  try {
    return ['http:', 'https:', 'file:', 'edge:', 'chrome:', 'brave:', 'opera:', 'vivaldi:'].includes(
      new URL(u).protocol,
    );
  } catch {
    return false;
  }
};

const validPin = (v: unknown): v is Pin => {
  const p = v as Pin;
  return (
    typeof p === 'object' &&
    p !== null &&
    isWebUrl(p.url) &&
    typeof p.title === 'string' &&
    p.title.length <= 200 &&
    Number.isFinite(p.slot) &&
    (p.group === undefined || typeof p.group === 'string') &&
    (p.icon === undefined ||
      (typeof p.icon === 'string' &&
        p.icon.length <= MAX_ICON &&
        /^data:image\/(png|webp|jpeg);base64,[\w+/=]+$/.test(p.icon)))
  );
};
const validGroup = (v: unknown): v is Group => {
  const g = v as Group;
  return (
    typeof g === 'object' &&
    g !== null &&
    typeof g.name === 'string' &&
    g.name.length <= 60 &&
    Number.isFinite(g.order)
  );
};

/** Settings inside are checked when the look is used, so one from a newer version is kept, not lost. */
const validLook = (v: unknown): v is Look => {
  const l = v as Look;
  return (
    typeof l === 'object' &&
    l !== null &&
    typeof l.name === 'string' &&
    l.name.length > 0 &&
    l.name.length <= 40 &&
    Number.isFinite(l.at) &&
    typeof l.s === 'object' &&
    l.s !== null &&
    !Array.isArray(l.s) &&
    JSON.stringify(l.s).length <= 4000
  );
};

/** Accepts only records this version understands. Used on everything that arrives from outside. */
export function validRecord(key: string, rec: unknown): rec is Rec {
  const r = rec as Rec;
  if (typeof r !== 'object' || r === null || !Number.isFinite(r.t) || key.length > 300) return false;
  const kind = key.slice(0, 2);
  const id = key.slice(2);
  if (!id) return false;
  if (kind === 's.') return isKey(id) && (r.v === null || isValid(id, r.v));
  if (r.v === null) return kind === 'p.' || kind === 'g.' || kind === 'h.' || kind === 'l.';
  if (kind === 'p.') return validPin(r.v);
  if (kind === 'g.') return validGroup(r.v);
  if (kind === 'l.') return validLook(r.v);
  if (kind === 'h.') return typeof r.v === 'string' && r.v.length <= 200;
  return false;
}

export function sanitize(input: unknown, now = Date.now()): Doc {
  const out: Doc = {};
  if (typeof input !== 'object' || input === null) return out;
  for (const [k, r] of Object.entries(input)) {
    if (!validRecord(k, r)) continue;
    if (r.v === null && now - r.t > TOMBSTONE_LIFE) continue;
    // A device with a wrong clock must not win forever.
    out[k] = { v: r.v, t: Math.min(r.t, now + DAY) };
  }
  return out;
}

const wins = (a: Rec, b: Rec) => (a.t !== b.t ? a.t > b.t : JSON.stringify(a.v) > JSON.stringify(b.v));

/** Merges `theirs` into `mine`. Commutative and idempotent. */
export function merge(mine: Doc, theirs: Doc): { doc: Doc; changed: string[] } {
  const changed: string[] = [];
  let doc = mine;
  for (const [k, r] of Object.entries(theirs)) {
    const cur = mine[k];
    if (cur && !wins(r, cur)) continue;
    if (!changed.length) doc = { ...mine };
    doc[k] = r;
    changed.push(k);
  }
  return { doc, changed };
}

/** The part of the document that may leave this device. */
export const shareable = (doc: Doc): Doc =>
  Object.fromEntries(
    Object.entries(doc).filter(
      ([k]) => !(k.startsWith('s.') && isKey(k.slice(2)) && isLocal(k.slice(2) as never)),
    ),
  );

/** Step-by-step migrations. `MIGRATIONS[n]` turns version n into n + 1. Never edit a shipped step. */
export const MIGRATIONS: Record<number, (d: Doc) => Doc> = {};

export function migrate(doc: unknown, from: number, steps = MIGRATIONS, to = DOC_VERSION): unknown {
  let d = doc;
  for (let v = from; v < to; v++) d = steps[v]?.(d as Doc) ?? d;
  return d;
}

export interface Backup {
  app: 'LucidTab';
  version: number;
  exported: string;
  records: Doc;
}

export const toBackup = (doc: Doc): Backup => ({
  app: 'LucidTab',
  version: DOC_VERSION,
  exported: new Date().toISOString(),
  records: Object.fromEntries(Object.entries(doc).filter(([, r]) => r.v !== null)),
});

export function fromBackup(raw: string): { doc: Doc; skipped: number } {
  let b: Backup;
  try {
    b = JSON.parse(raw);
  } catch {
    throw new Error('This file is not valid JSON.');
  }
  if (b?.app !== 'LucidTab' || typeof b.records !== 'object' || b.records === null)
    throw new Error('This is not a LucidTab backup.');
  if (typeof b.version !== 'number' || b.version > DOC_VERSION)
    throw new Error('This backup was made by a newer LucidTab. Update first, then import it.');
  const moved = migrate(b.records, b.version) as Doc;
  const doc = sanitize(moved);
  return { doc, skipped: Object.keys(moved).length - Object.keys(doc).length };
}
