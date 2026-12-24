import { useState } from 'preact/hooks';
import { MAX_ICON, type Pin } from '../../core/records';
import { addGroup, addPin, groups, patchPin, pins } from '../../core/state';
import { asAddress, hostOf, shortTitle } from '../../core/url';
import { Dialog, SiteIcon } from '../../ui/parts';

export type Draft = Partial<Pin> & { id?: string };

/** Shrinks a picture until it is small enough to synchronise. */
async function toIcon(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  for (const [px, q] of [
    [96, 0.9],
    [96, 0.7],
    [64, 0.8],
    [48, 0.7],
  ] as const) {
    const c = new OffscreenCanvas(px, px);
    const k = Math.min(px / bmp.width, px / bmp.height);
    const [w, h] = [bmp.width * k, bmp.height * k];
    c.getContext('2d')?.drawImage(bmp, (px - w) / 2, (px - h) / 2, w, h);
    const blob = await c.convertToBlob({ type: 'image/webp', quality: q });
    const url = await new Promise<string>((ok) => {
      const r = new FileReader();
      r.onload = () => ok(r.result as string);
      r.readAsDataURL(blob);
    });
    if (url.length <= MAX_ICON) return url;
  }
  throw new Error('too detailed');
}

export function Editor({ draft, onClose }: { draft: Draft; onClose: () => void }) {
  const [url, setUrl] = useState(draft.url ?? '');
  const [title, setTitle] = useState(draft.title ?? '');
  const [icon, setIcon] = useState(draft.icon);
  const [group, setGroup] = useState(draft.group ?? '');
  const [newGroup, setNewGroup] = useState('');
  const [error, setError] = useState('');
  const address = asAddress(url);
  return (
    <Dialog title={draft.id ? 'Edit shortcut' : 'Add shortcut'} onClose={onClose}>
      {(close) => (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!address) return setError('Enter a web address, such as example.com.');
            const g =
              group === '+' ? (newGroup.trim() ? addGroup(newGroup.trim()) : undefined) : group || undefined;
            const slot = Object.values(pins.value).filter((p) => (p.group ?? '') === (g ?? '')).length;
            const pin = {
              url: address,
              title: title.trim().slice(0, 200) || shortTitle('', address),
              icon,
              group: g,
            };
            if (draft.id) patchPin(draft.id, g === draft.group ? pin : { ...pin, slot });
            else addPin({ ...pin, slot });
            close();
          }}
        >
          <div class="editor-top">
            <label class="icon-pick" data-tip="Choose an icon">
              <SiteIcon
                url={address ?? 'https://example.invalid'}
                title={title || hostOf(address ?? '') || '+'}
                custom={icon}
                size={32}
              />
              <input
                type="file"
                accept="image/*"
                aria-label="Choose an icon"
                onChange={async (e) => {
                  const f = e.currentTarget.files?.[0];
                  if (!f) return;
                  try {
                    setIcon(await toIcon(f));
                    setError('');
                  } catch {
                    setError('That image could not be used as an icon.');
                  }
                }}
              />
            </label>
            <div class="fields">
              <label class="field">
                <span>Address</span>
                <input
                  autofocus
                  value={url}
                  onInput={(e) => {
                    setUrl(e.currentTarget.value);
                    setError('');
                  }}
                  placeholder="example.com"
                  spellcheck={false}
                />
              </label>
              <label class="field">
                <span>Name</span>
                <input
                  value={title}
                  onInput={(e) => setTitle(e.currentTarget.value)}
                  placeholder={address ? shortTitle('', address) : ''}
                  maxLength={200}
                />
              </label>
              <label class="field">
                <span>Group</span>
                <select value={group} onChange={(e) => setGroup(e.currentTarget.value)}>
                  <option value="">None</option>
                  {groups.value.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                  <option value="+">New group…</option>
                </select>
              </label>
              {group === '+' && (
                <label class="field">
                  <span>Group name</span>
                  <input
                    value={newGroup}
                    onInput={(e) => setNewGroup(e.currentTarget.value)}
                    maxLength={60}
                  />
                </label>
              )}
            </div>
          </div>
          <p class="form-error" role="alert">
            {error}
          </p>
          <div class="dialog-actions">
            {icon && (
              <button type="button" class="button quiet" onClick={() => setIcon(undefined)}>
                Use site icon
              </button>
            )}
            <span class="grow" />
            <button type="button" class="button" onClick={close}>
              Cancel
            </button>
            <button type="submit" class="button primary">
              {draft.id ? 'Save' : 'Add'}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
