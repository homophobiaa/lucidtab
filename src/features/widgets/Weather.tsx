import { signal } from '@preact/signals';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { settings } from '../../core/state';
import { degrees, describe, refreshWeather, usesFahrenheit, weather, weatherState } from '../../core/weather';
import { Icon, type IconName } from '../../ui/icons';
import { animate, playExit } from '../../ui/motion';
import { openSettings } from '../../ui/surfaces';

const iconFor = (code: number, day: boolean): IconName => {
  const i = describe(code).icon as IconName;
  return i === 'clear' && !day ? 'moon' : i;
};
const isOpen = signal(false);

export function WeatherLine() {
  const s = settings.value;
  const w = weather.value;
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const go = () => {
      if (!document.hidden) void refreshWeather(settings.peek().wxPlace);
    };
    const idle = requestIdleCallback(go, { timeout: 2000 });
    const t = setInterval(go, 31 * 60_000);
    return () => {
      cancelIdleCallback(idle);
      clearInterval(t);
    };
  }, [s.wxPlace?.lat, s.wxPlace?.lon]);
  if (!s.wxPlace)
    return (
      <button type="button" class="weather" onClick={() => openSettings('widgets')}>
        <Icon name="partly" size={17} /> Set location
      </button>
    );
  if (!w)
    return (
      <span class="weather quiet" aria-live="polite">
        {weatherState.value === 'offline' ? 'Weather unavailable' : <span class="shimmer">Weather</span>}
      </span>
    );
  const f = usesFahrenheit(s.wxUnit);
  const old = Date.now() - w.at > 2 * 3600_000;
  return (
    <>
      <button
        type="button"
        ref={btn}
        class="weather"
        aria-expanded={isOpen.value}
        aria-label={`${describe(w.code).text}, ${degrees(w.temp, f)}. Show forecast`}
        onClick={() => {
          isOpen.value = !isOpen.value;
        }}
      >
        <span class="wx-icon" data-kind={describe(w.code).icon}>
          <Icon name={iconFor(w.code, w.day)} size={17} />
        </span>
        <b>{degrees(w.temp, f)}</b> <span>{describe(w.code).text}</span>
        {old && (
          <span class="quiet">
            ({new Date(w.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
          </span>
        )}
      </button>
      {isOpen.value && <Forecast anchor={btn.current} f={f} />}
    </>
  );
}

function Forecast({ anchor, f }: { anchor: HTMLElement | null; f: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const w = weather.value;
  const close = async () => {
    await playExit(ref.current, { opacity: 0, translate: '0 -4px' });
    isOpen.value = false;
  };
  useLayoutEffect(() => {
    const r = anchor?.getBoundingClientRect();
    const el = ref.current;
    if (!r || !el) return;
    setPos({
      left: Math.max(
        12,
        Math.min(innerWidth - el.offsetWidth - 12, r.left + r.width / 2 - el.offsetWidth / 2),
      ),
      top: Math.min(r.bottom + 10, innerHeight - el.offsetHeight - 12),
    });
    animate(el, { opacity: [0, 1], scale: ['0.92', '1'], translate: ['0 -8px', '0 0'] }, 'base');
  }, []);
  useEffect(() => {
    const out = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node) && !anchor?.contains(e.target as Node)) void close();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        void close();
        anchor?.focus();
      }
    };
    addEventListener('pointerdown', out);
    addEventListener('keydown', key);
    return () => {
      removeEventListener('pointerdown', out);
      removeEventListener('keydown', key);
    };
  }, []);
  if (!w) return null;
  const lo = Math.min(...w.days.map((d) => d.min));
  const hi = Math.max(...w.days.map((d) => d.max));
  const span = Math.max(1, hi - lo);
  return (
    <div
      class="forecast panel"
      ref={ref}
      role="dialog"
      aria-label="Forecast"
      style={pos ?? { left: 0, top: 0 }}
    >
      <header>
        <strong>{settings.value.wxPlace?.name}</strong>
        <span>
          Feels like {degrees(w.feels, f)}, wind {Math.round(w.wind)} km/h
        </span>
      </header>
      <ol class="hours">
        {w.hours
          .filter((_, i) => i % 2 === 1)
          .slice(0, 6)
          .map((h) => (
            <li key={h.t}>
              <span>{h.t.slice(11, 16)}</span>
              <Icon name={iconFor(h.code, h.day)} />
              <b>{degrees(h.temp, f)}</b>
            </li>
          ))}
      </ol>
      <ol class="days">
        {w.days.map((d, i) => (
          <li key={d.t}>
            <span>
              {i
                ? new Date(`${d.t}T12:00`).toLocaleDateString(navigator.language, { weekday: 'short' })
                : 'Today'}
            </span>
            <Icon name={iconFor(d.code, true)} />
            <span class="rain">{d.rain >= 20 ? `${d.rain}%` : ''}</span>
            <span class="low">{degrees(d.min, f)}</span>
            <i
              style={{
                '--a': `${((d.min - lo) / span) * 100}%`,
                '--b': `${((hi - d.max) / span) * 100}%`,
                '--n': i,
              }}
            />
            <b>{degrees(d.max, f)}</b>
          </li>
        ))}
      </ol>
      <footer>
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
          Weather data by Open-Meteo.com
        </a>
      </footer>
    </div>
  );
}
