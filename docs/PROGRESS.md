# Progress

Living record. Update at every milestone.

## Status (2026-12-25)

1.4.0 redraws the northern lights and adds saved looks, speed and pointer strength, and battery saving.
1.3.0 adds northern lights, ink and rain, own colours for living backgrounds, an introduction and a calmer installer.
1.2.1 gives old Start menu entries their icon. 1.2.0 is at home in the major Chromium browsers and repairs *Use my location*. 1.1.0 answers the owner's review of 1.0.1 (see the last addendum in PRODUCT_SPEC.md) and adds living backgrounds.
Before it, 1.0.1 was published, with the finished identity and fixes, and a real installation of
1.0.0 updated itself to it unattended. The whole brief was
reviewed for 1.0.1: [AUDIT.md](AUDIT.md) holds the result and what could not be checked.

## Last results

| Check | Result |
|---|---|
| Unit tests | 40 passed |
| Edge 159, eleven suites | 203 passed |
| Chrome, Brave, Opera | `browser`, `update`, `shortcuts`, `search` passed in the *Browsers* workflow |
| Vivaldi | `e2e/smoke.mjs`, 14 passed: new tab, names, browser pages. No keyboard or update test there |
| Published 1.4.0, installed and removed for real | `e2e/installer.ps1`, 47 passed on a GitHub machine |
| Windows scripts | 57 passed, analyzer clean |
| Median first paint, rendered | 44 to 100 ms, 25 to 50 ms (target: under 100) |
| Layout shift, idle CPU, heap | 0, 0.08%, 2.8 MB |
| First script | 50.4 kB gzip (target: under 60) |
| Network requests on a default page | 0 |

## Not verified

- Opera GX (recognised by name only).
- Browser sync in browsers other than Edge, a real OneDrive folder and its permission prompt.
- Living backgrounds on integrated graphics, and battery saving on a laptop that is really unplugged (simulated only).
- The permission prompt for online suggestions, a screen reader.

## Confirmed by the owner (2026-12-25)

- *Use my location* works in their own Edge.
- Settings sync between two computers in Edge: a new background appears on the other within about two seconds.
- The signing key is backed up.
- The new living backgrounds were tried; the northern lights of 1.3.0 looked "kinda weird" and were redrawn.
- Living backgrounds run fine on a laptop with a mobile RTX 3050.

## Decisions

- The demo runs the real page over a made-up browser, so it cannot fall behind. Its sites have letters instead of logos,
  because the logos are not ours to publish.
- Demo pictures come only from the profile made by `e2e/seed.mjs`. New Edge profiles take over Windows' list of recently
  opened files, so the script removes everything that is not one of its public sites.
- The introduction is for new installations only. People who update, or whose settings arrive by sync, never see it unasked.
- Licence: GPL version 3 since 1.2.0 (owner's request). Earlier releases remain MIT.
- Commits use a GitHub noreply address so no personal email is published.
- Owner feedback: motion is a priority everywhere; no emoji-like graphics; the interface, not a wallpaper, is the
  identity. Hence Lucid, drawn in code, is the default, and Editorial and Atmosphere stand beside it.
- The interface never names a browser other than the one in use (`src/core/which.ts`).
- UI and display fonts must cover Cyrillic as well as Latin.
- Living backgrounds were measured on one fast graphics card only (RTX 3080, 139 to 161 frames per second). Slower ones
  rely on the picture shrinking by itself.
- The logo is an L with the sun rising from its corner (the first, a sliced disc, was rejected), and the main page carries no other logo. See DESIGN.md.
- Published history is not rewritten, even for a duplicate commit title.

## Known issues

None known.
