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

![The logo](assets/brand/logo-on-light.svg)

- **Mark:** an L whose foot is the horizon, with the sun coming up out of its corner. The letter gives the name,
  the sun gives the light, and together they are the Lucid scene in miniature.
- **Construction:** a 32 grid; strokes 8 wide, a gap of 2.5, a quarter disc of radius 15. At 16 px a separate
  drawing keeps every edge on a whole pixel. All files come from `npm run brand`; never redraw them by hand.
- **Why not the first one:** a disc cut into sliding bands. The owner read it as a broken circle, and rightly: a
  mark must be whole before it can be clever.
- **Name:** *Lucid* semibold, *Tab* light, in Onest. The same contrast as the date line on the page.
- **Colour:** sun `#ffb880`, letter `#f05a3a`; on white `#ffa869` and `#dc4327`. It does not follow the
  theme or the climate. One-colour version: `assets/brand/mark-mono.svg`.
- **Use:** never inside a tile or badge, no gradient, outline, shadow or tilt. Clear space of a third of the
  mark. Not below 16 px. Where it first appears in the app, the sun rises into place, once.
- **Where:** toolbar and extension icons, the foot of settings and the Updates page, the Start menu, README and
  releases. The main page carries no logo, because its scene already is one.

## Direction

LucidTab is a contemporary piece of software that happens to live in a new tab, **not** a wallpaper with
icons on top. The interface itself must be beautiful with every photograph removed: type, colour,
texture, abstract form, motion and precisely made components carry it. Photography is an optional
customisation, never the identity. (Owner's direction, 2026-12-24.)

## The presets are different compositions

|  | Lucid (default, flagship) | Editorial | Atmosphere (optional) |
| --- | --- | --- | --- |
| Idea | A horizon | A magazine spread | A window |
| Scene | A luminous disc on a waterline and its whole, softening reflection, drawn in code | Art panel: abstract shapes or a painting | Photograph, living background, gradient, own image or video |
| Structure | Search sits on the waterline; time above, sites below | Asymmetric: art and reading column | Centred over a full bleed |
| Shortcuts | One lattice of hairline cells crossed by a single gliding light | A typographic index in columns | Icon tiles |
| Colour | A *climate* that follows the time of day, or a fixed one | Palettes of confident solid colour | Taken from the picture |
| Display type | Onest, light against semibold | Source Serif 4 at display size | Onest, light |

All must hold 20 or more shortcuts without scrolling at 1366x768 and look composed at 3440x1440.

**Living backgrounds** (Atmosphere). Smoke, jelly, lava, silk, northern lights, ink in water and rain on glass, drawn on the graphics card and stirred by the
pointer; a click gives a burst. They are matter, not decoration: smoke must stay coloured when thick, jelly must
spring back, blobs must share one skin, ink must sink, and wiped glass must mist over again. The pointer does in each
what it would do to the real thing. They hold still when animation is reduced, stop when nobody looks, and never
load unless chosen.

**Saved looks** sit under the three looks as smaller cards, each a picture made from its own settings. No editor and no
folders: change the page until it is right, then name it.

**The introduction** is one panel in the free corner, three steps, shown once to new installations. It talks about the
page behind it and lets people do the thing itself: looks change at once, and the keys on it sink when the real ones
are pressed. It never takes the focus, never dims the page, and one click or Escape ends it.

**Choosing must be direct.** Every picture is visible and one click away; stepping through is only for rotation.
A colour change never blocks the next one. Settings show the few choices that matter and fold the rest away.

**Lucid in detail.** The reflection is one unbroken disc that softens with depth, under a few centred, tapered
glints of light. Never slices with gaps. The scene is CSS and SVG only: no image, no canvas loop, only transforms on the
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
