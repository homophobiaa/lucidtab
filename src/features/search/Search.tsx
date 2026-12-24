import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { type Bookmark, bookmarks, open, whereFrom } from '../../core/browser';
import { complete, engineName, go, type Hint, search, suggestLocal, suggestOnline } from '../../core/search';
import { tiles } from '../../core/sites';
import { settings } from '../../core/state';
import { asAddress, prettyUrl } from '../../core/url';
import { Icon, type IconName } from '../../ui/icons';
import { animate } from '../../ui/motion';
import { Glide, IconButton, Marked, SiteIcon } from '../../ui/parts';

const KIND: Partial<Record<Hint['kind'], IconName>> = { go: 'arrow', search: 'search', suggest: 'search' };

export function Search() {
  const s = settings.value;
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const marks = useRef<Bookmark[]>([]);
  const [q, setQ] = useState('');
  const [hints, setHints] = useState<Hint[]>([]);
  const [active, setActive] = useState(0);
  const [focused, setFocused] = useState(false);
  const typed = useRef('');

  useEffect(() => {
    if (focused && s.seBookmarks)
      void bookmarks().then((b) => {
        marks.current = b;
      });
  }, [focused, s.seBookmarks]);

  // Local results first, always. Online suggestions join later and never move the selection.
  useEffect(() => {
    const text = q.trim();
    if (!text) {
      setHints([]);
      return;
    }
    const stop = new AbortController();
    let mine: Hint[] = [];
    let theirs: Hint[] = [];
    const show = () => {
      if (!stop.signal.aborted) setHints([...mine, ...theirs.slice(0, Math.max(2, 8 - mine.length))]);
    };
    const t = setTimeout(async () => {
      mine = await suggestLocal(text, s, tiles.value, marks.current);
      show();
    }, 20);
    const t2 = setTimeout(async () => {
      theirs = await suggestOnline(text, s.seSuggest, stop.signal);
      if (theirs.length) show();
    }, 130);
    return () => {
      stop.abort();
      clearTimeout(t);
      clearTimeout(t2);
    };
  }, [q]);

  const url = asAddress(q);
  const rows: Hint[] = q.trim()
    ? [url ? { kind: 'go', title: prettyUrl(url), url } : { kind: 'search', title: q.trim() }, ...hints]
    : [];
  const isOpen = focused && rows.length > 0;

  useLayoutEffect(() => {
    if (isOpen)
      animate(pop.current, { opacity: [0, 1], scale: ['0.97', '1'], translate: ['0 -10px', '0 0'] }, 'base');
  }, [isOpen]);
  // The panel's height follows its content on a spring instead of jumping.
  const height = useRef(0);
  useLayoutEffect(() => {
    const h = list.current?.scrollHeight ?? 0;
    const box = pop.current;
    if (box && isOpen) box.style.height = `${h + 2}px`;
    height.current = h;
  });

  const run = (h: Hint, where: ReturnType<typeof whereFrom>) => {
    document.documentElement.dataset.leaving = '';
    setTimeout(() => delete document.documentElement.dataset.leaving, 1800);
    if (h.kind === 'search') void search(h.title, s, where);
    else if (h.kind === 'suggest') void search(h.title, s, where);
    else if (h.url) void open(h.url, where);
    if (where !== 'here') setQ('');
  };

  const onInput = (e: InputEvent & { currentTarget: HTMLInputElement }) => {
    const el = e.currentTarget;
    const text = el.value;
    const growing = text.length > typed.current.length && !e.isComposing && e.inputType === 'insertText';
    typed.current = text;
    setActive(0);
    const rest = growing ? complete(text, [...tiles.value.map((t) => t.url)]) : '';
    if (rest) {
      el.value = text + rest;
      el.setSelectionRange(text.length, text.length + rest.length);
    }
    setQ(el.value);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!rows.length) {
        if (e.key === 'ArrowDown') document.querySelector<HTMLElement>('.tile > a')?.focus();
        return;
      }
      e.preventDefault();
      setActive((active + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const where = e.altKey ? 'tab' : whereFrom(e, s.seNewTab);
      const h = rows[active];
      if (h) run(h, where);
      else if (q.trim()) void go(q, s, where);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (q) {
        typed.current = '';
        setQ('');
      } else input.current?.blur();
    }
  };
  return (
    <div class="search" data-open={isOpen} data-focus={focused} role="search">
      <div
        class="search-field"
        onPointerDown={(e) => {
          if (e.target !== input.current && !(e.target as HTMLElement).closest('button')) {
            e.preventDefault();
            input.current?.focus();
          }
        }}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
        }}
      >
        <span class="search-icon">
          <Icon name="search" size={19} />
        </span>
        <input
          ref={input}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls="hints"
          aria-activedescendant={isOpen ? `hint-${active}` : undefined}
          aria-label={`Search with ${engineName(s)} or enter an address`}
          placeholder="Search or enter address"
          autocomplete="off"
          autocapitalize="off"
          spellcheck={false}
          value={q}
          onInput={onInput}
          onKeyDown={onKey}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {q ? (
          <IconButton
            icon="close"
            label="Clear"
            size={16}
            onClick={() => {
              typed.current = '';
              setQ('');
              input.current?.focus();
            }}
          />
        ) : (
          <kbd>{s.keySearch}</kbd>
        )}
        <span class="search-rule" aria-hidden="true" />
      </div>
      {isOpen && (
        <div class="hints panel" ref={pop} onPointerDown={(e) => e.preventDefault()}>
          <div class="hints-list" id="hints" role="listbox" aria-label="Suggestions" ref={list}>
            <Glide list={list} active={`${active}|${rows.length}`} />
            {rows.map((h, i) => (
              <div
                key={`${h.kind}${h.url ?? h.title}`}
                id={`hint-${i}`}
                role="option"
                tabIndex={-1}
                aria-selected={i === active}
                data-active={i === active}
                class="hint"
                onPointerMove={() => i !== active && setActive(i)}
                onClick={(e) => run(h, whereFrom(e, s.seNewTab))}
                onAuxClick={(e) => e.button === 1 && run(h, 'background')}
              >
                <span class="hint-icon">
                  {KIND[h.kind] ? (
                    <Icon name={KIND[h.kind] as IconName} size={16} />
                  ) : (
                    <SiteIcon url={h.url ?? ''} title={h.title} size={16} />
                  )}
                </span>
                <span class="hint-title">
                  <Marked text={h.title} at={h.at} />
                </span>
                {h.sub && <span class="hint-sub">{h.sub}</span>}
                {i === 0 && h.kind === 'search' && <span class="hint-sub">Search with {engineName(s)}</span>}
                {h.kind === 'bookmark' && <Icon name="bookmark" size={14} />}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
