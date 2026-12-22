# Spec 124 slice 10: login protection

Approved design-to-engineering handoff for slice 10 of [spec 124](../../specs/124-modes-and-login/spec.md)
(FR-013, FR-015 to FR-017, User Stories 6 to 8).

## Approval evidence

- Drawn in Claude Design: <https://claude.ai/artifact/Nq4wMExit3fYCRr45Vnk7j> ("CoreX spec 124 slice 10: login
  protection", 28 boards on five pages, today's admin tokens).
- Approved by the owner as drawn on 2026-12-22 (DECISIONS #772), with the slice 8, 9 and 11 drawing and the
  product site's.

## Scope

1. The Login Protection tab of Operations & Security, whole.
2. The Overview's login tile and its row under "Analytics & security".
3. The login lines of the Operations summary on the Operations Overview tab.

Not here: Hardening (slice 11), the mode cards (slice 8), any change to what the settings route or the release route
accept or refuse. Where a sentence below differs from one the routes answer today, the route's sentence changes to it, so
the screen shows the route's own words and there is one copy of each.

The page has six blocks, in this order: the status card, the three switches, the limits, Save, Lockouts, Recovery.
All of them sit in one `.corex-login` grid with a gap of `--corex-admin-space-lg`.

## 1. The status card, "How sign-in is protected now"

Eyebrow "SAVED AND IN USE". It reads the stored settings, never what is typed in the form below, and changes only
after a save, a release or a reload.

| Line | State | Chip | Note under it |
|---|---|---|---|
| `wp-login.php` | hidden | done, "Hidden" | when the admin is not hidden: "Your address is still public" |
| | open | inapplicable, "Open to everyone" | none |
| | hidden, recovery constant set | attention, "Open: recovery is on" | none |
| Admin, when signed out | hidden | done, "Hidden" | none |
| | open | inapplicable, "Sends visitors to sign in" | none |
| | hidden, recovery constant set | attention, "Open: recovery is on" | none |
| Failed sign-ins | limited | done, "Limited" | "{n} active lockouts", a link to the Lockouts panel; nothing when there are none |
| | not limited | attention, "Not limited" | "Passwords can be guessed without end" |

Below: "Sign in at:" and the real address as a link, the site's own address while any switch is on, otherwise
`wp-login.php`. With `COREX_LOGIN_UNGUARD` set, one warning: "Recovery is on: `wp-login.php` is open to everyone. Remove
`COREX_LOGIN_UNGUARD` from `wp-config.php` to hide it again." When `wp-login.php` is not one of the hidden addresses:
"Recovery is on: nothing is hidden while it is. Remove `COREX_LOGIN_UNGUARD` from `wp-config.php` when you no longer need it."

Three columns, one on a phone.

## 2. Protection settings

Eyebrow "LOGIN POLICY". Three rows, each a heading, one sentence and the admin's switch, divided by a soft line.

1. "Hide `wp-login.php`: sign in only at your own address". "While it is hidden, `/login`, `/admin` and `/dashboard`
   answer “not found” too."
   - Under it, always shown, "Your login address": the site's address as text, then the field.
     Help: "3 to 81 characters: lowercase letters, numbers and hyphens. It works while any of these switches is on."
   - On while the admin row is off, a warning: "Your address is not private yet. A signed-out visit to `wp-admin` is
     sent to it, so anyone can find it. Hide the admin too to keep it private."
   - Switched on and not saved yet, a warning: "Bookmark your address before you save. After that `wp-login.php`
     answers “not found” for everyone. If you lose the address, Recovery at the end of this page gives two ways back in."
2. "Hide the admin from visitors who are not signed in". "When on, a signed-out visit to `wp-admin` answers “not
   found”. The addresses that forms and plugins use keep working."
3. "Limit failed sign-ins". "Too many wrong passwords lock that username from that network for a while. This is what
   stops guessing; hiding an address only makes it harder to find."

## 3. Sign-in limits

Eyebrow "LIMITS". First a sentence that says what the numbers in the fields do together: "{5} failed attempts within {5
minutes} lock that username from that network for {15 minutes}." It follows the fields as they are typed. While a field
is out of range it reads "Correct the numbers below to see what they do."

Four number fields in a row (one column on a phone), each with its unit in the label and its range as help:
"Failed attempts" 1 to 50; "Counted within, minutes" 1 to 1,440; "Locked for, minutes" 1 to 10,080; "Keep records, days"
1 to 365.

- A stored length that is not whole minutes leaves its field empty and says "Now 30 seconds, set from the command line.
  Leave this empty to keep it." An empty field is not sent.
- Limits off: the panel stays as it is, with a warning line above the sentence: "Failed sign-ins are not limited. These
  numbers are kept, and apply when you turn “Limit failed sign-ins” on."
- A checkbox, "Record successful sign-ins too", with "Failed sign-ins are always recorded."
- "Trusted proxies", a three-line field in the mono face, left to right in both directions. Help: "Leave this empty
  unless your site sits behind a proxy or a CDN. If it does, list only its addresses or ranges, one per line, at most 100,
  for example `203.0.113.0/24`. Anyone listed here can choose the address their attempts are counted by, and so get past
  the limits."

## 4. Save

One button for sections 2 and 3, "Save login protection", at the end edge, full width on a phone.

- Changed and not saved: "You have unsaved changes." at the start edge of the same row.
- Saving: "Saving…", `aria-disabled` and `aria-busy`; the button keeps focus and its place.
- Saved: the admin's toast, "Login protection settings saved." The status card, Lockouts and the form then show what is stored.
- Refused: an alert above the button, "Nothing was saved. Correct the settings named below and save again.", with a link to
  each field named. The field has `aria-invalid`, an error-coloured edge and the route's own sentence beside it. What was
  typed stays.
- A refused field that is edited loses its message and its link; the alert goes with the last of them.
- Somebody else is saving: a warning in the same place, "The login settings are being saved by another request. Nothing
  was saved; try again in a moment."
- Only fields that changed are sent.
- Nothing changed: nothing is sent, and a neutral toast says "Nothing to save. No setting has changed."
- A field changed while a save is on its way keeps what was typed, and "You have unsaved changes." shows for it.
- The saved address cannot be used: a warning under the field names the address in use instead and ends "Type another
  address, or save any change to keep the one in use." The next save that writes stores the address in use.

## 5. Lockouts

Heading, the count ("2 active", "None active"), and "Release all active lockouts" when two or more are active.
"A lockout stops one username from one network, not the whole site. It ends by itself at the time shown. The codes tell
usernames and networks apart without showing what was typed or the address it came from."

A table: Username (the account in bold, or "Unknown username" and its code), Network (a code), Until (the site's own date
and time), State ("Locked out" blocked, "Released" done, "Ended" inapplicable), Action ("Release", its accessible name
ending in the username or code). Rows that ended are muted. At most 20, active ones first; when there are more, "The 20
most recent lockouts are shown." On a phone each row is a block with its labels, and the button is full width.

- None on record: "Nobody is locked out", "No lockout is on record." With the limits off: "Failed sign-ins are not limited,
  so nobody will be locked out. Turn on “Limit failed sign-ins” above to change that."
- Releasing one happens at once, with no question: "Releasing…", then the row reads "Released" and a toast says "The
  lockout was released. That username can sign in again from that network now."
- It had already ended: the row reads "Ended", and a warning toast says "This lockout has already ended. Nothing was changed."
- It failed: an alert in the panel with the site's own sentence (an expired nonce, no permission). With no answer at all,
  "The site did not answer, so it is not known whether the lockout was released. Reload the page to see." It never says the
  person is still locked out, which the screen cannot know.
- Limits off (the saved setting) and a lockout that has not ended: its State is "Not applied", inapplicable, and it keeps
  its Release. The count reads "None applied", "Release all active lockouts" is not shown, and a sentence above the table
  says "Failed sign-ins are not limited, so these lockouts are not applied. Those that have not ended apply again if you
  turn the limit on." The Operations summary's "Active lockouts" is 0.
- Releasing all asks first, in the admin's dialog: "Release all {5} active lockouts?", "Every username in the list can sign
  in again straight away, from the network it was locked out of. If someone is guessing passwords right now, they can try
  again too, until the limit stops them.", Cancel and "Release all". Afterwards a toast, "{5} lockouts were released."
- The board "Without the right to manage security" is not built: the screen has no read-only view (DECISIONS #422), so
  nobody who cannot release a lockout can open the tab.

## 6. Recovery

"Lost the login address, or locked out? There are two ways back in. Your users and passwords are untouched by either."

- "Without a command line", four steps: open `wp-config.php` with the host's file manager; add
  `define( 'COREX_LOGIN_UNGUARD', true );` (the admin's copy field) above the line that says "That's all, stop editing!";
  sign in at `/wp-login.php`; remove the line again. Then: "While the line is there, `wp-login.php` is open to everyone and
  the site's own login address keeps working. It does not end a lockout: a lockout ends at its time, or when someone
  releases it above."
- "With a command line": `wp corex security reset-login` in a copy field. "It turns login protection off, puts the default
  login address back and ends every lockout."

## 7. The Overview and the Operations summary

One set of words, from one place in the code, for the tile, the Overview row and the summary. "On" is only for a site that
limits failed sign-ins: hiding an address does not stop guessing.

| Stored | Word | Tone | Detail |
|---|---|---|---|
| limits on, both hidden | On | success | Failed sign-ins limited, login address private |
| limits on, login hidden | On | success | Failed sign-ins limited, login address moved but public |
| limits on, admin hidden | On | success | Failed sign-ins limited, admin hidden |
| limits only | On | success | Failed sign-ins limited, login address not hidden |
| limits off, both hidden | Partly on | warning | Failed sign-ins not limited, login address private |
| limits off, login hidden | Partly on | warning | Failed sign-ins not limited, login address moved but public |
| limits off, admin hidden | Partly on | warning | Failed sign-ins not limited, admin hidden |
| all off | Off | warning | Failed sign-ins not limited, login address not hidden |
| recovery constant set | Recovery on | warning | the limits' words, then "wp-login.php open to everyone" |
| settings unreadable | Could not check | warning | none |

The Operations summary has "Login protection" with that word and detail, "Default login endpoints" ("Hidden", "Open", or
"wp-login.php hidden, wp-admin reachable" with "A signed-out visit to wp-admin is sent to the login address, so the address is
not private. Hide the admin as well to keep it private."), and "Active lockouts".

Each detail is a whole translatable sentence, not halves joined in code.

## Arabic

Every string above is drawn in Arabic on the boards and goes through the translation files. The owner's native review
applies. Codes, addresses and the slug field stay left to right inside right-to-left text; eyebrows and table heads have no
letter spacing in Arabic.

## Accessibility

- The switches are the admin's (`role="switch"`), named by their row's heading. Each target is at least
  `--corex-admin-touch-target` high.
- The refusal alert and the release failure are `role="alert"`; toasts are `role="status"`. Focus stays on the button pressed.
  When a released row loses its button, focus moves to the row's State cell or the panel's heading, never to the page.
- The dialog holds focus, closes on Escape and returns focus to its button.
- Contrast at least 4.5:1 in light and dark for the new text. State is said in words, never by colour alone.
- With scripts off the tab says that it needs them, as today.

## Measurement

At 1280px and 375px, light and dark, LTR and RTL, against the boards, then one recorded round for the owner
(`ui-review-loop`).
