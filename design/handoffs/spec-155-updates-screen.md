# Spec 155: the Updates screen, with one button

Approved design-to-engineering handoff for slice 4 of [spec 155](../../specs/155-one-click-update/spec.md) (FR-013, FR-014),
and for what slices 2, 3 and 5 show. It adds to the Updates screen of the [admin redesign](admin-redesign.md) and replaces
its "Later" line, "Notices of newer releases". Built after spec 133 has built that screen.

## Approval evidence

- Drawn in Claude Design: <https://claude.ai/artifact/N2ZqVfFBvAHMy7nkfhfmdg>, 16 boards on 4 pages.
- Approved by the owner as drawn on 2026-12-23 ("Approve it", DECISIONS #778).

Not here: installing, going back and an unfinished installation. They stay as the admin redesign drew them. The boards
shorten the confirmation's words; the approved ones apply in full.

## 1. A release is out

The first card of the screen, before "Running now".

- "CoreX {0.50.0} is out", with the chip "New".
- Released, Replaces, Download (its size), Needs ("PHP {8.3} and WordPress {7.0}. This site has both.").
- "What changed": up to a few lines from the release's description, then the link "Read the full notes".
- "Pressing Update fetches the release and checks it. Then the site says what installing does, gives you the way back, and
  asks you to confirm. Nothing on the site changes before that."
- One primary button, "Update to CoreX {0.50.0}", full width on a phone.

## 2. Up to date

"CoreX is up to date", with the chip "Newest release", "CoreX {0.49.0} is the newest release. Nothing to do here." and
"Read what changed in CoreX {0.49.0}".

## 3. Looking for new releases

A card of its own beside them, in every state.

- The switch "Look for new releases", with "Twice a day, in the background."
- "Last asked today at {08:40}.", then who is asked and that the request says nothing about this site, and "Ask now". While it
  asks: "Asking {host} whether a release is out.", with the button off.
- Off: "While this is off the site asks nobody, and a new release is not shown here."
- On a client's site: "Download key: saved", "Replace it…" and "Only a download sends it. It is never shown again."

## 4. The other states of the first card

| State | It says | It offers |
|---|---|---|
| Downloading | "Keep this page open. If it is closed, open Updates again and it goes on from where it stopped.", a bar, "{25} MB of {41} MB." | Stop |
| The download stopped | "The connection was lost at {25} MB of {41} MB", "Nothing on the site has changed." | Go on with it, Give it up |
| Arrived and checked | "CoreX {0.50.0} is ready to install", with the chip "Signed, and complete", then spec 107's statement | Install, Do not install |
| Refused, the signature | "This release is not signed by its maker", "Someone may have changed it. Nothing was downloaded, and the site is as it was." | Ask again |
| Refused, the download | "What arrived is not what was signed", "The file was removed without being opened, and the site is as it was." | Download it again |
| No answer | "{host} did not answer", and when it last did | Ask now |
| No answer, a release known | The release stays as in section 1. The looking card says when it last answered | Ask now |
| The host is too old | What the release needs and what the host runs | The notes |
| Not enough room | What it needs and what is free | Look again |
| Only tells, files locked | `DISALLOW_FILE_MODS` is on, and whoever manages the host installs it | The notes |
| Only tells, its project installs | "Releases reach this site from its own project" | The notes |
| The key was not accepted | "It may have been replaced.", with a field for the new key | Save and try again |
| Releases were skipped | It goes straight to the newest, with each release's notes | Update |
| A network | "This updates all {6} sites of the network at once.", in the network's admin only | Update |

An older release put back in the channel shows nothing: the screen says what section 2 says. A state that cannot install
has no Update button, not a switched-off one.

## 5. Where else it is seen

Only by people who may install releases.

- The CoreX menu: "1 new" beside Updates. "1 ready" stays for a package that waits to be installed.
- Overview, "Needs you": "CoreX {0.50.0} is out", "Read what changed, then update with one button.", "Open Updates".
- WordPress's own Updates page: one sentence and a link to this screen, in WordPress's own look, with no button.
- "What happened here" gains three lines: installed and where it was downloaded from, refused and why, looking turned off.

On a site that only tells, the Overview's line does not promise a button: "Read what changed."

## Arabic, accessibility, measurement

- Every string is drawn in Arabic on the boards, as a draft. The owner's native review applies.
- A state is a word beside its icon. Progress is a `progressbar` with its value in words, and a refusal is an `alert`.
- The boards were measured at 1280, 1440 and 1920, and at 375 for the two full screens: lowest text contrast 5.16:1, no
  overflow, no button under 32px high, and 44px on a phone. Built, it is measured the same way against the boards, light
  and dark, in both directions, then recorded once for the owner.
