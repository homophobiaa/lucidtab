/** Puts the version from package.json into the built manifest, so there is one place to change it. */
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const m = JSON.parse(readFileSync('dist/manifest.json', 'utf8'));
m.version = version.replace(/-.*/, '');
if (version.includes('-')) m.version_name = version;
writeFileSync('dist/manifest.json', `${JSON.stringify(m, null, 2)}\n`);
if (existsSync('dist/.vite')) rmSync('dist/.vite', { recursive: true });
console.log(`LucidTab ${version} built`);
