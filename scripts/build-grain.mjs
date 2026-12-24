/** Draws the grain texture. The icons come from build-brand.mjs. */
import sharp from 'sharp';

const n = 160;
const px = Buffer.alloc(n * n * 4);
let seed = 7;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < n * n; i++) {
  const v = rnd() > 0.5 ? 255 : 0;
  px.fill(v, i * 4, i * 4 + 3);
  px[i * 4 + 3] = Math.round(rnd() * 26);
}
await sharp(px, { raw: { width: n, height: n, channels: 4 } })
  .webp({ lossless: true })
  .toFile('public/art/grain.webp');
