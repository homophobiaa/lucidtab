/**
 * Builds the files of a GitHub Release from dist/ into release/.
 *   lucidtab-X.Y.Z.zip     extension/ and updater/, byte-for-byte reproducible from the same commit
 *   release.json           version, size and checksum, signed with the release key
 *   install.ps1            the installer with core.ps1 inlined, so it works as a single file
 *   Install-LucidTab.bat   double-click launcher for install.ps1
 *
 * The private key comes from LUCIDTAB_SIGNING_KEY (PEM). Without it the script stops, unless --unsigned.
 */
import { createHash, createPrivateKey, createPublicKey, sign } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { strToU8, zipSync } from 'fflate';

const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const out = arg('out') ?? 'release';
const dist = arg('dist') ?? 'dist';
const { version } = JSON.parse(readFileSync(join(dist, 'manifest.json'), 'utf8'), (k, v) =>
  k === '' ? { version: v.version_name ?? v.version } : v,
);
const publicKey = arg('public-key') ?? readFileSync('windows/release-key.pub', 'utf8').trim();

const text = (f) => readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const crlf = (s) => s.replace(/\r?\n/g, '\r\n');
const core = text('windows/core.ps1').replace('@PUBLIC_KEY@', publicKey);

const files = {};
const add = (dir, prefix) => {
  for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)))
    if (e.isDirectory()) add(join(dir, e.name), `${prefix}${e.name}/`);
    else files[prefix + e.name] = readFileSync(join(dir, e.name));
};
add(dist, 'extension/');
files['updater/core.ps1'] = strToU8(crlf(core));
for (const f of ['uninstall.ps1', 'update.ps1']) files[`updater/${f}`] = strToU8(crlf(text(`windows/${f}`)));
// A fixed date and no file attributes, so the same commit always gives the same archive.
const zip = zipSync(files, { level: 9, mtime: new Date(2020, 0, 1), os: 0 });

mkdirSync(out, { recursive: true });
const name = `lucidtab-${version}.zip`;
writeFileSync(join(out, name), zip);
const manifest = JSON.stringify({
  product: 'LucidTab',
  repository: 'homophobiaa/lucidtab',
  version,
  commit: process.env.GITHUB_SHA ?? '',
  package: { name, size: zip.length, sha256: createHash('sha256').update(zip).digest('hex') },
});

const pem = process.env.LUCIDTAB_SIGNING_KEY;
let signature = '';
if (pem) {
  const key = createPrivateKey(pem);
  const pub = createPublicKey(key).export({ type: 'spki', format: 'der' }).toString('base64');
  if (pub !== publicKey) throw new Error('The signing key does not belong to windows/release-key.pub.');
  signature = sign('sha256', Buffer.from(manifest), { key, dsaEncoding: 'ieee-p1363' }).toString('base64');
} else if (!process.argv.includes('--unsigned'))
  throw new Error('LUCIDTAB_SIGNING_KEY is not set. Use --unsigned for a package nobody can install.');
writeFileSync(join(out, 'release.json'), `${JSON.stringify({ manifest, signature }, null, 2)}\n`);

const install = text('windows/install.ps1').replace('# @include core.ps1', () => core);
if (install.includes('@PUBLIC_KEY@') || !install.includes('function Invoke-LucidUpdate'))
  throw new Error('The installer was not assembled correctly.');
writeFileSync(join(out, 'install.ps1'), crlf(install));
if (existsSync('windows/Install-LucidTab.bat'))
  cpSync('windows/Install-LucidTab.bat', join(out, 'Install-LucidTab.bat'));
console.log(
  `${name}: ${(zip.length / 1e6).toFixed(1)} MB, ${Object.keys(files).length} files, ${signature ? 'signed' : 'NOT signed'}`,
);
