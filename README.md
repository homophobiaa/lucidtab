<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/logo-on-dark.svg">
    <img src="assets/brand/logo-on-light.svg" alt="LucidTab" height="56">
  </picture>
</h1>

A new tab page for Microsoft Edge that is designed, fast and private. Your most visited sites are already
there, everything else is one key away, and your browsing history never leaves your computer.

![LucidTab, the Lucid look](docs/images/lucid.webp)

| | |
|---|---|
| ![Lucid in light mode](docs/images/lucid-light.webp) | ![Editorial](docs/images/editorial.webp) |
| ![A living background: jelly](docs/images/living.webp) | ![Atmosphere, with a photograph](docs/images/atmosphere.webp) |
| ![Settings beside the live page](docs/images/settings.webp) | ![Editorial in light mode](docs/images/editorial-light.webp) |
| ![Command palette](docs/images/palette.webp) | ![Search](docs/images/search.webp) |

## Install

Windows 10 or 11, Microsoft Edge, and [PowerShell 7.4 or newer](https://aka.ms/powershell). In PowerShell 7:

```powershell
irm https://github.com/homophobiaa/lucidtab/releases/latest/download/install.ps1 | iex
```

The installer verifies the release, sets up automatic updates and opens Edge. Edge then needs one step by
hand, once: turn on **Developer mode**, choose **Load unpacked** and paste the folder that is on your
clipboard. Details, a double-click installer and removal are in [docs/INSTALLATION.md](docs/INSTALLATION.md).

**Another computer?** Run the same line there. See [settings on several computers](docs/INSTALLATION.md#settings-on-several-computers).

**Updates** arrive on their own from GitHub Releases, verified against a signature. See [docs/UPDATES.md](docs/UPDATES.md).

## What it does

- **Shortcuts that keep themselves.** Ranked on your computer from what you visit now, one tile per site.
  Pin, drag, rename, hide, group, or give a tile your own icon. Up to 60 tiles.
- **Search.** Type anywhere. Addresses open, words go to your default engine or another you choose, and
  history and favorites answer as you type.
- **Command palette** (`Ctrl+K` on the page, `Alt+Shift+K` on any page): open tabs, closed tabs, favorites,
  history, Edge pages and actions.
- **Three looks.** *Lucid*, light on water, drawn in code, in seven climates. *Editorial*, type and
  paintings. *Atmosphere*, 24 photographs, your own image or video,
  or a living background: smoke, jelly, lava or silk that your pointer stirs. Light and dark, all adjustable.
- **Motion** made of springs, with Full, Calm and Off. Windows' reduced-motion setting is respected.
- **Clock and weather**, both optional. Weather is off until you turn it on.
- **Backup and sync.** Export and import a file, browser sync, or a folder in OneDrive or Dropbox.

No feeds, no ads, no account, no analytics. [What is stored and what is ever sent](PRIVACY.md).

## Known limitations

- Edge requires **Developer mode** to stay on for extensions that do not come from a store, and may
  remind you about it.
- The first **Load unpacked** cannot be automated without tampering with Edge, so it is not.
- Whether Edge carries browser-sync data between computers for unpacked extensions is not confirmed. The
  sync folder and the backup file do not depend on it.
- An update takes effect when no LucidTab page is open, or when you press **Update now**.
- Edge may show its own footer or a prompt about a changed new tab page. An extension cannot remove those.
- InPrivate windows keep Edge's own new tab page.
- **Other Chromium browsers:** the page, shortcuts, search and palette pass the automated tests in
  Chrome 159. In those tests Chrome kept the extension switched off after it applied an update, so expect to
  switch it on again by hand there. The installer supports Edge only.

## Develop

Node 22 and Edge.

```powershell
npm ci
npm run build      # then load dist/ in edge://extensions
npm run check      # lint, types, unit tests, build, package validation
npm run e2e        # real Edge with throwaway profiles
npm run test:windows
```

[CONTRIBUTING](CONTRIBUTING.md) · [Architecture](ARCHITECTURE.md) · [Design system](DESIGN.md) ·
[Testing](docs/TESTING.md) · [Releasing](docs/RELEASE.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md)

MIT licensed. Artwork is public domain or CC0, credited in [assets/sources.json](assets/sources.json).
LucidTab is an independent project, not affiliated with Microsoft.
