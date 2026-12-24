<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/logo-on-dark.svg">
    <img src="assets/brand/logo-on-light.svg" alt="LucidTab" height="56">
  </picture>
</h1>

A new tab page for Edge, Chrome, Brave, Vivaldi and Opera that is designed, fast and private. Your most visited sites are already
there, everything else is one key away, and your browsing history never leaves your computer.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/images/lucid.webp">
  <img src="docs/images/lucidtab.webp" alt="LucidTab in use: the Lucid look, the command palette, and living backgrounds stirred by the pointer">
</picture>

| | |
|---|---|
| ![Command palette](docs/images/palette.webp) | ![Lucid in light mode](docs/images/lucid-light.webp) |
| ![Editorial](docs/images/editorial.webp) | ![Atmosphere, with a photograph](docs/images/atmosphere.webp) |
| ![A living background: jelly](docs/images/living.webp) | ![Search](docs/images/search.webp) |
| ![Settings beside the live page](docs/images/settings.webp) | ![Editorial in light mode](docs/images/editorial-light.webp) |

## Install

Windows 10 or 11, a Chromium browser (Edge, Chrome, Brave, Vivaldi, Opera or Opera GX), and [PowerShell 7.4 or newer](https://aka.ms/powershell). In PowerShell 7:

```powershell
irm https://github.com/homophobiaa/lucidtab/releases/latest/download/install.ps1 | iex
```

The installer verifies the release, sets up automatic updates and asks which of your browsers should have LucidTab.
Each then needs one step by hand, once: turn on **Developer mode**, choose **Load unpacked** and paste the folder.
The installer copies what you need and tells you when. Details, a double-click installer and removal are in [docs/INSTALLATION.md](docs/INSTALLATION.md).

**Another computer?** Run the same line there. See [settings on several computers](docs/INSTALLATION.md#settings-on-several-computers).

**Updates** arrive on their own from GitHub Releases, verified against a signature. See [docs/UPDATES.md](docs/UPDATES.md).

## What it does

- **Shortcuts that keep themselves.** Ranked on your computer from what you visit now, one tile per site.
  Pin, drag, rename, hide, group, or give a tile your own icon. Up to 60 tiles.
- **Search.** Type anywhere. Addresses open, words go to your default engine or another you choose, and
  history and favorites answer as you type.
- **Command palette** (`Ctrl+K` on the page, `Alt+Shift+K` on any page): open tabs, closed tabs, favorites,
  history, browser pages and actions.
- **Three looks.** *Lucid*, light on water, drawn in code, in seven climates. *Editorial*, type and
  paintings. *Atmosphere*, 24 photographs, your own image or video,
  or a living background that your pointer stirs: smoke, jelly, lava, silk, northern lights, ink in water or rain on
  glass, in five colour sets or your own. Save any
  combination as a look and switch with a click. Light and dark, all adjustable.
- **Motion** made of springs, with Full, Calm and Off. Windows' reduced-motion setting is respected.
- **Clock and weather**, both optional. Weather is off until you turn it on.
- **Backup and sync.** Export and import a file, browser sync, or a folder in OneDrive or Dropbox.

No feeds, no ads, no account, no analytics. [What is stored and what is ever sent](PRIVACY.md).

## Known limitations

- Browsers require **Developer mode** to stay on for extensions that do not come from a store, and may
  remind you about it.
- The first **Load unpacked** cannot be automated without tampering with the browser, so it is not.
- Browser sync between computers is confirmed in Edge only. The sync folder and the backup file work in every browser.
- An update takes effect when no LucidTab page is open, or when you press **Update now**.
- A browser may show its own footer or a prompt about a changed new tab page. An extension cannot remove those.
- Private windows keep the browser's own new tab page.
- Opera does not let extensions replace its new tab page, so LucidTab moves in a moment after the tab opens.

## Develop

Node 22 and Edge. Set `BROWSER` to another browser's path to test there.

```powershell
npm ci
npm run build      # then load dist/ on the browser's extensions page
npm run check      # lint, types, unit tests, build, package validation
npm run e2e        # real Edge with throwaway profiles
npm run test:windows
```

[CONTRIBUTING](CONTRIBUTING.md) · [Architecture](ARCHITECTURE.md) · [Design system](DESIGN.md) ·
[Testing](docs/TESTING.md) · [Releasing](docs/RELEASE.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md)

Free software under the [GNU General Public License, version 3](LICENSE). Versions up to 1.1.0 were released under
the MIT licence. Bundled libraries (MIT) and fonts (OFL) keep their own terms, included in every package. Artwork is public domain or CC0, credited in [assets/sources.json](assets/sources.json).
LucidTab is an independent project, not affiliated with any browser maker.
