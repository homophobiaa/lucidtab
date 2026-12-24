import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { open, PAGES, pageUrl } from '../../core/browser';
import { chooseFolder, folder, forgetFolder, reconnectFolder } from '../../core/folder-sync';
import { fromBackup, toBackup } from '../../core/records';
import { type Key, type Settings as Prefs, TOOLS, type Tool } from '../../core/schema';
import { allowProvider, PROVIDERS } from '../../core/search';
import { refresh } from '../../core/sites';
import {
  addGroup,
  connectSync,
  doc,
  groups,
  hidden,
  isCustom,
  pins,
  removeGroup,
  renameGroup,
  replaceWith,
  reset,
  set,
  settings,
  syncState,
  unhide,
  write,
} from '../../core/state';
import { clockCity, findPlaces, locate } from '../../core/weather';
import { BROWSER } from '../../core/which';
import { Icon, type IconName, Mark } from '../../ui/icons';
import { comboOf, RESERVED } from '../../ui/keys';
import { Logo } from '../../ui/logo';
import { animate, moves, playExit, recolor, transition } from '../../ui/motion';
import { Dialog, Glide, IconButton, Segmented, Slider, Switch } from '../../ui/parts';
import { openWelcome, say } from '../../ui/surfaces';
import { ABSTRACTS } from '../background/Abstract';
import { credit } from '../background/Background';
import {
  fileOf,
  GRADIENTS,
  LIVE,
  LIVE_COLORS,
  type LiveName,
  PAINTINGS,
  PHOTOS,
  type Picture,
} from '../background/catalog';
import { media, remove as removeMedia, type Slot, store } from '../background/media';
import { editing } from '../shortcuts/Shortcuts';
import {
  applyNow,
  checkDisk,
  latestRelease,
  newer,
  onDisk,
  pending,
  type Release,
  running,
  updater,
} from '../updates/updates';
import { SavedLooks } from './SavedLooks';

const SECTIONS: [string, string, IconName][] = [
  ['look', 'Look', 'appearance'],
  ['shortcuts', 'Shortcuts', 'grid'],
  ['search', 'Search', 'search'],
  ['widgets', 'Clock and weather', 'clock'],
  ['keys', 'Keyboard', 'keyboard'],
  ['motion', 'Motion and access', 'motion'],
  ['data', 'Sync and backup', 'sync'],
  ['privacy', 'Privacy', 'shield'],
  ['updates', 'Updates', 'downloads'],
];

export default function Settings({
  section,
  onSection,
  onClose,
}: {
  section: string;
  onSection: (s: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const nav = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const back = useRef(document.activeElement as HTMLElement | null);
  const at = SECTIONS.findIndex(([id]) => id === section);
  const prev = useRef(at);
  const close = async () => {
    delete document.documentElement.dataset.settings;
    await playExit(ref.current, { translate: '40px 0', opacity: 0 }, 170);
    onClose();
    back.current?.focus({ preventScroll: true });
  };
  useLayoutEffect(() => {
    document.documentElement.dataset.settings = '';
    animate(ref.current, { translate: ['100% 0', '0 0'], opacity: [0.4, 1] }, 'soft');
    nav.current?.querySelector<HTMLElement>('[data-active="true"]')?.focus({ preventScroll: true });
    return () => {
      delete document.documentElement.dataset.settings;
    };
  }, []);
  useLayoutEffect(() => {
    if (prev.current === at) return;
    const dir = at > prev.current ? 1 : -1;
    prev.current = at;
    body.current?.scrollTo(0, 0);
    [...(body.current?.querySelectorAll('.settings-page > *') ?? [])].slice(0, 14).forEach((el, i) => {
      animate(el, { opacity: [0, 1], translate: [`0 ${18 * dir}px`, '0 0'] }, 'base', {
        delay: i * 16,
        fill: 'backwards',
      });
    });
  }, [at]);
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open], .menu, .palette')) void close();
    };
    addEventListener('keydown', f);
    return () => removeEventListener('keydown', f);
  }, []);
  const Page = PAGES_BY_ID[section] ?? Look;
  return (
    <aside class="settings" ref={ref} aria-label="Settings">
      <nav class="settings-nav" ref={nav} aria-label="Settings sections">
        <Glide list={nav} active={section} />
        {SECTIONS.map(([id, name, icon]) => (
          <button
            type="button"
            key={id}
            data-active={id === section}
            aria-current={id === section ? 'page' : undefined}
            onClick={() => onSection(id)}
          >
            <Icon name={icon} size={17} />
            <span>{name}</span>
          </button>
        ))}
        <button type="button" class="nav-brand" onClick={() => onSection('updates')}>
          <Mark size={18} />
          <span>LucidTab {running}</span>
        </button>
      </nav>
      <div class="settings-body" ref={body}>
        <header>
          <h2>{SECTIONS[at]?.[1] ?? 'Look'}</h2>
          <IconButton icon="close" label="Close settings" onClick={() => void close()} />
        </header>
        <div class="settings-page">
          <Page />
        </div>
      </div>
    </aside>
  );
}

// ---- Building blocks ----------------------------------------------------------------------------

function Row({
  label,
  note,
  keys,
  stack,
  children,
}: {
  label: string;
  note?: ComponentChildren;
  keys?: Key[];
  stack?: boolean;
  children: ComponentChildren;
}) {
  const changed = keys?.some(isCustom);
  return (
    <div class={`row${stack ? ' stack' : ''}`}>
      <div class="row-text">
        <span class="row-label">
          {label}
          {changed && (
            <button
              type="button"
              class="reset"
              aria-label={`Reset ${label}`}
              data-tip="Reset"
              onClick={() => reset(...(keys as Key[]))}
            >
              <Icon name="restore" size={13} />
            </button>
          )}
        </span>
        {note && <span class="row-note">{note}</span>}
      </div>
      <div class="row-control">{children}</div>
    </div>
  );
}
const Group = ({ title, children }: { title?: string; children: ComponentChildren }) => (
  <section class="set-group">
    {title && <h3>{title}</h3>}
    {children}
  </section>
);
type BoolKey = { [K in Key]: Prefs[K] extends boolean ? K : never }[Key];
const Toggle = ({ k, label, note }: { k: BoolKey; label: string; note?: ComponentChildren }) => (
  <Row label={label} note={note}>
    <Switch on={settings.value[k]} set={(v) => set(k, v as never)} label={label} />
  </Row>
);
type TextKey = { [K in Key]: Prefs[K] extends string ? K : never }[Key];
function Choice<K extends TextKey>({
  k,
  label,
  options,
  note,
  stack,
}: {
  k: K;
  label: string;
  options: readonly (readonly [Prefs[K] & string, string])[];
  note?: ComponentChildren;
  stack?: boolean;
}) {
  return (
    <Row label={label} note={note} keys={[k]} stack={stack}>
      <Segmented
        value={settings.value[k] as Prefs[K] & string}
        options={options}
        set={(v) => set(k, v)}
        label={label}
      />
    </Row>
  );
}
type NumKey = { [K in Key]: Prefs[K] extends number ? K : never }[Key];
const Amount = ({
  k,
  label,
  min,
  max,
  step,
  show,
  note,
}: {
  k: NumKey;
  label: string;
  min: number;
  max: number;
  step?: number;
  show?: (v: number) => string;
  note?: string;
}) => (
  <Row label={label} keys={[k]} note={note}>
    <Slider
      value={settings.value[k]}
      min={min}
      max={max}
      step={step}
      show={show}
      set={(v) => set(k, v as never)}
      label={label}
    />
  </Row>
);
const Advanced = ({ title = 'More options', children }: { title?: string; children: ComponentChildren }) => (
  <details class="advanced">
    <summary>
      <Icon name="chevron" size={14} /> {title}
    </summary>
    <div>{children}</div>
  </details>
);

// ---- Look ---------------------------------------------------------------------------------------

const LOOKS = [
  ['lucid', 'Lucid', 'Light on water'],
  ['editorial', 'Editorial', 'Type and art'],
  ['atmosphere', 'Atmosphere', 'Photos and motion'],
] as const;
const CLIMATES = [
  ['auto', 'Follows the day'],
  ['dawn', 'Dawn'],
  ['noon', 'Noon'],
  ['ember', 'Ember'],
  ['moon', 'Moon'],
  ['moss', 'Moss'],
  ['mono', 'Graphite'],
] as const;
const PALETTES = ['cobalt', 'moss', 'oxblood', 'graphite', 'marigold', 'lilac'] as const;

const change = (k: Key, v: unknown) =>
  k === 'preset' ? transition(() => set(k, v as never), 'preset') : recolor(() => set(k, v as never));

function Swatches<T extends string>({
  value,
  options,
  set: pick,
  attr,
  label,
}: {
  value: T;
  options: readonly (readonly [T, string])[];
  set: (v: T) => void;
  attr: string;
  label: string;
}) {
  return (
    <div class="swatches" role="radiogroup" aria-label={label}>
      {options.map(([v, name]) => (
        <button
          type="button"
          key={v}
          role="radio"
          aria-checked={v === value}
          aria-label={name}
          data-tip={name}
          class="swatch"
          {...{ [`data-${attr}`]: v }}
          onClick={() => pick(v)}
        >
          <i />
        </button>
      ))}
    </div>
  );
}

function Pictures({ list, chosen, pick }: { list: Picture[]; chosen: string; pick: (id: string) => void }) {
  return (
    <div class="pictures" role="radiogroup" aria-label="Pictures">
      {list.map((p) => (
        <button
          type="button"
          key={p.id}
          role="radio"
          aria-checked={p.id === chosen}
          aria-label={`${p.title}, ${p.author}`}
          data-tip={p.title}
          style={{ backgroundColor: p.color }}
          onClick={() => pick(p.id)}
        >
          <img src={fileOf(p.id, 'thumb')} alt="" loading="lazy" />
        </button>
      ))}
    </div>
  );
}
function Upload({ slot, label }: { slot: Slot; label: string }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const m = media.value[slot];
  return (
    <Row
      label={label}
      note={error ? <span class="form-error">{error}</span> : m ? m.name : 'Stays on this computer.'}
    >
      {m && (
        <button type="button" class="button quiet" onClick={() => void removeMedia(slot)}>
          Remove
        </button>
      )}
      <label class="button">
        {busy ? 'Reading…' : m ? 'Replace' : 'Choose file'}
        <input
          type="file"
          class="sr"
          accept={slot === 'video' ? 'video/*' : 'image/*'}
          onChange={async (e) => {
            const f = e.currentTarget.files?.[0];
            if (!f) return;
            setBusy(true);
            setError('');
            try {
              await store(slot, f);
            } catch (x) {
              setError(x instanceof Error ? x.message : 'That file could not be used.');
            }
            setBusy(false);
          }}
        />
      </label>
    </Row>
  );
}

const percent = (v: number) => `${Math.round(v * 100)}%`;
let resting = 0;
/** Dragging in the colour picker reports every step, and each would start the scene again. Wait for a pause. */
const mix = (k: (typeof OWN)[number], v: string) => {
  clearTimeout(resting);
  resting = window.setTimeout(() => set(k, v), 160);
};
const OWN = ['bgLiveA', 'bgLiveB', 'bgLiveC'] as const;

function Look() {
  const s = settings.value;
  const pictures = (list: Picture[], key: 'artId' | 'bgPhoto') => (
    <>
      <Pictures
        list={list}
        chosen={credit.value?.id ?? ''}
        pick={(id) => {
          set(key, id);
          set('rotate', 'off');
        }}
      />
      <Choice
        k="rotate"
        label="Change by itself"
        options={[
          ['off', 'Never'],
          ['tab', 'Every tab'],
          ['hour', 'Hourly'],
          ['day', 'Daily'],
        ]}
        stack
      />
    </>
  );
  return (
    <>
      <div class="looks" role="radiogroup" aria-label="Look">
        {LOOKS.map(([id, name, sub]) => (
          <button
            type="button"
            key={id}
            role="radio"
            aria-checked={s.preset === id}
            class="look"
            data-look={id}
            onClick={() => change('preset', id)}
          >
            <span class="look-art" aria-hidden="true">
              {id === 'lucid' && (
                <>
                  <i />
                  <i />
                  <i />
                  <i />
                </>
              )}
              {id === 'editorial' && (
                <>
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                </>
              )}
              {id === 'atmosphere' && <img src={fileOf('mesquite', 'thumb')} alt="" />}
            </span>
            <b>{name}</b>
            <small>{sub}</small>
          </button>
        ))}
      </div>
      <SavedLooks />
      <Group>
        <Row label="Mode" keys={['mode']}>
          <Segmented
            value={s.mode}
            options={[
              ['auto', 'System'],
              ['light', 'Light'],
              ['dark', 'Dark'],
            ]}
            set={(v) => change('mode', v)}
            label="Mode"
          />
        </Row>

        {s.preset === 'lucid' && (
          <Row label="Colour" note={CLIMATES.find(([c]) => c === s.climate)?.[1]} keys={['climate']} stack>
            <Swatches
              value={s.climate}
              options={CLIMATES}
              set={(v) => change('climate', v)}
              attr="climate"
              label="Colour"
            />
          </Row>
        )}

        {s.preset === 'editorial' && (
          <>
            <Row label="Colour" keys={['palette']} stack>
              <Swatches
                value={s.palette}
                options={PALETTES.map((p) => [p, p[0]?.toUpperCase() + p.slice(1)] as const)}
                set={(v) => change('palette', v)}
                attr="palette"
                label="Colour"
              />
            </Row>
            <Choice
              k="artKind"
              label="Art"
              options={[
                ['painting', 'Painting'],
                ['abstract', 'Abstract'],
                ['image', 'Your image'],
                ['none', 'None'],
              ]}
              stack
            />
            {s.artKind === 'abstract' && (
              <Row label="Composition" keys={['artId']} stack>
                <Segmented
                  value={(s.artId in ABSTRACTS ? s.artId : 'refraction') as keyof typeof ABSTRACTS}
                  options={Object.entries(ABSTRACTS) as [keyof typeof ABSTRACTS, string][]}
                  set={(v) => set('artId', v)}
                  label="Composition"
                />
              </Row>
            )}
            {s.artKind === 'painting' && pictures(PAINTINGS, 'artId')}
            {s.artKind === 'image' && <Upload key="art" slot="art" label="Image" />}
          </>
        )}

        {s.preset === 'atmosphere' && (
          <>
            <Choice
              k="bgKind"
              label="Background"
              options={[
                ['photo', 'Photo'],
                ['live', 'Live'],
                ['gradient', 'Gradient'],
                ['solid', 'Colour'],
                ['image', 'Image'],
                ['video', 'Video'],
              ]}
              stack
            />
            {s.bgKind === 'photo' && pictures(PHOTOS, 'bgPhoto')}
            {s.bgKind === 'live' && (
              <>
                <div class="pictures named" role="radiogroup" aria-label="Live background">
                  {(Object.keys(LIVE) as LiveName[]).map((id) => (
                    <button
                      type="button"
                      key={id}
                      role="radio"
                      aria-checked={s.bgLive === id}
                      onClick={() => set('bgLive', id)}
                    >
                      <img src={`art/live-${id}.webp`} alt="" />
                      <span>{LIVE[id]}</span>
                    </button>
                  ))}
                </div>
                <Row
                  label="Colour"
                  note={
                    s.motion === 'full'
                      ? 'Move the pointer to stir it. Click for a burst.'
                      : 'Still, because animation is reduced.'
                  }
                  keys={['bgLiveColor']}
                  stack
                >
                  <div class="swatches" role="radiogroup" aria-label="Colour">
                    {(Object.keys(LIVE_COLORS) as (keyof typeof LIVE_COLORS)[]).map((id) => {
                      const [, a, b, c] = LIVE_COLORS[id].colors;
                      return (
                        <button
                          type="button"
                          key={id}
                          role="radio"
                          class="swatch"
                          aria-checked={s.bgLiveColor === id}
                          aria-label={LIVE_COLORS[id].name}
                          data-tip={LIVE_COLORS[id].name}
                          onClick={() => set('bgLiveColor', id)}
                        >
                          <i style={{ background: `linear-gradient(135deg, ${c}, ${a} 45%, ${b})` }} />
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      role="radio"
                      class="swatch"
                      aria-checked={s.bgLiveColor === 'own'}
                      aria-label="Your own colours"
                      data-tip="Your own"
                      onClick={() => set('bgLiveColor', 'own')}
                    >
                      <i
                        style={{
                          background: `conic-gradient(${s.bgLiveA} 33.3%, ${s.bgLiveB} 0 66.6%, ${s.bgLiveC} 0)`,
                        }}
                      />
                    </button>
                  </div>
                </Row>
                {s.bgLiveColor === 'own' && (
                  <Row label="Your colours" note="A dark base is mixed from them." keys={[...OWN]}>
                    <span class="wells">
                      {OWN.map((k, i) => (
                        <input
                          key={k}
                          type="color"
                          value={s[k]}
                          aria-label={`Colour ${i + 1} of 3`}
                          onInput={(e) => mix(k, e.currentTarget.value)}
                        />
                      ))}
                    </span>
                  </Row>
                )}
                {s.motion === 'full' && (
                  <>
                    <Amount k="bgLiveSpeed" label="Speed" min={0.25} max={2} step={0.05} show={percent} />
                    <Amount
                      k="bgLivePull"
                      label="Pointer"
                      min={0}
                      max={2}
                      step={0.05}
                      show={(v) => (v ? percent(v) : 'Off')}
                    />
                    <Toggle
                      k="saveBattery"
                      label="Save battery"
                      note="Fewer frames and a lighter picture while unplugged."
                    />
                  </>
                )}
              </>
            )}
            {s.bgKind === 'gradient' && (
              <div class="pictures" role="radiogroup" aria-label="Gradient">
                {Object.entries(GRADIENTS).map(([id, g]) => (
                  <button
                    type="button"
                    key={id}
                    role="radio"
                    aria-checked={s.bgGradient === id}
                    aria-label={g.name}
                    data-tip={g.name}
                    style={{ background: g.css }}
                    onClick={() => set('bgGradient', id)}
                  />
                ))}
              </div>
            )}
            {s.bgKind === 'solid' && (
              <Row label="Colour" keys={['bgSolid']}>
                <input
                  type="color"
                  value={s.bgSolid}
                  aria-label="Background colour"
                  onChange={(e) => set('bgSolid', e.currentTarget.value)}
                />
              </Row>
            )}
            {s.bgKind === 'image' && <Upload key="image" slot="image" label="Image" />}
            {s.bgKind === 'video' && <Upload key="video" slot="video" label="Video" />}
          </>
        )}
      </Group>

      <Advanced title="Fine-tune the background">
        {s.preset === 'atmosphere' ? (
          <>
            <Amount k="bgDim" label="Dim" min={0} max={80} show={(v) => `${v}%`} />
            <Amount k="bgBlur" label="Blur" min={0} max={40} show={(v) => `${v}`} />
            <Amount k="bgContrast" label="Contrast" min={70} max={130} show={(v) => `${v}%`} />
            {s.bgKind !== 'live' && <Toggle k="bgParallax" label="Follow the pointer" />}
            {s.bgKind === 'photo' && s.rotate !== 'off' && (
              <Toggle
                k="timeOfDay"
                label="Match the time of day"
                note="Only photos that suit the hour, so fewer of them."
              />
            )}
          </>
        ) : (
          <>
            {s.preset === 'lucid' && (
              <Choice
                k="scene"
                label="Sun and water"
                options={[
                  ['horizon', 'Shown'],
                  ['plain', 'Hidden'],
                ]}
              />
            )}
            {s.preset === 'editorial' && s.artKind !== 'none' && (
              <Choice
                k="artSide"
                label="Side"
                options={[
                  ['left', 'Left'],
                  ['right', 'Right'],
                ]}
              />
            )}
            <Toggle k="grain" label="Grain texture" />
          </>
        )}
      </Advanced>
      <Advanced title="Text and layout">
        <Amount
          k="textScale"
          label="Text size"
          min={0.85}
          max={1.3}
          step={0.05}
          show={(v) => `${Math.round(v * 100)}%`}
        />
        <Choice
          k="layoutY"
          label="Position"
          options={[
            ['high', 'High'],
            ['center', 'Centre'],
            ['low', 'Low'],
          ]}
        />
        <Choice
          k="displayFont"
          label="Display type"
          options={[
            ['auto', 'By look'],
            ['serif', 'Serif'],
            ['sans', 'Sans'],
            ['system', 'System'],
          ]}
          stack
        />
        <Choice
          k="uiFont"
          label="Interface type"
          options={[
            ['onest', 'Onest'],
            ['system', 'System'],
          ]}
        />
        <Row label="Accent" note={s.accent ? '' : 'Chosen by the look'} keys={['accent']}>
          <input
            type="color"
            value={s.accent || '#4c7dff'}
            aria-label="Accent colour"
            onChange={(e) => set('accent', e.currentTarget.value)}
          />
        </Row>
      </Advanced>
    </>
  );
}

// ---- Shortcuts ----------------------------------------------------------------------------------

function ShortcutsPage() {
  const s = settings.value;
  const [name, setName] = useState('');
  const hid = Object.entries(hidden.value);
  return (
    <>
      <Group>
        <Toggle
          k="scAuto"
          label="Add sites I visit often"
          note="Ranked on this computer from your browsing history. Nothing is sent anywhere."
        />
        <Amount k="scCount" label="How many" min={0} max={60} />
        <Choice
          k="scOrder"
          label="Order"
          options={[
            ['auto', 'Automatic'],
            ['manual', 'Where I put them'],
          ]}
          stack
          note={
            s.scOrder === 'auto'
              ? 'Pinned first, then the most used.'
              : 'Pinned shortcuts keep their place; the rest fill in around them.'
          }
        />
        <Row label="Shortcut">
          <button
            type="button"
            class="button"
            onClick={() => {
              editing.value = {};
            }}
          >
            Add
          </button>
        </Row>
      </Group>
      <Group title="Appearance">
        <Choice
          k="scSize"
          label="Size"
          options={[
            ['small', 'S'],
            ['medium', 'M'],
            ['large', 'L'],
          ]}
        />
        {s.preset === 'atmosphere' && (
          <Choice
            k="scShape"
            label="Shape"
            options={[
              ['tile', 'Tile'],
              ['circle', 'Circle'],
              ['plain', 'Plain'],
            ]}
          />
        )}
        <Toggle k="scLabels" label="Names" />
        <Amount k="scColumns" label="Columns" min={0} max={14} show={(v) => (v ? String(v) : 'Auto')} />
        <Toggle k="scNewTab" label="Open in a new tab" />
        <Toggle
          k="scSharpIcons"
          label="Sharper icons"
          note="Loads a larger icon from each site when the page opens. Off by default because it contacts those sites."
        />
      </Group>
      <Group title="Browser buttons">
        {TOOLS.map((t: Tool) => (
          <Row key={t} label={PAGES.find((p) => p.id === t)?.name ?? t}>
            <Switch
              on={s.tools.includes(t)}
              set={(on) =>
                set(
                  'tools',
                  TOOLS.filter((x) => (x === t ? on : s.tools.includes(x))),
                )
              }
              label={t}
            />
          </Row>
        ))}
      </Group>
      <Group title="Groups">
        {groups.value.map((g) => (
          <div class="row" key={g.id}>
            <input
              class="text"
              value={g.name}
              aria-label="Group name"
              maxLength={60}
              onChange={(e) =>
                e.currentTarget.value.trim() && renameGroup(g.id, e.currentTarget.value.trim())
              }
            />
            <span class="row-note">{Object.values(pins.value).filter((p) => p.group === g.id).length}</span>
            <IconButton icon="trash" label={`Remove ${g.name}`} size={16} onClick={() => removeGroup(g.id)} />
          </div>
        ))}
        <form
          class="row"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) addGroup(name.trim());
            setName('');
          }}
        >
          <input
            class="text"
            value={name}
            placeholder="New group"
            aria-label="New group"
            maxLength={60}
            onInput={(e) => setName(e.currentTarget.value)}
          />
          <button type="submit" class="button" disabled={!name.trim()}>
            Create
          </button>
        </form>
      </Group>
      <Group title="Hidden sites">
        {hid.length ? (
          hid.map(([k, title]) => (
            <Row key={k} label={title || k} note={k}>
              <button type="button" class="button" onClick={() => unhide(k)}>
                Show
              </button>
            </Row>
          ))
        ) : (
          <p class="row-note">None. Right-click a shortcut to hide it.</p>
        )}
      </Group>
    </>
  );
}

// ---- Search -------------------------------------------------------------------------------------

function SearchPage() {
  const s = settings.value;
  const [url, setUrl] = useState(s.seCustomUrl);
  const [denied, setDenied] = useState(false);
  const bad = url !== '' && !(/^https?:\/\/\S+$/i.test(url) && url.includes('%s'));
  return (
    <>
      <Group>
        <Toggle k="seShow" label="Search field" />
        <Row label="Search engine" keys={['seEngine']}>
          <select
            value={s.seEngine}
            aria-label="Search engine"
            onChange={(e) => set('seEngine', e.currentTarget.value as Prefs['seEngine'])}
          >
            <option value="default">Browser default</option>
            <option value="google">Google</option>
            <option value="bing">Bing</option>
            <option value="duckduckgo">DuckDuckGo</option>
            <option value="custom">Custom</option>
          </select>
        </Row>
        {s.seEngine === 'custom' && (
          <>
            <Row label="Name" stack>
              <input
                class="text"
                value={s.seCustomName}
                maxLength={40}
                aria-label="Engine name"
                onChange={(e) => set('seCustomName', e.currentTarget.value)}
              />
            </Row>
            <Row
              label="Address"
              stack
              note={
                bad ? (
                  <span class="form-error">Start with https:// and put %s where the search goes.</span>
                ) : (
                  'Put %s where the search goes.'
                )
              }
            >
              <input
                class="text"
                value={url}
                placeholder="https://example.com/search?q=%s"
                aria-label="Engine address"
                onInput={(e) => {
                  const v = e.currentTarget.value.trim();
                  setUrl(v);
                  if (/^https?:\/\/\S+$/i.test(v) && v.includes('%s')) set('seCustomUrl', v);
                }}
              />
            </Row>
          </>
        )}
        <Toggle k="seNewTab" label="Open results in a new tab" />
      </Group>
      <Group title="Suggestions">
        <Toggle k="seHistory" label="From history" note="Looked up on this computer." />
        <Toggle k="seBookmarks" label={`From ${BROWSER.bookmarks.toLowerCase()}`} />
        <Row
          label="From the web"
          stack
          keys={['seSuggest']}
          note={
            denied ? (
              <span class="form-error">{BROWSER.subject} did not grant access, so suggestions stay off.</span>
            ) : s.seSuggest === 'off' ? (
              'Off. Turning this on sends what you type here to the service you choose.'
            ) : (
              `What you type in this field is sent to ${PROVIDERS[s.seSuggest].name} as you type.`
            )
          }
        >
          <Segmented
            value={s.seSuggest}
            label="Web suggestions"
            options={[
              ['off', 'Off'],
              ['google', 'Google'],
              ['bing', 'Bing'],
              ['duckduckgo', 'DuckDuckGo'],
            ]}
            set={async (v) => {
              setDenied(false);
              if (v === 'off' || (await allowProvider(v).catch(() => false))) set('seSuggest', v);
              else setDenied(true);
            }}
          />
        </Row>
      </Group>
    </>
  );
}

// ---- Clock and weather --------------------------------------------------------------------------

function Widgets() {
  const s = settings.value;
  const [q, setQ] = useState('');
  const [finding, setFinding] = useState(false);
  const [found, setFound] = useState<Awaited<ReturnType<typeof findPlaces>> | null>(null);
  const [error, setError] = useState('');
  const choose = (p: Prefs['wxPlace']) => {
    write({ 's.wxPlace': p && { name: p.name, lat: p.lat, lon: p.lon }, 's.weather': true });
    setError('');
    setFound(null);
    setQ('');
  };
  useEffect(() => {
    if (q.trim().length < 2) {
      setFound(null);
      return;
    }
    const t = setTimeout(
      () =>
        findPlaces(q.trim()).then(
          (r) => {
            setFound(r);
          },
          () => setError('Places could not be looked up. Check the connection.'),
        ),
      280,
    );
    return () => clearTimeout(t);
  }, [q]);
  return (
    <>
      <Group title="Clock">
        <Toggle k="clock" label="Clock" />
        <Choice
          k="clockHours"
          label="Format"
          options={[
            ['auto', 'Regional'],
            ['12', '12-hour'],
            ['24', '24-hour'],
          ]}
        />
        <Toggle k="clockSeconds" label="Seconds" />
        <Toggle k="date" label="Date" />
      </Group>
      <Group title="Weather">
        <Toggle
          k="weather"
          label="Weather"
          note="From Open-Meteo. Your approximate location is sent when it refreshes, at most every 30 minutes."
        />
        {s.weather && (
          <>
            <Row
              label="Location"
              note={error ? <span class="form-error">{error}</span> : s.wxPlace?.name}
              stack
              keys={['wxPlace']}
            >
              <div class="place">
                <input
                  class="text"
                  value={q}
                  placeholder="Search for a town or city"
                  aria-label="Location"
                  onInput={(e) => setQ(e.currentTarget.value)}
                />
                <button
                  type="button"
                  class="button"
                  disabled={finding}
                  onClick={() => {
                    setFinding(true);
                    setError('');
                    locate()
                      .then(choose, (e: Error) => {
                        const city = clockCity();
                        setError(`${e.message} Type your city instead.`);
                        if (city && city !== 'UTC') setQ(city);
                      })
                      .finally(() => setFinding(false));
                  }}
                >
                  {finding ? 'Finding you\u2026' : 'Use my location'}
                </button>
              </div>
              {found && (
                <ul class="places">
                  {found.length ? (
                    found.map((p) => (
                      <li key={`${p.lat}${p.lon}`}>
                        <button type="button" onClick={() => choose(p)}>
                          {p.name} <small>{p.detail}</small>
                        </button>
                      </li>
                    ))
                  ) : (
                    <li class="row-note">No place found with that name.</li>
                  )}
                </ul>
              )}
            </Row>
            <Choice
              k="wxUnit"
              label="Units"
              options={[
                ['auto', 'Regional'],
                ['c', '°C'],
                ['f', '°F'],
              ]}
            />
          </>
        )}
      </Group>
    </>
  );
}

// ---- Keyboard -----------------------------------------------------------------------------------

function KeyCapture({ k, label }: { k: 'keyPalette' | 'keySearch' | 'keySettings'; label: string }) {
  const [on, setOn] = useState(false);
  const [error, setError] = useState('');
  return (
    <Row label={label} keys={[k]} note={error && <span class="form-error">{error}</span>}>
      <button
        type="button"
        class={`button key${on ? ' listening' : ''}`}
        onClick={() => setOn(true)}
        onBlur={() => setOn(false)}
        onKeyDown={(e) => {
          if (!on) return;
          e.preventDefault();
          e.stopPropagation();
          if (e.key === 'Escape') return setOn(false);
          const c = comboOf(e);
          if (!c) return;
          if (RESERVED.has(c)) return setError(`${c} belongs to the browser.`);
          if (/^[A-Z0-9]$/.test(c)) return setError('Add Ctrl or Alt, so typing still works.');
          setError('');
          set(k, c);
          setOn(false);
        }}
      >
        {on ? 'Press keys' : settings.value[k]}
      </button>
    </Row>
  );
}
const Keys = () => {
  const [global, setGlobal] = useState('');
  useEffect(() => {
    void chrome.commands
      ?.getAll()
      .then((c) => setGlobal(c.find((x) => x.name === '_execute_action')?.shortcut || 'Not set'));
  }, []);
  return (
    <>
      <Group title="On this page">
        <KeyCapture k="keyPalette" label="Command palette" />
        <KeyCapture k="keySearch" label="Search field" />
        <KeyCapture k="keySettings" label="Settings" />
        <p class="row-note">
          You can also just start typing. The address bar keeps working as usual, including Ctrl+L and Ctrl+E.
        </p>
      </Group>
      <Group title="Anywhere in the browser">
        <Row label="Command palette" note={global}>
          <button type="button" class="button" onClick={() => void open(pageUrl('shortcuts'), 'tab')}>
            Change
          </button>
        </Row>
      </Group>
      <Group title="Shortcuts grid">
        <dl class="keys">
          <dt>
            <kbd>Arrows</kbd>
          </dt>
          <dd>Move between shortcuts</dd>
          <dt>
            <kbd>Alt+Arrows</kbd>
          </dt>
          <dd>Reorder</dd>
          <dt>
            <kbd>Shift+F10</kbd>
          </dt>
          <dd>Open the menu</dd>
          <dt>
            <kbd>Delete</kbd>
          </dt>
          <dd>Unpin or hide</dd>
          <dt>
            <kbd>Ctrl+Click</kbd>
          </dt>
          <dd>Open in the background</dd>
        </dl>
      </Group>
    </>
  );
};

const Motion = () => (
  <>
    <Group title="Motion">
      <Choice
        k="motion"
        label="Animation"
        options={[
          ['full', 'Full'],
          ['calm', 'Calm'],
          ['off', 'Off'],
        ]}
        note={
          moves()
            ? { full: 'Everything moves.', calm: 'Interface motion, still scenery.', off: '' }[
                settings.value.motion
              ]
            : 'Reduced to fades, as set here or in Windows.'
        }
      />
    </Group>
    <Group title="Accessibility">
      <Toggle k="contrastMore" label="Higher contrast" />
      <Toggle k="solidPanels" label="Solid panels" note="No transparency or blur behind text." />
      <Amount
        k="textScale"
        label="Text size"
        min={0.85}
        max={1.3}
        step={0.05}
        show={(v) => `${Math.round(v * 100)}%`}
      />
    </Group>
  </>
);

// ---- Data ---------------------------------------------------------------------------------------

const ago = (t?: number | string) => {
  if (!t) return 'never';
  const min = Math.round((Date.now() - new Date(t).getTime()) / 60000);
  const f = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  return min < 1
    ? 'just now'
    : min < 60
      ? f.format(-min, 'minute')
      : min < 1440
        ? f.format(-Math.round(min / 60), 'hour')
        : f.format(-Math.round(min / 1440), 'day');
};
const download = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(toBackup(doc.value), null, 2)], { type: 'application/json' }),
  );
  a.download = `lucidtab-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};

function Data() {
  const [incoming, setIncoming] = useState<ReturnType<typeof fromBackup> | null>(null);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const f = folder.value;
  const sy = syncState.value;
  return (
    <>
      <Group title="Browser sync">
        <Toggle
          k="browserSync"
          label="Sync with my browser account"
          note={
            sy.ok ? (
              `Uses ${BROWSER.name || 'browser'} sync when you are signed in with extension sync on. Your settings, pins, groups and hidden sites are included; pictures and browsing data are not.`
            ) : (
              <span class="form-error">{sy.message}</span>
            )
          }
        />
        <Row label="Sync now" note={`Last sent ${ago(sy.at)}`}>
          <button
            type="button"
            class="button"
            onClick={() =>
              void connectSync().then(() =>
                say(syncState.value.ok ? 'Sent to browser sync' : 'Browser sync is unavailable'),
              )
            }
          >
            Sync
          </button>
        </Row>
      </Group>
      <Group title="Sync folder">
        <Row
          label={f.state === 'off' ? 'Not connected' : f.name}
          note={
            f.state === 'error' ? (
              <span class="form-error">{f.message}</span>
            ) : f.state === 'ask' ? (
              `${BROWSER.subject} needs your permission to use this folder again.`
            ) : f.state === 'ok' ? (
              `Updated ${ago(f.at)}`
            ) : (
              'Choose the same OneDrive or Dropbox folder in each browser and on each computer. It keeps different browsers in step, which browser sync cannot.'
            )
          }
        >
          {f.state === 'ask' && (
            <button type="button" class="button primary" onClick={() => void reconnectFolder()}>
              Reconnect
            </button>
          )}
          {f.state === 'off' ? (
            <button type="button" class="button" onClick={() => void chooseFolder().catch(() => {})}>
              Choose
            </button>
          ) : (
            <button type="button" class="button quiet" onClick={() => void forgetFolder()}>
              Disconnect
            </button>
          )}
        </Row>
      </Group>
      <Group title="Backup">
        <Row label="Export" note="Settings, pins, groups and hidden sites.">
          <button type="button" class="button" onClick={download}>
            Save file
          </button>
        </Row>
        <Row label="Import" note={error && <span class="form-error">{error}</span>}>
          <label class="button">
            Open file
            <input
              type="file"
              class="sr"
              accept="application/json,.json"
              onChange={async (e) => {
                const file = e.currentTarget.files?.[0];
                e.currentTarget.value = '';
                if (!file) return;
                setError('');
                try {
                  setIncoming(fromBackup(await file.text()));
                } catch (x) {
                  setError(x instanceof Error ? x.message : 'That file could not be read.');
                }
              }}
            />
          </label>
        </Row>
      </Group>
      <Group>
        <Row
          label="Reset LucidTab"
          note="Returns every setting to its default and removes pins, groups and hidden sites."
        >
          <button type="button" class="button danger" onClick={() => setConfirm(true)}>
            Reset
          </button>
        </Row>
      </Group>
      {incoming && (
        <Dialog title="Import backup" onClose={() => setIncoming(null)}>
          {(close) => {
            const before = doc.value;
            const done = (keep: boolean) => {
              replaceWith(incoming.doc, keep);
              const changed = Object.keys(doc.value).filter((k) => doc.value[k] !== before[k]);
              say('Backup imported', () =>
                write(Object.fromEntries(changed.map((k) => [k, before[k]?.v ?? null]))),
              );
              close();
            };
            return (
              <>
                <p>
                  {Object.keys(incoming.doc).length} items found.
                  {incoming.skipped ? ` ${incoming.skipped} could not be read and will be skipped.` : ''}
                </p>
                <div class="dialog-actions">
                  <button type="button" class="button" onClick={close}>
                    Cancel
                  </button>
                  <span class="grow" />
                  <button type="button" class="button" onClick={() => done(false)}>
                    Replace everything
                  </button>
                  <button type="button" class="button primary" onClick={() => done(true)}>
                    Merge
                  </button>
                </div>
              </>
            );
          }}
        </Dialog>
      )}
      {confirm && (
        <Dialog title="Reset LucidTab?" onClose={() => setConfirm(false)}>
          {(close) => (
            <>
              <p>
                All settings return to their defaults, and {Object.keys(pins.value).length} pinned shortcuts,{' '}
                {groups.value.length} groups and {Object.keys(hidden.value).length} hidden sites are removed,
                on every synced computer.
              </p>
              <div class="dialog-actions">
                <button type="button" class="button quiet" onClick={download}>
                  Save a backup first
                </button>
                <span class="grow" />
                <button type="button" class="button" onClick={close}>
                  Cancel
                </button>
                <button
                  type="button"
                  class="button danger"
                  onClick={() => {
                    const before = Object.fromEntries(
                      Object.entries(doc.value)
                        .filter(([, r]) => r.v !== null)
                        .map(([k, r]) => [k, r.v]),
                    );
                    replaceWith({}, false);
                    say('LucidTab was reset', () => write(before));
                    close();
                  }}
                >
                  Reset
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}

const Privacy = () => {
  const s = settings.value;
  const online: [string, string, boolean][] = [
    ['Open-Meteo', 'Weather, from your approximate location', s.weather && !!s.wxPlace],
    [
      s.seSuggest === 'off' ? 'Search suggestions' : PROVIDERS[s.seSuggest].name,
      'What you type in the search field',
      s.seSuggest !== 'off',
    ],
    ['Your shortcut sites', 'Larger icons', s.scSharpIcons],
  ];
  return (
    <>
      <Group>
        <p class="lead">
          LucidTab has no account, no analytics and no server. History, {BROWSER.bookmarks.toLowerCase()} and
          tabs are read on this computer, used on this page, and never sent anywhere.
        </p>
      </Group>
      <Group title="Connections this page makes">
        {online.map(([name, what, on]) => (
          <Row key={what} label={name} note={what}>
            <span class={`state${on ? ' on' : ''}`}>{on ? 'On' : 'Off'}</span>
          </Row>
        ))}
        <p class="row-note">
          Updates are checked by a scheduled Windows task that contacts GitHub, not by this page.
        </p>
      </Group>
      <Group>
        <Row label="Shortcut ranking" note="Forget the stored order and rank again from history.">
          <button
            type="button"
            class="button"
            onClick={() => {
              localStorage.removeItem('lt.sites');
              void refresh(true).then(() => say('Shortcuts ranked again'));
            }}
          >
            Rebuild
          </button>
        </Row>
        <Row label="Full details">
          <button
            type="button"
            class="button"
            onClick={() => void open('https://github.com/homophobiaa/lucidtab/blob/main/PRIVACY.md', 'tab')}
          >
            Privacy notes
          </button>
        </Row>
      </Group>
    </>
  );
};

function Updates() {
  const [rel, setRel] = useState<Release | null>(null);
  const [state, setState] = useState('');
  useEffect(() => void checkDisk(), []);
  const u = updater.value;
  const stale = u && Date.now() - new Date(u.checked).getTime() > 4 * 864e5;
  return (
    <>
      <div class="about">
        <Logo size={38} />
        <p>
          Version {running}
          {pending() && `, ${onDisk.value} is ready`}
        </p>
      </div>
      {pending() && (
        <Group>
          <Row
            label={`Update to ${onDisk.value}`}
            note="Happens on its own once no LucidTab page is open. Your open sites are not affected."
          >
            <button type="button" class="button primary" onClick={() => void applyNow()}>
              Update now
            </button>
          </Row>
        </Group>
      )}
      <Group>
        <Row label="Introduction" note="Looks, keys and shortcuts, in three short steps.">
          <button type="button" class="button" onClick={openWelcome}>
            Show
          </button>
        </Row>
        <Toggle k="autoApply" label="Apply updates on their own" />
        <Row
          label="Automatic updater"
          note={
            !u ? (
              'Not reporting. Run Update LucidTab from the Start menu, or install again if it is missing.'
            ) : u.result === 'error' ? (
              <span class="form-error">{u.message}</span>
            ) : stale ? (
              `Last checked ${ago(u.checked)}. It should run daily.`
            ) : (
              `Checked ${ago(u.checked)}`
            )
          }
        >
          <span class={`state${u && u.result !== 'error' && !stale ? ' on' : ''}`}>
            {u && u.result !== 'error' && !stale ? 'Working' : 'Attention'}
          </span>
        </Row>
        <Row
          label="Latest release"
          note={
            state ||
            (rel
              ? newer(rel.version, onDisk.value)
                ? `${rel.version} is available. Run Update LucidTab from the Start menu to get it now.`
                : 'You have the latest version.'
              : 'Asks GitHub once.')
          }
        >
          {rel && (
            <button type="button" class="button quiet" onClick={() => void open(rel.url, 'tab')}>
              Notes
            </button>
          )}
          <button
            type="button"
            class="button"
            onClick={() => {
              setState('Checking…');
              latestRelease().then(
                (r) => {
                  setRel(r);
                  setState('');
                },
                (e: Error) => setState(e.message),
              );
            }}
          >
            Check
          </button>
        </Row>
      </Group>
      <Group>
        <Row label="Source code" note="Free software under the GNU GPL, version 3.">
          <button
            type="button"
            class="button"
            onClick={() => void open('https://github.com/homophobiaa/lucidtab', 'tab')}
          >
            GitHub
          </button>
        </Row>
      </Group>
    </>
  );
}

const PAGES_BY_ID: Record<string, () => ComponentChildren> = {
  look: Look,
  shortcuts: ShortcutsPage,
  search: SearchPage,
  widgets: Widgets,
  keys: Keys,
  motion: Motion,
  data: Data,
  privacy: Privacy,
  updates: Updates,
};
