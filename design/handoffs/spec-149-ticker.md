# Ticker Handoff (spec 149, design 149-D2)

**Status:** Approved

**Approved:** 2026-12-22, by the owner, in session, as drawn: asked whether he approves the three drawings
(149-D1, 149-D2, 149-D3) as drawn or wants choices changed, he answered yes. The DECISIONS entry is owed; its number
goes here.

**Design source:** a Design on the CoreX design system in Claude Design, private to the owner:
https://claude.ai/artifact/RQJQkLkUCw7wA6TS36tPeZ#page-d2. The boards stay on the owner's private canvas; the
repository keeps no design-tool export.

**Engineering target:** `specs/149-lists-carousel-motion/spec.md`, slice 4 (FR-030 to FR-034). Gap G-010 of the
Blackstone gap programme; decision #725.

## Approved scope

The carousel's "Ticker" mode, drawn with the kit's logo cloud (`visitor-kit.md`). Nine boards; the first one works
(press Play on the board, then Pause in it).

- **One line that never ends or jumps**, 32px between items, fading at both ends (96px, 38px on a phone). A short
  list is repeated until the line is full.
- **Pause is always shown.** An editor cannot turn it off. It is the carousel's button (`spec-149-carousel.md`),
  one button whose words change.
- **Where Pause stands.** On the strip's own row at the end of the line, 24px clear of it, from 782px up. Below
  that, under the strip at the end of the line, 16px below, so the items keep the full width. Nothing passes behind
  it.
- **What stops it.** Pause stops it until Play. The pointer or the focus on the items, or a hidden tab, only holds
  it, and the button still says Pause.
- **An item that takes the focus under a fade** is moved clear of it.

## The still state

Under reduced motion and with scripts off: every item once, in centred rows (the kit's logo cloud; two in a row on a
phone), with no fade and no button. Nothing is hidden and nothing scrolls. In the editor the strip also stands still
(FR-029a).

## Values

Named as the tokens of FR-084, `settings.custom.ticker.*`:

| Token | Default |
|---|---|
| `speedSlow`, `speedMedium`, `speedFast` | 30, 50 (the default speed) and 80 pixels a second |
| `gap` | spacing 50 (32px) |
| `fadeSize` | min(6rem, 10vw) |
| `pauseSize` | 3rem |
| `pauseColor`, `pauseBackground` | ink, surface-raised |
| `pauseRadius` | radius md (10px) |
| `pauseInsetInline` | spacing 40 (24px): beside the strip |
| `pauseInsetBlock` | spacing 30 (16px): under the strip |

At 50 pixels a second an item of the drawn size passes a point about every 3.4 seconds.

## Contrast

The button on white: word 18.23:1, edge 3.21:1, ring 3.35:1. On the dark band: 15.12:1, 3.4:1, 7.65:1. Computed from
the token values. The fade is a mask, so it paints no colour and works on any ground. An item's own contrast is the
site's.

## Right to left and dark theme

In Arabic the first item starts at the right and the strip moves to the right, so the next item comes in from the
left; the button is at the left. Drawn in Arabic at 1280px, in Arabic in the dark theme at 375px, in the dark theme
at 1280px, and on the dark band.

## What the owner chose

What is approved, then the other way he was offered:

1. Pause beside the strip on a desktop and under it on a phone; or under it at every width.
2. Medium is 50 pixels a second; or 30, calmer.
3. Still means rows; or one row that a person scrolls.

## Settled with the drawing

**What "on focus" covers (FR-031).** The focus on an item holds the strip; the focus on Pause or Play does not, or a
keyboard user who presses Play would see nothing move.

## Open questions

None for slice 4.

## Not drawn

The tablet width; the button's place there follows the 782px rule above.
