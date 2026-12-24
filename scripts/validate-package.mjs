/** Checks a built extension folder before it is packaged. node scripts/validate-package.mjs dist */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';

const dir = process.argv[2] ?? 'dist';
const bad = [];
const check = (ok, msg) => ok || bad.push(msg);
const files = [];
const walk = (d) => {
  for (const e of readdirSync(d, { withFileTypes: true }))
    e.isDirectory()
      ? walk(join(d, e.name))
      : files.push(relative(dir, join(d, e.name)).replaceAll('\\', '/'));
};
walk(dir);

const m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
check(m.manifest_version === 3, 'manifest_version must be 3');
check(
  m.version === pkg.version.replace(/-.*/, ''),
  `manifest ${m.version} differs from package.json ${pkg.version}`,
);
const id = [...createHash('sha256').update(Buffer.from(m.key, 'base64')).digest('hex').slice(0, 32)]
  .map((c) => String.fromCharCode(97 + Number.parseInt(c, 16)))
  .join('');
check(
  id === 'hjeicciaecnimoapfoomfobagpppiomj',
  `extension ID changed to ${id}; users would lose their data`,
);

// Adding a permission is a decision: change it here and in PRIVACY.md together.
const allowed =
  'bookmarks favicon geolocation history search sessions storage tabs topSites unlimitedStorage'.split(' ');
check(m.permissions.join() === allowed.join(), `permissions changed: ${m.permissions}`);
check(!m.host_permissions && !m.content_scripts, 'no host permissions or content scripts are expected');
check(!m.content_security_policy, 'the default content security policy must stay');

const refs = [
  m.chrome_url_overrides.newtab,
  m.background.service_worker,
  m.action.default_popup,
  ...Object.values(m.icons),
  ...Object.values(m.action.default_icon),
];
for (const r of refs) check(existsSync(join(dir, r)), `missing ${r}`);
for (const h of files.filter((f) => f.endsWith('.html'))) {
  const html = readFileSync(join(dir, h), 'utf8');
  for (const [, r] of html.matchAll(/(?:src|href)="\/?([^"#]+)"/g)) {
    check(!/^https?:/.test(r), `${h} loads ${r} from the network`);
    if (!/^(https?|data):/.test(r)) check(existsSync(join(dir, r)), `${h} refers to missing ${r}`);
  }
  check(!/<script(?![^>]*src=)[^>]*>[^<]/.test(html), `${h} has an inline script`);
}
for (const f of files.filter((x) => x.endsWith('.js'))) {
  const js = readFileSync(join(dir, f), 'utf8');
  check(!/\beval\(|new Function\(|importScripts\(/.test(js), `${f} evaluates code`);
  check(!/import\(["'`]https?:/.test(js), `${f} imports remote code`);
}
for (const f of files) {
  check(/^[A-Za-z0-9_./-]+$/.test(f), `file name the updater would refuse: ${f}`);
  check(!/\.(map|pem|key|env|log|ts|tsx)$/.test(f), `should not ship: ${f}`);
}
for (const f of ['LICENSE.txt', 'THIRD-PARTY.txt']) check(files.includes(f), `missing ${f}`);
// Every picture on offer has its files, and no file is left over from one that was dropped.
const pictures = JSON.parse(readFileSync('src/features/background/catalog.json', 'utf8')).flatMap(
  ({ id }) => [`art/${id}.avif`, `art/${id}-m.avif`, `art/${id}-t.webp`],
);
const art = files.map((f) => f.replaceAll('\\', '/')).filter((f) => /^art\/(?!live-|grain\.)/.test(f));
for (const f of pictures) check(art.includes(f), `missing picture ${f}`);
for (const f of art) check(pictures.includes(f), `unused picture ${f}`);
const total = files.reduce((a, f) => a + statSync(join(dir, f)).size, 0);
check(total < 25e6, `package is ${(total / 1e6).toFixed(1)} MB`);
const page = readFileSync(join(dir, 'newtab.html'), 'utf8');
const first = [...page.matchAll(/(?:src|href)="\/?([^"]+\.js)"/g)].reduce(
  (a, [, f]) => a + gzipSync(readFileSync(join(dir, f))).length,
  0,
);
check(first < 60_000, `first-paint script is ${(first / 1000).toFixed(1)} kB gzip, limit 60`);

if (bad.length) {
  console.error(bad.map((b) => `  ${b}`).join('\n'));
  process.exit(1);
}
console.log(
  `${m.name} ${m.version}: ${files.length} files, ${(total / 1e6).toFixed(1)} MB, first script ${(first / 1000).toFixed(1)} kB gzip`,
);
