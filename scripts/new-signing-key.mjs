/**
 * Creates the release signing key. Maintainer use, once, or when replacing a key (see docs/RELEASE.md).
 *   node scripts/new-signing-key.mjs <path-for-private-key.pem>
 * The private key is written to that path only. The public half goes to windows/release-key.pub.
 */
import { generateKeyPairSync } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';

const path = process.argv[2] && resolve(process.argv[2]);
if (!path) throw new Error('Say where to store the private key.');
if (!relative(process.cwd(), path).startsWith('..') && !/^[A-Z]:/i.test(relative(process.cwd(), path)))
  throw new Error('Keep the private key outside the repository.');
const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
mkdirSync(dirname(path), { recursive: true });
// wx: never replaces an existing key.
writeFileSync(path, privateKey.export({ type: 'pkcs8', format: 'pem' }), { flag: 'wx', mode: 0o600 });
writeFileSync(
  'windows/release-key.pub',
  `${publicKey.export({ type: 'spki', format: 'der' }).toString('base64')}\n`,
);
console.log('Private key stored. Public key written to windows/release-key.pub.');
