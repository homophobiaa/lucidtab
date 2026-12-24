/**
 * Draws every brand file from one geometry: a disc of light standing on a waterline, its reflection
 * refracted into two bands that slide apart. Run it after changing anything here; the results are committed.
 *   assets/brand/*.svg     mark, one-colour mark, logo for light and dark backgrounds
 *   public/icons/*.png     extension icons
 *   public/icons/lucidtab.ico   Start menu
 *   docs/images/social.png repository preview, 1280 x 640
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

export const COLORS = { light: '#ff8a5c', deep: '#e2472f', lightOnWhite: '#f2643c', deepOnWhite: '#c93423' };
const f = (n) => +n.toFixed(2);

/** Cuts a disc into slices [from, to, shift], measured from its centre. */
function refract(r, cx, cy, slices) {
  const half = (y) => Math.sqrt(Math.max(0, r * r - y * y));
  return slices.map(([y0, y1, dx]) => {
    const [a, b, x] = [half(y0), half(y1), cx + dx];
    if (a < 0.01) return `M${f(x - b)} ${f(cy + y1)}A${r} ${r} 0 1 1 ${f(x + b)} ${f(cy + y1)}Z`;
    if (b < 0.01) return `M${f(x - a)} ${f(cy + y0)}A${r} ${r} 0 0 0 ${f(x + a)} ${f(cy + y0)}Z`;
    return `M${f(x - a)} ${f(cy + y0)}A${r} ${r} 0 0 0 ${f(x - b)} ${f(cy + y1)}H${f(x + b)}A${r} ${r} 0 0 0 ${f(x + a)} ${f(cy + y0)}Z`;
  });
}
/** Slivers behind the cuts, only where both neighbours are, so no background shows through the seams. */
const seams = (r, cx, cy, slices) =>
  slices
    .slice(1)
    .map(([y, , dx], i) => {
      const [h, prev] = [Math.sqrt(r * r - y * y), slices[i][2]];
      const [x0, x1] = [cx + Math.max(dx, prev) - h, cx + Math.min(dx, prev) + h];
      return `M${f(x0 + 0.3)} ${f(cy + y - 0.35)}H${f(x1 - 0.3)}V${f(cy + y + 0.35)}H${f(x0 + 0.3)}Z`;
    })
    .join('');
/** On a 32 grid. src/ui/icons.tsx draws the same three paths. */
const CUTS = [
  [-13, 2, 0],
  [2, 7, -2.8],
  [7, 13, 2.8],
];
export const MARK = refract(13, 16, 16, CUTS);
MARK.seams = seams(13, 16, 16, CUTS);
/** For 16 px: cuts on whole pixels and a full-pixel shift, so the steps stay crisp. */
const SMALL_CUTS = [
  [-7, 1, 0],
  [1, 4, -1],
  [4, 7, 1],
];
const SMALL = refract(7, 8, 8, SMALL_CUTS);
SMALL.seams = seams(7, 8, 8, SMALL_CUTS);
const paths = (d, top, low) =>
  `<path d="${d.seams}" fill="${low}"/>` +
  d.map((p, i) => `<path d="${p}" fill="${i ? low : top}"/>`).join('');
const svg = (box, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${body}</svg>\n`;

const mark = svg('0 0 32 32', paths(MARK, COLORS.light, COLORS.deep));
writeFileSync('assets/brand/mark.svg', mark);
writeFileSync('assets/brand/mark-mono.svg', svg('0 0 32 32', paths(MARK, 'currentColor', 'currentColor')));

const w = JSON.parse(readFileSync('assets/brand/wordmark.json', 'utf8'));
// The waterline of the mark sits on the baseline's optical centre; the cap height is 15 of its 26 units.
const k = 15.4 / w.cap;
const logo = (ink, top, low) =>
  `<g transform="translate(-0.2 0)">${paths(MARK, top, low)}</g>` +
  `<g fill="${ink}" transform="translate(37.5 ${f(16 + 15.4 / 2)}) scale(${k.toFixed(5)})"><path d="${w.lucid}"/><path d="${w.tab}"/></g>`;
const width = f(37.5 + w.width * k + 1);
const LOGO = {
  dark: logo('#ffffff', COLORS.light, COLORS.deep),
  light: logo('#17151a', COLORS.lightOnWhite, COLORS.deepOnWhite),
};
for (const [n, body] of Object.entries(LOGO))
  writeFileSync(`assets/brand/logo-on-${n}.svg`, svg(`0 0 ${width} 32`, body));

const png = (s, px, density = 900) => sharp(Buffer.from(s), { density }).resize(px, px).png().toBuffer();
const small = svg('0 0 16 16', paths(SMALL, COLORS.light, COLORS.deep));
// Slightly inset at 128, where Edge shows it next to other icons at full size.
const large = svg('-3 -3 38 38', paths(MARK, COLORS.light, COLORS.deep));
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
