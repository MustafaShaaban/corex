# Spec 124 slice 8: mode cards, going live, history, the wizard and the command line

Approved design-to-engineering handoff for slice 8 of [spec 124](../../specs/124-modes-and-login/spec.md)
(FR-001, FR-005, FR-006, FR-011, FR-012; User Stories 1, 2, 3 and 5).

## Approval evidence

- Drawn in Claude Design: <https://claude.ai/artifact/11G67bNy8iJFvRaeyGhi98> ("CoreX spec 124 slices 8, 9 and 11: modes,
  messages, hardening", 50 boards on six pages, today's admin tokens). This slice is pages 1 to 3.
- Approved by the owner as drawn on 2026-12-22 (DECISIONS #772).

## Scope

1. The mode panel on Environment & Maintenance: six cards, what a change would do, the confirmation, Apply.
2. "Mode and preview link history".
3. The Setup Wizard's launch step.
4. `wp corex mode set`.
5. The stale Staging sentences held for this slice in `OperationsMode.php` and `ModeDisclosure.php`.

Not here: messages for visitors and the maintenance page (slice 9), Hardening and the counts (slice 11), what the gate
refuses (slice 1), who may change the mode (FR-004c, built).

The order on the tab is: the mode panel, Messages for visitors (slice 9), the launch checklist, the history.

## 1. The mode panel

Eyebrow "OPERATIONS MODE", the current mode's name as the heading, the pill "Current mode".

### The cards

"Change mode", one radio group, in this order. Each card is a real radio input with its name, its tone in words and one
sentence; the mode in force has the pill "Current mode". Three columns on a wide panel, two on a narrower one, one on a phone.

| Mode | Tone | Sentence |
|---|---|---|
| Development | Being built | For building the site. The public can still open it; search engines are kept out. |
| Staging | For review | For reviewing changes before they go live. The public can still open it; search engines are kept out. |
| Production | Live | The real site, open to everyone. Every change reaches your visitors. |
| Coming soon | Not open yet | Visitors see the coming-soon page. People who can edit posts see the real site. |
| Forms paused | Open, forms closed | The site stays open, but every form refuses visitors until you switch back. |
| Maintenance | Closed to visitors | Visitors see the maintenance page. Administrators keep using the site. |

A card that cannot be chosen is disabled and says why inside it:

- a lock decides: "Not available: `APP_ENV` sets this site to Staging." with the lock's own name;
- the person may not (the current card too, unless its mode is the declared one): "Needs the ability “Run dangerous actions”." on Production, Forms paused and Maintenance.

### What the mode does

With the current mode selected, a table "What this mode does" with four rows, then Apply disabled with "This is the mode the
site is in. Choose another to see what it would change." With another selected, the table is "Switching to {mode}: what would
change", with the columns "Now: {mode}" and "After: {mode}". A row that stays the same reads "No change"; one that changes is
marked in weight as well as colour.

| Row | Development, Staging | Production | Coming soon | Forms paused | Maintenance |
|---|---|---|---|---|---|
| Email | Kept in Email Studio, nothing is sent | Sent | Sent | Sent | Sent |
| Form submissions | Accepted | Accepted | Accepted | Closed to visitors | Closed to visitors |
| Search engines | Kept out | Allowed | Only the coming-soon page | Allowed | Told to come back later |
| Analytics | CoreX collects none in every mode | | | | |

- The Email row is the mail gate's own answer. When a lock decides, "Locked by `APP_ENV`" under it. A staging site with a mail
  provider and live delivery reads "Sent", with "A mail provider and live delivery are set."
- The Search engines row follows Settings > Reading in Production and Forms paused, and the site's environment where a lock
  decides it (FR-002, amended).
- A row whose answer cannot be read has the chip "Could not check".
- No mode chosen: under the heading, "Inherited from WordPress's environment type. Applying a mode here replaces it."
- A lock decides and no mode is chosen: "This site is set to {mode} by `APP_ENV`." instead. The mode counts as in force.

Under the table, the sentences for the mode being considered:

- Staging: "External services still receive real requests unless you have pointed them elsewhere."
- Production: "The change is recorded in the history with your name."
- Coming soon: "Every other address sends visitors to the coming-soon page." "Published content can still be read through the
  REST API. Keep anything private in draft."
- Forms paused: "Forms, newsletter sign-ups, booking requests, job applications and registration are refused. Nothing is
  stored or emailed." "Sign-in, password reset and WordPress comments keep working. A signed-in administrator can still submit."
- Maintenance: the first Forms paused sentence, then "The admin, sign-in and password reset stay open."

### The confirmation and Apply

- The mode in force: nothing to confirm, whichever it is. Declared or locked, Apply waits. Only inherited, Apply is usable,
  with "Applying keeps this mode even if WordPress's environment type changes." beside it; it changes nothing for visitors.
- Development and Staging: nothing to confirm.
- Coming soon: "I understand visitors will see the coming-soon page instead of the site."
- Forms paused: "I understand every form will refuse visitors."
- Maintenance: "I understand visitors will see the maintenance page instead of the site."
- Production, nothing blocks: "Nothing blocks going live. To go live, type `PRODUCTION`".
- Production, something blocks: a box, "{2} checks still block going live", each blocker by name and linked to its fix, "Fix
  them first, or go live anyway. Going live anyway is recorded in the history and the activity log with your name and what was
  skipped.", then "To go live anyway, type `GO LIVE ANYWAY`".

"Apply mode" stays `aria-disabled` with its reason beside it: "Tick the box to continue.", "Type `PRODUCTION` to continue."
or the other phrase. The phrases are never translated and are typed left to right.

| State | What is shown |
|---|---|
| Applying | "Applying…", `aria-disabled`, `aria-busy` |
| Applied | the page reloads on the tab with the toast "The site is now in {mode}. Page caches were cleared." |
| Wrong phrase | an alert: "The site did not go live, and the mode has not changed. `PRODUCTION` is enough only when nothing blocks.", with the blockers and the phrase below it |
| A check began to block | "The site did not go live, and the mode has not changed. A check started to block it since you opened this page: {check}." |
| Failed | "The mode was not changed: the site is still in {mode}. Try again." |

A refused or failed change returns to the page at its message (a fragment), and with scripts the message takes the focus.

With scripts off the form is the same form: every card is choosable, the confirmations show for all modes that need one, and
the server refuses a missing one and returns the form with its field.

## 2. Mode and preview link history

One row each: what happened in bold, then who and when. "{from} → {to}" (the arrow turns in right to left), "Went live",
"Went live with {2} blockers overridden" with "Overridden: {names}" under it, "Preview link created". From the command line
without a user, "System, from the command line". An inherited mode applied as it is: "{mode} chosen here (inherited until
then)", never "Went live". Empty: "No mode change is recorded yet."

## 3. The Setup Wizard's launch step

Heading "Launch"; "{12} of {12} ready" and "Nothing blocks going live", or the blockers in the same box as above. The phrase
that applies, then "Go live", disabled until it is typed. Afterwards "The site is live." or "The site is live. {2} blockers
were overridden."

## 4. The command line

| Command | Answer |
|---|---|
| `mode set production` | Error: "Going live needs the typed confirmation. Nothing was changed. Run it again with `--phrase=PRODUCTION`." |
| with `--phrase=PRODUCTION`, blocked | Error: "{2} checks still block going live: {names}. Nothing was changed. Fix them, or run it again with `--phrase="GO LIVE ANYWAY"`." |
| with `--phrase="GO LIVE ANYWAY"` | Success: "The site is live. {2} blockers were overridden: {names}." |
| `mode set forms-paused` | Error: "Forms paused makes every form refuse visitors. Nothing was changed. Run it again with `--acknowledge` if that is what you intend." |
| with `--acknowledge` | Success: "The site is now in Forms paused." |

The same history row and activity event are written as from the screen.

## Arabic, accessibility, measurement

- Every string is drawn in Arabic on the boards. The owner's native review applies.
- The cards are one group for the arrow keys; focus is visible on the card, not only on its radio.
- What a selection changes is announced: the table and the confirmation sit in a polite live region that says the mode's name.
- The "Current mode" pill is an outline. Buttons and fields are drawn by the shared shell, not by this slice.
- Every target is at least `--corex-admin-touch-target` high; contrast at least 4.5:1 in light and dark.
- At 1280px and 375px, light and dark, LTR and RTL, against the boards, then one recorded round for the owner.
