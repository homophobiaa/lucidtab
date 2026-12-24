import { signal } from '@preact/signals';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { settings } from '../../core/state';
import { clockHour } from '../../core/time';
import { animate } from '../../ui/motion';

const now = signal(new Date());
let timer = 0;
/** One timer for the whole page, aligned to the next minute (or second), stopped while hidden. */
function tick(): void {
  clearTimeout(timer);
  now.value = new Date();
  clockHour.value = now.value.getHours();
  if (document.hidden) return;
  const unit = settings.peek().clockSeconds ? 1000 : 60_000;
  timer = window.setTimeout(tick, unit - (Date.now() % unit) + 15);
}
export function startClock(): void {
  tick();
  document.addEventListener('visibilitychange', tick);
  settings.subscribe((s) => {
    if (s.clockSeconds !== seconds) {
      seconds = s.clockSeconds;
      tick();
    }
  });
}
let seconds = false;

function Digit({ c }: { c: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const old = useRef(c);
  useLayoutEffect(() => {
    if (old.current === c) return;
    const ghost = document.createElement('span');
    ghost.className = 'digit-old';
    ghost.textContent = old.current;
    ref.current?.append(ghost);
    old.current = c;
    animate(ref.current?.firstElementChild, { translate: ['0 0.5em', '0 0'], opacity: [0, 1] }, 'base');
    const a = animate(ghost, { translate: ['0 0', '0 -0.5em'], opacity: [1, 0] }, 'base', {
      duration: 220,
      easing: 'ease-in',
    });
    (a?.finished ?? Promise.resolve()).finally(() => ghost.remove());
  }, [c]);
  return (
    <span class={/\d/.test(c) ? 'digit' : 'colon'} ref={ref}>
      <span>{c}</span>
    </span>
  );
}

export function Clock() {
  const s = settings.value;
  const d = now.value;
  const hour12 = s.clockHours === 'auto' ? undefined : s.clockHours === '12';
  const parts = new Intl.DateTimeFormat(navigator.language, {
    hour: hour12 ? 'numeric' : '2-digit',
    minute: '2-digit',
    second: s.clockSeconds ? '2-digit' : undefined,
    ...(hour12 === undefined ? {} : hour12 ? { hour12: true } : { hourCycle: 'h23' }),
  } as Intl.DateTimeFormatOptions).formatToParts(d);
  const period = parts.find((p) => p.type === 'dayPeriod')?.value;
  const text = parts
    .filter((p) => p.type !== 'dayPeriod')
    .map((p) => p.value)
    .join('')
    .replace(/\s*(ч\.?|h)\s*$/u, '')
    .trim();
  return (
    <time
      class="clock"
      role="img"
      dateTime={d.toISOString()}
      aria-label={text + (period ? ` ${period}` : '')}
    >
      {[...text].map((c, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: position is identity for a clock digit
        <Digit c={c} key={`${text.length}-${i}`} />
      ))}
      {period && <small>{period}</small>}
    </time>
  );
}
export function DateLine() {
  const d = now.value;
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(navigator.language, o).format(d);
  return (
    <span class="date">
      <b>{f({ weekday: 'long' })}</b> <span>{f({ day: 'numeric', month: 'long' })}</span>
    </span>
  );
}
