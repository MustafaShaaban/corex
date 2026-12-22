# Filters Handoff (spec 149, design 149-D4)

**Status:** Approved

**Approved:** 2026-12-23, by the owner, as drawn: shown the choices and the boards of designs 149-D4, 150-D1 and 150-D2, and asked "Do
you approve the three CoreX drawings as drawn (filters, floating bar, contents list and author), or which numbers should
change?", the owner answered "Yes, all as drawn" (DECISIONS #805).

**Drawn:** 2026-12-23

**Design source:** a Design on the CoreX design system in Claude Design, private to the owner:
https://claude.ai/artifact/RQJQkLkUCw7wA6TS36tPeZ#page-f1. The boards stay on the owner's private canvas; the repository
keeps no design-tool export.

**Engineering target:** `specs/149-lists-carousel-motion/spec.md`, slices 7a, 7b, 8 and 9 (FR-060 to FR-077, FR-100 to
FR-108). Gaps G-009, G-061 and G-062 of the Blackstone gap programme; DECISIONS #728, #797 and #798.

## Scope

Ten boards: a wide screen with one filter open, the dark theme with nothing found, the list by year, the phone closed and
open (light, dark and Arabic), the phone with scripts off, the other forms with each state, and the choices drawn both ways.

- **The bar** is the approved kit's FilterBar: a quiet box with one control per filter, then the number of results, the chips
  and "Clear all".
- **On a phone** the filters fold into one button with the number of choices. They open in a sheet that rises from the foot of
  the screen, with a button that applies them.
- **Under the list** one line says how much of it is on the page, over "Load more".
- **By year,** each group has the year as a heading, the number of items beside it, and a thin line.

## What the owner chose: as drawn

| | As drawn | The other way |
|---|---|---|
| 1. Where the filters open on a phone | they rise from the foot of the screen | they come in from the side, as the phone menu does |
| 2. The button at the foot of the filters | it says how many items wait: "Show 7 articles" | the same words always: "Show results" |
| 3. A number beside each option | not shown until a site turns it on | shown on every site |
| 4. The end of a list that has more | a line, "Showing 6 of 14 articles", and a plain button | one button, "Load more (8 remaining)" |
| 5. The year above a group | the number beside the year, and a thin line | the number under the year, no line |

3 and 4 are settings: a site can still have the other way, and both parts of 4 together.

## What a site can change without a new drawing

By a setting: the sheet's actions at its top in place of its foot, a word in place of the cross, the choices as chips inside the
sheet, and every word. By a token: the sheet's distance from the screen's edges and its corners (FR-072b, FR-072c).

## Values

The defaults, as drawn. Names are those of FR-084, `settings.custom.filters.*` and `settings.custom.yearGroup.*`. A colour is a
preset, so the dark theme applies.

| Token | Default |
|---|---|
| `gap` | spacing `30` |
| `controlHeight`, `controlPadding`, `controlRadius` | `3rem`, `0.5rem 1rem`, `0.625rem` |
| `controlBorder`, `controlBackground`, `controlColor` | `border`, `surface`, `ink` |
| `panelBackground`, `panelRadius`, `panelShadow`, `panelMaxHeight` | `surface-raised`, `1rem`, shadow `lg`, `20rem` |
| `optionHeight` | `2.75rem` |
| `chipBackground`, `chipBorder`, `chipColor`, `chipRadius`, `chipPaddingStart`, `chipPaddingEnd`, `chipGap`, `chipRemoveSize` | `surface`, `surface-strong`, `ink`, `9999px`, `0.75rem`, `0.25rem`, `0.5rem`, `1.5rem` |
| `countColor`, `countSize` | `ink`, font size `sm` |
| `clearColor` | `primary` |
| `moreGap`, `moreColor` | `0.75rem`, `ink-soft` |
| `barBackground`, `barBorder`, `barPadding`, `barPaddingSmall`, `barRadius` | `surface-raised`, `surface-strong`, spacing `40`, `0.75rem` (on a phone), `1rem` |
| `sheetBackground`, `sheetBackdrop`, `sheetPadding`, `sheetMaxHeight` | `surface-raised`, `overlay`, `1.25rem`, `calc(100% - 3rem)` |
| `sheetRadius`, `sheetRadiusEnd`, `sheetInset` | `1.25rem`, `0`, `0` |
| `sheetWidth` | `782px` |
| `yearGroup`: `gap`, `countColor`, `countSize`, `lineColor`, `lineWidth` | spacing `40`, `ink-soft`, font size `base`, `border`, `1px` |

## Not drawn

The width of a tablet: at 782px the bar is the wide one with its controls on two lines when they do not fit, and below it the
phone's. The editor's own controls: they are WordPress's.

## Measured

In Chromium, Firefox and WebKit, at 320 and 375px for the phone boards and 1280px for the others: no sideways scroll, no text
outside its box, lowest contrast 5.4 to 1. On a phone each option and button is at least 44px tall. The cross of a chip is
24px, the kit's size and the least WCAG 2.2 asks. Not checked: a real phone, a screen reader, the Arabic words by a native
reader.
