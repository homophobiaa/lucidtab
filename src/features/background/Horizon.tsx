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

/**
 * Glints on still water: [depth, width, height], as parts of the disc's radius. They follow the disc's own
 * outline and spread evenly with perspective, so they read as light lying on water.
 */
const GLINTS = Array.from({ length: 9 }, (_, i) => {
  const y = 0.05 + 0.85 * ((i + 0.4) / 9) ** 1.45;
  return [y, 1.5 * Math.sqrt(1 - y * y), 0.007 + 0.02 * y] as const;
});

/**
 * The flagship scene: a disc of light standing on a waterline, mirrored in calm water. Everything that moves
 * is a transform on an already painted layer, so it costs the compositor and nothing else.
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
            <div class="hz-disc" />
            <div class="hz-disc hz-deep" />
            {GLINTS.map(([y, w, h], i) => (
              <i class="hz-glint" key={y} style={{ '--y': y, '--w': w, '--h': h, '--i': i }} />
            ))}
          </div>
          <div class="hz-line" />
        </>
      )}
      {s.grain && <div class="grain" />}
    </div>
  );
}
