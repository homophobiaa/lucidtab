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
