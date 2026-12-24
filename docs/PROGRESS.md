# Progress

Living record. Update at every milestone.

## Status (2026-12-24)

1.1.0 answers the owner's review of 1.0.1 (see the last addendum in PRODUCT_SPEC.md) and adds living backgrounds.
Before it, 1.0.1 was published, with the finished identity and fixes, and a real installation of
1.0.0 updated itself to it unattended. The whole brief was
reviewed for 1.0.1: [AUDIT.md](AUDIT.md) holds the result and what could not be checked.

## Last results

| Check | Result |
|---|---|
| Unit tests | 27 passed |
| Edge 159, eight suites | 130 passed |
| Chrome 159, `look`, `search` | 40 passed (`shortcuts` and `data` last run for 1.0.1). `update` fails there: Chrome kept the extension off after the reload |
| Windows scripts | 39 passed, analyzer clean |
| Median first paint, rendered | 92 to 100 ms, 45 to 50 ms (target: under 100) |
| Layout shift, idle CPU, heap | 0, 0.15%, 2.8 MB |
| First script | 49.0 kB gzip (target: under 60) |
| Network requests on a default page | 0 |

## Not verified

- *Load unpacked* and the new tab prompt in the owner's own Edge, the `.bat` launcher.
- The uninstaller on a real installation.
- Sync between two signed-in computers, a real OneDrive folder and its permission prompt.
- *Use my location*, the permission prompt for online suggestions, a screen reader.

## Decisions

- Commits use a GitHub noreply address so no personal email is published.
- Owner feedback: motion is a priority everywhere; no emoji-like graphics; the interface, not a wallpaper, is the
  identity. Hence Lucid, drawn in code, is the default, and Editorial and Atmosphere stand beside it.
- UI and display fonts must cover Cyrillic as well as Latin.
- Living backgrounds were measured on one fast graphics card only (RTX 3080, 139 to 161 frames per second). Slower ones
  rely on the picture shrinking by itself.
- The logo is an L with the sun rising from its corner (the first, a sliced disc, was rejected), and the main page carries no other logo. See DESIGN.md.
- Published history is not rewritten, even for a duplicate commit title.

## Known issues

- In Chrome, an applied update leaves the extension switched off. Edge is the supported browser.
- GitHub's repository preview image (`docs/images/social.png`) can only be set by hand in the repository settings.
