# Spec 124 slice 9: messages for visitors and the maintenance page

Approved design-to-engineering handoff for slice 9 of [spec 124](../../specs/124-modes-and-login/spec.md)
(FR-007 to FR-010; User Story 4).

## Approval evidence

- Drawn in Claude Design: <https://claude.ai/artifact/11G67bNy8iJFvRaeyGhi98>, pages 1, 4 and 5.
- Approved by the owner as drawn on 2026-12-22 (DECISIONS #772).

## Scope

1. The "Messages for visitors" card on Environment & Maintenance, under the mode panel.
2. The maintenance page a visitor gets, and its preview.
3. The paused message the flow panel (slice 7) already knows how to show.

Not here: the mode panel (slice 8), the flow panel's own drawing (`spec-124-slice-7-flow-notices.md`), spec 110's branded
maintenance renderer.

## 1. The card

Eyebrow "MESSAGES FOR VISITORS", heading "What visitors read while something is closed", then "Write them ahead of time.
Saving a message does not change the mode." Two parts, one Save.

**Maintenance page**, with the button "Preview the maintenance page" (opens a new tab).
"Empty shows CoreX's own words: “The site is undergoing brief maintenance. Please check back shortly.”"

**Forms paused notice.** "Shown in place of every form. Empty shows CoreX's own words: “Forms are paused for a short while.
Please try again later.”"

Each part has:

- one message field per site language, side by side ("Message in English", "Message in Arabic"), each in its own direction;
  one language, one field, "Message". Under each, "{n} of 300 characters";
- "Back by, date" and "Time", with "Clear" when either is set. "Site time zone: Cairo. Leave both empty to show no time.";
- the chip "Shown to visitors now" when the site is in that mode.

| State | What is shown |
|---|---|
| Changed, not saved | "You have unsaved changes. The preview shows what is saved." beside Save |
| Saved | the toast "Messages saved." |
| Refused | an alert above Save, "Nothing was saved. Correct these and save again.", linking each field by part and name; the field has `aria-invalid` and its reason |
| Too long | "Shorten this message to 300 characters. It is {318}." |
| Time in the past | "This time is in the past. Choose a later one, or clear it." |
| The saved time has passed | a box in that part: "This time has passed. Visitors now read that the work is taking longer than planned." A time already saved may stay when something else is saved |
| The site has its own page | instead of the Maintenance fields: "This site has its own page, `wp-content/maintenance.php`, and visitors get that page in Maintenance. The message and time here would not be shown, so they are not offered." |

The button is "Save messages". Only a date, or only a time, is refused beside the field that is missing.

## 2. The maintenance page

One centred column on the page's own surface, no site header or menu:

1. the site's name;
2. "We'll be back soon" as the page's heading;
3. the message, or CoreX's own words;
4. with a time, "Back by {date} at {time}" in the site's formats; once it has passed, "This is taking longer than planned.";
5. the Brand contact email as a link, when one is set.

With two site languages, both are shown one under the other, each with its own `lang` and `dir`, the site's main language
first; the second title is an `h2`.

Answer 503. `Retry-After` is the seconds until the time (at least 60), 600 once it has passed, 3600 with no time.

The page reads in light and dark, needs no script and no theme, and carries `noindex` only where the site's environment
does (FR-002, amended).

## 3. Preview

The same page as a visitor gets it, from what is saved, without changing the mode, for people who may manage Operations &
Security only. Anyone else gets what the address answers without the preview.

## Arabic, accessibility, measurement

- Every string is drawn in Arabic on the boards. The owner's native review applies.
- The counter is read when the field is left, not on each key. Dates and times use the browser's own fields.
- Contrast at least 4.5:1 in light and dark on the maintenance page too.
- At 1280px and 375px, light and dark, LTR and RTL, against the boards, then one recorded round for the owner.
