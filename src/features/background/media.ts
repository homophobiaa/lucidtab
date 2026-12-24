/** The user's own images and video. Files stay in IndexedDB on this device. */

import { signal } from '@preact/signals';
import { dropFile, getFile, putFile } from '../../core/db';
import { BROWSER } from '../../core/which';

export type Slot = 'image' | 'video' | 'art';
export interface Media {
  url: string;
  name: string;
  lum: number;
  color: string;
}
interface Stored {
  blob: Blob;
  name: string;
  lum: number;
  color: string;
}
export const media = signal<Partial<Record<Slot, Media | null>>>({});
export const MAX_VIDEO = 150 * 1024 * 1024;

export async function load(slot: Slot): Promise<void> {
  if (media.value[slot] !== undefined) return;
  const f = await getFile<Stored>(slot).catch(() => undefined);
  media.value = {
    ...media.value,
    [slot]: f ? { url: URL.createObjectURL(f.blob), name: f.name, lum: f.lum, color: f.color } : null,
  };
}

function measure(src: CanvasImageSource): { lum: number; color: string } {
  const c = new OffscreenCanvas(24, 16);
  const g = c.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D;
  g.drawImage(src, 0, 0, 24, 16);
  const d = g.getImageData(0, 0, 24, 16).data;
  const lin = (v: number) => (v / 255) ** 2.2;
  const lums: number[] = [];
  const sum = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) {
    const [r, gr, b] = [d[i] ?? 0, d[i + 1] ?? 0, d[i + 2] ?? 0];
    lums.push(0.2126 * lin(r) + 0.7152 * lin(gr) + 0.0722 * lin(b));
    sum[0]! += r;
    sum[1]! += gr;
    sum[2]! += b;
  }
  lums.sort((a, b) => a - b);
  const hex = sum
    .map((s) =>
      Math.round(s / lums.length)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
  return { lum: +(lums[Math.floor(lums.length * 0.85)] ?? 0.5).toFixed(3), color: `#${hex}` };
}

export async function store(slot: Slot, file: File): Promise<void> {
  let blob: Blob = file;
  let info: { lum: number; color: string };
  if (slot === 'video') {
    if (!file.type.startsWith('video/')) throw new Error('Choose a video file, such as MP4 or WebM.');
    if (file.size > MAX_VIDEO) throw new Error('Choose a video under 150 MB so new tabs stay fast.');
    info = await firstFrame(file);
  } else {
    if (!file.type.startsWith('image/')) throw new Error('Choose an image file.');
    const bmp = await createImageBitmap(file).catch(() => {
      throw new Error('This image could not be read.');
    });
    info = measure(bmp);
    const max = 3840;
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    // Re-encode only what is larger than any screen needs.
    if (k < 1 || file.size > 4e6) {
      const c = new OffscreenCanvas(Math.round(bmp.width * k), Math.round(bmp.height * k));
      c.getContext('2d')?.drawImage(bmp, 0, 0, c.width, c.height);
      blob = await c.convertToBlob({ type: 'image/webp', quality: 0.88 });
    }
    bmp.close();
  }
  await putFile(slot, { blob, name: file.name, ...info } satisfies Stored);
  const old = media.value[slot];
  media.value = { ...media.value, [slot]: { url: URL.createObjectURL(blob), name: file.name, ...info } };
  if (old) setTimeout(() => URL.revokeObjectURL(old.url), 2000);
}

const firstFrame = (file: File) =>
  new Promise<{ lum: number; color: string }>((ok, no) => {
    const v = document.createElement('video');
    const url = URL.createObjectURL(file);
    const done = () => {
      URL.revokeObjectURL(url);
      clearTimeout(t);
    };
    const t = setTimeout(() => {
      done();
      no(new Error(`${BROWSER.subject} could not play this video.`));
    }, 8000);
    v.muted = true;
    v.onloadeddata = () => {
      const m = measure(v);
      done();
      ok(m);
    };
    v.onerror = () => {
      done();
      no(new Error(`${BROWSER.subject} cannot play this video format.`));
    };
    v.src = url;
  });

export async function remove(slot: Slot): Promise<void> {
  await dropFile(slot);
  const old = media.value[slot];
  media.value = { ...media.value, [slot]: null };
  if (old) URL.revokeObjectURL(old.url);
}
