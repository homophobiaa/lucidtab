/**
 * The single source of truth for every setting: default, validation and whether it leaves the device.
 * Settings are stored sparsely (only what differs from the default), so changing a default here
 * reaches everyone who has not chosen otherwise.
 */
type Rule<T> = { def: T; ok: (v: unknown) => v is T; local?: true };

const oneOf = <const T extends readonly (string | number)[]>(opts: T, def: T[number]): Rule<T[number]> => ({
  def,
  ok: (v): v is T[number] => (opts as readonly unknown[]).includes(v),
});
const flag = (def: boolean): Rule<boolean> => ({ def, ok: (v): v is boolean => typeof v === 'boolean' });
const range = (min: number, max: number, def: number): Rule<number> => ({
  def,
  ok: (v): v is number => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max,
});
const text = (max: number, def = ''): Rule<string> => ({
  def,
  ok: (v): v is string => typeof v === 'string' && v.length <= max,
});
const color = (def: string): Rule<string> => ({
  def,
  ok: (v): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v),
});
const local = <T>(r: Rule<T>): Rule<T> => ({ ...r, local: true });

export interface Place {
  name: string;
  lat: number;
  lon: number;
}

const place: Rule<Place | null> = {
  def: null,
  ok: (v): v is Place | null => {
    if (v === null) return true;
    const p = v as Place;
    return (
      typeof p === 'object' &&
      typeof p.name === 'string' &&
      p.name.length <= 120 &&
      Math.abs(p.lat) <= 90 &&
      Math.abs(p.lon) <= 180
    );
  },
};

export const TOOLS = ['favorites', 'history', 'downloads', 'extensions', 'appearance', 'settings'] as const;
export type Tool = (typeof TOOLS)[number];
const tools: Rule<Tool[]> = {
  def: ['favorites', 'history', 'downloads', 'extensions'],
  ok: (v): v is Tool[] => Array.isArray(v) && v.length <= TOOLS.length && v.every((x) => TOOLS.includes(x)),
};

export const SCHEMA = {
  // Look
  preset: oneOf(['lucid', 'editorial', 'atmosphere'], 'lucid'),
  mode: oneOf(['auto', 'light', 'dark'], 'auto'),
  palette: oneOf(['cobalt', 'moss', 'oxblood', 'graphite', 'marigold', 'lilac'], 'cobalt'),
  accent: {
    ...text(7),
    ok: (v): v is string => v === '' || (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)),
  },
  uiFont: oneOf(['onest', 'system'], 'onest'),
  displayFont: oneOf(['auto', 'serif', 'sans', 'system'], 'auto'),
  textScale: range(0.85, 1.3, 1),

  // Lucid scene
  climate: oneOf(['auto', 'dawn', 'noon', 'ember', 'moon', 'moss', 'mono'], 'auto'),
  scene: oneOf(['horizon', 'plain'], 'horizon'),

  // Atmosphere background
  bgKind: oneOf(['photo', 'live', 'gradient', 'solid', 'image', 'video'], 'photo'),
  bgLive: oneOf(['smoke', 'jelly', 'lava', 'silk', 'aurora', 'ink', 'rain'], 'smoke'),
  bgLiveColor: oneOf(['sunset', 'ocean', 'orchid', 'forest', 'silver', 'own'], 'sunset'),
  // Only used with 'own'.
  bgLiveA: color('#2f6fe0'),
  bgLiveB: color('#d13f8e'),
  bgLiveC: color('#f2a65a'),
  bgLiveSpeed: range(0.25, 2, 1),
  /** How strongly it answers the pointer. 0 leaves it alone. */
  bgLivePull: range(0, 2, 1),
  bgPhoto: text(60),
  bgGradient: text(40, 'dusk'),
  bgSolid: color('#1b2430'),
  bgDim: range(0, 80, 6),
  bgBlur: range(0, 40, 0),
  bgContrast: range(70, 130, 100),
  bgParallax: flag(true),
  rotate: oneOf(['off', 'tab', 'hour', 'day'], 'day'),
  timeOfDay: flag(false),

  // Editorial art
  artKind: oneOf(['abstract', 'painting', 'image', 'none'], 'painting'),
  artId: text(60),
  artSide: oneOf(['left', 'right'], 'left'),
  grain: flag(true),

  // Shortcuts
  scAuto: flag(true),
  scCount: range(0, 60, 24),
  scSize: oneOf(['small', 'medium', 'large'], 'medium'),
  scShape: oneOf(['tile', 'circle', 'plain'], 'tile'),
  scLabels: flag(true),
  scOrder: oneOf(['auto', 'manual'], 'auto'),
  scColumns: range(0, 14, 0),
  scNewTab: flag(false),
  scSharpIcons: flag(false),

  // Search
  seShow: flag(true),
  seEngine: oneOf(['default', 'google', 'bing', 'duckduckgo', 'custom'], 'default'),
  seCustomName: text(40, 'Custom'),
  seCustomUrl: {
    def: '',
    ok: (v): v is string =>
      v === '' ||
      (typeof v === 'string' && v.length < 500 && /^https?:\/\/\S+$/i.test(v) && v.includes('%s')),
  },
  seSuggest: local(oneOf(['off', 'google', 'bing', 'duckduckgo'], 'off')),
  seHistory: flag(true),
  seBookmarks: flag(true),
  seNewTab: flag(false),

  // Layout and widgets
  layoutY: oneOf(['high', 'center', 'low'], 'center'),
  tools,
  clock: flag(true),
  clockHours: oneOf(['auto', '12', '24'], 'auto'),
  clockSeconds: flag(false),
  date: flag(true),
  weather: flag(false),
  wxUnit: oneOf(['auto', 'c', 'f'], 'auto'),
  wxPlace: place,

  // Keyboard
  keyPalette: text(30, 'Ctrl+K'),
  keySearch: text(30, '/'),
  keySettings: text(30, 'Ctrl+,'),

  // Motion and accessibility
  motion: oneOf(['full', 'calm', 'off'], 'full'),
  saveBattery: flag(true),
  contrastMore: flag(false),
  solidPanels: flag(false),

  // This device
  browserSync: local(flag(true)),
  autoApply: local(flag(true)),
} satisfies Record<string, Rule<never> | Rule<unknown> | object>;

type Schema = typeof SCHEMA;
export type Key = keyof Schema;
export type Settings = { [K in Key]: Schema[K] extends { def: infer D } ? Widen<Schema[K], D> : never };
type Widen<R, D> = R extends { ok: (v: unknown) => v is infer T } ? T : D;

export const KEYS = Object.keys(SCHEMA) as Key[];
export const DEFAULTS = Object.fromEntries(KEYS.map((k) => [k, SCHEMA[k].def])) as unknown as Settings;

/** What a saved look holds: colours, type, backgrounds and art. Text size is about eyesight, so it stays put. */
export const LOOK_KEYS = KEYS.slice(0, KEYS.indexOf('grain') + 1).filter((k) => k !== 'textScale');

export const isKey = (k: string): k is Key => Object.hasOwn(SCHEMA, k);
export const isValid = (k: Key, v: unknown): boolean => (SCHEMA[k].ok as (v: unknown) => boolean)(v);
export const isLocal = (k: Key): boolean => 'local' in SCHEMA[k];
