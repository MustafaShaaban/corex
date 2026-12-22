# Modal and Drawer Handoff (spec 136, design D-2)

**Status:** Approved

**Approved:** 2026-12-07, by the owner ("approve D-1 and D-2"), from the overview picture of the ten boards and
the canvas, relayed by the Blackstone planning session. DECISIONS #737.

**Design source:** a Design on the CoreX design system in Claude Design, private to the owner:
https://claude.ai/artifact/8sPr5RpxWqMWVWbweeaRz8. The boards stay on the owner's private canvas; the repository
keeps no design-tool export.

**Engineering target:** `specs/136-block-editor-standard/spec.md`, slice 8 (FR-037 to FR-039). Gap G-004 of the
Blackstone gap programme.

## Approved scope

The modal and the drawer holding blocks, on the approved visitor kit (`visitor-kit.md`); the drawer itself, which
the kit does not have. Ten boards: the modal holding content, the drawer at the end holding content, the drawer's
two sides in English and Arabic, the drawer's header, focus and motion, the modal and the drawer at phone width,
the Arabic drawer at the start, the dark modal and the dark drawer with the focus on Close, and the rules.

- **They hold any blocks.** A heading, a list, an image, a form, a video: whatever the editor puts in the body is
  drawn there, 16px apart, 24px from the panel's edges. The title, the button label and the drawer's side stay
  settings, typed in place.
- **Sizes.** Modal: 512px wide at most, 24px clear of the window on every side, corners 16px. Drawer: 384px wide,
  or the window less 48px when that is narrower; the full height; its two inner corners 16px. Both: a 1px edge in
  the border colour, the kit's large shadow, the raised ground.
- **The header stays, the body scrolls.** When what it holds is taller than the window, only the body scrolls, so
  the title and the close button are always in view. The body then takes focus so the arrows can scroll it.
- **Close.** The kit's icon button with the cross: 44 by 44px, at the end of the header, named "Close". Escape and
  a press on the scrim close too. Focus goes back to the button that opened it.
- **The scrim** is the kit's overlay token: graphite at 54% in light, near black at 72% in dark. No text sits on it.
- **Sides are logical.** End is the default. Start is the left in English and the right in Arabic; the close
  button is always at the end of the header.
- **Motion.** They come in over 320ms, the drawer 24px from its edge, the modal 8px up, both from clear. Under
  reduced motion neither moves or fades. They close at once.
- **With scripts off** the panel is drawn in the page where the block is, its title and what it holds in the flow,
  with no trigger and no close button, as today.

## Contrast and targets

Light: title and text 18.23:1, the cross 6.22:1, the ring 3.35:1, labels 18.23:1, the brass button's label
5.44:1. Dark: 15.12:1, 6.28:1, 6.92:1, 15.12:1, 7.65:1. Targets: close 44px, fields and buttons 48px.

## Owed to the design system

The drawer, which the kit does not have, is added there before slice 8 is built, so the code takes its sizes,
corners and motion through `theme.json` (AGENTS.md, "UI, UX and front end", step 7). **Added on 2026-12-22**
(DECISIONS #751): the component `Drawer`. It needs no new token in `theme.json`.

## Open questions

None for slice 8.
