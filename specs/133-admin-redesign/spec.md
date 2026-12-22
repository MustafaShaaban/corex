# Feature Specification: The admin in CoreX's approved look, every screen

**Feature Branch**: `spec/133-admin-redesign` (the spec). Each slice has a branch of its own

**Created**: 2026-12-22

**Status**: Ready. The owner approved the drawings on 2026-12-22 and told the session to take the recommended answers
(DECISIONS #795)

**Input**: DECISIONS #639 reserved this number for the admin's tokens and components. The owner asked on 2026-12-22 for
every page that needs a redesign or a better order to be drawn and built. The planning workspace's stories US-SHL-01, 02,
03, 04, 05, 07 and 08 are part of it.

**Design source**: `design/handoffs/admin-redesign.md`. Its "Drawn, and marked Later" list is out of this spec.

## Why this spec exists

CoreX's admin works, and it is hard to find your way in. The sixteen screens sit in one flat list, in the order they were
written. The largest ones ask a person to learn ten stages (Forms) or eleven tabs (Email). Names such as "Operations &
Security" and "Releases" say how the code is arranged. The look is the one the owner rejected on 2026-11-15.

### What was measured (`main` at `073d3401`, 2026-12-22)

- **The colours have one home.** Every CoreX screen reads `--corex-admin-*` from `corex-admin-tokens.css` (262 lines).
  `design/tokens/brand-contract.json` holds the same values, and `BrandContractTest` compares the two.
- **Emails share some of those entries.** `canvas`, `surface-raised`, `text`, `text-muted`, `border`, `accent` and `link`
  name an email value too. Emails are not redesigned, so those entries are split (FR-003).
- **The frame has one home.** `AdminPage` draws the rail, the breadcrumb and the header for all sixteen screens. The rail
  reads the live WordPress submenu, so an add-on's screen or a client's option page appears by itself.
- **There is no screen registry.** A screen's icon and section are in a private list in `AdminPage`, its ability in a
  private list in `ScreenAbilities`. An unknown screen gets the "Options" icon.
- **Dark or light is one setting for the whole site,** "System" unless someone chose.
- **There is no search across screens.** WordPress ships a command palette; nothing in CoreX uses it.
- **The quality suite holds 325 known failures** (`tests/e2e/quality/known-failures.json`): 298 on admin screens, 171 of
  them on Add-ons, 21 for any screen, and 6 on public pages. The list may only shrink.
- **Two pages a visitor sees read the admin's colours:** Maintenance and the plain Coming soon page, through
  `StandalonePage`.
- **Brass is used as text** in 33 places of the admin's CSS. The new light brass is 2.07:1 on white.
- **Guides name the screens.** Sixteen guides and 14 screenshots in `addons/corex-guides/` use today's names and buttons.

## User scenarios

### User Story 1: someone finds the screen they need (P1)

**Independent test:** open any CoreX screen as an administrator, then as an Editor who holds two abilities.

1. **Given** an administrator, **when** any CoreX screen opens, **then** the rail lists every screen once, under Work,
   Insights, Site and Account, with Overview first and the current screen marked.
2. **Given** a person who may open two screens, **then** the rail lists those two, and Guides where it is on, and no group
   is empty.
3. **Given** an option page or a client's screen under the CoreX menu that names no group, **then** it appears under a last
   group, More.
4. **Given** a bookmark made before the update, **when** it is opened, **then** the same screen opens.
5. **Given** a phone, **when** the menu button is pressed, **then** the same list opens; Escape or a choice closes it, and
   the focus returns to the button.

### User Story 2: the site's state is plain on every screen (P1)

1. **Given** a site that is not in Production, **when** any CoreX screen opens, **then** a badge in the top bar names the
   mode with an icon and a word, and leads to the mode for whoever may change it.
2. **Given** the Overview, **then** its headline names the mode and how many things need someone, and "Needs you" lists
   them, unfinished setup included, each with the link that settles it.
3. **Given** a fact that cannot be read, **then** its place says "Could not check". It is never shown as good.

### User Story 3: a big screen reads as a few steps (P1)

1. **Given** a form, **when** it is opened, **then** it has five tabs, and every setting of today's ten stages is in one of
   them.
2. **Given** a template, **when** it is opened, **then** its preview, plain text, test, routing and log are its own tabs.
3. **Given** unsaved changes, **when** the person leaves, **then** they are asked first.

### User Story 4: each person sees the admin their way (P2)

1. **Given** a person who chooses Light, **when** they return on another day, **then** it is light for them and unchanged
   for everyone else.
2. **Given** a site updated from an earlier release, **then** nobody's admin changes from dark to light or back by the
   update.

### User Story 5: a client's own screens keep working (P1)

**Independent test:** install the update on a site with two option pages, a header action, a guide of its own, and a page
added with `add_submenu_page('corex-settings', ...)` and drawn with `AdminPage::open()`.

1. **Given** a client's code that uses the documented filters, `corex_admin_header_actions`, `OptionPage`,
   `AdminPage::open()`, the `--corex-admin-*` properties, or the classes `corex-surface`, `corex-toast` and
   `corex-settings__save`, **when** the site takes the update, **then** it works with no change, in the new look.
2. **Given** any of those pages is open, **then** it, and only it, is marked current in the rail.

## Requirements

### Colours, type and parts (slice 1)

- **FR-001** Every value of the hand-off's colour table is in `corex-admin-tokens.css`, dark and light. A property that
  exists keeps its name. The new ones are those the table marks.
- **FR-002** Buttons, fields, switches, checkboxes, chips, cards, notices, tabs, tables, dialogs, menus, pagers,
  placeholders, the empty, failed and off states, and the save bar have the hand-off's measures, from one stylesheet. A
  screen's own sheet does not restyle one: slice 1 removes the field and button rules that `forms-admin.css`,
  `submissions-admin.css`, `email-studio.css`, `guides.css` and `control-panel.css` hold today.
- **FR-003** `brand-contract.json` holds the admin's new values as entries of their own. The entries of today stay for
  emails and the theme, without an `admin` key, so neither changes by a single value. `BrandContractTest` and
  `EmailDesignTest` follow, and spec 121's FR-001 ("the contract is the admin's set") is amended to say so.
- **FR-004** Text is 4.5:1 or better, and an edge, icon or focus ring that carries meaning 3:1 or better, in both themes, on
  the rail too. Slice 1 moves text that uses `action` or `action-hover` to `link`, current and selected lines to `chart`,
  and a field's focus to the 3px ring. `admin-contrast-matrix.json` lists these pairs, so a brass text fails it.
- **FR-005** The sign-in and access-denied pages take the colours and keep their layout. The Maintenance page and the plain
  Coming soon page keep today's colours: a visitor sees them, and spec 124 slice 9 owns them. `StandalonePage` gives those
  two today's values.
- **FR-006** A control or a pressed state that only its fill shows today (the Inbox and Trash switch, the export outcome,
  striped rows) is still told apart in both themes.

### The frame (slices 2 and 3)

- **FR-010** The rail groups and names the screens as the hand-off's map does. Order and group come from the screen's own
  declaration, not from the WordPress submenu's position. The current screen is matched by its address. The addresses and
  the abilities do not change.
- **FR-011** The filter `corex_admin_screens` takes and returns a list keyed by page slug. Each entry has `group` (`work`,
  `insights`, `site`, `account` or `more`), `icon` (a name from the rail's own set) and `order` (a whole number). CoreX's
  own screens go through the same list. A slug that is not there, or whose entry is not valid, is under More with a neutral
  icon. It only arranges: it cannot add a screen, or show one the person may not open.
- **FR-012** On a CoreX screen WordPress's menu shows CoreX as one item, by style alone: `$submenu` is not changed, because
  WordPress checks access with it. On every other screen it still lists all of them on hover and focus. The registered menu
  title stays, since WordPress builds its hook names from it; only the visible word becomes "CoreX".
- **FR-013** Inbox shows the unread submissions this person may see, without test and trashed ones; Notifications shows the
  number the bell shows. Zero shows nothing, more than 99 shows "99+", and the count is part of the link's name. A count
  that cannot be read shows nothing.
- **FR-014** The mode badge is on every CoreX screen while the mode is not Production.
- **FR-015** The first link on a CoreX screen is "Skip to content". It moves the focus to the screen's heading.
- **FR-016** At 782px and below the rail is behind the menu button. With scripts off the list is still reachable.
- **FR-017** The page's name in the browser's tab, the breadcrumb, the access screens, the guides and the links in emails
  and notifications use the new names in the same release. The guides' pictures follow with each screen (FR-018).
- **FR-018** A release between slices ships the guides' older pictures for the screens not rebuilt yet. Slice 2 retakes the
  one that shows the rail.
- **FR-020** Each person sets Dark, Light or System from the top bar. Nobody's choice is another's, and it holds after
  signing out. Whoever has not chosen gets the site's setting. An updated site keeps its setting, and one that never saved
  any stays System: a new install writes Dark when it is created, and the default that is read does not change. The sign-in
  page and the pages a visitor sees follow the site's setting.
- **FR-021** The search field in the top bar opens WordPress's command palette, as Ctrl+K does. It finds screens, settings,
  forms and guides by name, and submissions by sender for a person who may open the Inbox. It returns only what that person
  may open.

### Every screen (slices 4 to 14)

- **FR-030** A screen matches its boards at 1280px and 375px, dark and light, English and Arabic, measured in the browser.
- **FR-031** Everything a person can do on today's screen they can still do. Each slice's pull request lists every control
  of the old screen and where it is now. A control with no place on a board is raised with the design, never dropped.
- **FR-032** A part marked Later is not on the screen, and neither is its tag.
- **FR-033** An address with today's `tab=`, `section=`, `corex_tab=`, `post=` or `corex_flow=` opens the place that holds
  the same thing. The hand-off lists where each Settings page went.
- **FR-034** Unsaved changes are named in a save bar, and leaving asks first. Save writes the fields of that page only.
- **FR-035** What a person may not change is shown read-only with the reason, as today.
- **FR-036** Loading, empty, failed, refused and off each have their drawn state. A failure is never drawn as an empty list.
- **FR-037** No REST route, stored value or ability changes its meaning. The four abilities with new names keep their keys.
- **FR-038** The screen's guide and its screenshots change in the slice that changes the screen.
- **FR-039** The screen's entries in `known-failures.json` that the slice fixes are removed. None is added.
- **FR-040** All new text is translatable, with Arabic in the catalogue marked for a native reader.

- **FR-041** The Inbox keeps "Apply retention now", with its confirmation, for whoever holds the two abilities it needs
  today, because Settings does not open for all of them. The Data retention page offers the same action. Nobody gains or
  loses it. The link to the page is shown to those who can open it.

### Honest numbers (slices 4 to 14)

- **FR-050** A number on a screen comes from a query that counts it. "18% more than the 30 days before" is shown only when
  both periods are recorded whole. Otherwise the line is left out.
- **FR-051** Every chart has the same numbers in a table.
- **FR-052** Performance shows the last five checks, as the code keeps. The story's ten waits with the rest of its Later
  list.

## Success criteria

- **SC-001** Three people who have not used CoreX each find where to turn on the holding page, read a message and see
  whether an email was sent, in under a minute each, from the Overview.
- **SC-002** Axe finds nothing on any CoreX screen, in either theme, in either direction.
- **SC-003** At 375px no screen scrolls sideways, except the Roles table inside its own frame.
- **SC-004** When the last slice lands, `known-failures.json` holds no entry for an admin screen, and no any-screen entry
  whose element is in the admin. The public pages' entries are not this spec's.
- **SC-005** A CoreX screen's own CSS is not larger than today's.
- **SC-006** A site with a client's option page, filters and guide shows no error after the update (User Story 5).

## Slices

Each is one pull request into `main`, and each leaves the admin whole: a screen not yet rebuilt wears the new colours and
frame around today's layout.

| # | Slice | Waits for | Requirements |
|---|---|---|---|
| 1 | Colours, type and parts | nothing | FR-001 to FR-006 |
| 2 | The frame: rail, groups, names, counts, top bar, mode badge, phone menu, skip link | 1 | FR-010 to FR-018 |
| 3 | Appearance for each person, and search | 2 | FR-020, FR-021 |
| 4 | Overview | 2, spec 124 slice 10 | FR-030 to FR-040, FR-050, FR-051 |
| 5 | Inbox and one submission | 2, 6 for the retention form | FR-030 to FR-041 |
| 6 | Settings, six pages, with Data retention | 2 | FR-030 to FR-041 |
| 7 | Forms & Flows | 2 | FR-030 to FR-040 |
| 8 | Email | 2 | FR-030 to FR-040 |
| 9 | Data | 2 | FR-030 to FR-040 |
| 10 | Performance and Notifications | 2 | FR-030 to FR-040, FR-051, FR-052 |
| 11 | Blog and Assistant | 2 | FR-030 to FR-040 |
| 12 | Security & mode, and Updates | 2, spec 124 slices 8 to 11 | FR-030 to FR-040 |
| 13 | Setup and Add-ons | 2 | FR-030 to FR-040 |
| 14 | Access and Guides | 2 | FR-030 to FR-040 |
| 15 | Close: old styles removed, SC-001 to SC-006 measured, the design system's admin half checked against the build | 4 to 14 | SC-001 to SC-006 |

FR-050 is for every slice that shows a number. Slices 4 and 6 come first after the frame, because the Overview is what a
client sees first and the Inbox needs the retention page. Slices 7 to 11, 13 and 14 may be built in any order, one at a time
per set of files.

## Clients

Muva, Perego and Blackstone run CoreX. Mizzey stays pinned.

- **What they see:** new names and a new order in the menu, a new look on every CoreX screen. Every address, ability and
  setting stays.
- **What they may have to do:** nothing. CSS of their own that targets a CoreX admin class, or uses `--corex-admin-action`
  as a text colour, may need a look, and the notes say so.
- **When:** a release that holds slices 1 and 2 may ship before the rest, once spec 124 slice 10 is on `main` (DECISIONS
  #628). The release notes say which screens are rebuilt.
- **`release/gap-line` does not take this spec.** It ships from `main`.

## Settled here, by the owner's rule of 2026-12-22 (the recommended answer)

1. **Setup's progress.** Today's guide says it is saved, and the code does not save it. The wizard shows nine steps without
   remembering them, and the guide is corrected in slice 13. Remembering them is US-WIZ-02, on the Later list.
2. **"Form owner".** A submission whose form's owner is not set reads "Form owner (not set)", as drawn. With an owner it is
   the person's name.
3. **The number of checks kept** stays five (FR-052).
4. **The search field** opens WordPress's palette. CoreX does not write a second one (decision SHL-D4).
5. **Arabic for off** is "معطّل" on every screen.

## Not in this spec

Plan & licence (it waits for the paid version), everything on the hand-off's Later list, the look of emails, the public
site, and the layout of the sign-in and access-denied pages.
