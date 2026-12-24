/** Renders the mark to the PNG sizes the manifest needs, and the grain texture. */
import { readFileSync } from 'node:fs';
import sharp from 'sharp';

const big = readFileSync('assets/mark.svg', 'utf8').replace(/\n\s*<path[^>]*opacity="0"\/>/, '');
// At toolbar size the tile is dropped so that the disc itself fills the space.
const small = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="M1.500 14.500a13.500 13.500 0 0 1 27 0Z" fill="#ff8a5c"/><path d="M3.500 17.500a13.500 13.500 0 0 0 27 0Z" fill="#e2472f"/></svg>`;
for (const s of [16, 32])
  await sharp(Buffer.from(small), { density: 600 }).resize(s, s).png().toFile(`public/icons/${s}.png`);
for (const s of [48, 128])
  await sharp(Buffer.from(big), { density: 600 }).resize(s, s).png().toFile(`public/icons/${s}.png`);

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
