import { computed } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import { settings } from '../../core/state';
import { clockHour } from '../../core/time';
import { motionLevel } from '../../ui/motion';
import { partOfDay } from './catalog';

export const climate = computed(() => {
  const c = settings.value.climate;
  if (c !== 'auto') return c;
  return { morning: 'dawn', day: 'noon', evening: 'ember', night: 'moon' }[partOfDay(clockHour.value)];
});

/** Bands of the reflection: how far each is pushed aside, and its thickness, growing with depth. */
const BANDS = [
  [0, 10],
  [-14, 13],
  [22, 17],
  [-34, 22],
  [30, 28],
  [-52, 36],
  [44, 46],
  [-30, 58],
] as const;

/**
 * The flagship scene: the LucidTab mark at the scale of a landscape. A disc of light stands on a
 * waterline and its reflection is cut into bands that drift apart. Everything here is a transform on
 * an already painted layer, so it costs the compositor and nothing else.
 */
export function Horizon() {
  const s = settings.value;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (motionLevel() !== 'full') return;
    let raf = 0;
    const f = (e: PointerEvent) => {
      if (raf || e.pointerType !== 'mouse') return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        ref.current?.style.setProperty('--px', (e.clientX / innerWidth - 0.5).toFixed(3));
        ref.current?.style.setProperty('--py', (e.clientY / innerHeight - 0.5).toFixed(3));
      });
    };
    addEventListener('pointermove', f, { passive: true });
    return () => {
      removeEventListener('pointermove', f);
      cancelAnimationFrame(raf);
    };
  }, [s.motion]);
  let y = 0;
  return (
    <div class="horizon" data-climate={climate.value} data-scene={s.scene} ref={ref}>
      <div class="hz-sky" />
      {s.scene === 'horizon' && (
        <>
          <div class="hz-glow" />
          <div class="hz-air">
            <div class="hz-disc" />
          </div>
          <div class="hz-water">
            {BANDS.map(([dx, h], i) => {
              const top = y;
              y += h;
              return (
                <div class="hz-band" key={dx} style={{ top, height: h + 0.6, '--dx': `${dx}px`, '--i': i }}>
                  <div class="hz-disc" style={{ '--top': `${top}px` }} />
                </div>
              );
            })}
          </div>
          <div class="hz-line" />
        </>
      )}
      {s.grain && <div class="grain" />}
    </div>
  );
}
