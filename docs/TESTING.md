# Testing

| Command | Covers | Needs |
|---|---|---|
| `npm test` | Settings schema, merge, migration, backup, URL rules, ranking, tile layout, matching | Node |
| `npm run validate` | Built package: manifest, ID, permissions, references, no remote or evaluated code, size | A build |
| `npm run e2e [suite]` | The built extension in real Edge, in six suites | Edge |
| `npm run perf` | Paint times, layout shift, idle CPU, memory. Run it alone | Edge |
| `npm run test:windows` | Lint, then install, update, tampering, rollback, locking, downloads | PowerShell 7.4, Pester 5, PSScriptAnalyzer |
| `npm run shots [out] [filter]` | Screenshots for review, no assertions | Edge, a profile from `node e2e/seed.mjs` |

End-to-end suites: `shortcuts`, `search`, `data` (persistence, sync area, backup, folder, damaged data),
`update` (reload into a new version), `offline` (no requests by default, weather failure), `quality`
(axe WCAG A and AA in every look and mode, reduced motion). Browsers start with new profiles in the temp
folder and never touch yours. History is seeded through the extension's own permission, without a network.

## By hand

These cannot be automated reliably. Try them before a release that touches them:

- The *Load unpacked* step, and Edge's prompt about the new tab page.
- Browser sync between two signed-in computers.
- The folder picker with a real OneDrive folder, and the permission prompt after restarting Edge.
- `Use my location` and the prompt for online suggestions.
