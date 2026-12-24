# LucidTab design system

## Philosophy

*Lucid* means clear. The page is opened hundreds of times a day, usually for under two seconds. Every
element must earn its place by being useful in those two seconds. Premium here means precise type,
considered composition and instant response, not effects.

**Influences.** Linear (restraint, density), Raycast (keyboard-first speed), Apple (type hierarchy),
Arc (personality), and Microsoft's Edge 2026 Year in Review campaign. From the campaign we take
principles only: contrast of weight within one line, atmospheric colour over near-black, one clear
axis, physical motion. We never copy its artwork, layout or brand.

## Identity

- **Mark:** a disc refracted at the waterline: a circle cut horizontally, the lower half displaced.
  It is what looking through clear water does to a shape. One colour, no gradients, legible at 16 px.
- The mark never appears on the main page. It lives in the toolbar icon, settings and documentation.

## The two presets are different compositions

|  | Atmosphere | Editorial |
| --- | --- | --- |
| Idea | A window | A magazine spread |
| Structure | Centred axis over a full-bleed image | Asymmetric: art panel and reading column |
| Shortcuts | Icon tiles | A typographic index, set in columns |
| Search | Translucent field | A large line of text on a rule |
| Display type | Light sans | Serif at display optical size |
| Colour | Taken from the photograph | A confident palette of solid colour |

Both must hold 20 or more shortcuts without scrolling at 1366x768 and look composed at 3440x1440.

## Typography

- **UI:** Onest Variable. Humanist, compact, and it covers Cyrillic, because shortcut titles are user data.
- **Display:** Source Serif 4 Variable with its optical size axis, also with Cyrillic.
- System font is offered as an option. Fonts are bundled; nothing is fetched.
- Numerals in clocks and temperatures are tabular.

## Colour

Semantic tokens only (`--ink`, `--ink-2`, `--ink-3`, `--surface`, `--line`, `--accent`). Components never
use raw colours. Editorial palettes define light and dark pairs. Body text meets WCAG AA (4.5:1) and
Atmosphere guarantees it with a scrim computed from the photograph's own luminance.

## Space and shape

4 px base unit. Radii are 6 (controls), 10 (fields, tiles), 14 (floating panels). Nothing nests a
rounded box in another without a reason. Floating surfaces have one hairline and one shadow.

## Motion

- 120 ms for feedback, 200 ms for panels, 600 ms for backgrounds. Ease out, or a critically damped spring.
- Only `opacity`, `transform` and `filter` animate.
- Content is interactive on first paint. Entrance motion never delays input or navigation.
- `prefers-reduced-motion` removes movement and keeps short fades.

## Accessibility

Everything works from the keyboard, focus is always visible, controls have names, menus and dialogs
manage focus, and text scales with browser zoom.

## Anti-patterns

Generic dashboard cards. Glass on glass. Gradient text. Pills on everything. Badges and eyebrow
labels. Greetings. Quotes. Explanatory copy on the main page. Icons in tinted squares. Animations
that make a frequent action slower. Hiding a useful feature and calling it minimalism.
