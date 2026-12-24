# Implementation plan

Milestones are in order. A milestone is complete when every exit criterion is met and PROGRESS.md says so. M0 to M4 are built; what no test could
reach is listed in [AUDIT.md](AUDIT.md).

## M0 Foundation
Spec, guides, design and architecture documents committed before code. Repository public.

## M1 Skeleton
Vite, TypeScript, Biome, Vitest. MV3 manifest with stable key. Settings schema, record store, merge,
migrations, import and export.
*Exit:* unit tests for schema, merge and migration pass; the extension loads in Edge.

## M2 Core browsing
URL normalisation, ranking, layout of pins and automatic entries, favicons, shortcut management and
drag and drop. Search with engines, URL detection and suggestions. Command palette and toolbar popup.
Browser pages, tabs, sessions, bookmarks, history.
*Exit:* flows pass end to end in Edge with a disposable profile.

## M3 Design
Lucid (flagship, default), Editorial and Atmosphere; backgrounds (photographs, paintings, abstract, solid, custom image, custom
video), rotation and time of day, clock and weather, settings, motion.
*Exit:* screenshots reviewed in every preset, light and dark, 1366x768 to 3440x1440, 24 shortcuts.

## M4 Windows distribution
Installer, updater, uninstaller, scheduled task, signature and checksum verification, rollback.
*Exit:* Pester tests for each failure mode; a real install, update and uninstall on Windows.

## M5 Release engineering
CI, release workflow, signed manifest, attestations. v1.0.0 published, then a real update applied.
*Exit:* an installed copy moves from one published release to the next unattended.

## M6 Finish
Documentation checked against behaviour, screenshots, performance numbers, accessibility pass.
*Exit:* the whole spec reviewed section by section in AUDIT.md.

## Performance targets
First contentful paint under 100 ms and shortcuts present in the first frame (local, warm).
JavaScript for first paint under 60 kB gzip. Zero network requests on a default new tab.
