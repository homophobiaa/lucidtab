import { signal } from '@preact/signals';
import type { ComponentType } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { open, PAGES, pageUrl, whereFrom } from './core/browser';
import { settings } from './core/state';
import { Background, credit } from './features/background/Background';
import { nextPicture } from './features/background/catalog';
import { Search } from './features/search/Search';
import { editing, Shortcuts } from './features/shortcuts/Shortcuts';
import { endWelcome } from './features/welcome/offer';
import { Clock, DateLine } from './features/widgets/Clock';
import { WeatherLine } from './features/widgets/Weather';
import type { IconName } from './ui/icons';
import { comboOf, editable } from './ui/keys';
import { animate, playExit } from './ui/motion';
import { IconButton } from './ui/parts';
import { openSettings, openWelcome, paletteOpen, settingsOpen, toast, welcomeOpen } from './ui/surfaces';

/** Loads a feature the first time it is needed, and copes with files replaced by an update. */
const lazy = <P,>(load: () => Promise<ComponentType<P>>) => {
  const C = signal<ComponentType<P> | null>(null);
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    load().then(
      (c) => {
        C.value = c;
      },
      () => location.reload(),
    );
  };
  return { C, start };
};
const settingsView = lazy(() => import('./features/settings/Settings').then((m) => m.default));
const paletteView = lazy(() => import('./features/palette/Palette').then((m) => m.Palette));
const welcomeView = lazy(() => import('./features/welcome/Welcome').then((m) => m.default));
export const warm = () => {
  settingsView.start();
  paletteView.start();
};

function Toolbar() {
  const s = settings.value;
  const c = credit.value;
  const canChange =
    s.preset !== 'lucid' &&
    (s.preset === 'atmosphere'
      ? s.bgKind === 'photo'
      : s.artKind === 'painting' || s.artKind === 'abstract') &&
    s.rotate !== 'off';
  return (
    <footer class="toolbar">
      {c && (
        <a class="credit" href={c.source} target="_blank" rel="noreferrer">
          <b>{c.title}</b> <span>{c.author}</span>
        </a>
      )}
      <nav aria-label="Browser">
        {s.tools.map((t) => (
          <IconButton
            key={t}
            icon={t === 'settings' ? 'globe' : (t as IconName)}
            label={PAGES.find((p) => p.id === t)?.name ?? t}
            onClick={(e) => void open(pageUrl(t), whereFrom(e))}
            onAuxClick={(e) => e.button === 1 && void open(pageUrl(t), 'background')}
          />
        ))}
        {canChange && <IconButton icon="next" label="Next picture" onClick={nextPicture} />}
        <IconButton
          icon="command"
          label={`Command palette (${s.keyPalette})`}
          onClick={() => {
            paletteOpen.value = true;
          }}
        />
        <IconButton icon="settings" label="LucidTab settings" onClick={() => openSettings()} />
      </nav>
    </footer>
  );
}

function Toasts() {
  const t = toast.value;
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(t);
  useLayoutEffect(() => {
    if (t) setShown(t);
    else if (shown)
      void playExit(ref.current, { opacity: 0, translate: '0 10px' }).then(() => setShown(null));
  }, [t?.id]);
  useLayoutEffect(() => {
    if (shown)
      animate(ref.current, { opacity: [0, 1], translate: ['0 22px', '0 0'], scale: ['0.94', '1'] }, 'bounce');
  }, [shown?.id]);
  return (
    <div class="toast-area" role="status">
      {shown && (
        <div class="toast panel" ref={ref}>
          <span>{shown.text}</span>
          {shown.undo && (
            <button
              type="button"
              onClick={() => {
                shown.undo?.();
                toast.value = null;
              }}
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function App() {
  const s = settings.value;
  const S = settingsView.C.value;
  const P = paletteView.C.value;
  if (settingsOpen.value) settingsView.start();
  const W = welcomeView.C.value;
  if (paletteOpen.value) paletteView.start();
  if (welcomeOpen.value) welcomeView.start();

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.defaultPrevented || document.querySelector('dialog[open]')) return;
      const p = settings.peek();
      const c = comboOf(e);
      const typing = editable(e.target);
      if (c && c === p.keyPalette) {
        e.preventDefault();
        paletteOpen.value = !paletteOpen.value;
      } else if (c && c === p.keySettings) {
        e.preventDefault();
        settingsOpen.value ? undefined : openSettings();
      } else if (typing || paletteOpen.value || settingsOpen.value) return;
      else if (
        c === p.keySearch ||
        (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.altKey && !e.metaKey)
      ) {
        const input = document.querySelector<HTMLInputElement>('.search input');
        if (!input) return;
        // Focus only: the browser then delivers the character to the field itself.
        if (c === p.keySearch) e.preventDefault();
        input.focus();
      }
    };
    addEventListener('keydown', f);
    return () => removeEventListener('keydown', f);
  }, []);

  const ed = s.preset === 'editorial';
  return (
    <>
      <Background />
      <main class="stage" data-y={s.layoutY}>
        <div class="stage-in">
          {(s.clock || s.date || s.weather) && (
            <header class="masthead">
              {ed && s.date && <DateLine />}
              {s.clock && <Clock />}
              {(s.weather || (s.date && !ed)) && (
                <p class="meta">
                  {!ed && s.date && <DateLine />}
                  {s.weather && <WeatherLine />}
                </p>
              )}
            </header>
          )}
          {s.seShow && <Search />}
          <Shortcuts />
        </div>
        <Toolbar />
      </main>
      {settingsOpen.value && S && (
        <S
          section={settingsOpen.value}
          onSection={(x) => {
            settingsOpen.value = x;
          }}
          onClose={() => {
            settingsOpen.value = null;
          }}
        />
      )}
      {paletteOpen.value && P && (
        <P
          actions={{
            newtab: true,
            openSettings,
            addShortcut: () => {
              editing.value = {};
            },
            nextBackground: nextPicture,
            showWelcome: openWelcome,
          }}
          onClose={() => {
            paletteOpen.value = false;
          }}
        />
      )}
      {welcomeOpen.value && W && !settingsOpen.value && <W onDone={endWelcome} />}
      <Toasts />
    </>
  );
}
