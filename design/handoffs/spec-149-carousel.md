# Carousel Handoff (spec 149, design 149-D1)

**Status:** Drawn 2026-12-22, waiting for the owner's approval. Nothing here is approved yet, and slice 3 is not
built before it is.

**Design source:** a Design on the CoreX design system in Claude Design, private to the owner:
https://claude.ai/artifact/RQJQkLkUCw7wA6TS36tPeZ#page-d1. The boards stay on the owner's private canvas; the
repository keeps no design-tool export.

**Engineering target:** `specs/149-lists-carousel-motion/spec.md`, slice 3 (FR-020 to FR-029a). Gap G-010 of the
Blackstone gap programme. The ticker mode is `spec-149-ticker.md`.

## Proposed scope

The carousel's controls, sizes and states on the approved visitor kit (`visitor-kit.md`): its cards, its secondary
button and its focus ring. Fifteen boards; the first one works (press Play on the board).

- **Where the controls stand.** Under the row: dots at the start of the line, then Pause and the two arrows at the
  end. "At the sides" is an editor's setting: each arrow has a column of its own, 16px from the slides, so it never
  covers a slide or stands under a fade.
- **Arrows** are 44 by 44px and round, with a 20px icon. **Dots** are 8px marks in a 24 by 44px press area; the
  current one is 20px wide and brass, so it is told apart by width and not by colour alone.
- **Pause** is the button approved for the hero and the tabs (`spec-136-hero.md`, `spec-136-tabs.md`): 48px tall, a
  mark and a word. It is one button whose words change, so the focus stays on it.
- **One dot for each place the row can stop**, not one for each record.
- **What stops it.** Pause, an arrow, a dot or a swipe stops it for good, until Play. The pointer or the focus on
  the slides, or a hidden tab, only holds it.
- **At an end, with Loop off,** the arrow's icon and edge dim. It keeps its place, its focus and a full-strength
  ring.
- **The fade** (96px, 38px on a phone) shows only on a side where slides are hidden, and the current slide stops
  clear of the start fade. On a phone only the end fades.
- **Fewer slides than fit** stand still at the start of the line, with no control and no fade.

## Slides in view when an editor sets only the desktop count

| Desktop | Tablet | Phone |
|---|---|---|
| 1 | 1 | 1 |
| 2 | 2 | 1 and part of the next |
| 3 | 2 | 1 and part of the next |
| 4 | 3 | 1 and part of the next |
| 5 or 6 | 4 | 2 |

With a slide width in place of a count, the width drawn is 20rem.

## States

- **Touch screens:** no arrows; the dots and Pause stay. Dots that do not fit beside Pause take a line of their own
  above it (eight fit at 375px in English, and do not at 360px).
- **Reduced motion:** it never advances, there is no Pause, and the row jumps in place of sliding.
- **Scripts off:** no control and no fade; the row scrolls by swipe, wheel and keyboard with the browser's thin
  scrollbar.
- **"Stack the first N":** below the phone width the first N stand under each other, 24px apart, with no control.
- **A carousel saved before the change** (FR-029) keeps its count at every width and its arrows, which do not dim.
- **Keyboard order:** slides, dots, Pause, previous, next.

## Values

Named as the tokens of FR-084, `settings.custom.carousel.*`. Presets are named by their slug.

| Token | Default | Token | Default |
|---|---|---|---|
| `gap` | spacing 40 (24px) | `dotColorCurrent` | accent |
| `peek` | 2.5rem | `dotRadius` | full |
| `fadeSize` | min(6rem, 10vw) | `controlsGap` | spacing 30 (16px) |
| `arrowSize` | 2.75rem | `controlsOffset` | spacing 40 (24px) |
| `arrowIconSize` | 1.25rem | `pauseSize` | 3rem |
| `arrowColor` | ink | `pauseColor` | ink |
| `arrowBackground` | surface-raised | `pauseBackground` | surface-raised |
| `arrowBackgroundHover` | surface-alt | `pauseRadius` | radius md (10px) |
| `arrowBorder` | 1px solid border | `pauseInsetBlock` | 0 |
| `arrowRadius` | full | `pauseInsetInline` | spacing 20 (8px) |
| `arrowInset` | spacing 30 (16px) | `tabletWidth` | 782px |
| `dotSize` | 0.5rem | `desktopWidth` | 1200px |
| `dotTarget` | 1.5rem | `dotGap` | 0 |
| `dotColor` | border (ink-soft on the quiet band) | | |

**The drawing needs four values that FR-084 does not list:** `dotSizeCurrent` (1.25rem), `arrowBackgroundActive`
(surface-strong), `slideDuration` (320ms) and `slideEasing` (cubic-bezier(0.2, 0, 0, 1)). It also needs the editor's
setting "Arrows: under the row, or at the sides". If the owner approves the drawing, the spec takes them.

## Contrast

Light, on white: icons and words 18.23:1, edges and dots 3.21:1, the current dot and the ring 3.35:1. On the quiet
band the usual dot is 2.91:1, so dots turn to ink-soft there (5.65:1); the current one is 3.04:1. Dark: icons
15.12:1 on the button's ground, edges and dots 3.31:1, the current dot and the ring 7.45:1. Computed from the token
values.

## Right to left and dark theme

Drawn in Arabic at 1280 and 375px and in the dark theme at 1280 and 375px. In Arabic the row starts at the right and
moves on to the left; the arrows and the play mark flip, the pause mark does not.

## What the owner chooses

What is drawn, then the other way:

1. Arrows under the row, with "at the sides" as a setting; or at the sides by default.
2. One dot for each stop; or one for each record, where the last ones do nothing.
3. An arrow, a dot or a swipe stops it for good; or it goes on after a while.
4. A slide of 20rem; or 24rem, fewer in view.
5. Few slides start at the start of the line; or are centred.

## Open questions

- **What "on focus" covers (FR-024).** The drawing holds the slides while the pointer or the focus is on them, and
  not while it is on Pause or Play: after Play the focus is still on the button, so a hold there would make Play
  look broken. FR-024 does not say which part counts. The spec needs one line before slice 3.
- **The start fade on a phone.** FR-026 lets an editor choose it; the drawing leaves it out on a phone, where it
  would cover the current slide.

## Not drawn

The spec's "Design first" section asks for every board at three widths, in both themes and both directions. These
were not drawn: the tablet width in Arabic or in the dark theme, and Arabic in the dark theme.
