/** Prints the CHANGELOG section of one version, and fails if there is none. */
import { readFileSync } from 'node:fs';

const v = process.argv[2];
const parts = readFileSync('CHANGELOG.md', 'utf8').split(/^## /m);
const body = parts
  .find((p) => p.startsWith(`${v} `) || p.startsWith(`${v}\n`))
  ?.split('\n')
  .slice(1)
  .join('\n')
  .trim();
if (!body) throw new Error(`CHANGELOG.md has no section for ${v}.`);
console.log(`${body}

### Install

In PowerShell 7.4 or newer:

\`\`\`powershell
irm https://github.com/homophobiaa/lucidtab/releases/latest/download/install.ps1 | iex
\`\`\`

Already installed? It updates itself.`);
