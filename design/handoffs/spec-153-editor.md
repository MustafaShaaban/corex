# Editor Handoff (spec 153, design 153-D1)

**Status:** Waiting for the owner's approval

**Drawn:** 2026-12-23

**Design source:** a Design on the CoreX design system in Claude Design, private to the owner:
https://claude.ai/artifact/RQJQkLkUCw7wA6TS36tPeZ#page-e1. The boards stay on the owner's private canvas; the repository
keeps no design-tool export.

**Engineering target:** `specs/153-editor-experience/spec.md`, slices 5 and 9 (FR-020 to FR-024, FR-050 to FR-053). Gaps G-052 and
G-053 of the Blackstone gap programme; DECISIONS #809 and #811.

## Scope

Five boards: a locked section with three cards and the button under them; the cards in each state (just added, on a phone's width with
pictures, Arabic, under the pointer, in focus); the publish panel with three findings; the checks in each state (many, one, none, on a
published page, under the pointer, Arabic); and the choices drawn both ways.

Both parts stand inside WordPress's editor, so they use its controls, its colours and its sizes, and add none of CoreX's.

- **Adding a card:** one button under the last card, with the words the pattern gave it, seen only while the list or something in it is
  selected. The new card has the same parts, empty, and the cursor is in its title.
- **The checks:** a list in WordPress's publish panel. A line says what is wrong, in a second line where or when it is fine, and leads to
  the place: the block it means is selected. Publish always works.

## What the owner chooses

Recommended: the left column, all four.

| | As drawn | The other way |
|---|---|---|
| 1. Where the button stands | one button under the cards | an empty place after the last card, the size of a card |
| 2. A new card | empty, with the same parts | a copy of the last one, words and all |
| 3. Where the checks show | before publishing, and in the settings of a published page | before publishing only |
| 4. What a check does | it tells, and Publish works | it stops publishing until it is put right |

## Not drawn

What WordPress draws itself: the bar over a card, the frame round a selected block, the panel around the checks. The words of the lines
are samples; the build writes them and translates them.

## Measured

In Chromium, Firefox and WebKit, at 1280px: no sideways scroll, lowest contrast 5.06 to 1. The buttons are 40px tall, as the editor's
own are; "Show 4 more" is 32px. Not checked: the editor's own panels around the drawing, a screen reader, the Arabic words by a native
reader.
