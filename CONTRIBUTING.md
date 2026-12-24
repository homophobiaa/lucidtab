# Contributing

Issues and pull requests are welcome. For anything visible, read [DESIGN.md](DESIGN.md) first; for new
features, note that feeds, ads, AI assistants, to-dos, accounts and telemetry are out of scope.

1. `npm ci`, then `npm run build` and load `dist/` on your browser's extensions page with Developer mode on.
   `npm run dev` serves the page with hot reload, without browser data.
2. Make the change, with tests where behaviour changes.
3. Run `npm run check` and `npm run e2e`. If you touched `windows/`, run `npm run test:windows`.
4. For visual changes, run `npm run shots` and look at every look in light and dark.
5. Update the document that describes what you changed, and add a line to `CHANGELOG.md`.

Structure and conventions are in [AGENTS.md](AGENTS.md). Artwork must be CC0 or public domain, with its
source recorded in `assets/sources.json`. Contributions are accepted under the project's licence, GPL version 3.
