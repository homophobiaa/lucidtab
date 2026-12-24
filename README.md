<div align="center">

<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/logo-on-dark.svg">
    <img src="assets/brand/logo-on-light.svg" alt="LucidTab" height="64">
  </picture>
</h1>

**A new tab page that is designed, fast and private.**<br>
For Edge, Chrome, Brave, Vivaldi and Opera.

[**Try it in your browser**](https://homophobiaa.github.io/lucidtab/) &nbsp;·&nbsp; [**Install**](#install) &nbsp;·&nbsp; [What it does](#what-it-does) &nbsp;·&nbsp; [Changelog](CHANGELOG.md)

[![Latest release](https://img.shields.io/github/v/release/homophobiaa/lucidtab?label=release&color=f05a3a)](https://github.com/homophobiaa/lucidtab/releases/latest)
[![CI](https://github.com/homophobiaa/lucidtab/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/homophobiaa/lucidtab/actions/workflows/ci.yml)
[![Browsers](https://github.com/homophobiaa/lucidtab/actions/workflows/browsers.yml/badge.svg?branch=main)](https://github.com/homophobiaa/lucidtab/actions/workflows/browsers.yml)
[![Licence: GPL-3.0](https://img.shields.io/badge/licence-GPL--3.0-f05a3a)](LICENSE)

<a href="https://homophobiaa.github.io/lucidtab/">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/images/lucid.webp">
    <img src="docs/images/lucidtab.webp" alt="LucidTab in use: the Lucid look, the command palette, and living backgrounds stirred by the pointer">
  </picture>
</a>

</div>

Your most visited sites are already there, everything else is one key away, and your browsing history never leaves your
computer. The [demo](https://homophobiaa.github.io/lucidtab/) is the real page with example sites. Nothing to install.

## Backgrounds that answer you

Drawn live on the graphics card. Move the pointer to stir them, click for a burst. They rest when you do, and go easy on
a battery.

<table>
<tr>
<td width="25%"><img src="docs/images/live/smoke.webp" alt="Smoke"><br><b>Smoke</b></td>
<td width="25%"><img src="docs/images/live/jelly.webp" alt="Jelly"><br><b>Jelly</b></td>
<td width="25%"><img src="docs/images/live/lava.webp" alt="Lava"><br><b>Lava</b></td>
<td width="25%"><img src="docs/images/live/silk.webp" alt="Silk"><br><b>Silk</b></td>
</tr>
<tr>
<td width="25%"><img src="docs/images/live/aurora.webp" alt="Northern lights"><br><b>Northern lights</b></td>
<td width="25%"><img src="docs/images/live/ink.webp" alt="Ink in water"><br><b>Ink in water</b></td>
<td width="25%"><img src="docs/images/live/rain.webp" alt="Rain on glass"><br><b>Rain on glass</b></td>
<td width="25%"><img src="docs/images/live/own.webp" alt="Your own colours"><br><b>Your own colours</b></td>
</tr>
</table>

## Looks you can keep

Three very different designs to start from. Change anything, name the result, and go back to it with one click.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/images/settings.webp">
  <img src="docs/images/looks.webp" alt="Switching between four saved looks in the settings">
</picture>

| Lucid | Editorial | Atmosphere |
|---|---|---|
| ![Lucid: light on water](docs/images/lucid.webp) | ![Editorial: type and paintings](docs/images/editorial.webp) | ![Atmosphere: photographs and motion](docs/images/atmosphere.webp) |

<details>
<summary><b>More pictures</b>: light mode, search and the command palette</summary>
<br>

| | |
|---|---|
| ![Command palette](docs/images/palette.webp) | ![Search](docs/images/search.webp) |
| ![Lucid in light mode](docs/images/lucid-light.webp) | ![Editorial in light mode](docs/images/editorial-light.webp) |

</details>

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
- **Three looks.** *Lucid*, light on water, drawn in code, in seven climates. *Editorial*, type and paintings.
  *Atmosphere*, 24 photographs, your own image or video, or one of seven living backgrounds. Light and dark, all
  adjustable, and any combination can be saved under a name.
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
npm run demo       # the page as a website, into .tmp/demo
```

[CONTRIBUTING](CONTRIBUTING.md) · [Architecture](ARCHITECTURE.md) · [Design system](DESIGN.md) ·
[Testing](docs/TESTING.md) · [Releasing](docs/RELEASE.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md) ·
[Code of conduct](CODE_OF_CONDUCT.md)

Free software under the [GNU General Public License, version 3](LICENSE). Versions up to 1.1.0 were released under
the MIT licence. Bundled libraries (MIT) and fonts (OFL) keep their own terms, included in every package. Artwork is public domain or CC0, credited in [assets/sources.json](assets/sources.json).
LucidTab is an independent project, not affiliated with any browser maker.
