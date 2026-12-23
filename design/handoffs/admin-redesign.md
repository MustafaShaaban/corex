# Admin Redesign Handoff (spec 133)

**Status:** Approved

**Approved:** 2026-12-22, by the owner, in three rounds: round one (the map, the kit, Overview, Inbox, Settings: Email and
forms), then rounds two and three (every other screen). DECISIONS #795.

**Design source:** a Design on the CoreX design system in Claude Design, private to the owner:
https://claude.ai/artifact/Tji7CquZUbLbPzGtr9HEtz (295 boards on 19 pages, version `1797954180-9804`). The repository keeps
no design-tool export. The boards as plain HTML are in the owner's private planning workspace, under
`design-source/admin-redesign-2026-12-22/boards/`; a builder reads a board there and measures against it.

**Engineering target:** `specs/133-admin-redesign/spec.md`. This hand-off replaces the look in `admin-experience.md`; that
file stays as the record of what was built before.

## Approved scope

All sixteen CoreX screens, the frame around them and the parts they are made of. Each screen is drawn at 1280px and 375px,
dark and light, English and Arabic. Its other tabs and its loading, empty, failed, refused, read-only and switched-off
states are drawn once, in dark English at 1280px, and follow the same rules in the rest.

**Not in scope:** emails and anything a site's visitor sees keep today's look, the Maintenance page and the plain Coming
soon page included, although both read the admin's colours today. So does the bar over the site that says a preview is
private: a client with a preview link sees it. The sign-in page and the access-denied page are not drawn:
they take the new colours and nothing else about them changes.

## The map

Every address stays as it is. The names and the groups change.

| Group | Name | Arabic | Address (`?page=`) | Name before |
|---|---|---|---|---|
| (none) | Overview | نظرة عامة | `corex-settings` | Overview |
| Work | Inbox | الوارد | `corex-submissions` | Submissions |
| Work | Forms & Flows | النماذج والمسارات | `corex-forms` | Forms & Flows |
| Work | Email | البريد | `corex-email-studio` | Email Studio |
| Work | Data | البيانات | `corex-data-models` | Data |
| Work | Blog | المدونة | `corex-blog-pro` | Blog Pro |
| Work | Assistant | المساعد | `corex-assistant` | Assistant |
| Insights | Performance | الأداء | `corex-insights` | Insights |
| Insights | Notifications | الإشعارات | `corex-notifications` | Notifications |
| Site | Security & mode | الأمان والوضع | `corex-operations-security` | Operations & Security |
| Site | Updates | التحديثات | `corex-releases` | Releases |
| Site | Setup | الإعداد الأولي | `corex-setup` | Setup Wizard |
| Account | Add-ons | الإضافات | `corex-addons` | Add-ons |
| Account | Access | الصلاحيات | `corex-access` | Access & Abilities |
| Account | Settings | الإعدادات | `corex-settings-config` | Settings |
| Account | Guides | الأدلة | `corex-guides` | Guides |

Arabic group names: Work العمل, Insights المؤشرات, Site الموقع, Account الحساب.

## Colours

The kit's names, today's admin property that takes the value, and the values.

| Role | Property | Dark | Light |
|---|---|---|---|
| Page, and the ground of a field inside a card | `--corex-admin-canvas`, `--corex-admin-shell`, `--corex-admin-surface` | `#14161A` | `#F5F5F3` |
| Card | `--corex-admin-surface-raised` | `#1B1E24` | `#FFFFFF` |
| Inset | `--corex-admin-surface-alt` | `#23272F` | `#F0F0ED` |
| Line | `--corex-admin-border`, `--corex-admin-border-soft` | `#2A2F38` | `#DCDDD9` |
| Strong line | `--corex-admin-border-strong` | `#3A404B` | `#C4C6C1` |
| Field edge | new: `--corex-admin-field-edge` | `#737B89` | `#7F858F` |
| Text | `--corex-admin-text` | `#F3F4F6` | `#17181C` |
| Quiet text | `--corex-admin-text-muted` | `#A7ADB8` | `#565C66` |
| Label | `--corex-admin-text-subtle` | `#979EAB` | `#62686F` |
| Brass, main action | `--corex-admin-action` | `#D4AF6A` | `#D4AF6A` |
| Brass under the pointer | `--corex-admin-action-hover` | `#E6CF9F` | `#C49C52` |
| Text on brass | `--corex-admin-action-ink` | `#15130E` | `#15130E` |
| Link | `--corex-admin-link` | `#E6C88F` | `#7A5A1E` |
| Chart, current tab's line | new: `--corex-admin-chart` | `#D4AF6A` | `#A17A33` |
| Track, placeholder | new: `--corex-admin-track`; `--corex-admin-skeleton` | `#343A45` | `#E2E3DF` |
| Good | `--corex-admin-success` | `#6CC495` | `#1F7A4A` |
| Attention | `--corex-admin-warning` | `#E0A33A` | `#8A5B13` |
| Problem | `--corex-admin-error` | `#F0857D` | `#B23530` |
| Information | `--corex-admin-info` | `#8AB0EE` | `#1F5F9B` |
| Focus | `--corex-admin-focus` | `#F0C97D` | `#7A5A1E` |
| Rail | new: `--corex-admin-rail` | `#0E0F12` | `#17181C` |
| Rail, edge line | new: `--corex-admin-rail-line` | `#23272F` | `#17181C` |
| Rail, text | new: `--corex-admin-rail-text` | `#B1B7C1` | `#B9BEC7` |
| Rail, group label | new: `--corex-admin-rail-label` | `#8C93A0` | `#8C93A0` |
| Rail, current screen's ground | new: `--corex-admin-rail-on` | `#23272F` | `#2A2D35` |
| Rail, current screen's text, the mark and the name | new: `--corex-admin-rail-strong` | `#F3F4F6` | `#FFFFFF` |
| Rail, current Settings page and a word such as "1 ready" | new: `--corex-admin-rail-link` | `#E6C88F` | `#E6C88F` |
| Rail, focus | new: `--corex-admin-rail-focus` | `#F0C97D` | `#F0C97D` |
| Rail, line beside the Settings pages | new: `--corex-admin-rail-sub-line` | `#3A404B` | `#3A404B` |

The phone's top bar is on the rail's ground and uses the rail's rows. The properties the boards do not show:

| Property | Dark | Light |
|---|---|---|
| `--corex-admin-link-hover` | `#F3DDB0` | `#5C4213` |
| `--corex-admin-action-subtle` | the brass at 14% | the brass at 12% |
| `--corex-admin-success-soft`, `-warning-soft`, `-error-soft`, `-info-soft` | the state's colour at 13% | the state's colour at 12% |
| `--corex-admin-skeleton-shine` | `#4A5160` | `#F5F5F3` |
| `--corex-admin-login-card` | `#1B1E24` | `#FFFFFF` |
| `--corex-admin-login-field` | `#14161A` | `#F5F5F3` |
| `--corex-admin-overlay`, `--corex-admin-login-backdrop`, the three shadows | keep | keep |

`--corex-admin-letter-wide` is 0.06em, `--corex-admin-content-max` is 82.5rem (1320px), and Arabic headings have a line
height of 1.4. Shadows are for what floats: a dialog, a menu, a side panel.

The lowest contrast of text on its ground is 4.93:1: the label `#62686F` on the inset ground `#F0F0ED`, in light. The rail
is dark in both themes. In light, a rail label (`#8C93A0`) on the current item's ground (`#2A2D35`) would be 4.46:1, so no
label goes there.

**Brass is a ground, not an ink.** On white it is 2.07:1. Text that is brass today becomes the link colour, the line of the
current tab and of a selected item becomes the chart colour, and a focused field has the 3px ring. The edge of a chosen
choice card is such a line too: where a board draws it in brass, the board is not followed.

## Type

Space Grotesk for headings, buttons, tabs and the rail; the system's own face for text; JetBrains Mono for small labels
(12px, 0.06em, capitals). Arabic is IBM Plex Sans Arabic throughout, text at a line height of 1.8, with no letter spacing
and no capitals. All four are already in the plugin.

Body 14px/1.5. Card title 16px/1.2. Small text 12px, never smaller. Tile value 20px (18px on a phone).

## Frame

- **Rail:** 232px wide, 16px 12px 24px of padding, 36px items (44px on a phone), 10px between icon and name. The current
  screen has the rail's ground colour and a brass icon. A count is a brass pill; a word ("1 ready") is a brass outline.
  Settings lists its six pages under it while one of them is open.
- **Top bar:** 60px, on the card ground: search, then the mode badge when the site is not in Production, the appearance
  control and the bell. On a phone, 56px, on the rail's ground: menu, name, search, bell. There the mode badge sits above
  the page's heading, and the appearance control is at the foot of the opened menu.
- **Content:** at most 1320px wide, centred, with 24px at the sides (16px on a phone). The top bar and the save bar keep the
  same edges.
- **WordPress's menu** shows CoreX as one item while a CoreX screen is open.
- **An action an add-on or a client puts in the header** stands at the end of the heading's row, before the screen's own
  buttons.

## Parts

| Part | Measure |
|---|---|
| Button | 40px (44px on a phone), 16px at the sides, 6px corners. One brass button in a view |
| Icon button | 44 by 44 |
| Field | 40px (44px on a phone), 12px at the sides, 1px field edge, 6px corners, on the page's ground. A locked field is on the inset ground. Label above, note under it |
| Switch | 44px high, with the word On or Off beside it. Off: the page's ground with the field edge. On: brass. Arabic: مفعّل, معطّل |
| Checkbox | 18px in a 24px target |
| Chip | 24px, an outline in the state's colour, an icon and a word |
| Card | 20px of padding (16px on a phone), 10px corners, 16px between its parts, one line, no shadow |
| Notice | card ground, a 4px bar at the start in the state's colour, 12px 16px |
| Tabs | 44px, a 2px line under the current one. Four or more on a phone become one select |
| Table | on a phone each row is a card with the same facts in the same order |
| Focus | 3px, 2px away |

Three measures have a name in the design system: a card's padding is `--corex-admin-space-card` (1.25rem), the rail's width
`--corex-admin-rail-size` (14.5rem) and the top bar's height `--corex-admin-bar-size` (3.75rem). The first is in the token
file since slice 1; the other two come with the frame, in slice 2.

A state is always an icon and a word. A removing action says what it removes ("Delete 2 records").

## What each screen is

- **Overview:** the headline says the mode and how many things need someone; four tiles (site health, mode, login
  protection, add-ons); submissions with a 7, 30 or 90 day choice; "Needs you", unfinished setup included; by form; email
  delivery; refused sign-ins; the launch checklist; recent activity; performance; your data.
- **Inbox:** the list, and one submission beside it (its own page on a phone). One line says how long submissions are kept.
  The board's words ("then anonymized") are wrong, because nothing runs by itself: the line reads "Kept for 12 months.
  Applied by hand."
- **Forms & Flows:** the list, then one flow in five tabs instead of ten stages: Questions, After sending, Protection and
  dates, Try it, Versions.
- **Email:** Overview, Templates, Layouts, Partials, Variables, Routing, Delivery log. A template has its own tabs: Edit,
  Preview, Plain text, Test send, Routing, Delivery log.
- **Data:** Records, Models, Import, Export, Migrations. A record opens in a side panel. An import has four steps.
- **Blog:** the list of posts, then one post.
- **Assistant:** four tabs, The chat, Services, Times to call back, Limits, each with its own save.
- **Performance:** numbers, no letter grades.
- **Notifications:** Action needed, Updates, History, Preferences. A number on a tab counts the unread. Lesser actions are
  under More.
- **Security & mode:** the same six tabs. Each protection reads On, Partly on or Off.
- **Updates:** a release that waits says "1 ready" in the rail. Installing shows its steps.
- **Setup:** nine steps in a list at the side.
- **Add-ons:** Recommended, Optional, Site kits, with a switch on each card.
- **Access:** Requests and grants, Roles, Screens and abilities, History. Four abilities have plainer names: Manage email
  (was Manage Email Studio), Manage the blog (Manage Blog Pro), Manage security and mode (Manage operations and security),
  Install updates (Install releases).
- **Settings:** Brand & appearance, Email & forms, Media, Performance checks, Data retention, Advanced. Each has one save
  bar. General and appearance becomes Brand & appearance; Email, Captcha and Guides become parts of Email & forms; Insights
  becomes Performance checks; Data retention is new. A part whose add-on is off or absent says so in its place and links to
  Add-ons.
- **Guides:** a list by group beside the open guide.

## Drawn, and marked Later

These parts carry a "Later" tag on the boards. They are approved as drawings and are **not** built by spec 133: a screen
leaves them out, tag and all, until their own story is built.

- **Forms:** submission counts in the list, conditions on a question, duplicate, archive.
- **Email:** search and "used by" in the lists and the log, sample messages, editing a saved route, starting from a copy,
  earlier versions, duplicate, turn off, archive, the visual editor.
- **Data:** the number of records of a model, any-field filters, a record's history, finding rows already there, undoing an
  import.
- **Blog:** the board of every post, moderating every comment in one place, counting views.
- **Performance:** a verdict for each measure, the last ten checks, conversion, Cloudflare's numbers, waiting jobs, missing
  descriptions, broken links, the view with scripts off.
- **Security & mode:** the Sign-in activity list, the names of who did what, XML-RPC, public user list, security headers,
  how serious each finding is, a captcha at sign-in, the Private and Read-only modes.
- **Updates:** notices of newer releases.
- **Setup:** coming back to a step, skipping, filling details in the wizard, leaving a page out, previewing a kit, undoing
  an apply.
- **Add-ons:** search, version numbers, the "Manage" link, switching without a reload, the "Setup required" state.
- **Access:** one person's access, creating, copying and deleting a role.
- **Settings:** editing the other retention periods, the last and next clean-up, more facts and Copy all in Advanced,
  running the checks, resetting CoreX's settings.
- **Menu:** Plan & licence, which waits for the paid version.

A part of this list may already be built when a slice starts, by its own spec. Then the slice shows it, as drawn.

## Right to left, keyboard, motion

Logical layout throughout. Arrows and the reply mark flip; checks, the logo and code do not. Addresses, keys and versions
read left to right inside Arabic. Charts run with the reading direction and have a table behind "Show as a table". The rail
is a navigation landmark with named groups, and "Skip to content" comes first. Nothing moves on its own.

## Not checked on the drawings

Keyboard use, a screen reader and a real phone: the drawings cannot show them, so each slice checks them on the built
screen. The Arabic wording has not been read by a native reader.

## Left for a later slice

Found while slice 1 was reviewed, and not part of it.

- **Text at 200%.** The frame fits since slice 2, and the page is as wide as the window. What a screen still cuts at its end
  cannot be scrolled to, and goes to its own slice. Measured in English. At 1280px: Assistant 199px, Settings 198px (the
  "Save changes" button), Add-ons 68px, Forms & Flows 56px. At 375px: Updates 279px, Performance 173px, Notifications
  159px, Assistant and Add-ons 110px, Overview 84px, Access 65px, Security & mode 59px, Email and Blog 6px.
- **Updates' slice.** The menu's "1 ready" beside Updates is drawn and not built.
- **Each screen's own slice.** A table as cards on a phone, and four or more tabs as one select.
- **The Inbox's slice.** The focus ring of a row is thinner around its checkbox, because that cell lies above the row's
  edge. Older than slice 1.
  The page also says "Inbox" twice, as the page's title and as the list's.
- **Overview's slice.** At 200% text its four tiles stay in one row.
- **The slice of Security & mode.** With very large text on a phone, a check's name is squeezed by its label, and the
  cards' headings do not grow.
- **The slice of Forms & Flows.** The list of field types shows the code's own keys ("email", "multi-select"), in
  English in both languages. It needs names.
- **Email Studio's slice.** In Arabic the HTML and plain-text fields of a template are laid out right to left, which
  scrambles the code in them. They need `dir="ltr"`. Older than slice 1.

## Open questions

None.
