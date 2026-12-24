/** Records a page as an animated WebP, for the README. */
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';

/** A headless browser draws no pointer, so the page gets one. */
export const pointer = (p) =>
  p.evaluate(() => {
    const c = document.createElement('div');
    c.innerHTML =
      '<svg width="22" height="28" viewBox="0 0 22 28"><path d="M2 2v20l5-4.6 3.4 7.8 3.6-1.6-3.4-7.6 7-.4L2 2Z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    Object.assign(c.style, { position: 'fixed', left: 0, top: 0, zIndex: 999, pointerEvents: 'none' });
    document.documentElement.append(c);
    addEventListener(
      'pointermove',
      (e) => {
        c.style.transform = `translate(${e.clientX - 2}px, ${e.clientY - 2}px)`;
      },
      true,
    );
  });

export async function record(p) {
  const cdp = await p.createCDPSession();
  let frames = [];
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    frames.push({ at: metadata.timestamp, data });
    void cdp.send('Page.screencastFrameAck', { sessionId });
  });
  return {
    start: () => cdp.send('Page.startScreencast', { format: 'jpeg', quality: 95, everyNthFrame: 1 }),
    async stop() {
      await cdp.send('Page.stopScreencast');
      const all = frames;
      frames = [];
      return all;
    },
  };
}

const u24 = (n) => [n & 255, (n >> 8) & 255, (n >> 16) & 255];
const chunk = (id, body) => {
  const head = Buffer.alloc(8);
  head.write(id);
  head.writeUInt32LE(body.length, 4);
  return Buffer.concat([head, body, Buffer.alloc(body.length % 2)]);
};
/**
 * Joins complete WebP pictures into one animation that repeats for ever. The usual encoder leaves out blocks that
 * hardly changed, and in slow gradients those stay behind as visible squares.
 */
function animate(stills, w, h, ms) {
  const size = [...u24(w - 1), ...u24(h - 1)];
  // A picture that does not change is stored once and shown for longer.
  const shown = [];
  for (const s of stills) {
    const last = shown.at(-1);
    if (last?.s.equals(s)) last.ms += ms;
    else shown.push({ s, ms });
  }
  const body = Buffer.concat([
    Buffer.from('WEBP'),
    chunk('VP8X', Buffer.from([2, 0, 0, 0, ...size])),
    chunk('ANIM', Buffer.alloc(6)),
    // Each covers the whole picture (no offset) and replaces what was there.
    ...shown.map(({ s, ms }) =>
      chunk('ANMF', Buffer.concat([Buffer.from([0, 0, 0, 0, 0, 0, ...size, ...u24(ms), 2]), s.subarray(12)])),
    ),
  ]);
  return chunk('RIFF', body);
}

/** `loop` blends the last half second into the first, so that the clip has no seam. `sheet` is for checking by eye. */
export async function encode(frames, out, { fps, width, quality, loop = false, sheet }) {
  // Frames arrive when something changed; a film needs them evenly spaced.
  const t0 = frames[0].at;
  const n = Math.floor((frames.at(-1).at - t0) * fps);
  let j = 0;
  const even = Array.from({ length: n }, (_, i) => {
    while (j + 1 < frames.length && frames[j + 1].at - t0 <= i / fps) j++;
    return Buffer.from(frames[j].data, 'base64');
  });
  let small = await Promise.all(
    even.map((f) => sharp(f).resize({ width }).removeAlpha().png({ compressionLevel: 1 }).toBuffer()),
  );
  if (loop) {
    const k = Math.round(fps / 2);
    const mixed = await Promise.all(
      small.slice(-k).map(async (tail, i) => {
        const head = await sharp(small[i])
          .ensureAlpha((i + 1) / (k + 1))
          .png()
          .toBuffer();
        return sharp(tail)
          .composite([{ input: head }])
          .removeAlpha()
          .png({ compressionLevel: 1 })
          .toBuffer();
      }),
    );
    small = [...small.slice(k, -k), ...mixed];
  }
  const stills = await Promise.all(
    small.map((f) => sharp(f).webp({ quality, smartSubsample: true, effort: 5 }).toBuffer()),
  );
  const { height } = await sharp(small[0]).metadata();
  const film = animate(stills, width, height, Math.round(1000 / fps));
  writeFileSync(out, film);
  if (sheet) {
    const pick = small.filter((_, i) => i % fps === 0);
    const cells = await Promise.all(
      pick.map(async (f, i) => ({
        input: await sharp(f).resize(480, 270).toBuffer(),
        left: (i % 4) * 480,
        top: Math.floor(i / 4) * 270,
      })),
    );
    await sharp({
      create: { width: 1920, height: 270 * Math.ceil(pick.length / 4), channels: 3, background: '#000' },
    })
      .composite(cells)
      .jpeg({ quality: 85 })
      .toFile(sheet);
  }
  return `${out}: ${(small.length / fps).toFixed(1)} s, ${(film.length / 1e6).toFixed(2)} MB`;
}
