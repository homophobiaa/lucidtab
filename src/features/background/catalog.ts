import { signal } from '@preact/signals';
import type { Settings } from '../../core/schema';
import data from './catalog.json';

export interface Picture {
  id: string;
  kind: 'photo' | 'painting';
  title: string;
  author: string;
  source: string;
  license: string;
  /** Average colour, painted before the file is decoded. */
  color: string;
  /** Bright-end luminance (0 to 1) behind the content; decides how strong the scrim must be. */
  lum: number;
  /** A 20 px preview as a data URL. */
  tiny: string;
  when: ('morning' | 'day' | 'evening' | 'night')[];
  /** CSS object-position that keeps the subject in frame. */
  focus: string;
}
export const PICTURES = data as Picture[];
export const PHOTOS = PICTURES.filter((p) => p.kind === 'photo');
export const PAINTINGS = PICTURES.filter((p) => p.kind === 'painting');
export const fileOf = (id: string, size: 'full' | 'mid' | 'thumb') =>
  `art/${id}${size === 'full' ? '' : size === 'mid' ? '-m' : '-t'}.${size === 'thumb' ? 'webp' : 'avif'}`;

export const GRADIENTS: Record<string, { name: string; css: string; lum: number }> = {
  dusk: {
    name: 'Dusk',
    lum: 0.2,
    css: 'radial-gradient(90% 80% at 15% 100%, #e0785a 0, #e0785a00 60%), radial-gradient(80% 90% at 90% 90%, #7d3f73 0, #7d3f7300 65%), linear-gradient(#141a33, #35305e)',
  },
  deep: {
    name: 'Deep water',
    lum: 0.12,
    css: 'radial-gradient(70% 90% at 80% 0, #1f8a94 0, #1f8a9400 65%), radial-gradient(90% 70% at 10% 100%, #0d3b66 0, #0d3b6600 70%), linear-gradient(#072534, #04121f)',
  },
  ember: {
    name: 'Ember',
    lum: 0.18,
    css: 'radial-gradient(70% 70% at 70% 110%, #ff8a3d 0, #ff8a3d00 60%), radial-gradient(90% 90% at 10% 110%, #a3262e 0, #a3262e00 65%), linear-gradient(#170d10, #2c1219)',
  },
  fern: {
    name: 'Fern',
    lum: 0.16,
    css: 'radial-gradient(80% 90% at 85% 100%, #7fae62 0, #7fae6200 60%), radial-gradient(80% 80% at 0 20%, #14554a 0, #14554a00 70%), linear-gradient(#0a1f1c, #12342a)',
  },
  mist: {
    name: 'Mist',
    lum: 0.3,
    css: 'radial-gradient(90% 70% at 30% 100%, #c3b7c9 0, #c3b7c900 65%), radial-gradient(80% 80% at 90% 10%, #6b8bab 0, #6b8bab00 65%), linear-gradient(#4c5f7a, #7a8399)',
  },
  graphite: {
    name: 'Graphite',
    lum: 0.05,
    css: 'radial-gradient(90% 90% at 50% 120%, #4a4f58 0, #4a4f5800 65%), linear-gradient(#0e0f12, #1b1d22)',
  },
};

export type LiveName = Settings['bgLive'];
export const LIVE: Record<LiveName, string> = {
  smoke: 'Smoke',
  jelly: 'Jelly',
  lava: 'Lava',
  silk: 'Silk',
  aurora: 'Northern lights',
  ink: 'Ink in water',
  rain: 'Rain on glass',
};
type LiveColors = [string, string, string, string];
/** Base colour first, then the three that mix. */
export const LIVE_COLORS: Record<
  Exclude<Settings['bgLiveColor'], 'own'>,
  { name: string; colors: LiveColors }
> = {
  sunset: { name: 'Sunset', colors: ['#160d1c', '#e2472f', '#8f2f7c', '#f59a4a'] },
  ocean: { name: 'Ocean', colors: ['#06131f', '#0f6fae', '#12968f', '#5a6be0'] },
  orchid: { name: 'Orchid', colors: ['#120d22', '#7a3fd0', '#d13f8e', '#3f6fe0'] },
  forest: { name: 'Forest', colors: ['#08150f', '#1f8a58', '#8fa93a', '#137a86'] },
  silver: { name: 'Silver', colors: ['#0e1013', '#6d7682', '#454c58', '#a3a9b3'] },
};
/** The chosen set, or the owner's three colours over a dark base made from them. */
export const liveColors = (s: Settings): LiveColors => {
  if (s.bgLiveColor !== 'own') return LIVE_COLORS[s.bgLiveColor].colors;
  const own = [s.bgLiveA, s.bgLiveB, s.bgLiveC] as const;
  const base = [1, 3, 5].map((i) => {
    const mean = own.reduce((a, c) => a + Number.parseInt(c.slice(i, i + 2), 16), 0) / 3;
    return Math.round(8 + mean * 0.08)
      .toString(16)
      .padStart(2, '0');
  });
  return [`#${base.join('')}`, ...own];
};
/** Shown before the first frame, and instead of it where the graphics card cannot help. */
export const liveCss = ([a, b, d, e]: LiveColors) => {
  return `radial-gradient(60% 70% at 25% 70%, ${b}99, transparent), radial-gradient(60% 70% at 75% 30%, ${d}99, transparent), radial-gradient(40% 50% at 60% 90%, ${e}66, transparent), ${a}`;
};

export const partOfDay = (h: number): Picture['when'][number] =>
  h < 5 || h >= 21 ? 'night' : h < 10 ? 'morning' : h < 17 ? 'day' : 'evening';

const SHIFT = 'lt.shift';
/** Bumped by "next background". Device-only, resets nothing. */
export const shift = signal(+(localStorage.getItem(SHIFT) ?? 0));
export const nextPicture = () => {
  shift.value += 1;
  localStorage.setItem(SHIFT, String(shift.value));
};
const perTab = (() => {
  // Advance once per page so every new tab differs, in an order that does not repeat too soon.
  const n = +(sessionStorage.getItem('lt.tab') ?? localStorage.getItem('lt.tabs') ?? 0);
  return n;
})();
export const countTab = () =>
  localStorage.setItem('lt.tabs', String(+(localStorage.getItem('lt.tabs') ?? 0) + 1));

export function choose(
  list: Picture[],
  chosen: string,
  o: Pick<Settings, 'rotate' | 'timeOfDay'>,
  now: Date,
  offset: number,
  tab = perTab,
): Picture {
  const fixed = list.find((p) => p.id === chosen);
  if (o.rotate === 'off') return fixed ?? (list[offset % list.length] as Picture);
  const fits = o.timeOfDay ? list.filter((p) => p.when.includes(partOfDay(now.getHours()))) : list;
  const pool = fits.length ? fits : list;
  const local = now.getTime() - now.getTimezoneOffset() * 60_000;
  const step = o.rotate === 'tab' ? tab : Math.floor(local / (o.rotate === 'hour' ? 36e5 : 864e5));
  return pool[(step + offset) % pool.length] as Picture;
}

/** Opacity of a black scrim that keeps white text at 4.5:1 over luminance `lum`. */
export const scrimFor = (lum: number): number => {
  const target = 0.175;
  return lum <= target ? 0 : Math.min(0.75, 1 - (target / lum) ** (1 / 2.2));
};
