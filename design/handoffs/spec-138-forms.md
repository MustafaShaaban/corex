# Forms Handoff (spec 138, design 138-D1)

**Status:** Waiting for the owner's approval

**Drawn:** 2026-12-23

**Design source:** a Design on the CoreX design system in Claude Design, private to the owner:
https://claude.ai/artifact/RQJQkLkUCw7wA6TS36tPeZ#page-m1. The boards stay on the owner's private canvas; the repository
keeps no design-tool export.

**Engineering target:** `specs/138-forms-that-hold/spec.md`, slices 6, 7b and 9b (FR-030, FR-030a, FR-032, FR-043 to FR-045, FR-050
to FR-055). Gaps G-028, G-066 and G-067 of the Blackstone gap programme; DECISIONS #801 and #802.

## Scope

Nine boards: the form on a wide screen, with two answers to fix, in the dark theme with a message that was not sent, on a phone, on
a phone in Arabic with errors, in steps (wide and phone), each state of a card and a field, and the choices drawn both ways.

- **A question as cards:** an icon, the answer and a second line, in a card that is pressed as a whole.
- **Shortcuts:** up to four short buttons that fill the field under them.
- **Errors:** a red edge, a sign and words at the field, and a box above the button that names each and leads to it.
- **Steps:** where the visitor is, the name of the step, "Back" and "Next" at the two ends of one row.

## What the owner chooses

| | As drawn | The other way |
|---|---|---|
| 1. A chosen card | a brass edge and a quiet ground | a dark ground |
| 2. An answer that is right | a mark and "Looks good." | nothing; only wrong answers get a sign |
| 3. Where a person is in a form with steps | "Step 2 of 3" and a thin bar | the names of all the steps in a row |
| 4. After the form is sent | a panel takes the place of the form | the empty form stays, with one line under the button |

2 and 4 are drawn as the owner's planning story US-VIS-05 describes them.

Whatever is chosen, a site can turn the sign of 2 off by its theme or for one form, and a form can show all its steps open, with or without
a number before each heading, with no line and no bar.

## Values

The defaults, as drawn: `settings.custom.form.*`. A colour is a preset, so the dark theme applies. The fields, the buttons, the bar
and the alert are the approved kit's and keep its values.

| Token | Default |
|---|---|
| `cardMin`, `cardGap`, `cardPadding`, `cardRadius` | `15rem`, `0.75rem`, `1rem`, `1rem` |
| `cardBackground`, `cardBorder` | `surface`, `border` |
| `cardChosenBorder`, `cardChosenBackground` | `accent`, the kit's `accent-subtle` |
| `cardIconSize`, `cardIconColor` | `1.5rem`, `accent-dark` |
| `shortcutHeight`, `shortcutRadius` | `2.75rem`, `9999px` |
| `sentPadding` | `2rem` |

## Not drawn

The form without the CoreX look: it is today's. The builder's settings: they use the admin's own parts (spec 133). At 782px the form is the wide
one, in the space it has.

## Measured

In Chromium, Firefox and WebKit, at 320, 375, 782 and 1280px: no sideways scroll, no text outside its box, lowest contrast 5.27 to 1,
each card, field, shortcut and button at least 44px tall. Not checked: a real phone, a screen reader, the Arabic words by a native
reader.
