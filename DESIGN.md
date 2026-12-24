# LucidTab design system

## Philosophy

*Lucid* means clear. The page is opened hundreds of times a day, usually for under two seconds. Every
element must earn its place by being useful in those two seconds. Premium here means precise type,
considered composition and instant response, not effects.

**Influences.** Linear (restraint, density), Raycast (keyboard-first speed), Apple (type hierarchy),
Arc (personality), and Microsoft's Edge 2026 Year in Review campaign. From the campaign we take
its general level of polish only: confident type, atmospheric depth, smooth physical motion. We never copy
its artwork, layout or brand, and its opening page is explicitly *not* a model: the owner finds it corny.

## Identity

- **Mark:** a disc refracted at the waterline: a circle cut horizontally, the lower half displaced.
  It is what looking through clear water does to a shape. One colour, no gradients, legible at 16 px.
- The mark never appears on the main page. It lives in the toolbar icon, settings and documentation.

## Direction

LucidTab is a contemporary piece of software that happens to live in a new tab, **not** a wallpaper with
icons on top. The interface itself must be beautiful with every photograph removed: type, colour,
texture, abstract form, motion and precisely made components carry it. Photography is an optional
customisation, never the identity. (Owner's direction, 2026-12-24.)

## The presets are different compositions

|  | Lucid (default, flagship) | Editorial | Atmosphere (optional) |
| --- | --- | --- | --- |
| Idea | A horizon | A magazine spread | A window |
| Scene | The mark, alive: a luminous disc refracted at a waterline, drawn in code | Art panel: abstract shapes or a painting | Photograph, gradient, own image or video |
| Structure | Search sits on the waterline; time above, sites below | Asymmetric: art and reading column | Centred over a full bleed |
| Shortcuts | One lattice of hairline cells crossed by a single gliding light | A typographic index in columns | Icon tiles |
| Colour | A *climate* that follows the time of day, or a fixed one | Palettes of confident solid colour | Taken from the picture |
| Display type | Onest, light against semibold | Source Serif 4 at display size | Onest, light |

All must hold 20 or more shortcuts without scrolling at 1366x768 and look composed at 3440x1440.

**Lucid in detail.** The scene is CSS and SVG only: no image, no canvas loop, only transforms on the
compositor. Its texture is a fine grain that also prevents banding. The scene responds: it wakes on
arrival, calms when you type, ripples when you launch. The lattice is one surface divided by
hairlines, never a set of cards; the light under the pointer reveals its edges.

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

## Iconography

One set, in `src/ui/icons.tsx`: 20 px grid, one stroke width, round joins, no fills, current text colour. Icons
name actions and places; they never decorate headings. Site icons come from the browser. A single-colour icon
that would vanish on the surface gets a plain contrasting plate, and a missing one becomes the site's first letter.

## Components

- **Search field:** the strongest object on the page. One surface, one shadow, focus shown on the field itself.
- **Lists** (suggestions, palette, menus): 32 to 36 px rows, one gliding highlight, secondary text to the right.
- **Settings:** a sheet beside the live page, so every change is seen as it is made. Rows with a label, an
  optional note and one control; a reset appears only when a value differs from its default.
- **Dialogs** only for forms and for confirming what cannot be seen. Everything else happens and offers Undo.
- **Toolbar:** quiet icons in the corner, chosen by the user.

## Light and dark

Both are designed, not inverted. Dark surfaces are tinted by the climate or palette, never pure black. In
light mode depth comes from shadow, in dark mode from a lighter hairline. Text over the scene is checked in both.

## Motion

Motion is a signature of the product, not garnish: the owner loves it and expects it everywhere. It is
one system, so everything feels made of the same material.

- **Springs, not curves.** `--spring-snap` (feedback), `--spring` (panels, layout) and `--spring-soft`
  (large surfaces) are real spring solutions baked into CSS `linear()` easings. Exits are shorter
  than entrances and use a plain ease.
- **Continuity.** Things move from where they were. Tiles use FLIP when reordered, added or removed. One
  highlight glides between rows in search, palette and menus. Panels grow from their origin.
- **Every surface has a designed motion:** page arrival, tile hover, press and launch, search focus,
  results, palette, settings sheet and its sections, menus, preset and theme change, background change,
  clock digits, weather.
- **Never in the way.** Input and links work from the first frame. Navigation starts immediately and the
  launch animation plays while the browser loads. The full arrival plays once per browser session;
  later tabs get a brief version.
- Animate `transform`, `opacity`, `filter` and `clip-path` only. No permanent animation loop runs while
  the page is hidden.
- The user chooses Full, Calm or Off. `prefers-reduced-motion` forces short fades with no movement.

## Accessibility

Everything works from the keyboard, focus is always visible, controls have names, menus and dialogs
manage focus, and text scales with browser zoom.

## Anti-patterns

Emoji, emoji-like icons or illustrations mixed into type (owner's explicit dislike). Cute or corny
decoration. Generic dashboard cards. Glass on glass. Gradient text. Pills on everything. Badges and eyebrow
labels. Greetings. Quotes. Explanatory copy on the main page. Icons in tinted squares. Animations
that make a frequent action slower. Hiding a useful feature and calling it minimalism.
