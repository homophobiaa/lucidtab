/**
 * Downloads the artwork listed in assets/sources.json, and writes public/art plus the catalogue.
 * Run only when the selection changes: node scripts/build-art.mjs [id ...]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const sources = JSON.parse(readFileSync('assets/sources.json', 'utf8'));
const CATALOG = 'src/features/background/catalog.json';
const only = new Set(process.argv.slice(2));
const before = new Map(JSON.parse(readFileSync(CATALOG, 'utf8')).map((c) => [c.id, c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync('.tmp/art', { recursive: true });
mkdirSync('public/art', { recursive: true });

async function original(s) {
  const path = `.tmp/art/${s.id}`;
  if (existsSync(path)) return readFileSync(path);
  for (let i = 0; i < 4; i++) {
    const r = await fetch(s.file, { headers: { 'User-Agent': 'LucidTabAssetBuild/1.0 (generic client)' } });
    if (r.ok) {
      const b = Buffer.from(await r.arrayBuffer());
      writeFileSync(path, b);
      await sleep(1500);
      return b;
    }
    console.log(s.id, r.status);
    await sleep(8000);
  }
  throw new Error(`could not download ${s.id}`);
}
const lin = (v) => (v / 255) ** 2.2;

const save = () =>
  writeFileSync(
    CATALOG,
    `${JSON.stringify(sources.map((x) => before.get(x.id)).filter(Boolean), null, 2)}\n`,
  );

for (const s of sources) {
  if (before.has(s.id) && (!only.size || !only.has(s.id))) continue;
  let img = sharp(await original(s), { limitInputPixels: false }).rotate();
  const m = await img.metadata();
  if (s.kind === 'photo' && m.width < 3000) throw new Error(`${s.id} is only ${m.width} px wide`);
  if (s.crop) {
    const [x, y, w, h] = s.crop;
    img = img.extract({
      left: Math.round(x * m.width),
      top: Math.round(y * m.height),
      width: Math.round(w * m.width),
      height: Math.round(h * m.height),
    });
  }
  const base = await img.toColourspace('srgb').removeAlpha().png({ compressionLevel: 1 }).toBuffer();
  const box = s.kind === 'photo' ? [3840, 2560] : [3000, 2600];
  const at = (k) =>
    sharp(base).resize(Math.round(box[0] * k), Math.round(box[1] * k), {
      fit: 'inside',
      withoutEnlargement: true,
    });
  await at(1).avif({ quality: 50, effort: 4 }).toFile(`public/art/${s.id}.avif`);
  await at(0.5).avif({ quality: 54, effort: 4 }).toFile(`public/art/${s.id}-m.avif`);
  await sharp(base)
    .resize(360, 240, { fit: 'cover' })
    .webp({ quality: 74 })
    .toFile(`public/art/${s.id}-t.webp`);
  const tiny = await sharp(base).resize(20, 13, { fit: 'cover' }).webp({ quality: 40 }).toBuffer();
  const { data } = await sharp(base)
    .resize(30, 20, { fit: 'fill' })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const lums = [];
  const sum = [0, 0, 0];
  for (let i = 0; i < 600; i++) {
    const [r, g, b] = data.subarray(i * 3, i * 3 + 3);
    sum[0] += r;
    sum[1] += g;
    sum[2] += b;
    const x = i % 30;
    const y = Math.floor(i / 30);
    // Only the middle, where text sits.
    if (x > 4 && x < 25 && y > 3 && y < 17) lums.push(0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b));
  }
  lums.sort((a, b) => a - b);
  const { id, kind, title, author, source, license, when, focus } = s;
  before.set(id, {
    id,
    kind,
    title,
    author,
    source,
    license,
    color: `#${sum
      .map((v) =>
        Math.round(v / 600)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')}`,
    lum: +lums[Math.floor(lums.length * 0.88)].toFixed(3),
    tiny: `data:image/webp;base64,${tiny.toString('base64')}`,
    when,
    focus,
  });
  console.log('built', id);
  save();
}
// Also when nothing was built, so a removed picture leaves the catalogue.
save();
