import { signal } from '@preact/signals';
import type { CSSProperties } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { open, whereFrom } from '../../core/browser';
import { activeGroup, ready, tiles } from '../../core/sites';
import { doc, groups, hide, pins, removePin, settings, unhide, write } from '../../core/state';
import { reslot, type Tile } from '../../core/tiles';
import { prettyUrl } from '../../core/url';
import { Icon } from '../../ui/icons';
import { animate, moves, SPRING, useFlip } from '../../ui/motion';
import { Glide, Menu, type MenuItem, SiteIcon } from '../../ui/parts';
import { say } from '../../ui/surfaces';
import { type Draft, Editor } from './Editor';

export const editing = signal<Draft | null>(null);

// ---- Actions ------------------------------------------------------------------------------------

/** Puts back exactly the records that an action changed. */
export function undoable(keys: string[], act: () => void, text: string): void {
  const before = Object.fromEntries(keys.map((k) => [k, doc.value[k]?.v ?? null]));
  act();
  say(text, () => write(before));
}
export const pinTile = (t: Tile) => {
  const slot = settings.value.scOrder === 'manual' ? tiles.value.indexOf(t) : Object.keys(pins.value).length;
  write({ [`p.${freshId()}`]: { url: t.url, title: t.title, slot: Math.max(0, slot) } });
};
const freshId = () => crypto.randomUUID().slice(0, 13);
const unpin = (t: Tile) =>
  t.pin && undoable([`p.${t.pin}`], () => removePin(t.pin as string), `Unpinned ${t.title}`);
const hideTile = (t: Tile) => {
  hide(t.key, t.title);
  say(`Hidden ${t.title}`, () => unhide(t.key));
};

export function move(t: Tile, to: number): void {
  const list = tiles.value;
  const id = t.pin ?? freshId();
  const slots = reslot(list, t, to, id);
  const pinCount = list.filter((x) => x.pin).length;
  const changes: Record<string, unknown> = {};
  for (const [pid, slot] of Object.entries(slots)) {
    const cur = pins.value[pid];
    if (cur && cur.slot !== slot) changes[`p.${pid}`] = { ...cur, slot };
  }
  if (!t.pin) changes[`p.${id}`] = { url: t.url, title: t.title, slot: to };
  // Dropping past the pins only makes sense when positions are kept.
  const manual = !activeGroup.value && settings.value.scOrder === 'auto' && to >= pinCount + (t.pin ? 0 : 1);
  if (manual) changes['s.scOrder'] = 'manual';
  if (!Object.keys(changes).length) return;
  if (manual) undoable(Object.keys(changes), () => write(changes), 'Shortcuts now stay where you drop them');
  else write(changes);
}
const toGroup = (t: Tile, group: string) => {
  const slot = Object.values(pins.value).filter((p) => (p.group ?? '') === group).length;
  const cur = t.pin ? pins.value[t.pin] : undefined;
  write({
    [`p.${t.pin ?? freshId()}`]: {
      url: t.url,
      title: t.title,
      icon: cur?.icon,
      slot,
      group: group || undefined,
    },
  });
};

// ---- Layout -------------------------------------------------------------------------------------

/** Columns that fit and leave the last row as full as possible. */
export function columnsFor(count: number, max: number, min = 3): number {
  if (count <= max) return Math.max(1, count);
  let best = max;
  let bestGap = Number.POSITIVE_INFINITY;
  for (let c = max; c >= Math.max(min, Math.ceil(max * 0.66)); c--) {
    const gap = (c - (count % c)) % c;
    const cost = gap / c + (max - c) * 0.045;
    if (cost < bestGap) {
      bestGap = cost;
      best = c;
    }
  }
  return best;
}
const CELL = {
  lucid: { small: 142, medium: 168, large: 204 },
  atmosphere: { small: 88, medium: 104, large: 126 },
  editorial: { small: 200, medium: 220, large: 250 },
};

export function Shortcuts() {
  const s = settings.value;
  const list = tiles.value;
  const wrap = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLUListElement>(null);
  const [width, setWidth] = useState(() => Math.min(1120, innerWidth * 0.92));
  const [active, setActive] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; t: Tile } | null>(null);
  const [drag, setDrag] = useState<{ t: Tile; to: number } | null>(null);
  const [over, setOver] = useState<string | null>(null);

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const o = new ResizeObserver(([e]) => e && setWidth(e.contentRect.width));
    o.observe(el);
    return () => o.disconnect();
  }, []);

  const shown = drag ? moved(list, drag.t, drag.to) : list;
  const fit = Math.max(1, Math.floor(width / CELL[s.preset][s.scSize]));
  const max = s.scColumns
    ? Math.min(s.scColumns, Math.floor(width / 72))
    : Math.min(fit, s.preset === 'lucid' ? 7 : s.preset === 'editorial' ? 4 : 12);
  const adding = !drag && ready.value && shown.length < 6;
  const cells = shown.length + (adding ? 1 : 0);
  const cols = s.preset === 'editorial' ? Math.max(1, max) : columnsFor(cells, Math.max(1, max));
  const rows = Math.ceil(cells / cols);
  const signature = `${shown.map((t) => t.key).join()}|${cols}`;
  useFlip(grid, signature);

  const drop = useDrag({
    grid,
    list,
    onMove: (t, to, group) => {
      setOver(group);
      setDrag({ t, to });
    },
    onEnd: (t, to, group) => {
      setDrag(null);
      setOver(null);
      if (group !== null) toGroup(t, group);
      else if (to !== null && to !== list.indexOf(t)) move(t, to);
    },
  });

  const openMenu = (e: MouseEvent | KeyboardEvent, t: Tile) => {
    e.preventDefault();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const at =
      e instanceof MouseEvent && e.clientX
        ? { x: e.clientX, y: e.clientY }
        : { x: r.left + r.width / 2, y: r.bottom - 8 };
    setMenu({ ...at, t });
  };

  const key = (e: KeyboardEvent, t: Tile, i: number) => {
    if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) return openMenu(e, t);
    if (e.key === 'Delete') {
      e.preventDefault();
      t.pin ? unpin(t) : hideTile(t);
      return;
    }
    const vertical = s.preset === 'editorial';
    const step = {
      ArrowRight: vertical ? rows : 1,
      ArrowLeft: vertical ? -rows : -1,
      ArrowDown: vertical ? 1 : cols,
      ArrowUp: vertical ? -1 : -cols,
    }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    const to = i + step;
    if (e.altKey) {
      if (to >= 0 && to < list.length) {
        move(t, to);
        requestAnimationFrame(() => links()[to]?.focus());
      }
      return;
    }
    if (to < 0 && e.key === 'ArrowUp') document.querySelector<HTMLElement>('.search input')?.focus();
    else links()[to]?.focus();
  };
  const links = () => [...(grid.current?.querySelectorAll<HTMLElement>('.tile > a') ?? [])];

  if (!s.scCount && !groups.value.length) return null;
  return (
    <section
      class="shortcuts"
      aria-label="Shortcuts"
      ref={wrap}
      data-size={s.scSize}
      data-shape={s.scShape}
      data-labels={s.scLabels}
    >
      <GroupTabs over={over} />
      <ul
        ref={grid}
        class={`tiles${drag ? ' dragging' : ''}`}
        style={{ '--cols': cols, '--rows': rows, '--count': shown.length } as CSSProperties}
        onPointerLeave={() => setActive(null)}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
          e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
        }}
      >
        {s.preset !== 'atmosphere' && <Glide list={grid} active={`${active}|${signature}`} />}
        {shown.map((t, i) => (
          <li
            key={t.key}
            class={`tile${t.pin ? ' pinned' : ''}${drag?.t.key === t.key ? ' placeholder' : ''}`}
            data-flip={t.key}
            data-active={active === t.key && !drag}
            style={{ '--i': i, '--row': Math.floor(i / cols), '--col': i % cols } as CSSProperties}
          >
            <a
              href={t.url}
              draggable={false}
              title={`${t.title}\n${prettyUrl(t.url)}`}
              onPointerEnter={() => setActive(t.key)}
              onFocus={() => setActive(t.key)}
              onBlur={() => setActive(null)}
              onPointerDown={(e) => drop.start(e, t)}
              onClick={(e) => {
                e.preventDefault();
                if (drop.justDragged()) return;
                launch(e.currentTarget, t.url, e);
              }}
              onAuxClick={(e) => {
                if (e.button !== 1) return;
                e.preventDefault();
                launch(e.currentTarget, t.url, e);
              }}
              onContextMenu={(e) => openMenu(e, t)}
              onKeyDown={(e) => key(e, t, i)}
            >
              <span class="tile-icon">
                <SiteIcon
                  url={t.url}
                  title={t.title}
                  custom={t.icon}
                  size={iconSize(s.preset, s.scSize, s.scShape)}
                />
              </span>
              <span class="tile-name">{t.title}</span>
              {s.preset === 'editorial' && <span class="tile-url">{prettyUrl(t.url).split('/')[0]}</span>}
            </a>
          </li>
        ))}
        {adding && (
          <li class="tile add" key="add">
            <button
              type="button"
              onClick={() => {
                editing.value = {};
              }}
            >
              <span class="tile-icon">
                <Icon name="plus" size={20} />
              </span>
              <span class="tile-name">Add shortcut</span>
            </button>
          </li>
        )}
      </ul>
      {ready.value && !shown.length && !activeGroup.value && s.scAuto && (
        <p class="empty">Sites you visit often will appear here on their own.</p>
      )}
      {menu && <TileMenu {...menu} onClose={() => setMenu(null)} />}
      {editing.value && (
        <Editor
          draft={editing.value}
          onClose={() => {
            editing.value = null;
          }}
        />
      )}
    </section>
  );
}

const iconSize = (preset: keyof typeof CELL, size: 'small' | 'medium' | 'large', shape: string) => {
  if (preset === 'lucid') return { small: 16, medium: 20, large: 24 }[size];
  if (preset === 'editorial') return { small: 16, medium: 18, large: 22 }[size];
  const bare = shape === 'plain' ? 8 : 0;
  return { small: 22, medium: 28, large: 34 }[size] + bare;
};
const moved = (list: Tile[], t: Tile, to: number) => {
  const rest = list.filter((x) => x.key !== t.key);
  rest.splice(to, 0, t);
  return rest;
};

/** Navigates at once; the motion plays in the time the browser takes anyway. */
function launch(el: HTMLElement, url: string, e: MouseEvent): void {
  const where = whereFrom(e, settings.value.scNewTab);
  void open(url, where);
  animate(
    el.querySelector('.tile-icon'),
    { scale: ['1', '1.28', '1'], translate: ['0 0', '0 -5px', '0 0'] },
    'bounce',
  );
  if (where !== 'here' || !moves()) return;
  document.documentElement.dataset.leaving = '';
  setTimeout(() => delete document.documentElement.dataset.leaving, 1800);
}

// ---- Groups -------------------------------------------------------------------------------------

function GroupTabs({ over }: { over: string | null }) {
  const ref = useRef<HTMLDivElement>(null);
  if (!groups.value.length) return null;
  const all = [{ id: '', name: 'Frequent' }, ...groups.value];
  const cur = all.some((g) => g.id === activeGroup.value) ? activeGroup.value : '';
  return (
    <div class="groups" role="tablist" aria-label="Shortcut groups" ref={ref}>
      <Glide list={ref} active={`${cur}${all.map((g) => g.name)}`} />
      {all.map((g) => (
        <button
          type="button"
          key={g.id}
          role="tab"
          aria-selected={g.id === cur}
          data-active={g.id === cur}
          data-group={g.id}
          class={over === g.id ? 'over' : ''}
          onClick={() => {
            activeGroup.value = g.id;
          }}
        >
          {g.name}
        </button>
      ))}
    </div>
  );
}

// ---- Context menu -------------------------------------------------------------------------------

function TileMenu({ x, y, t, onClose }: { x: number; y: number; t: Tile; onClose: () => void }) {
  const items: MenuItem[] = [
    { label: 'Open in new tab', icon: 'tab', run: () => void open(t.url, 'background') },
    { label: 'Open in new window', icon: 'window', run: () => void open(t.url, 'window') },
    {
      label: 'Copy address',
      icon: 'link',
      run: () => void navigator.clipboard.writeText(t.url).then(() => say('Address copied')),
    },
    t.pin
      ? {
          label: 'Edit',
          icon: 'edit',
          sep: true,
          run: () => {
            editing.value = { id: t.pin, ...pins.value[t.pin as string] };
          },
        }
      : { label: 'Pin', icon: 'pin', sep: true, run: () => pinTile(t) },
    ...(t.pin
      ? []
      : [
          {
            label: 'Pin and edit',
            icon: 'edit',
            run: () => {
              editing.value = { url: t.url, title: t.title };
            },
          } as MenuItem,
        ]),
    {
      label: 'Add shortcut',
      icon: 'plus',
      run: () => {
        editing.value = { group: activeGroup.value || undefined };
      },
    },
    t.pin
      ? { label: 'Unpin', icon: 'trash', sep: true, danger: true, run: () => unpin(t) }
      : { label: 'Hide this site', icon: 'hide', sep: true, danger: true, run: () => hideTile(t) },
  ];
  return <Menu x={x} y={y} items={items} onClose={onClose} label={t.title} />;
}

// ---- Dragging -----------------------------------------------------------------------------------

/** Pointer-based drag. The tile lifts and follows the pointer while the others make room. */
function useDrag(o: {
  grid: { current: HTMLUListElement | null };
  list: Tile[];
  onMove: (t: Tile, to: number, group: string | null) => void;
  onEnd: (t: Tile, to: number | null, group: string | null) => void;
}) {
  const last = useRef(0);
  const cb = useRef(o);
  cb.current = o;
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  const start = (e: PointerEvent, t: Tile) => {
    if (e.button !== 0 || e.pointerType === 'touch') return;
    const el = (e.currentTarget as HTMLElement).closest('li') as HTMLElement;
    const box = el.getBoundingClientRect();
    const [x0, y0] = [e.clientX, e.clientY];
    let ghost: HTMLElement | null = null;
    let slots: DOMRect[] = [];
    let to = cb.current.list.indexOf(t);
    let group: string | null = null;
    const move = (ev: PointerEvent) => {
      const [dx, dy] = [ev.clientX - x0, ev.clientY - y0];
      if (!ghost) {
        if (Math.hypot(dx, dy) < 6) return;
        slots = [...(cb.current.grid.current?.querySelectorAll('li[data-flip]') ?? [])].map((n) =>
          n.getBoundingClientRect(),
        );
        ghost = el.cloneNode(true) as HTMLElement;
        ghost.classList.add('ghost');
        ghost.removeAttribute('data-flip');
        Object.assign(ghost.style, {
          left: `${box.left}px`,
          top: `${box.top}px`,
          width: `${box.width}px`,
          height: `${box.height}px`,
        });
        const host = document.createElement('div');
        host.className = 'shortcuts ghost-host';
        for (const a of ['size', 'shape', 'labels'])
          host.dataset[a] = (el.closest('.shortcuts') as HTMLElement).dataset[a];
        host.append(ghost);
        document.querySelector('.stage')?.append(host);
        animate(ghost, { scale: ['1', '1.06'] }, 'bounce', { fill: 'forwards' });
        document.documentElement.dataset.dragging = '';
      }
      ghost.style.translate = `${dx}px ${dy}px`;
      ghost.style.rotate = `${Math.max(-4, Math.min(4, ev.movementX * 0.4))}deg`;
      group =
        (
          document.elementsFromPoint(ev.clientX, ev.clientY).find((n) => n.hasAttribute('data-group')) as
            | HTMLElement
            | undefined
        )?.dataset.group ?? null;
      const [cx, cy] = [box.left + box.width / 2 + dx, box.top + box.height / 2 + dy];
      let best = Number.POSITIVE_INFINITY;
      slots.forEach((r, i) => {
        const d = Math.hypot(r.left + r.width / 2 - cx, r.top + r.height / 2 - cy);
        if (d < best) {
          best = d;
          to = i;
        }
      });
      cb.current.onMove(t, to, group);
    };
    const finish = (commit: boolean) => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', cancel);
      removeEventListener('keydown', esc, true);
      stop.current = null;
      if (!ghost) return;
      last.current = Date.now();
      delete document.documentElement.dataset.dragging;
      const g = ghost;
      const target = slots[to] as DOMRect;
      const from = g.getBoundingClientRect();
      cb.current.onEnd(t, commit && group === null ? to : null, commit ? group : null);
      const land = commit && group === null ? target : box;
      const host = g.parentElement;
      if (!moves()) return host?.remove();
      g.style.translate = '';
      g.style.rotate = '';
      g.animate(
        {
          translate: [
            `${from.left - box.left}px ${from.top - box.top}px`,
            `${land.left - box.left}px ${land.top - box.top}px`,
          ],
          scale: ['1.06', '1'],
          opacity: group !== null ? [1, 0] : [1, 1],
        },
        { duration: SPRING.snap.ms, easing: SPRING.snap.easing },
      ).finished.finally(() => host?.remove());
    };
    const up = () => finish(true);
    const cancel = () => finish(false);
    const esc = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && ghost) {
        ev.stopPropagation();
        finish(false);
      }
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', cancel);
    addEventListener('keydown', esc, true);
    stop.current = cancel;
  };
  return { start, justDragged: () => Date.now() - last.current < 120 };
}
