# Requirement audit

Reviewed 2026-12-24 against [PRODUCT_SPEC.md](PRODUCT_SPEC.md), section by section, for version 1.0.1.
**Met** means built and checked as stated. **Partly** means something could not be checked here, and says what.

| Section | Result | Evidence |
|---|---|---|
| 4 Identity | Met | Logo, wordmark, one-colour version, icons at 16, 32, 48 and 128, Start menu icon; all from `npm run brand`. Rules in DESIGN.md |
| 5 Design | Met | Three looks, light and dark. Screenshots reviewed from 1366 px laptop to ultrawide and narrow windows, with up to 60 tiles; layout tests at 4K, 125% scaling, 150% zoom |
| 6.1 Automatic shortcuts | Met | `chrome.history` ranked on the device, `topSites` as support. `shortcuts` suite, ranking unit tests |
| 6.2 Manual shortcuts | Met | Pin, hide, undo, drag, keyboard move, address check and groups in the `shortcuts` suite; the edit dialog, own icons and unhiding by eye |
| 6.3 Search | Met | Default engine through the browser's search API, three named engines, own address, history and favorites. Web suggestions are off by default |
| 6.4 Palette | Met | Six categories, fuzzy match, own shortcut keys, refusal of keys Edge owns. `search` and `custom` suites |
| 6.5 Browser pages | Met | Favorites, history, downloads, extensions, appearance and settings each opened in Edge by a test |
| 6.6 Backgrounds | Met | Photographs, paintings, gradients, solid, own image, own video, rotation, time of day, dim, blur, contrast. All bundled, none fetched |
| 6.7 Clock and weather | Partly | All options built; offline and recovery tested. *Use my location* needs a permission prompt nobody could press here |
| 6.8 Settings | Met | Every listed area, live page beside it, reset per setting, full reset with confirmation and undo |
| 6.9 Scope | Met | None of the excluded features exist |
| 7 Architecture | Met | Manifest V3, Preact, no backend. The package check refuses remote or evaluated code |
| 8 Performance | Met, one target borderline | First paint measured 92 and 100 ms against a target of under 100; the rest is well inside. Numbers in [PROGRESS.md](PROGRESS.md). The `offline` suite confirms no requests on a default page |
| 9 Sync | Partly | Record merge, sync storage, sync folder, backup and migration tested on one computer. The owner confirmed browser sync between two computers in Edge. A real OneDrive folder was not tested |
| 10 Repository | Met | Public, MIT (GPL version 3 since 1.2.0, at the owner's request), topics, no secrets in the tree. History reviewed below |
| 11 Installation | Partly | The published 1.0.0 installer ran on a real computer. The `.bat` launcher and *Load unpacked* in the owner's Edge were not tried |
| 12 Updates | Met | 39 script tests, including tampering, rollback, locks and interruption; reload tested in Edge. See *After release* |
| 13 Uninstall | Partly | Asks first, explains the export, removes only its own names. Covered by review and lint; not run on a real installation |
| 14 CI/CD | Met | Build, Windows script and Edge jobs; tagged, signed and attested releases |
| 15 Documents | Met | All listed files exist and were compared with the code in this review |
| 16 Testing | Met | [TESTING.md](TESTING.md), with what needs a person listed there |
| 17 Accessibility, privacy | Partly | axe finds no WCAG A or AA violation in any look or mode; keyboard and reduced motion tested. No screen reader was used |

## Found and fixed in this review

- There was no finished identity: only a mark whose small and large versions disagreed. Redrawn, with a
  wordmark, and carried through settings, icons, Start menu, README and repository preview.
- CI had failed on both earlier 1.0.1 commits. The build machine asks for reduced motion, which holds videos
  still by design, while the test expected playback. The test now sets the preference and checks both cases.
- In Chrome, palette words such as "preferences" did not find the browser's pages.
- An image error stayed on screen after switching to video.
- The repository description said two looks; there are three. PROGRESS.md and ARCHITECTURE.md had fallen
  behind the work.

## Commit history

Reviewed and left as it is. Commits follow the milestones, from specification to core logic, interface, tests,
Windows distribution and fixes. Two neighbouring commits share the title "Release 1.0.1: fit the grid beside
settings and in new profiles"; correcting that would mean rewriting published history.

## After release

- An installation of the published 1.0.0 on a real computer updated itself to 1.0.1: its own scheduled task
  fetched the release from GitHub, and Edge, with a test profile, changed over once the last LucidTab page
  closed. A changed setting and a pinned shortcut were kept.
- The published 1.0.1 package holds the same files as the local build. It was opened in Edge and looked at, as
  a new user sees it and on the Updates page, without console errors.

## 1.1.0: what the audit missed

The owner's review found what this audit had passed: a logo that read as broken, one photograph enlarged from a tiny
original, photos that could only be stepped through, lost clicks during colour changes, and a hover that shrank first.
The build now refuses photographs under 3000 pixels wide, and the `look` suite covers the rest.
