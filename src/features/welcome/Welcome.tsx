import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { set, settings } from '../../core/state';
import { BROWSER } from '../../core/which';
import { Icon, Mark } from '../../ui/icons';
import { comboOf } from '../../ui/keys';
import { animate, playExit, transition } from '../../ui/motion';
import { paletteOpen } from '../../ui/surfaces';
import { fileOf } from '../background/catalog';
import { editing } from '../shortcuts/Shortcuts';

type Look = 'lucid' | 'editorial' | 'atmosphere' | 'live';
const LOOKS: [Look, string][] = [
  ['lucid', 'Lucid'],
  ['editorial', 'Editorial'],
  ['atmosphere', 'Photos'],
  ['live', 'Living'],
];
const pick = (id: Look) =>
  transition(() => {
    set('preset', id === 'live' ? 'atmosphere' : id);
    if (id === 'live') set('bgKind', 'live');
    else if (id === 'atmosphere') set('bgKind', 'photo');
  }, 'preset');

/** A key that sinks when its real counterpart is pressed. */
function Keys({ combo, down }: { combo: string; down: boolean }) {
  return (
    <span class="keycaps" data-down={down}>
      {combo.split('+').map((k) => (
        <kbd key={k}>{k}</kbd>
      ))}
    </span>
  );
}

function Line({ combo, title, note, on }: { combo: string; title: string; note: string; on: boolean }) {
  return (
    <div class="welcome-line welcome-key">
      <Keys combo={combo} down={on} />
      <p>
        <b>{title}</b>
        <small>{note}</small>
      </p>
      <span class="welcome-tick" data-on={on}>
        <Icon name="check" size={16} />
      </span>
    </div>
  );
}

/**
 * Three short steps for somebody new, beside the page they describe. It never blocks: the page works, typing still
 * searches, and it goes away for good with one click or Escape.
 */
export default function Welcome({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const [tried, setTried] = useState<string[]>([]);
  const ref = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const tall = useRef(0);
  const s = settings.value;
  const look: Look = s.preset === 'atmosphere' && s.bgKind === 'live' ? 'live' : s.preset;

  const done = async () => {
    await playExit(ref.current, { opacity: 0, translate: '0 24px', scale: '0.97' }, 180);
    onDone();
  };
  useLayoutEffect(() => {
    animate(ref.current, { opacity: [0, 1], translate: ['0 60px', '0 0'], scale: ['0.95', '1'] }, 'soft');
  }, []);
  // The panel grows or shrinks to the next step while its lines arrive one after another.
  useLayoutEffect(() => {
    const el = body.current;
    if (!el) return;
    const h = el.offsetHeight;
    if (tall.current && tall.current !== h)
      animate(el, { height: [`${tall.current}px`, `${h}px`] }, 'base', { composite: 'replace' });
    tall.current = h;
    [...el.querySelectorAll('.welcome-line')].forEach((x, i) => {
      animate(x, { opacity: [0, 1], translate: ['26px 0', '0 0'] }, 'base', {
        delay: i * 45,
        fill: 'backwards',
      });
    });
  }, [step]);
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' &&
        !paletteOpen.peek() &&
        !document.querySelector('dialog[open], .menu, .settings')
      ) {
        const field = (e.target as Element).closest?.('.search');
        if (!field) void done();
        return;
      }
      const c = comboOf(e);
      const p = settings.peek();
      if (c === p.keyPalette) setTried((t) => [...t, 'palette']);
      else if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey && !paletteOpen.peek())
        setTried((t) => [...t, 'search']);
    };
    // Before the page's own handler, which may open something.
    addEventListener('keydown', f, true);
    return () => removeEventListener('keydown', f, true);
  }, []);

  return (
    <section class="welcome panel" ref={ref} aria-label="Introduction to LucidTab">
      <div class="welcome-body" ref={body} key={step}>
        {step === 0 && (
          <>
            <h2 class="welcome-line">
              <Mark size={22} /> Pick a look
            </h2>
            <div class="looks welcome-line" role="radiogroup" aria-label="Look">
              {LOOKS.map(([id, name]) => (
                <button
                  type="button"
                  key={id}
                  role="radio"
                  aria-checked={look === id}
                  class="look"
                  data-look={id}
                  onClick={() => pick(id)}
                >
                  <span class="look-art" aria-hidden="true">
                    {id === 'lucid' || id === 'editorial' ? (
                      Array.from({ length: id === 'lucid' ? 4 : 5 }, (_, i) => <i key={i} />)
                    ) : (
                      <img src={id === 'live' ? 'art/live-smoke.webp' : fileOf('mesquite', 'thumb')} alt="" />
                    )}
                  </span>
                  <b>{name}</b>
                </button>
              ))}
            </div>
            <p class="welcome-line welcome-note">
              {look === 'live'
                ? 'Move the pointer over the page to stir it, or click for a burst.'
                : 'Every look has more colours and pictures in settings.'}
            </p>
          </>
        )}
        {step === 1 && (
          <>
            <h2 class="welcome-line">Reach anything from the keyboard</h2>
            <Line
              on={tried.includes('palette')}
              combo={s.keyPalette}
              title="Find and do"
              note={`Open tabs, ${BROWSER.bookmarks.toLowerCase()}, history and every action.`}
            />
            <Line
              on={tried.includes('search')}
              combo="Any key"
              title="Just type"
              note="Words are searched, addresses open. No click needed."
            />
          </>
        )}
        {step === 2 && (
          <>
            <h2 class="welcome-line">Your sites appear by themselves</h2>
            <p class="welcome-line welcome-note">
              The ones you visit most, worked out on this computer and never sent anywhere. Right-click a site
              to pin, rename or hide it, and drag it where you like.
            </p>
            <div class="welcome-line">
              <button
                type="button"
                class="button"
                onClick={() => {
                  editing.value = {};
                  void done();
                }}
              >
                <Icon name="plus" size={16} /> Add one now
              </button>
            </div>
          </>
        )}
      </div>
      <footer class="welcome-foot">
        <span class="welcome-steps" role="img" aria-label={`Step ${step + 1} of 3`}>
          {[0, 1, 2].map((i) => (
            <i key={i} data-on={i === step} />
          ))}
        </span>
        <span class="grow" />
        {step > 0 ? (
          <button type="button" class="button quiet" onClick={() => setStep(step - 1)}>
            Back
          </button>
        ) : (
          <button type="button" class="button quiet" onClick={() => void done()}>
            Skip
          </button>
        )}
        <button
          type="button"
          class="button primary"
          onClick={() => (step < 2 ? setStep(step + 1) : void done())}
        >
          {step < 2 ? 'Next' : 'Done'}
        </button>
      </footer>
    </section>
  );
}
