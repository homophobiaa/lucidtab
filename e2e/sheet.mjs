/** Joins screenshots into one image: node e2e/sheet.mjs out.jpg columns a.png b.png ... */
import sharp from 'sharp';

const [out, cols, ...files] = process.argv.slice(2);
const W = 960;
const imgs = await Promise.all(
  files.map((f) => sharp(f).resize({ width: W }).toBuffer({ resolveWithObject: true })),
);
const H = Math.max(...imgs.map((i) => i.info.height));
await sharp({
  create: { width: W * cols, height: H * Math.ceil(files.length / cols), channels: 3, background: '#808080' },
})
  .composite(imgs.map((i, n) => ({ input: i.data, left: (n % cols) * W, top: Math.floor(n / cols) * H })))
  .jpeg({ quality: 88 })
  .toFile(out);
