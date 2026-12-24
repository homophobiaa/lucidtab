# LucidTab architecture

## Stack

TypeScript, Preact with signals (about 10 kB, fine-grained updates), Vite, plain CSS with custom properties.
Preact because the page opens constantly and a few kilobytes of runtime parse instantly.
No CSS or component framework: the look is the product. No backend, no database, no accounts. PowerShell for Windows, because it is scriptable,
readable and needs no binary to be trusted.

## Verified platform behaviour (Edge 159)

| Question | Result |
| --- | --- |
| Stable ID for an unpacked extension | Yes, with a public `key` in the manifest |
| `runtime.reload()` re-reads manifest and files from disk | Yes; `onInstalled` fires with `update` |
| `storage.local` and `storage.sync` survive that reload | Yes |
| Open LucidTab tabs after the reload | They fall back to the native page, so reloads must be timed |
| `edge://settings`, `extensions`, `history`, `downloads`, `favorites` | Open through `tabs.create` |
| `topSites` on a fresh profile | One promotional entry; history ranking is required |

## Decisions

1. **Records, not blobs.** User data is a flat map of `key -> {value, time}` merged per key, last write
   wins. The same merge serves browser sync, an optional sync folder and backups. Only values that
   differ from defaults are stored, so a fresh device cannot overwrite an established one.
2. **Synchronous first paint.** A snapshot in `localStorage` lets the first frame contain the real
   layout, colours and shortcuts. Everything else hydrates later.
3. **Local ranking.** Shortcuts are ranked on device from `history` and `topSites`.
4. **Updates swap files at a fixed path.** A scheduled updater verifies and swaps the folder. The page
   notices the version on disk differs from the running one and reloads the extension when no
   LucidTab page is open.
5. **Signed release manifest.** Checksums prove integrity; an ECDSA signature checked against a key
   shipped with the updater proves origin. The private key is never in the repository.
6. **No GitHub API.** The updater reads `releases/latest/download/release.json`, so API rate limits do not
   apply and no token is needed.
7. **Unpacked with our own updater** instead of a store, as the owner asked. The cost is Developer mode and
   one manual step.

## How a page starts

1. `boot.js`, a small blocking script, sets look, mode and climate on `<html>` from `lt.boot`.
2. `newtab.tsx` renders from `localStorage`: `lt.doc` (settings and pins), `lt.sites` (ranked sites), `lt.weather`.
3. `hydrate()` merges `storage.local` and browser sync. Both are usually equal, so nothing changes.
4. When idle: re-rank for the *next* tab, read the sync folder, check the version on disk, and load Settings
   and the palette ahead of use.

## Data

| Where | What | Leaves the device |
|---|---|---|
| `storage.local` `doc` | All records, the durable copy | No |
| `storage.sync` | The same records, one item each, except local ones | Through the browser's sync |
| `localStorage` `lt.*` | Caches for the first frame; safe to delete | No |
| IndexedDB `lucidtab` | Pictures, video, the handle of the sync folder | No |

A change goes `write()` -> signal -> screen, then `storage.local`, then sync after 0.9 s. Other tabs follow
through `storage.onChanged`. Deletions are records with a null value for 120 days, so they reach other
computers. Everything read from outside passes `sanitize()`.

## Ranking

Visits of the last 90 days count with a 14-day half-life, at most three per site and day, grouped by host.
Sign-in and other passing pages are dropped. `steady()` keeps positions unless a site clearly overtakes
another, and pins keep their slots while the rest fills around them.

## Permissions

See [PRIVACY.md](PRIVACY.md#permissions). Online suggestions ask for one host at the moment they are enabled.

## Failure handling

| What fails | Then |
|---|---|
| A browser API is missing or refuses | `attempt()` returns an empty result; that part of the page stays quiet |
| Stored data is damaged | Invalid records are ignored, the rest is kept |
| Browser sync is full or off | Local data is unaffected; Settings says so |
| Weather is unreachable | The last reading stays for 12 hours with its age, then a short note |
| A chunk is missing after an update | The page reloads once |
| An update fails | See [docs/UPDATES.md](docs/UPDATES.md) |

## Windows

`%LOCALAPPDATA%\LucidTab` holds `extension` (loaded by every browser that has LucidTab), `previous`, `updater` and `updater.log`. The task
runs `pwsh` through `conhost --headless`, so no window appears. Update flow: [docs/UPDATES.md](docs/UPDATES.md).
Trust model: [SECURITY.md](SECURITY.md).

## Living backgrounds

`src/features/background/live.ts` is a separate script, loaded only when one is chosen, so it costs a normal tab
nothing. It is plain WebGL 2 without a library: a fluid solver (smoke), a spring sheet (jelly), moving balls (lava),
warped folds (silk), curtains drawn as a map from above and then looked at from the ground (aurora), the fluid again with weight (ink), and a mist that is wiped
off and returns (rain), all behind one `play(canvas, name, colors, still)`.

- **Cost.** At most 1920 pixels wide, most of them less. No frames while the tab is hidden or after 90 seconds without the pointer; about
  half the frames after 4 seconds. If frames take longer than 27 ms the picture gets smaller, in steps.
- **Reduced motion** gives one settled frame.
- **No graphics card:** one small settled frame, never a loop on the processor. The same if a card cannot reach twenty
  frames a second at the smallest size. Where WebGL is missing, the gradient behind the canvas stays. A driver restart rebuilds the scene.
- **Ending.** The loop stops and frees the graphics memory once its canvas has left the page.
- **On battery**, if *Save battery* is on: half the frames and three quarters of the width. Speed and pointer strength
  are read on every frame, so their sliders do not restart the scene. Faster scenes take more steps, not longer ones.
- **Own colours** are three settings; the dark base is mixed from them, and pale ones get a stronger scrim. The colour
  picker reports every step of a drag, so Settings waits for a pause before starting the scene again.
- Thumbnails come from `node e2e/live.mjs --thumbs`.

## Saved looks

A record `l.<id>` holds a name, a time and the settings in `LOOK_KEYS` that differ from their defaults. Using one sets the
rest of `LOOK_KEYS` back to default. Settings are checked on use, not on arrival, so a look from a newer version survives
an older one. Pictures and videos of one's own stay on their computer; the look only remembers that one was used.

## Introduction

The worker writes `welcome: 'new'` to `storage.local` when the browser reports a first installation. The page turns that
into `open`, and `done` ends it in every tab. If settings already exist by then, they came by sync, and it goes straight to
`done`. `src/features/welcome/offer.ts` is all that a normal page loads of it.

## Demo

`demo/` is the real page as a website. `demo/stand-in.ts` puts a made-up `chrome` in place before anything else loads:
example sites, tabs and bookmarks, and storage in the visitor's own browser. The page itself knows nothing about it, and
none of it is in the extension. `npm run demo` builds it into `.tmp/demo`; `.github/workflows/demo.yml` tests and
publishes it to GitHub Pages from `main`.

## Browsers

`src/core/which.ts` identifies the browser from its brands and user agent. Everything shown takes its name, its word for
bookmarks and its address scheme from there. An unknown Chromium browser gets neutral words. Vivaldi
introduces itself as Chrome and is recognised by its bookmark folders, once, on the first page.

- **Developer mode.** Without it, a reload leaves an unpacked extension switched off. An earlier note that Chrome does
  this after updates was a fault of the tests, which had never turned the mode on.
- **Opera** ignores `chrome_url_overrides`. The worker watches for fresh start pages and puts LucidTab there. An address
  ending in `#` was asked for on purpose and is left alone.
- **Extension pages** cannot be opened from the command line in Edge or Chrome, so the installer guides instead.
