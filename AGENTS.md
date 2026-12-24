# LucidTab: guide for coding agents

Applies to every tool and contributor. Claude Code specifics are in [CLAUDE.md](CLAUDE.md).

## Before you start

The repository documentation is the persistent source of truth. When resuming work read
[docs/PROGRESS.md](docs/PROGRESS.md), [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) and the
relevant part of [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md). Read [DESIGN.md](DESIGN.md) before UI work
and [ARCHITECTURE.md](ARCHITECTURE.md) before structural work.

## Expectations

- Work autonomously towards the spec. Prefer a sensible default over a question.
- Never claim something was verified unless you ran it. Record what was not verified in PROGRESS.md.
- Keep scope tight: no feeds, ads, AI assistants, to-dos, accounts or telemetry (spec 6.9).
- Update the affected document in the same commit as the behaviour change.

## Structure

| Path | What |
|---|---|
| `src/core/` | Logic without UI: schema, records, state, ranking, URLs, browser access, sync, weather |
| `src/features/` | One folder per feature: shortcuts, search, palette, background, widgets, settings, updates |
| `src/ui/` | Shared parts, icons, motion, theme, keyboard handling |
| `src/styles/` | CSS by layer; every value comes from `tokens.css` |
| `src/sw.ts` | Service worker: reloads after an update, nothing else |
| `public/` | Manifest, boot script, built artwork and icons |
| `windows/` | Installer, updater, uninstaller. `core.ps1` is shared and inlined into the installer |
| `scripts/` | Build, package, sign, validate |
| `tests/`, `e2e/` | Unit and Windows tests; tests in real browsers |

## Commands

`npm run check` (lint, types, unit tests, build, validation), `npm run e2e`, `npm run test:windows`,
`npm run shots`, `npm run perf`. What each covers: [docs/TESTING.md](docs/TESTING.md).

## Conventions

- TypeScript strict, Preact with signals. Biome formats. No new runtime dependency without a strong reason.
- `chrome.*` data calls go through `src/core/browser.ts`, which never throws to the UI.
- State changes go through `write`, `set` or the helpers in `state.ts`, so they are saved, merged and synced.
- A new setting: add it to `schema.ts` with default and validator, then a control in Settings.
- Destructive actions offer Undo. Icon-only buttons have a label.
- The first frame must be complete without waiting for storage or network.
- `windows/*.ps1` are ASCII, and `install.ps1` must parse in Windows PowerShell 5.1 so that it can explain itself.
- Comments say why, not what.

## Before you call something done

1. `npm run check` and the `e2e` suites that apply. `npm run test:windows` for `windows/` or packaging.
2. Visual change: `npm run shots`, and look at every look, light and dark.
3. PROGRESS.md and CHANGELOG.md updated.

## Rules that must hold

- **Privacy:** no request on a default page, no history or favorites off the device. A new connection is
  opt-in and listed in [PRIVACY.md](PRIVACY.md).
- **Permissions:** a change needs an entry in PRIVACY.md and in `scripts/validate-package.mjs`.
- **Security:** no remote code, no weaker content security policy, no secrets in the repository. The
  updater's source and keys stay fixed in `core.ps1`. See [SECURITY.md](SECURITY.md).
- **Releases:** only by version tag, following [docs/RELEASE.md](docs/RELEASE.md). Never change the manifest `key`.
- **Artwork:** CC0 or public domain only, recorded in `assets/sources.json`.
- **Git:** small meaningful commits on `main`, no force-push, a noreply address as author.
- Documents describe what the code does today. One fact lives in one document; others link to it.
