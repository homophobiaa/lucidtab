# LucidTab architecture

Status: initial decisions, confirmed by a probe in Edge 159 on 2026-12-24. Refined as code lands.

## Stack

TypeScript, Preact with signals, Vite, plain CSS with custom properties, Biome, Vitest, and
puppeteer-core driving the installed Edge. Preact because the page opens constantly and a few
kilobytes of runtime parse instantly. No backend, no database, no accounts.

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

## Stack

TypeScript, Preact with signals (about 10 kB, fine-grained updates), Vite, plain CSS with custom properties.
No CSS or component framework: the look is the product. PowerShell for Windows, because it is scriptable,
readable and needs no binary to be trusted.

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
| `storage.sync` | The same records, one item each, except local ones | Through Edge sync |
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

`%LOCALAPPDATA%\LucidTab` holds `extension` (loaded by Edge), `previous`, `updater` and `updater.log`. The task
runs `pwsh` through `conhost --headless`, so no window appears. Update flow: [docs/UPDATES.md](docs/UPDATES.md).
Trust model: [SECURITY.md](SECURITY.md).
