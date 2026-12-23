# Accordion Picture Handoff (spec 136, design D-4)

**Status:** Approved

**Approved:** 2026-12-22, by the owner, as drawn: shown the five choices and the boards, and asked "Do you approve it
as drawn, or which numbers should change?", the owner answered "Yes, as drawn" (DECISIONS #766).

**Design source:** a Design on the CoreX design system in Claude Design, private to the owner:
https://claude.ai/artifact/RQJQkLkUCw7wA6TS36tPeZ#page-d4, the canvas that also holds spec 149's drawings. The boards
stay on the owner's private canvas; the repository keeps no design-tool export.

**Engineering target:** `specs/136-block-editor-standard/spec.md`, slice 10b (FR-043, FR-044). Gap G-056 of the
Blackstone gap programme; decisions #766 and #769.

## Approved scope

One picture at the start of an accordion item's question. Seven boards: desktop, dark theme, Arabic, phone, Arabic on a
phone in the dark theme, every state, and the choices drawn both ways. The first one works (press Play on the board,
then a question).

- **The accordion is the one CoreX ships.** Card, text size, chevron and spacing stay as
  `addons/corex-ui/src/Blocks/accordion/style.scss` has them. An item with no picture does not change.
- **The picture is a 48px square** with corners of 6px, 16px before the words. A line with a picture is 80px tall.
- **It stays, at the same size, when the item opens.** The answer starts at the edge of the card, as today.
- **It fills its square:** a wide or tall picture is cropped from the middle. Its place is kept while it loads.
- **On a question of two or more lines** the picture and the chevron stand in the middle of them.
- **The whole line is the target,** the picture too. A screen reader passes over the picture unless the editor writes a
  description (FR-043).
- **"Always keep one open" (slice 10a) has no look of its own:** the open item looks like any open item.

## Values

New keys under `settings.custom.accordion`, each a value a client theme can change:

| Token | Default |
|---|---|
| `pictureSize` | 3rem (48px) |
| `pictureRadius` | radius `sm` (6px) |
| `pictureGap` | spacing 30 (16px) |

## Focus

The ring is CoreX's own (2px, 2px away) round the whole question: 3.35:1 in the light theme and 7.45:1 in the dark,
computed from the token values.

**A follow-up, not part of slice 10b:** on an open item the ring comes within a pixel or two of the answer's first
line. The accordion does this today, with or without a picture. It is listed under spec 136's slices.

## Right to left and dark theme

In Arabic the picture is at the right, where the line starts, and the chevron at the left. The picture is neither
mirrored nor dimmed.

## A client theme may look different

Size, corners and gap are values (above). A theme may also hide the picture on an open item with its own style, using the
picture's class and the item's `open` attribute (FR-043). CoreX's own look keeps it.

## What the owner chose

What is approved, then the other way that was offered. Board 7 shows both, side by side:

1. The picture is 48px; or 64px, with lines 96px tall and less room for words on a phone.
2. It is a square with soft corners; or a circle, which cuts the corners off logos and icons.
3. It stays when the item opens; or it goes away, and the words jump to the start.
4. The answer starts at the edge of the card; or under the question, which costs it 64px on a phone.
5. An item with no picture among others starts at the edge; or lines up with them and leaves an empty place.

## Not drawn

The tablet width: nothing changes with the width of the page.
