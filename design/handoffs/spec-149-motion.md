# Reveal and Count-up Handoff (spec 149, design 149-D3)

**Status:** Approved

**Approved:** 2026-12-22, by the owner, in session, as drawn: asked whether he approves the three drawings
(149-D1, 149-D2, 149-D3) as drawn or wants choices changed, he answered yes (DECISIONS #752).

**Design source:** a Design on the CoreX design system in Claude Design, private to the owner:
https://claude.ai/artifact/RQJQkLkUCw7wA6TS36tPeZ#page-d3. The boards stay on the owner's private canvas; the
repository keeps no design-tool export.

**Engineering target:** `specs/149-lists-carousel-motion/spec.md`, slice 5 (count-up, FR-040 to FR-046) and slice 6
(reveal, FR-050 to FR-055). Gap G-012 of the Blackstone gap programme; decisions #726 and #727.

## Approved scope

Eleven boards. Three of them work (reveal, count-up and count-up in Arabic): press Play on the board, then its
button.

### Reveal

- **"Fade and rise":** the block starts at 90% strength and 24px low, and comes to its place in half a second, fast
  at first and soft at the end. The rise does most of the work. **"Fade"** is the same without the rise, so it is
  very quiet.
- **"Inner blocks one after another":** 80ms apart in reading order. The wait stops growing at 400ms, so the sixth
  block and every later one start together. As built (FR-053c, #838): each inner block starts as it comes up itself, so these
  are the times of those that come up together, such as one row.
- **A block that reveals inside another that does** (not drawn; FR-053b, #838): one level moves at a time. The inner one
  waits for the outer one to be in its place, so no words are under 90% or more than 24px low.
- **When it starts:** when the block's top has come up by 15% of the screen's height, or 15% of the block is in
  view, whichever is first.
- **Shown at once, with no motion:** a block already in view when the page opens, one the page has passed, one that
  takes the focus, and every block under reduced motion, with scripts off, in print and in the editor.
- It plays once for each page view. The rise is up in both directions, so nothing is mirrored and nothing scrolls
  sideways.

### Count-up

- The figure counts from zero to its value in 1.2 seconds, fast at first and slow into the end, once, when half of
  the figure is in view. Figures side by side count together.
- **Nothing around it moves:** it keeps the width of the final value, with digits of one width. The plus and the
  percent are there from the first frame.
- **Arabic-Indic digits** stay Arabic-Indic, with their own grouping and percent sign.
- **The final value at once:** under reduced motion, with scripts off, in the editor, when already in view as the
  page opens, and for a value that is not a number.
- A screen reader hears the final value once.

Neither needs a Pause button: each plays once and ends in well under five seconds (WCAG 2.2.2).

## Values

Named as the tokens of FR-084:

| Token | Default |
|---|---|
| `reveal.opacityStart` | 0.9 (a client theme may set 0 to 1, FR-053a) |
| `reveal.distance` | spacing 40 (24px) |
| `reveal.duration` | 500ms |
| `reveal.easing` | cubic-bezier(0.2, 0, 0, 1) |
| `reveal.stagger` | 80ms |
| `reveal.threshold` | 0.15 |
| `countUp.duration` | 1200ms |
| `countUp.easing` | cubic-bezier(0.2, 0, 0, 1) |
| `countUp.threshold` | 0.5 |

**One value the drawing added to FR-084:** `reveal.staggerMax` (400ms), the most a block waits.

## Contrast

Reveal's start state has the lowest contrast, and a person can rest on it: a block's top may show at the foot of
the screen before it has come up by 15%. So the start state holds 4.5:1 for the kit's soft text, label and full
ink. The lowest are the soft text on the quiet band in the light theme (4.54:1; 4.92:1 on white) and the soft text on
a card in the dark (5.34:1). At 60% the soft text on white would be 2.62:1 until it moves. Computed from the token values.

## Right to left and dark theme

Reveal is drawn in Arabic and in the dark theme, both at the start state, and on a phone. Count-up is drawn in
Arabic, on the dark band, and on a phone in the dark theme.

## What the owner chose

What is approved, then the other way he was offered:

1. Reveal starts at 90%, so all text holds 4.5:1; or at 60%, a fade a person notices more, which does not (WCAG 2.2 AA
   would need a recorded exception).
2. Half a second for each block; or 0.3, brisker, like the rest of the kit.
3. 1.2 seconds for a count; or 2, more of a show.
4. The wait between blocks stops growing at 0.4 of a second; or has no limit, so the twelfth block waits almost a
   second.

## Added to the spec after the approval

Two choices a site can make, both off in CoreX, so nothing drawn above changes (DECISIONS #768). They were not part of
what the owner approved on 2026-12-22:

- A client theme may start the reveal anywhere from 0 to full strength (FR-053a). CoreX's own start stays 90%.
- A block has a setting, "Also when the page opens" (FR-052a). It uses the values above and starts at 30% strength or
  more. Without it, a block already in view stays still, as drawn.

## Open questions

None for slices 5 and 6.

## Not drawn

The tablet width: neither changes with the width of the page.
