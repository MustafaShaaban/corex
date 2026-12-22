# Section Navigation Handoff (spec 150, design 150-D1)

**Status:** Approved

**Approved:** 2026-12-23, by the owner, as drawn: shown the choices and the boards of designs 149-D4, 150-D1 and 150-D2, and asked "Do
you approve the three CoreX drawings as drawn (filters, floating bar, contents list and author), or which numbers should
change?", the owner answered "Yes, all as drawn" (DECISIONS #805).

**Drawn:** 2026-12-22

**Design source:** a Design on the CoreX design system in Claude Design, private to the owner:
https://claude.ai/artifact/RQJQkLkUCw7wA6TS36tPeZ#page-n1. The boards stay on the owner's private canvas; the repository
keeps no design-tool export.

**Engineering target:** `specs/150-page-parts/spec.md`, slice 3 (FR-020 to FR-037). Gap G-015 of the Blackstone gap
programme; DECISIONS #761.

## Scope

Seven boards: the bar over a light and a dark part, the row under the header, the dark theme with the keyboard focus, the
phone's button closed and open, Arabic, and the choices drawn both ways.

- **A bar 24px above the foot of the screen,** centred, 62px tall, its links 44px tall (`offset`, `itemHeight`, `padding`). Its ground is solid: graphite on a
  light page, light on a dark page. A thin line keeps its edge on a dark part.
- **The part being read** has the opposite ground. Hover is a lighter ground; the focus is a ring inside the link.
- **Names that do not fit** turn the bar into one button with the current part's name. Its list opens above it.
- **The other place** is a row under the header, 52px tall, with a 3px brass line under the current part (`rowHeight`, `rowMark`).

## What the owner chose: as drawn

| | As drawn | The other way |
|---|---|---|
| 1. The colour of the bar | dark on a light page, light on a dark page | the colour of the page, with a line around it |
| 2. When the floating bar shows | from the first listed part to the end of the last one | from the moment the page opens to its very end |
| 3. When the names do not fit, as on a phone | one button that opens the list | the bar does not show |

Each is the default of a new block. A site can still set 2 and 3 for itself, and its theme can set 1.

## Not drawn

The button form of the row under the header: the same button at the start of the row, its list opening below. The editor's
own controls: they are WordPress's.

## Measured

In Chromium, Firefox and WebKit, at 320 and 375px for the phone boards and 1280px for the others: no sideways scroll, no
text outside its box, lowest contrast in the bar 11.1 to 1, links at least 44px tall. Not checked: a real phone, a screen
reader, the Arabic words by a native reader.
