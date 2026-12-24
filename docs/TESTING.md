# Testing

| Command | Covers | Needs |
|---|---|---|
| `npm test` | Settings schema, merge, migration, backup, URL rules, ranking, tile layout, matching | Node |
| `npm run validate` | Built package: manifest, ID, permissions, references, no remote or evaluated code, size | A build |
| `npm run e2e [suite]` | The built extension in real Edge, in eleven suites | Edge |
| `npm run perf` | Paint times, layout shift, idle CPU, memory. Run it alone | Edge |
| `npm run test:windows` | Lint, then install, update, tampering, rollback, locking, downloads | PowerShell 7.4, Pester 5, PSScriptAnalyzer |
| `npm run shots [out] [filter]` | Screenshots for review, no assertions | Edge, a profile from `node e2e/seed.mjs` |
| `npm run demo`, `node e2e/demo.mjs [url]` | Opens the demo as GitHub Pages serves it, or a published one | A browser |
| `node e2e/clips.mjs [names]` | Records the short README clips. Look at `.tmp/clips` before publishing | The same profile, a graphics card |
| `node e2e/film.mjs` | Records the README animation. Look at `.tmp/film.jpg` before publishing it | The same profile, a graphics card |
| `node e2e/surfaces.mjs` | Screenshots of the popup, dialogs and every settings page | The same profile |

End-to-end suites: `shortcuts`, `search`, `data` (persistence, sync area, backup, folder, damaged data),
`custom` (own image, video, keys and engine; zoom and display scaling), `look` (quick clicks, picking photos, steady buttons, living backgrounds), `looks` (saved looks, battery), `welcome` (the introduction: once, for new installations, out of the way), `browser` (names, words, pages, new tabs and location match the browser), `update` (reload into a new version), `offline` (no requests by default, weather failure), `quality`
(axe WCAG A and AA in every look and mode, reduced motion). Browsers start with new profiles in the temp
folder and never touch yours. History is seeded through the extension's own permission, without a network.
Set `BROWSER_ARGS="--use-angle=swiftshader --enable-unsafe-swiftshader"` to test as a computer without a graphics card.

Set `BROWSER` to another Chromium's path to run them there. The *Browsers* workflow does this for Chrome, Brave and Opera, and runs `e2e/smoke.mjs` in Vivaldi, on a
machine that is thrown away.

The *Installer* workflow runs `e2e/installer.ps1` after every release: it installs the published version through the `.bat`
and the one-line command, answers the questions in a real console window, updates, and uninstalls. It changes the account it
runs in, so it refuses to run anywhere but GitHub Actions.

## By hand

These cannot be automated reliably. Try them before a release that touches them:

- The *Load unpacked* step, and Edge's prompt about the new tab page.
- Browser sync between two signed-in computers, in a browser other than Edge.
- The folder picker with a real OneDrive folder, and the permission prompt after restarting Edge.
- A screen reader.
- `Use my location` and the prompt for online suggestions.
