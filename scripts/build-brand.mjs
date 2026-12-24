/**
 * Draws every brand file from one geometry: an L whose foot is the horizon, with the sun rising from its
 * corner. Run it after changing anything here; the results are committed.
 *   assets/brand/*.svg     mark, one-colour mark, logo for light and dark backgrounds
 *   public/icons/*.png     extension icons
 *   public/icons/lucidtab.ico   Start menu
 *   docs/images/social.png repository preview, 1280 x 640
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

export const COLORS = { sun: '#ffb880', l: '#f05a3a', sunOnWhite: '#ffa869', lOnWhite: '#dc4327' };
const f = (n) => +n.toFixed(2);

/** On a 32 grid: strokes of 8, one gap of 2.5. src/ui/icons.tsx draws the same two paths. */
export const MARK = [
  'M3 6A3 3 0 0 1 6 3H8A3 3 0 0 1 11 6V18A3 3 0 0 0 14 21H26A3 3 0 0 1 29 24V26A3 3 0 0 1 26 29H6A3 3 0 0 1 3 26Z',
  'M13.5 3.5V16.5A2 2 0 0 0 15.5 18.5H28.5A15 15 0 0 0 13.5 3.5Z',
];
/** For 16 px: every straight edge on a whole pixel. */
const SMALL = [
  'M1 2A1 1 0 0 1 2 1H4A1 1 0 0 1 5 2V10A1 1 0 0 0 6 11H14A1 1 0 0 1 15 12V14A1 1 0 0 1 14 15H2A1 1 0 0 1 1 14Z',
  'M6 1V9A1 1 0 0 0 7 10H15A9 9 0 0 0 6 1Z',
];
const paths = ([l, sun], sunColor, lColor) =>
  `<path d="${l}" fill="${lColor}"/><path d="${sun}" fill="${sunColor}"/>`;
const svg = (box, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${body}</svg>\n`;

const mark = svg('0 0 32 32', paths(MARK, COLORS.sun, COLORS.l));
writeFileSync('assets/brand/mark.svg', mark);
writeFileSync('assets/brand/mark-mono.svg', svg('0 0 32 32', paths(MARK, 'currentColor', 'currentColor')));

const w = JSON.parse(readFileSync('assets/brand/wordmark.json', 'utf8'));
// The name stands on the same line as the mark's foot.
const k = 17 / w.cap;
const logo = (ink, top, low) =>
  `${paths(MARK, top, low)}` +
  `<g fill="${ink}" transform="translate(36.5 29) scale(${k.toFixed(5)})"><path d="${w.lucid}"/><path d="${w.tab}"/></g>`;
const width = f(36.5 + w.width * k + 1);
const LOGO = {
  dark: logo('#ffffff', COLORS.sun, COLORS.l),
  light: logo('#17151a', COLORS.sunOnWhite, COLORS.lOnWhite),
};
for (const [n, body] of Object.entries(LOGO))
  writeFileSync(`assets/brand/logo-on-${n}.svg`, svg(`0 0 ${width} 32`, body));

const png = (s, px, density = 900) => sharp(Buffer.from(s), { density }).resize(px, px).png().toBuffer();
const small = svg('0 0 16 16', paths(SMALL, COLORS.sun, COLORS.l));
// Slightly inset at 128, where Edge shows it next to other icons at full size.
const large = svg('-1 -1 34 34', paths(MARK, COLORS.sun, COLORS.l));
const icons = { 16: small, 32: mark, 48: mark, 128: large };
for (const [s, src] of Object.entries(icons)) writeFileSync(`public/icons/${s}.png`, await png(src, +s));

// ICO container with PNG images, understood since Windows Vista.
const sizes = [16, 24, 32, 48, 64, 256];
const images = await Promise.all(sizes.map((s) => png(s === 16 ? small : mark, s, 1800)));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
let at = head.length;
for (const [i, s] of sizes.entries()) {
  const o = 6 + 16 * i;
  head[o] = s % 256;
  head[o + 1] = s % 256;
  head.writeUInt16LE(1, o + 4);
  head.writeUInt16LE(32, o + 6);
  head.writeUInt32LE(images[i].length, o + 8);
  head.writeUInt32LE(at, o + 12);
  at += images[i].length;
}
writeFileSync('public/icons/lucidtab.ico', Buffer.concat([head, ...images]));

// Repository preview: the logo over the real page.
if (existsSync('.tmp/shots/lucid-ember.png')) {
  const shot = await sharp('.tmp/shots/lucid-ember.png').resize({ width: 1000 }).png().toBuffer();
  const h = (await sharp(shot).metadata()).height;
  const round = Buffer.from(
    `<svg width="1000" height="${h}"><rect width="1000" height="${h}" rx="14"/></svg>`,
  );
  const framed = await sharp(shot)
    .composite([{ input: round, blend: 'dest-in' }])
    .png()
    .toBuffer();
  const visible = await sharp(framed).extract({ left: 0, top: 0, width: 1000, height: 410 }).toBuffer();
  const title = await sharp(Buffer.from(svg(`0 0 ${width} 32`, LOGO.dark)), { density: 900 })
    .resize({ height: 84 })
    .png()
    .toBuffer();
  const tw = (await sharp(title).metadata()).width;
  await sharp({ create: { width: 1280, height: 640, channels: 3, background: '#17110f' } })
    .composite([
      { input: title, left: Math.round((1280 - tw) / 2), top: 74 },
      { input: visible, left: 140, top: 230 },
    ])
    .png({ palette: true, quality: 92 })
    .toFile('docs/images/social.png');
}
console.log('brand files written; mark paths:', MARK);
