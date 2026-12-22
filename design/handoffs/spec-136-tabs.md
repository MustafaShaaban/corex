# Tabs Handoff (spec 136, design D-1)

**Status:** Approved

**Approved:** 2026-12-07, by the owner ("approve D-1 and D-2"), from the overview picture of the seven boards and
the canvas, relayed by the Blackstone planning session. DECISIONS #737.

**Design source:** a Design on the CoreX design system in Claude Design, private to the owner:
https://claude.ai/artifact/8sPr5RpxWqMWVWbweeaRz8. The boards stay on the owner's private canvas; the repository
keeps no design-tool export.

**Engineering target:** `specs/136-block-editor-standard/spec.md`, slice 6b (FR-035). Gap G-004 of the
Blackstone gap programme.

## Approved scope

"Advance by itself" for the tabs block, on the approved visitor kit's Tabs (`visitor-kit.md`). Seven boards:
desktop advancing with Pause, desktop paused with Play, the button's states and keyboard order, phone width,
Arabic advancing, dark theme paused with the focus ring on Play, and the rules.

- **Off unless a site turns it on.** Off by default. When on, the editor sets the seconds, 4 at the least. The
  kit's rule holds (DECISIONS #652): never under reduced motion, always with a control a person can see.
- **The button is the hero's** (`spec-136-hero.md`): the kit's secondary button with the pause or play mark and
  the word, 48px tall, 16px of padding each side, 8px between mark and word. No new look for the tabs.
- **What stops it.** Pause stops it for good, until Play. A person choosing a tab, by pointer or keyboard, stops it
  for good too, and the button becomes Play. The pointer or the focus inside the block, or the page hidden, holds
  it only while that lasts, and the button keeps saying Pause.
- **The only thing that moves is which tab is chosen.** The line under it and the panel change at once. The
  address does not change while it advances.

## States with no button

- **Off (the default):** today's tabs in the kit's look.
- **Under reduced motion:** the tabs never advance; the row is the kit's plain tabs.
- **With scripts off:** the button is added by the script; without it every panel is shown under its tab's
  title, in order, and nothing moves.
- **Phone width:** the tabs show as the kit's Accordion (as approved for slice 6a), with no button.

## Contrast

Light: label 18.23:1, edge 3.21:1, ring 3.35:1, other tab labels 6.22:1, the chosen tab's line 3.35:1. Dark:
15.12:1, 3.31:1, 7.45:1, 6.76:1, 7.45:1. No text sits on brass.

## Right to left and dark theme

Drawn in Arabic while advancing and in the dark theme paused with the focus on Play. Logical layout throughout,
as the hero's Pause button: the play mark flips, the pause mark does not.

## Open questions

None for slice 6b.
