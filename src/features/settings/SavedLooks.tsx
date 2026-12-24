import { useEffect, useRef, useState } from 'preact/hooks';
import { applyLook, isActive, looks, MAX_LOOKS, removeLook, saveLook } from '../../core/looks';
import { DEFAULTS, type Settings } from '../../core/schema';
import { settings } from '../../core/state';
import { Icon } from '../../ui/icons';
import { recolor, transition } from '../../ui/motion';
import { IconButton } from '../../ui/parts';
import { say } from '../../ui/surfaces';
import { fileOf, GRADIENTS, liveColors, liveCss, PAINTINGS, PHOTOS } from '../background/catalog';

/** A small picture of what a look will be, made from its settings. */
function Preview({ s }: { s: Settings }) {
  const photo = (list: typeof PHOTOS, id: string) =>
    fileOf((list.find((p) => p.id === id) ?? list[0])?.id ?? '', 'thumb');
  if (s.preset === 'lucid') return <span class="saved-art" data-climate={s.climate} data-kind="lucid" />;
  if (s.preset === 'editorial')
    return (
      <span class="saved-art" data-palette={s.palette} data-kind="editorial">
        {s.artKind === 'painting' && <img src={photo(PAINTINGS, s.artId)} alt="" />}
      </span>
    );
  if (s.bgKind === 'live')
    return (
      <span class="saved-art" data-kind="live" style={{ background: liveCss(liveColors(s)) }}>
        <img src={`art/live-${s.bgLive}.webp`} alt="" />
      </span>
    );
  if (s.bgKind === 'photo')
    return (
      <span class="saved-art">
        <img src={photo(PHOTOS, s.bgPhoto)} alt="" />
      </span>
    );
  if (s.bgKind === 'gradient' || s.bgKind === 'solid')
    return (
      <span
        class="saved-art"
        style={{ background: s.bgKind === 'solid' ? s.bgSolid : GRADIENTS[s.bgGradient]?.css }}
      />
    );
  return (
    <span class="saved-art" data-kind="own">
      <Icon name="image" size={18} />
    </span>
  );
}

export function SavedLooks() {
  const [name, setName] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const naming = name !== null;
  useEffect(() => {
    if (naming) field.current?.focus();
  }, [naming]);
  const list = looks.value;
  const now = settings.value;
  const save = () => {
    if (name?.trim()) saveLook(name);
    setName(null);
  };
  return (
    <div class="saved" role="group" aria-label="Saved looks">
      {list.map((l) => (
        <div class="saved-look" key={l.id}>
          <button
            type="button"
            class="saved-pick"
            aria-pressed={isActive(l, now)}
            onClick={() => {
              const go = () => applyLook(l);
              if ((l.s.preset ?? DEFAULTS.preset) === now.preset) recolor(go);
              else transition(go, 'preset');
            }}
          >
            <Preview s={{ ...DEFAULTS, ...l.s }} />
            <span>{l.name}</span>
          </button>
          <IconButton
            icon="close"
            label={`Remove ${l.name}`}
            size={13}
            onClick={() => {
              const undo = removeLook(l.id);
              say(`${l.name} was removed`, undo);
            }}
          />
        </div>
      ))}
      {name !== null ? (
        <form
          class="saved-new"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <input
            type="text"
            class="text"
            maxLength={40}
            value={name}
            placeholder="Name"
            aria-label="Name of this look"
            ref={field}
            onInput={(e) => setName(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Escape') return;
              e.stopPropagation();
              setName(null);
            }}
          />
          <button type="submit" class="button primary" disabled={!name.trim()}>
            Save
          </button>
        </form>
      ) : (
        list.length < MAX_LOOKS && (
          <button type="button" class="button saved-add" onClick={() => setName('')}>
            <Icon name="plus" size={15} /> Save this look
          </button>
        )
      )}
    </div>
  );
}
