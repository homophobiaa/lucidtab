import { signal } from '@preact/signals';
import type { Place } from './schema';

/** Weather from Open-Meteo: no key, no account. Coordinates are rounded to about a kilometre. */
export interface Weather {
  at: number;
  place: string;
  temp: number;
  feels: number;
  code: number;
  day: boolean;
  wind: number;
  hours: { t: string; temp: number; code: number; day: boolean }[];
  days: { t: string; min: number; max: number; code: number; rain: number }[];
}
const KEY = 'lt.weather';
const FRESH = 30 * 60_000;
const STALE = 12 * 3600_000;
const read = (): Weather | null => {
  try {
    const w = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Weather | null;
    return w && Date.now() - w.at < STALE ? w : null;
  } catch {
    return null;
  }
};
export const weather = signal<Weather | null>(read());
export const weatherState = signal<'idle' | 'loading' | 'offline'>('idle');
const id = (p: Place) => `${p.lat.toFixed(2)},${p.lon.toFixed(2)}`;

export async function refreshWeather(p: Place | null): Promise<void> {
  if (!p) {
    weather.value = null;
    return;
  }
  const cur = weather.value;
  if (cur && cur.place !== id(p)) weather.value = null;
  else if (cur && Date.now() - cur.at < FRESH) return;
  weatherState.value = 'loading';
  try {
    const q = new URLSearchParams({
      latitude: p.lat.toFixed(2),
      longitude: p.lon.toFixed(2),
      current: 'temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m',
      hourly: 'temperature_2m,weather_code,is_day',
      daily: 'temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max',
      timezone: 'auto',
      forecast_days: '5',
      forecast_hours: '13',
    });
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`, {
      signal: AbortSignal.timeout(9000),
      credentials: 'omit',
    });
    if (!r.ok) throw new Error(String(r.status));
    const d = await r.json();
    const w: Weather = {
      at: Date.now(),
      place: id(p),
      temp: d.current.temperature_2m,
      feels: d.current.apparent_temperature,
      code: d.current.weather_code,
      day: d.current.is_day === 1,
      wind: d.current.wind_speed_10m,
      hours: d.hourly.time.map((t: string, i: number) => ({
        t,
        temp: d.hourly.temperature_2m[i],
        code: d.hourly.weather_code[i],
        day: d.hourly.is_day[i] === 1,
      })),
      days: d.daily.time.map((t: string, i: number) => ({
        t,
        max: d.daily.temperature_2m_max[i],
        min: d.daily.temperature_2m_min[i],
        code: d.daily.weather_code[i],
        rain: d.daily.precipitation_probability_max[i] ?? 0,
      })),
    };
    localStorage.setItem(KEY, JSON.stringify(w));
    weather.value = w;
    weatherState.value = 'idle';
  } catch {
    // Keep showing the last reading; it says how old it is.
    weatherState.value = 'offline';
  }
}

export async function findPlaces(q: string): Promise<(Place & { detail: string })[]> {
  const r = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?${new URLSearchParams({ name: q, count: '6', language: navigator.language.slice(0, 2) })}`,
    { signal: AbortSignal.timeout(9000), credentials: 'omit' },
  );
  const d = await r.json();
  return (d.results ?? []).map(
    (x: { name: string; latitude: number; longitude: number; admin1?: string; country?: string }) => ({
      name: x.name,
      lat: x.latitude,
      lon: x.longitude,
      detail: [x.admin1, x.country].filter(Boolean).join(', '),
    }),
  );
}
export const locate = () =>
  new Promise<Place>((ok, no) => {
    // The browser's own limit does not count the time a question stays open.
    const late = setTimeout(() => no(new Error('Your location did not arrive in time.')), 20_000);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        clearTimeout(late);
        ok({
          name: 'Current location',
          lat: +p.coords.latitude.toFixed(2),
          lon: +p.coords.longitude.toFixed(2),
        });
      },
      (e) => {
        clearTimeout(late);
        no(
          new Error(
            e.code === 1
              ? 'Location is blocked. Check Privacy & security, Location, in Windows settings.'
              : 'Windows could not find your location.',
          ),
        );
      },
      { timeout: 12_000, maximumAge: 36e5 },
    );
  });
/** The city this computer's clock is set to, to offer when the location is not available. */
export const clockCity = () =>
  (Intl.DateTimeFormat().resolvedOptions().timeZone.split('/').at(-1) ?? '').replaceAll('_', ' ');

export const usesFahrenheit = (u: 'auto' | 'c' | 'f') =>
  u === 'f' || (u === 'auto' && /-(US|BS|BZ|KY|PW|LR|FM|MH)$/i.test(navigator.language));
export const degrees = (c: number, f: boolean) =>
  `${Math.round(f ? (c * 9) / 5 + 32 : c)}°`.replace('-0°', '0°');

const NAMES: [number[], string, string][] = [
  [[0], 'Clear', 'clear'],
  [[1], 'Mostly clear', 'clear'],
  [[2], 'Partly cloudy', 'partly'],
  [[3], 'Overcast', 'cloud'],
  [[45, 48], 'Fog', 'fog'],
  [[51, 53, 55, 56, 57], 'Drizzle', 'rain'],
  [[61, 80], 'Light rain', 'rain'],
  [[63, 81], 'Rain', 'rain'],
  [[65, 82, 66, 67], 'Heavy rain', 'rain'],
  [[71, 73, 77, 85], 'Snow', 'snow'],
  [[75, 86], 'Heavy snow', 'snow'],
  [[95, 96, 99], 'Thunderstorm', 'storm'],
];
export const describe = (code: number) => {
  const n = NAMES.find(([c]) => c.includes(code));
  return { text: n?.[1] ?? 'Unknown', icon: n?.[2] ?? 'cloud' };
};
