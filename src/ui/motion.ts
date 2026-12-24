import type { RefObject } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { settings } from '../core/state';

/**
 * The motion system. Springs are solved once and expressed as CSS `linear()` easings, so the browser
 * runs them on the compositor and CSS and scripted motion share exactly the same feel.
 */
function solve(stiffness: number, damping: number): { easing: string; ms: number } {
  const w0 = Math.sqrt(stiffness);
  const z = damping / (2 * w0);
  const wd = w0 * Math.sqrt(Math.max(1e-6, 1 - z * z));
  const x = (t: number) =>
    1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + ((z * w0) / wd) * Math.sin(wd * t));
  let end = 0.1;
  while (Math.exp(-z * w0 * end) > 0.0015) end += 0.01;
  const pts = Array.from({ length: 33 }, (_, i) => (i === 32 ? 1 : +x((end * i) / 32).toFixed(4)));
  return { easing: `linear(${pts.join(',')})`, ms: Math.round(end * 1000) };
}
export const SPRING = {
  snap: solve(900, 42),
  base: solve(420, 32),
  soft: solve(170, 24),
  bounce: solve(520, 24),
};

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
export const motionLevel = (): 'full' | 'calm' | 'off' =>
  reduced.matches ? 'off' : (settings.value.motion as 'full' | 'calm' | 'off');
export const moves = () => motionLevel() !== 'off';

export function installMotion(root: HTMLElement): void {
  for (const [k, s] of Object.entries(SPRING)) {
    root.style.setProperty(`--${k}`, s.easing);
    root.style.setProperty(`--${k}-ms`, `${s.ms}ms`);
  }
}

export const animate = (
  el: Element | null | undefined,
  frames: Keyframe[] | PropertyIndexedKeyframes,
  spring: keyof typeof SPRING = 'base',
  o: KeyframeAnimationOptions = {},
) =>
  el && moves()
    ? el.animate(frames, { duration: SPRING[spring].ms, easing: SPRING[spring].easing, ...o })
    : undefined;

/**
 * FLIP for lists. Children carrying `data-flip` glide from where they were to where they are now;
 * new ones grow in.
 */
export function useFlip(ref: RefObject<HTMLElement | null>, signature: string): void {
  const last = useRef<Map<string, DOMRect> | null>(null);
  const seen = useRef('');
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const items = [...el.querySelectorAll<HTMLElement>('[data-flip]')];
    const now = new Map(items.map((i) => [i.dataset.flip as string, rectOf(i)]));
    if (last.current && seen.current !== signature && moves()) {
      const before = last.current;
      items.forEach((i) => {
        const a = before.get(i.dataset.flip as string);
        const b = now.get(i.dataset.flip as string) as DOMRect;
        if (!a) {
          animate(i, { opacity: [0, 1], scale: ['0.6', '1'] }, 'bounce');
        } else if (Math.abs(a.x - b.x) > 1 || Math.abs(a.y - b.y) > 1) {
          animate(i, { translate: [`${a.x - b.x}px ${a.y - b.y}px`, '0 0'] }, 'base');
        }
      });
    }
    last.current = now;
    seen.current = signature;
  });
}
/** Layout position without the effect of running transforms. */
function rectOf(el: HTMLElement): DOMRect {
  return new DOMRect(el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight);
}

let recolored = 0;
/** Lets colours glide to new values. Can be called again at any moment. */
export function recolor(change: () => void): void {
  const d = document.documentElement.dataset;
  d.recolor = '';
  clearTimeout(recolored);
  recolored = window.setTimeout(() => delete d.recolor, 700);
  // The property transitions must be in effect before the values change.
  getComputedStyle(document.documentElement).getPropertyValue('--bg');
  change();
}

let running: ViewTransition | null = null;
let blocked = false;
// While a view transition runs, the page is a picture and swallows clicks. Finish at once and pass the click on.
addEventListener(
  'pointerdown',
  () => {
    blocked = !!running;
    running?.skipTransition();
  },
  true,
);
addEventListener(
  'click',
  (e) => {
    if (!blocked || e.target !== document.documentElement) return;
    blocked = false;
    document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('button, a, label, input')?.click();
  },
  true,
);

/** Runs a state change inside a view transition when motion is on. */
export function transition(change: () => void, kind: string): void {
  if (!moves() || !document.startViewTransition) {
    change();
    return;
  }
  document.documentElement.dataset.vt = kind;
  const t = document.startViewTransition(async () => {
    change();
    // Signals render on a microtask; give the DOM one turn before the snapshot.
    await new Promise((r) => setTimeout(r));
  });
  running = t;
  t.ready.catch(() => {});
  t.finished.finally(() => {
    if (running !== t) return;
    running = null;
    delete document.documentElement.dataset.vt;
  });
}

/** Keeps an element mounted while its exit plays. */
export async function playExit(
  el: Element | null,
  frames: PropertyIndexedKeyframes,
  ms = 140,
): Promise<void> {
  if (!el || !moves()) return;
  await el.animate(frames, { duration: ms, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {});
}
