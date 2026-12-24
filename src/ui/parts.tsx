import type { ComponentChildren, JSX, RefObject } from 'preact';
import { createPortal } from 'preact/compat';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { faviconUrl } from '../core/browser';
import { settings } from '../core/state';
import { hostOf } from '../core/url';
import { Icon, type IconName } from './icons';
import { animate, playExit } from './motion';

// ---- Site icons ---------------------------------------------------------------------------------

const KNOWN = 'lt.icons';
/** What we learned about a site's icon: none at all, or one that vanishes on a pale or dark surface. */
type Kind = 'ok' | 'none' | 'pale' | 'dark';
const known: Record<string, Kind> = (() => {
  try {
    return JSON.parse(localStorage.getItem(KNOWN) ?? '{}');
  } catch {
    return {};
  }
})();
let generic: Promise<string> | undefined;
const read = async (url: string) => {
  const blob = await (await fetch(faviconUrl(url, 32))).blob();
  const b = new Uint8Array(await blob.arrayBuffer());
  return { blob, print: `${b.length}:${b.slice(-60).join()}` };
};
async function classify(url: string): Promise<Kind> {
  // The browser answers with a grey globe when it has no icon. Recognise it and draw a letter instead.
  generic ??= read('https://no-such-site.invalid/').then((r) => r.print);
  try {
    const { blob, print } = await read(url);
    if (print === (await generic)) return 'none';
    const g = new OffscreenCanvas(16, 16).getContext('2d', { willReadFrequently: true });
    if (!g) return 'ok';
    g.drawImage(await createImageBitmap(blob), 0, 0, 16, 16);
    const d = g.getImageData(0, 0, 16, 16).data;
    let [n, sum, min, max] = [0, 0, 255, 0];
    for (let i = 0; i < d.length; i += 4) {
      if ((d[i + 3] ?? 0) < 128) continue;
      const l = 0.21 * (d[i] ?? 0) + 0.72 * (d[i + 1] ?? 0) + 0.07 * (d[i + 2] ?? 0);
      n++;
      sum += l;
      min = Math.min(min, l);
      max = Math.max(max, l);
    }
    if (!n || n > 225) return 'ok';
    return sum / n > 225 && min > 150 ? 'pale' : sum / n < 45 && max < 120 ? 'dark' : 'ok';
  } catch {
    return 'none';
  }
}
const hue = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

export function SiteIcon({
  url,
  title,
  custom,
  size,
}: {
  url: string;
  title: string;
  custom?: string;
  size: number;
}) {
  const host = hostOf(url) || url;
  const [kind, setKind] = useState<Kind>(() => known[host] ?? 'ok');
  const [sharpFailed, setSharpFailed] = useState(false);
  useEffect(() => {
    if (custom || !faviconUrl(url)) return;
    let live = true;
    void classify(url).then((k) => {
      if (known[host] !== k) {
        known[host] = k;
        localStorage.setItem(KNOWN, JSON.stringify(Object.fromEntries(Object.entries(known).slice(-300))));
      }
      if (live) setKind(k);
    });
    return () => {
      live = false;
    };
  }, [url, custom]);
  const box = { width: size, height: size };
  if (custom) return <img class="site-icon" src={custom} style={box} alt="" draggable={false} />;
  const web = /^https?:/.test(url);
  if (settings.value.scSharpIcons && web && !sharpFailed)
    return (
      <img
        class="site-icon sharp"
        src={`${new URL(url).origin}/apple-touch-icon.png`}
        style={box}
        alt=""
        draggable={false}
        referrerpolicy="no-referrer"
        onError={() => setSharpFailed(true)}
      />
    );
  if (kind === 'none' || !faviconUrl(url)) {
    const letter = [...(title.trim() || host)].find((c) => /[\p{L}\p{N}]/u.test(c)) ?? '·';
    return (
      <span
        class="site-icon letter"
        style={{ ...box, fontSize: size * 0.56, '--h': hue(host) }}
        aria-hidden="true"
      >
        {letter.toUpperCase()}
      </span>
    );
  }
  return <img class={`site-icon ${kind}`} src={faviconUrl(url)} style={box} alt="" draggable={false} />;
}

// ---- Gliding highlight --------------------------------------------------------------------------

/** One highlight that travels to the active row, instead of rows lighting up separately. */
export function Glide({ list, active }: { list: RefObject<HTMLElement | null>; active: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useLayoutEffect(() => {
    const el = ref.current;
    const row = list.current?.querySelector<HTMLElement>('[data-active="true"]');
    if (!el) return;
    el.style.opacity = row ? '1' : '0';
    if (!row) return;
    if (first.current) el.style.transition = 'none';
    el.style.transform = `translate(${row.offsetLeft}px, ${row.offsetTop}px)`;
    el.style.width = `${row.offsetWidth}px`;
    el.style.height = `${row.offsetHeight}px`;
    if (first.current) {
      void el.offsetWidth;
      el.style.transition = '';
      first.current = false;
    }
  }, [active]);
  return <div class="glide" ref={ref} aria-hidden="true" />;
}

// ---- Menu ---------------------------------------------------------------------------------------

export interface MenuItem {
  label: string;
  icon?: IconName;
  run: () => void;
  danger?: boolean;
  keys?: string;
  sep?: boolean;
}
export function Menu({
  x,
  y,
  items,
  onClose,
  label,
}: {
  x: number;
  y: number;
  items: MenuItem[];
  onClose: () => void;
  label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const back = useRef(document.activeElement as HTMLElement | null);
  const close = async (after?: () => void) => {
    after?.();
    await playExit(ref.current, { opacity: 0, scale: 0.97 }, 90);
    onClose();
    if (!after) back.current?.focus({ preventScroll: true });
  };
  useLayoutEffect(() => {
    const el = ref.current as HTMLDivElement;
    const left = x + el.offsetWidth > innerWidth - 8 ? Math.max(8, x - el.offsetWidth) : x;
    const top = y + el.offsetHeight > innerHeight - 8 ? Math.max(8, innerHeight - el.offsetHeight - 8) : y;
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    el.style.transformOrigin = `${x - left}px ${y - top}px`;
    animate(el, { opacity: [0, 1], scale: ['0.86', '1'] }, 'snap');
    el.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    const out = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) void close();
    };
    const gone = () => onClose();
    addEventListener('pointerdown', out, true);
    addEventListener('resize', gone);
    addEventListener('blur', gone);
    return () => {
      removeEventListener('pointerdown', out, true);
      removeEventListener('resize', gone);
      removeEventListener('blur', gone);
    };
  }, []);
  const key = (e: KeyboardEvent) => {
    const n = items.length;
    const to = { ArrowDown: (active + 1) % n, ArrowUp: (active + n - 1) % n, Home: 0, End: n - 1 }[e.key];
    if (to !== undefined) setActive(to);
    else if (e.key === 'Enter' || e.key === ' ') void close(items[active]?.run);
    else if (e.key === 'Escape' || e.key === 'Tab') void close();
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  return createPortal(
    <div
      class="menu panel"
      role="menu"
      aria-label={label}
      tabIndex={-1}
      ref={ref}
      onKeyDown={key}
      aria-activedescendant={`mi-${active}`}
    >
      <Glide list={ref} active={`${active}`} />
      {items.map((it, i) => (
        <div
          key={it.label}
          id={`mi-${i}`}
          role="menuitem"
          tabIndex={-1}
          class={`menu-item${it.danger ? ' danger' : ''}${it.sep ? ' sep' : ''}`}
          data-active={i === active}
          onPointerMove={() => i !== active && setActive(i)}
          onClick={() => void close(it.run)}
        >
          {it.icon && <Icon name={it.icon} size={16} />}
          <span>{it.label}</span>
          {it.keys && <kbd>{it.keys}</kbd>}
        </div>
      ))}
    </div>,
    document.body,
  );
}

// ---- Dialog -------------------------------------------------------------------------------------

export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: (close: () => void) => ComponentChildren;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const close = async () => {
    const d = ref.current;
    await playExit(d, { opacity: 0, translate: '0 6px', scale: 0.98 }, 110);
    d?.close();
    onClose();
  };
  useLayoutEffect(() => {
    ref.current?.showModal();
    animate(ref.current, { opacity: [0, 1], scale: ['0.94', '1'], translate: ['0 10px', '0 0'] }, 'base');
  }, []);
  return createPortal(
    <dialog
      class="dialog panel"
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        void close();
      }}
      onPointerDown={(e) => e.target === ref.current && void close()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div class="dialog-body">
        <h2 id={id}>{title}</h2>
        {children(close)}
      </div>
    </dialog>,
    document.body,
  );
}

// ---- Controls -----------------------------------------------------------------------------------

export const Switch = ({
  on,
  set,
  label,
  id,
}: {
  on: boolean;
  set: (v: boolean) => void;
  label: string;
  id?: string;
}) => (
  <button
    type="button"
    id={id}
    class="switch"
    role="switch"
    aria-checked={on}
    aria-label={label}
    onClick={() => set(!on)}
  >
    <span />
  </button>
);

export function Segmented<T extends string>({
  value,
  options,
  set,
  label,
}: {
  value: T;
  options: readonly (readonly [T, string])[];
  set: (v: T) => void;
  label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const key = (e: KeyboardEvent) => {
    const i = options.findIndex(([v]) => v === value);
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const n = (i + d + options.length) % options.length;
    set((options[n] as readonly [T, string])[0]);
    (ref.current?.querySelectorAll('button')[n] as HTMLElement | undefined)?.focus();
  };
  return (
    <div class="segmented" role="radiogroup" aria-label={label} ref={ref} onKeyDown={key}>
      <Glide list={ref} active={value} />
      {options.map(([v, name]) => (
        <button
          type="button"
          key={v}
          role="radio"
          aria-checked={v === value}
          tabIndex={v === value ? 0 : -1}
          data-active={v === value}
          onClick={() => set(v)}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

export function Slider({
  value,
  min,
  max,
  step = 1,
  set,
  label,
  show,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  set: (v: number) => void;
  label: string;
  show?: (v: number) => string;
}) {
  return (
    <div class="slider">
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        style={{ '--p': `${((value - min) / (max - min)) * 100}%` }}
        onInput={(e) => set(+e.currentTarget.value)}
      />
      <output>{show ? show(value) : value}</output>
    </div>
  );
}

export const IconButton = ({
  icon,
  label,
  size,
  ...rest
}: { icon: IconName; label: string; size?: number } & JSX.IntrinsicElements['button']) => (
  <button type="button" class="icon-button" aria-label={label} data-tip={label} {...rest}>
    <Icon name={icon} size={size} />
  </button>
);

/** Marks the matched characters of a result. */
export function Marked({ text, at }: { text: string; at?: number[] }) {
  if (!at?.length) return <>{text}</>;
  const on = new Set(at);
  const out: ComponentChildren[] = [];
  let run = '';
  let hit = false;
  [...Array(text.length).keys()].forEach((i) => {
    if (on.has(i) !== hit) {
      if (run) out.push(hit ? <mark>{run}</mark> : run);
      run = '';
      hit = on.has(i);
    }
    run += text[i];
  });
  if (run) out.push(hit ? <mark>{run}</mark> : run);
  return <>{out}</>;
}
