import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { whereFrom } from '../../core/browser';
import { BROWSER } from '../../core/which';
import { Icon } from '../../ui/icons';
import { animate, playExit } from '../../ui/motion';
import { Glide, Marked, SiteIcon } from '../../ui/parts';
import {
  type Actions,
  find,
  type Item,
  type Loaded,
  loadAll,
  SCOPE_NAMES,
  SCOPES,
  type Scope,
} from './source';

export function Palette({
  actions,
  onClose,
  bare = false,
}: {
  actions: Actions;
  onClose: () => void;
  bare?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const back = useRef(document.activeElement as HTMLElement | null);
  const [data, setData] = useState<Loaded>({ tabs: [], closed: [], marks: [] });
  const [q, setQ] = useState('');
  const [scope, setScope] = useState<Scope>('all');
  const [items, setItems] = useState<Item[]>([]);
  const [active, setActive] = useState(0);
  const byKey = useRef(false);
  const [loading, setLoading] = useState(true);

  const reload = () =>
    loadAll().then((d) => {
      setData(d);
      setLoading(false);
    });
  useEffect(() => void reload(), []);
  useEffect(() => {
    let live = true;
    void find(q, scope, data, actions).then((r) => {
      if (!live) return;
      setItems(r);
      setActive((a) => Math.min(a, Math.max(0, r.length - 1)));
    });
    return () => {
      live = false;
    };
  }, [q, scope, data]);

  useLayoutEffect(() => {
    input.current?.focus();
    if (bare) return;
    animate(box.current, { opacity: [0, 1], scale: ['0.94', '1'], translate: ['0 -14px', '0 0'] }, 'base');
    animate(veil.current, { opacity: [0, 1] }, 'base', { duration: 200, easing: 'ease-out' });
  }, []);
  useLayoutEffect(() => {
    if (byKey.current)
      list.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active]);
  // The panel breathes with its content.
  useLayoutEffect(() => {
    const el = list.current;
    if (el && !bare) (el.parentElement as HTMLElement).style.height = `${Math.min(el.scrollHeight, 416)}px`;
  });

  const close = async (focus = true) => {
    void playExit(veil.current, { opacity: 0 }, 130);
    await playExit(box.current, { opacity: 0, scale: 0.97, translate: '0 -8px' }, 120);
    onClose();
    if (focus) back.current?.focus({ preventScroll: true });
  };
  const run = async (it: Item | undefined, e: KeyboardEvent | MouseEvent) => {
    if (!it) return;
    const where = whereFrom(e);
    if (!bare) await close(false);
    await it.run(where);
    if (bare) window.close();
  };
  const remove = async (it: Item | undefined) => {
    if (!it?.remove) return;
    await it.remove.run();
    await reload();
  };
  const cycle = (d: number) => {
    setScope(SCOPES[(SCOPES.indexOf(scope) + d + SCOPES.length) % SCOPES.length] as Scope);
    setActive(0);
  };
  const key = (e: KeyboardEvent) => {
    if (e.isComposing) return;
    byKey.current = true;
    const n = items.length;
    if (e.key === 'ArrowDown') setActive(n ? (active + 1) % n : 0);
    else if (e.key === 'ArrowUp') setActive(n ? (active + n - 1) % n : 0);
    else if (e.key === 'PageDown') setActive(Math.min(n - 1, active + 8));
    else if (e.key === 'PageUp') setActive(Math.max(0, active - 8));
    else if (e.key === 'Enter') void run(items[active], e);
    else if (e.key === 'Tab') cycle(e.shiftKey ? -1 : 1);
    else if (e.key === 'Delete' && e.shiftKey) void remove(items[active]);
    else if (e.key === 'Escape') {
      if (q) setQ('');
      else if (bare) window.close();
      else void close();
    } else {
      e.stopPropagation();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
  };

  const cur = items[active];
  let last = '';
  const body = (
    <div
      class={`palette${bare ? ' bare' : ' panel'}`}
      ref={box}
      role="dialog"
      aria-modal={!bare}
      aria-label="Command palette"
      onKeyDown={key}
    >
      <div class="palette-top">
        <Icon name="search" size={19} />
        <input
          ref={input}
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-list"
          aria-activedescendant={cur ? `pi-${active}` : undefined}
          aria-label={`Search tabs, ${BROWSER.bookmarks.toLowerCase()}, history and actions`}
          placeholder={`Search tabs, ${BROWSER.bookmarks.toLowerCase()}, history, actions`}
          autocomplete="off"
          spellcheck={false}
          value={q}
          onInput={(e) => {
            setQ(e.currentTarget.value);
            setActive(0);
          }}
        />
      </div>
      <div class="palette-scopes" role="tablist" aria-label="Categories" ref={tabs}>
        <Glide list={tabs} active={scope} />
        {SCOPES.map((s) => (
          <button
            type="button"
            key={s}
            role="tab"
            tabIndex={-1}
            aria-selected={s === scope}
            data-active={s === scope}
            onClick={() => {
              setScope(s);
              setActive(0);
              input.current?.focus();
            }}
          >
            {SCOPE_NAMES[s]}
          </button>
        ))}
      </div>
      <div class="palette-body">
        <div
          class="palette-list"
          id="palette-list"
          role="listbox"
          aria-label="Results"
          ref={list}
          onScroll={() => {}}
        >
          <Glide list={list} active={`${active}|${items.length}|${scope}|${cur?.id}`} />
          {items.map((it, i) => {
            const head = it.group !== last && (scope === 'all' || i === 0) ? it.group : '';
            last = it.group;
            return [
              head && scope === 'all' && (
                <div class="palette-head" key={`h-${head}`} role="presentation">
                  {head}
                </div>
              ),
              <div
                key={it.id}
                id={`pi-${i}`}
                role="option"
                tabIndex={-1}
                class="palette-item"
                aria-selected={i === active}
                data-active={i === active}
                onPointerMove={() => {
                  byKey.current = false;
                  if (i !== active) setActive(i);
                }}
                onClick={(e) => void run(it, e)}
                onAuxClick={(e) => e.button === 1 && void run(it, e)}
              >
                <span class="hint-icon">
                  {it.icon ? (
                    <Icon name={it.icon} size={17} />
                  ) : (
                    <SiteIcon url={it.url ?? ''} title={it.title} size={17} />
                  )}
                </span>
                <span class="palette-title">
                  <Marked text={it.title} at={it.at} />
                </span>
                {it.sub && <span class="palette-sub">{it.sub}</span>}
                {it.hint && <span class="palette-hint">{it.hint}</span>}
              </div>,
            ];
          })}
          {!items.length && (
            <p class="palette-empty">{loading ? '' : q ? 'Nothing matches.' : 'Nothing here yet.'}</p>
          )}
        </div>
      </div>
      <footer class="palette-foot">
        <span>
          <kbd>Tab</kbd> category
        </span>
        {cur?.remove && (
          <span>
            <kbd>Shift+Del</kbd> {cur.remove.label.toLowerCase()}
          </span>
        )}
        <span class="grow" />
        {cur?.url && !cur.hint && (
          <span>
            <kbd>Ctrl+Enter</kbd> new tab
          </span>
        )}
        <span>
          <kbd>Enter</kbd> {(cur?.hint ?? (cur?.group === 'Actions' ? 'Run' : 'Open')).toLowerCase()}
        </span>
      </footer>
    </div>
  );
  if (bare) return body;
  return (
    <div class="palette-wrap">
      <div class="veil" ref={veil} onPointerDown={() => void close()} />
      {body}
    </div>
  );
}
