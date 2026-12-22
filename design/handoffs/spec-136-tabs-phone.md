# Tabs on a Phone Handoff (spec 136, design D-5)

**Status:** Approved

**Approved:** 2026-12-22, by the owner, as drawn: shown the four choices and the boards, and asked "Do you approve it as
drawn, or which numbers should change?", the owner answered "yes" (DECISIONS #764).

**Design source:** a Design on the CoreX design system in Claude Design, private to the owner:
https://claude.ai/artifact/RQJQkLkUCw7wA6TS36tPeZ#page-d5, the canvas that also holds D-4 and spec 149's drawings. The
boards stay on the owner's private canvas; the repository keeps no design-tool export.

**Engineering target:** `specs/136-block-editor-standard/spec.md`, slice 11b (FR-046, FR-047). Gap G-059 of the
Blackstone gap programme; DECISIONS #764.

## Scope

Tabs an editor chose to keep as tabs below the navigation breakpoint. Five boards: the line as the page opens, the line
further along with the keyboard focus in the dark theme, Arabic, a long label, and the choices drawn both ways.

- **The tabs are the ones CoreX ships** (design D-1): hairline, a 2px line under the chosen tab, 48px tall, 24px between
  labels. Above the breakpoint nothing changes.
- **One line, which a person swipes.** The page does not move sideways.
- **The line fades over 32px at an end while more tabs are that way.** The hairline does not fade.
- **A label takes at most three quarters of the line,** then goes on to a second or third line, centred.
- **The chosen tab is brought into view, clear of the fade,** with a part of its neighbour showing.
- **Tabs that advance by themselves stand still,** with no Pause button.

## Values

New keys under `settings.custom.tabs`, each a value a client theme can change:

| Token | Default |
|---|---|
| `phoneFade` | 2rem (32px); `0px` turns the fade off |
| `phoneLabelMax` | `75cqi`: 75% of the visible line, as the boards show |

## A client theme may look different

The box that scrolls and the line that holds the tabs are two elements (FR-046), so a theme can give the whole line its own
background, border, radius and shadow, wider than the screen, and turn the fade off. CoreX's own look stays as drawn.

## Right to left and dark theme

In Arabic the line starts at the right and fades at the left, and the arrow keys follow the reading direction. The colours
and the focus ring are D-1's.

## What the owner chose

What is approved, then the other way that was offered. Board 5 shows both, side by side:

1. One line that a person swipes; or as many lines as it takes, which shows every label but reads as a list.
2. The line fades where there are more tabs; or nothing says so but a cut label, as on a desktop today.
3. A long label goes on to a second or third line; or stays on one line and runs off the screen.
4. Tabs that advance stand still on a phone; or they move there too, with Pause on a line of its own, 56px taller.

## Not drawn

"Open when the page loads" (slice 11a): the tab that opens looks like any chosen tab.
