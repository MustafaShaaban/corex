# Spec 124 slice 11: hardening by mode

Approved design-to-engineering handoff for slice 11 of [spec 124](../../specs/124-modes-and-login/spec.md)
(FR-018; User Story 9). Built after slice 8.

## Approval evidence

- Drawn in Claude Design: <https://claude.ai/artifact/11G67bNy8iJFvRaeyGhi98>, page 6.
- Approved by the owner as drawn on 2026-12-22 (DECISIONS #772).

## Scope

The Hardening tab, the "Hardening warnings" line of the Operations summary, the counts on the Overview and Insights, and
the notices the readiness checks raise. Not here: what the launch gate evaluates or blocks on, and the facts behind the checks.

## 1. In Development and Staging: two groups

**Hardening checks**, with "{3} of {4} ready" and the progress bar. "These matter in every mode, {Staging} included."
File editing disabled, No default “admin” account, Authentication salts configured, Trusted proxies name only your proxies.

**Before going live**, with no count. "These matter only on a live site, so they are not counted as warnings while the site is
in {Staging}. Going live checks them again."

| Check | State | Note |
|---|---|---|
| HTTPS | "Blocks going live" when missing, else "Ready" | "This site is not served over HTTPS yet. The live site needs a certificate." |
| Debug output hidden | "Blocks going live" when shown, else "Ready" | "Errors are shown on the page. Set `WP_DEBUG_DISPLAY` to false before going live." |
| Search indexing allowed | "Ready" while the mode keeps them out and Settings > Reading allows them | "{Staging} keeps search engines out for now. Settings › Reading will allow them once the site is live." |

The boards draw "Pending" for shown debug output and for file editing. The launch gate blocks on both, so the word is the
gate's own, "Blocks going live" (DECISIONS #777). A check that could not be read keeps "Could not check".

When Settings > Reading discourages search engines, that check is not ready in any mode and says so.

## 2. In every other mode: one group

"Hardening checks" with all seven, "{6} of {7} ready" and the bar, in the boards' words for a live site. A constant or a file
name in a note (`WP_DEBUG_DISPLAY`, `wp-config.php`) is code, left to right in both directions.

## 3. The Operations summary

"Hardening warnings" counts only the first group in Development and Staging, with the note "{2} more to settle before going
live, not counted now". "Production readiness", the Environment tab's launch checklist, the Dashboard widget and the wizard keep counting
everything, because they are the launch gate's own answer. The note is not shown when nothing is left to settle.

## 4. The other counts, in Development and Staging

These have no board. They follow the rule of section 1 in each screen's own parts.

- **Overview, "Launch readiness":** the three checks move to a group "Before going live" after "Security and hosting", with
  no count, and leave the card's own count and bar.
- **Insights, "SEO & indexing readiness":** "Search engine visibility" reads "Kept out by {Staging} for now", and
  "Discouraged (Settings › Reading)" when that setting is on. Neither is a warning, on the row or on the card.
- **Insights, "AI and agent readiness":** "HTTPS enabled" without HTTPS reads "Not yet, needed before going live". It is
  not in the score and is no recommendation.
- **Notifications:** the three checks raise no notice. One raised earlier is resolved with "This matters only once the site
  is live." Leaving these modes raises it again if the check is still not met.

No check calls the site "production" outside Production.

## Arabic, accessibility, measurement

- Every string is drawn in Arabic on the boards. The owner's native review applies.
- A state is a word beside its icon, never a colour alone. The bar has its value in words.
- At 1280px and 375px, light and dark, LTR and RTL, against the boards, then one recorded round for the owner.
