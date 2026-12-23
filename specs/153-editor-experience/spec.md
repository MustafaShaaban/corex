# Feature Specification: The editor experience: a page a marketing team can edit and cannot break

**Feature Branch**: `spec/153-editor-experience` (the spec), then one branch per slice

**Created**: 2026-12-23

**Status**: Draft

**Input**: The Blackstone gap programme (DECISIONS #651), wave `v0.51.0` (DECISIONS #701). Gaps G-046 (a role for the marketing
team), G-047 (an editor profile), G-049 (content from files), G-050 (pattern parity), G-052 (items in a locked section, conditional),
G-053 (checks before publishing), and what G-048 left open: hiding the CoreX theme's templates from a child's editors (#668).
Decisions #807 to #812.

## Why this spec exists

A client's pages are patterns with a locked design and open words. Today CoreX gives a site no way to say who may open the lock,
no way to add a card inside it, and no role between an Editor, who cannot reach the header, and an administrator, who can change
everything. Each client would write the same filters by hand, and they would miss ways out of the lock: there are seven.

### What was measured (`main` at `7aaa03ee`, 2026-12-23)

CoreX has none of these: no role, no editor setting, no seed command, no pattern check and no publish check. The rest was run on a throwaway
site with WordPress 7.1.3, in Chromium, as an Editor, as the new role and as an administrator.

**The lock.** A section is locked when its block has `templateLock: "contentOnly"`, or when it is a pattern that is not synced
(`metadata.patternName`). An Editor leaves the lock in seven ways:

| # | Way out | A WordPress setting for it |
|---|---|---|
| 1 | "Edit pattern" in the toolbar | none |
| 2 | "Edit pattern" in the sidebar | none |
| 3 | a double click on the section | none |
| 4 | "Enable editing all patterns" in the command palette | none |
| 5 | Detach, in the block's menu | none |
| 6 | Lock and unlock | `canLockBlocks` |
| 7 | The code editor and "Edit as HTML" | `codeEditingEnabled` |

- `lock: {"edit": true}` on the section looks like the answer and is not: it hides 1, 2 and 5, but nobody can then click the
  words of a `contentOnly` section, and a double click freezes a pattern's words too.
- **What holds:** the public action `setBlockEditingMode`, called for every block inside a locked section. A mode set that way wins over the
  one WordPress works out, so all of 1 to 4 lead nowhere. It held in the post editor, with the template shown around the page, and in the Site
  Editor. It marks no page as changed and adds no undo step. It must walk the block ids: `getBlocks()` leaves out the page's content
  when the template is around it.
- **Four changes need no way out,** and a mode does not stop them: "Paste styles" on the section; Ungroup, and the section's style panels, on a part's or a synced pattern's
  own screen, where WordPress does not treat a pattern as a section; removing or moving a card's heading, since a card that holds content makes its words items too; and removing one of two
  paragraphs that stand side by side. The public action `updateBlockListSettings` closes them: a held container that takes no items gets the template lock `all`, and on those two screens the section gets
  `contentOnly`. Nothing is written into the page. Tried in the post editor, with the template around the page, on a part's screen and on a synced pattern's. One paragraph is left, in FR-013.
- The words of a paragraph or a heading invite Ctrl+Alt+Y, which adds an empty paragraph inside a locked card or section. The filter
  `blockEditor.__unstableCanInsertBlockType` stops it.

**The items.** In a locked section an Editor can add, remove and move the items of a List, a Gallery and Buttons, and none of a Group of cards
or of Columns (measured before this spec on 7.1.5, and again here for a Group). A pair of blocks with `supports.contentRole` gets it all from WordPress: move,
duplicate, remove. An item added with the inserter is empty, with nothing to type in, so the list needs a button of its own.

**The role.** One capability, `edit_theme_options`, opens parts, menus, templates, Styles, fonts, widgets and the Customizer together. With a
capability of CoreX's own on parts and menus only, and WordPress's own given only to the check of the page `site-editor.php`, a user could edit and save
the footer and a menu, and was refused making or deleting a part, deleting a menu, Styles, templates, new templates, fonts, widgets, themes, plugins, users, settings and the Customizer.
The Site Editor still shows that user the entries Styles, Identity and Templates, and the Templates screen fails to a blank page.

**The template choices.** The editor asks for the choices of a page with `post_type` in the request, and for a page's own template
without it. So the choices can be shortened alone: the page kept its hidden template, and saving it was accepted. That is what #668 lacked.

**What WordPress has already:** starter pages in the "Choose a pattern" window (a pattern with `Block Types: core/post-content` and
`Post Types: page`), and `lock: {"move": true, "remove": true}` for a section that must stay first. Nothing is built for these.

### Decisions this spec settles

- **#807 The role holds one ability of CoreX's; WordPress's own capability answers one check of one page.**
- **#808 The editor profile is code of the site, off by default. It keeps honest people from mistakes and is no security boundary; the role is.**
- **#809 Items in a locked section are a pair of blocks, and "Add" copies the last item's shape, empty.**
- **#810 `wp corex seed` makes what is missing and never writes over what a person changed.**
- **#811 Checks before publishing warn and never block; pattern parity fails a build.**
- **#812 `hideTemplates` comes back for the choices of a page only.**

## What is CoreX's and what is the site's

| Feature | Where |
|---|---|
| The ability, the role, the parts controller, `hideTemplates`, the profile's server side | CoreX, `corex-core` |
| The ability in the Access screen | CoreX, `corex-config` (a row of its matrix) |
| The profile's script, the checks | CoreX, `corex-core`, loaded in the editor only |
| `corex/items` and `corex/item` | CoreX, `corex-ui` |
| `wp corex seed` | CoreX, `packages/cli` |
| Pattern parity | CoreX, `packages/build-tools`, and a job in the client workflow stub |
| Which patterns, which blocks, which role, the seed's files, exceptions of the parity check | the site |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The marketing team changes the header, the footer and the menus (Priority: P1)

**Independent Test**: a user with the role, on a site with a child theme; every address and route of the table in FR-006.

1. **Given** the role, **When** the person opens "Site parts", **Then** they see parts, menus, patterns and pages, and can change and save each.
2. **Given** the role, **When** they open the address of Styles, Templates or Identity, from a link, the address bar or the command palette, **Then**
   they are on "Site parts", never on a blank or a closed screen.
3. **Given** the role, **When** a request writes a template, Styles, a font, a widget, a setting, a user or a plugin, **Then** the server refuses it.
4. **Given** the role, **Then** they cannot make a new part, and cannot delete a menu or a part for good. They can put a part back to the theme's version.
5. **Given** a site that did not ask for the role, **Then** no role, no menu entry and no capability changed.

### User Story 2 - A locked section stays locked (Priority: P1)

**Independent Test**: a `contentOnly` section and one from a pattern; the seven ways out and the four changes, tried by mouse and by keyboard, in five places: the post editor, with the
template around the page, a page in the Site Editor, a part on its own screen, and a synced pattern on its own screen.

1. **Given** a profile that holds the lock, **When** an Editor tries any of the seven ways or the four changes, **Then** the words can still be typed and nothing else can change, but for the one paragraph that FR-013 names.
2. **Given** the same, **Then** "Edit pattern", Detach, Lock and the code editor are not shown.
3. **Given** the same, **When** the Editor presses Ctrl+Alt+Y or Enter in a card's heading, **Then** no block is added to the card.
4. **Given** an administrator, **Then** everything is as WordPress has it.
5. **Given** a page that is opened and closed, **Then** it is not marked as changed.
6. **Given** a section whose pattern leaves it free, **Then** it can be moved, copied and removed; one with `lock` on move and remove cannot.

### User Story 3 - An editor adds a card (Priority: P1)

1. **Given** a locked section with a list of three cards, **When** the Editor presses "Add item", **Then** a fourth card with the same parts stands at the end, empty,
   and the cursor is in its first text.
2. **Given** a card, **Then** it can be copied, moved before or after another, and removed, with WordPress's own controls and by keyboard.
3. **Given** a card, under a profile that holds locks, **Then** no block can be added to it or taken out of it.
4. **Given** an administrator who chose "Edit pattern", **Then** a card takes any block.

### User Story 4 - The editor offers only what belongs to the site (Priority: P2)

1. **Given** a profile that names the site's patterns, **Then** the inserter and the "Choose a pattern" window show those, the patterns saved on the site, and no other.
2. **Given** a profile with a list of blocks for pages and another for posts, **Then** each has its own.
3. **Given** `hideTemplates` in the child's `theme.json`, **Then** a page offers the child's own templates, a page that uses a CoreX template keeps
   it, and saving that page works.

### User Story 5 - A new copy of the site is not empty (Priority: P2)

1. **Given** seed files for two menus, a synced pattern and a page, **When** `wp corex seed` runs, **Then** all four exist, and the theme's header shows its menu.
2. **When** it runs again, **Then** nothing changes and it says so.
3. **Given** a menu that a person changed, **When** the file changes and `wp corex seed --update` runs, **Then** the person's menu stays, and the command names it.
4. **Given** a seeded page that a person deleted, **Then** it is not made again unless asked with `--restore`.

### User Story 6 - Mistakes are seen before visitors see them (Priority: P3)

1. **Given** a page with a picture without a description, a section with the pattern's sample words, and an empty field that the site requires, **When** the person presses
   Publish, **Then** the panel lists the three, each leads to its place, and Publish still works.
2. **Given** a page that is already published, **Then** the same list is in the page's settings.
3. **Given** a pattern whose canvas differs from its page by more than 1% of the pixels, **When** the client's checks run, **Then** they fail and show both pictures and the difference.

### Edge Cases

- **Someone with `edit_theme_options` who is not an administrator** (a role a site made itself): keeps all they have, and is not held by the lock.
- **"Create template part"** is in a block's menu for the role too, and the server refuses it: the script hides it as FR-015 does.
- **A synced pattern on a page**: nothing inside it changes there, as WordPress has it; it is edited on its own screen, where its own sections are locked. Detach is hidden, and
  that is all: a pattern detached by a script becomes a copy on that page only.
- **A deleted synced pattern**: the role, like every Editor, can move one to the trash. WordPress keeps it 30 days.
- **The last item**: an empty one takes its place (FR-021b).
- **A pattern pasted from another site**: its blocks follow the same rules.
- **Two people**: WordPress's own "someone is editing" window stands; the profile adds nothing.
- **A network**: an Editor there has no `unfiltered_html`, so WordPress takes an SVG out of what they save. The guide says so.
- **Scripts of the editor that did not load**: the lock is WordPress's own again, with its ways out. The role holds, because the server decides.

## Requirements *(mandatory)*

### The role (G-046, #807)

- **FR-001**: CoreX MUST have an ability, `corex_edit_site_parts`, "Edit the header, the footer and the menus", in the catalog, so the Access screen can give it to any role. Whoever holds
  WordPress's `edit_theme_options` holds it, with or without corex-config, and a Deny in the matrix does not take it from them, since they could change it all by other doors. For such a role, and for one that has the
  ability as a capability of its own, the matrix shows where it comes from; today it reads only its own stored answer and would say "not granted".
- **FR-002**: A site MUST be able to ask for a ready role, "Marketing editor" (`corex_marketing_editor`): an Editor's capabilities and this ability. It is off by default,
  asked for in the profile (FR-010), made once when it is missing, and never changed or removed by CoreX afterwards.
  A Deny in the matrix takes the ability from it. WordPress stores a role's name once, so it is translated where it is shown, through the filter `gettext_with_context` (`User role`).
- **FR-003**: The capabilities of the post types `wp_template_part` and `wp_navigation` MUST ask for the ability in place of `edit_theme_options`, except those that delete, and except
  `create_posts` of `wp_template_part`: XML-RPC makes a part with that alone. A new menu is allowed. The REST controller of parts is extended to accept the ability for changing a part and for putting it back to the
  theme's version. An update with `source: "theme"` deletes the part's post for good, so it is accepted only when a theme file stands behind the part (`has_theme_file`), and otherwise asks for `edit_theme_options`, as deleting and
  making do.
- **FR-003a**: The route `wp-block-editor/v1/navigation-fallback` asks for `edit_theme_options` too, and a header whose Navigation block names no menu, such as the CoreX theme's own, needs it to open. For a holder it MUST ask for the ability instead.
- **FR-004**: `site-editor.php` asks for `edit_theme_options` itself. For a holder of the ability only, CoreX MUST answer the check that the file `wp-admin/site-editor.php` makes, told by the calling file, once. Any other check, in
  that request or in another, is answered as WordPress has it: a plugin's handler on `admin_action_*`, which runs before the page's own check, among them. A test has such a handler ask.
- **FR-004a**: Before that, WordPress's menu refuses the page. CoreX MUST pass that check through the menu itself: on `_admin_menu`, for a holder without `edit_theme_options` only, the rows "Appearance" and "Editor" ask for the
  ability, and the first is named "Site parts". No WordPress list of refused pages is changed, and `themes.php`, the Customizer, widgets and classic menus go on refusing.
- **FR-005**: A holder without `edit_theme_options` MUST have a menu entry "Site parts", which opens the Site Editor on its patterns and parts. Pages, Navigation and Patterns are shown; Styles, Identity and
  Templates are not. The addresses that open are a list of allowed ones, so a screen that WordPress adds later is closed. Any other goes to "Site parts": on the server for the first page, in the script for every later one, the command palette among them.
- **FR-006**: A test on a real WordPress MUST hold a table of who may do what: for an administrator, the role, an Editor and an Author, every write of parts, menus, synced patterns,
  templates, global styles, fonts, widgets, classic menus, settings, themes, plugins and users, by REST and by its screen, with the status expected for each.
  Beside them: XML-RPC (`wp.newPost`, `wp.editPost`), `post.php` and `edit.php` for the two types, revisions and autosaves of parts, the navigation fallback, and the site editor's address with an `action`.
  Two old routes, `post.php` and `wp.editPost`, move a menu or a part to the trash for whoever may edit it, without asking whether they may delete. That stays: nothing is lost, and an administrator brings it back.
- **FR-007**: The role is a security boundary. Slices 1 and 2 MUST get a security review, and the table of FR-006 MUST run against each WordPress version that CoreX's checks run on.

### The profile (G-047, #808)

- **FR-010**: A site MUST describe its editor in one place, the PHP filter `corex_editor_profile`, which returns an array of the keys below. Without it nothing changes on any site. There
  is no screen for it: whoever could change it there could open the lock.

| Key | What it does | Without it |
|---|---|---|
| `marketing_role` | makes the role of FR-002 | no role |
| `hold_locks` | FR-013 to FR-016; it takes the code editor and "Edit as HTML" away too, whatever `code_editor` says | WordPress's behaviour |
| `code_editor` | `false` takes the code editor and "Edit as HTML" away | allowed |
| `patterns` | names or `site/*`: of the registered patterns only these are offered; WordPress's own and those from wordpress.org are off with it; saved patterns stay offered | all |
| `blocks` | per post type, the blocks that are offered; `*` for the others. A block that only stands inside an offered one (`parent`, `ancestor`) is offered with it | all |
| `blocks_off` | blocks that nobody under the profile is offered | none |
| `checks`, `required` | FR-050 to FR-053 | no checks |
| `roles` | per role, any key above except `marketing_role`, which wins over the general one | |

- **FR-011**: What the profile takes away MUST hold for everyone without `edit_theme_options`, the new role among them, and for no administrator. `checks` and `required` take nothing away and hold for everyone who publishes.
- **FR-012**: `code_editor`, `patterns`, `blocks` and `blocks_off` MUST use WordPress's own filters on the server (`block_editor_settings_all`, `allowed_block_types_all`,
  and the registry as `ParentPatternsHider` does), so they hold without CoreX's script. A block that is already on a page stays and can be edited when it is not offered.
- **FR-013**: With `hold_locks`, a script MUST hold every locked section, by the ids of its blocks, whatever stands around it, and hold blocks that are added:
  - the mode of each block inside, with the public `setBlockEditingMode`: `contentOnly` for a block with content, `disabled` for the others;
  - the template lock of each container inside, with the public `updateBlockListSettings`: `all`, but none for one whose children WordPress adds and removes as items: List, List item, Gallery, Buttons and `corex/items`. `corex/item` itself gets `all`;
  - the section itself: `all`, or `contentOnly` when its own block says so, and on the screens of a part and of a synced pattern.

  WordPress clears modes when it loads a page's blocks again and rewrites a container's settings, so the script looks at both after each change and sets only what differs. One thing stays WordPress's own: where the section's lock is
  `contentOnly`, one of two paragraphs that stand directly in it can be removed. Undo brings it back.
- **FR-014**: The script MUST also stop the double click on a section, put back the two editor settings that the command palette's entry changes, put back a pattern's name when Detach takes it, and refuse a
  block that would be added inside a locked section, unless WordPress lets that parent take that child as content: a line of a List, a button, a picture of a Gallery, an item of `corex/items`. It MUST also put back the design of a held block (its style, classes, layout, alignment and
  named colours and sizes) when anything changes it, "Paste styles" above all. What it puts back is not a step of undo, by the action WordPress offers for that (`__unstableMarkNextChangeAsNotPersistent`, public and marked unstable; a test
  guards it). It MUST NOT use WordPress's private functions.
- **FR-015**: "Edit pattern", Detach, "Paste styles" and Lock MUST NOT be shown. WordPress has no setting for the first three: the script hides them by WordPress's own translated words. When a later version changes
  the words, the button is seen again and still does nothing.
- **FR-016**: A browser test MUST try the seven ways out, the four changes of "What was measured", and Ctrl+Alt+Y, a line added to a List and a picture to a Gallery, in the five places of User Story 2, on each WordPress version that CoreX's checks run on. On a page of 250 blocks the script MUST take
  less than 100ms in all at opening and less than 5ms at a key press (measured: 55 and 0.5), which needs its calls sent as one batch.
- **FR-017**: The docs MUST say that the profile guards the editor and not the server: whoever may edit a page can still write any markup to it with a REST request, as WordPress has it.

### Items in a locked section (G-052, #809)

Conditional: this slice is built because a Group of cards and Columns were measured to refuse every item. Its first test repeats that measurement on the version then current; if WordPress
allows it by then, the blocks are not built and the docs say how.

- **FR-020**: `corex/items` and `corex/item` MUST be two blocks with `supports.contentRole`, printed as a list (`<ul role="list">`, `<li>`), so the number of items is said. The list has WordPress's layouts (row, stack,
  grid) and spacing; an item holds any blocks. Neither has a look of its own.
- **FR-021**: In a locked section an item MUST accept no new block and lose or move none of its own, under a profile that holds locks (FR-013). Without one it still takes no new block, and one of its own can be removed, as WordPress has it: an item that closed itself fought
  WordPress's own setting in a loop that froze the editor (tried). Where the lock is open it takes any. An item's own words and pictures stay open.
- **FR-021a**: In a locked section an item that arrives, by pasting, dragging or copying, and whose blocks or design are not those of an item already in the list, MUST be taken out again, and the person is told. The test pastes a card with
  a red ground and one with another block.
- **FR-021b**: In a locked section the list MUST never stand empty: when the last item is removed, an empty one of the same shape takes its place. Without it nobody but an administrator could add one again.
- **FR-022**: The list MUST show a button "Add item" after its last item when the list or anything in it is selected. It adds a copy of the last item's blocks with every
  content attribute (`role: "content"`) back at its default: words, links, pictures and their descriptions empty, the design as it is. The cursor goes to the first text. The pattern can name the button ("Add a card").
- **FR-023**: `corex/item` MUST NOT be in the inserter, since an item from there would be empty. Copy, move and remove are WordPress's own, with the keyboard too.
- **FR-024**: The list MUST also work without a locked section and without a profile, and MUST load no script and no style for a visitor beyond WordPress's layout styles.

### Templates (the rest of G-048, #812)

- **FR-030**: `settings.custom.corex.parent.hideTemplates`, `true` in the child's own `theme.json`, MUST take the CoreX theme's templates out of the choices of a page: the REST list of templates when it is asked with
  `post_type`. The list without it, a page's own template, saving, and what a visitor sees stay as they are. The switch is read as `hidePatterns` is (`ChildThemeSwitches`).
- **FR-031**: The child's own templates, one that a person made in the Site Editor, and a CoreX template that a person changed there, MUST stay in the choices.
  WordPress gives the CoreX theme's templates the child's name, so they are told apart by the file: one that the child's own folder does not hold (`ChildThemeSwitches::childHas()`).
- **FR-032**: Quick Edit's list uses the same function that WordPress judges a save by, so it stays whole. The docs say so.

### Content from files (G-049, #810)

- **FR-040**: `wp corex seed` MUST read the folder `seed/` of the active theme, or the one named with `--from`: `menus/<name>.html`, `patterns/<name>.html` and
  `pages/<name>.html`. A file is block markup after one comment with its settings: title, and for a page its address, parent, template, state (draft by default) and whether it is the front page or the posts page.
- **FR-041**: Each entry MUST be known by its key (`menus/footer`), kept on the post (`_corex_seed_key`) with a hash (`_corex_seed_hash`) of the content as it is read back after writing, never of the file, since WordPress may change markup as it saves. Missing: made. There and unchanged: left. `--update` writes a changed file only over an entry whose content still has
  that hash. Changed by a person: left and named. In the trash or deleted: left, unless `--restore`. A page with the same address that the seed did not make: left and named. The front page and the posts page are set only while the site has none.
- **FR-041a**: The files are the theme's code, so the command MUST write them whole: WP-CLI has no user, and WordPress would strip what a visitor may not write. It lifts that filter for its own writes only and puts it back.
- **FR-042**: `--dry-run` MUST print the same table and write nothing. The command ends with a code of failure when a file cannot be read, or names a parent or a `{{key}}` that is not there. It asks for no user, sends nothing, and never runs by itself.
- **FR-043**: Theme files cannot name a post's number, so the pattern helpers (`theme/inc/pattern-links.php`) MUST get `corex_pattern_menu( 'menus/footer', [...] )` and `corex_pattern_synced( 'patterns/contact' )`, which print the whole block with its
  `ref`. Before the seed ran, the first prints a Navigation block without `ref` (WordPress then takes its newest menu) and the second prints nothing. Both read one stored list of keys and numbers (the option `corex_seed`), never a query for each page view. A seed file names another the same way, with `{{menus/footer}}` or `{{patterns/contact}}` in place of a number.
- **FR-044**: What the seed made MUST be known to `wp corex reset` as the kit's pages are, so one command does not leave the other's behind.

### Checks before publishing (G-053, #811)

- **FR-050**: With `checks` in the profile, the publish panel MUST list what it found, and the same list MUST stand in the page's settings while there is something to list, since a published page has no publish panel.
  More than three show as three and a button for the rest. With nothing found, the publish panel says "Nothing to check." and the page's settings say nothing.
- **FR-051**: Three checks: a picture without a description (Image, Cover, Media & Text, Gallery, and an attribute that a CoreX block declares), which may be right for decoration, and the line says so; a heading, a paragraph or a button whose words are still those of the pattern it came from, or
  hold "Lorem ipsum"; and a field of `required`, such as the excerpt, the featured image or a meta key, that is empty.
- **FR-052**: Each line MUST say what is wrong in plain words and lead to the block or the field. Nothing is ever blocked. Sample words that are meant to stay are marked in the pattern with `metadata.corexKeepWords`.
- **FR-053**: A site MUST be able to add a check with the script filter `corex.publishChecks`. The checks run when the panel opens and one second after typing stops, never at a key press.

### Pattern parity (G-050, #811)

- **FR-060**: `packages/build-tools` MUST have a command that, on a running site, draws every pattern of the active theme that the inserter shows, and every part, in the editor's canvas and on a page, at 1440 and 375px, with motion off, fonts loaded and nothing selected,
  and fails when more than 1% of the pixels differ or the heights differ by more than 2px. It keeps both pictures and the difference.
- **FR-060a**: The command MUST sign in as the administrator named in two environment variables, make a draft for each pattern, and delete what it made, also when it fails. It MUST run only where the environment type is `local` or `development`: `production` is what WordPress says when nobody set it. The jobs that run it set the type.
- **FR-061**: A pattern MAY be named in `pattern-parity.json`, in the root of the theme, with a limit of its own or left out, each with a reason. A reason is required. (`parity.json` is the file of a block, spec 136.)
- **FR-062**: The command MUST first pass on the CoreX theme's own patterns, in CoreX's checks. What differs there is fixed or named with a reason before a client gets the command.
- **FR-063**: The workflow stub of `wp corex make:site` MUST get a job that starts a WordPress with the repository's `wp-env`, builds the site, runs `wp corex seed` and then this command. The stub starts no WordPress today: slice 11 begins with that, on GitHub only. Azure waits for spec 135 slice 10,
  which has the same need. A site that was generated before adds the job by hand; the guide has it.

### Every slice

- **FR-070**: Spec 149's FR-090 to FR-095 MUST hold: translation, tokens and logical properties, the editor standard of spec 136, what the slice rests on, the client impact lines (listed for `v0.51.0`) and the docs.
- **FR-071**: Everything a person sees here MUST be checked by keyboard, with a screen reader's tree, left to right and right to left, and at 200% zoom.
- **FR-072**: `wp corex make:site` MUST write a profile into the new site's plugin, with the role off and a comment at each key, after the slices it names are on `main`.

## Key Entities

- **Ability** `corex_edit_site_parts`: who may change parts and menus.
- **Profile**: what the editor offers and holds, per site, per role, per post type.
- **Seed entry**: a key, a post, the hash of what was written.

## Success Criteria *(mandatory)*

- **SC-001**: A person with the role changes the footer and a menu without help, and every other row of FR-006's table is refused.
- **SC-002**: None of the seven ways out and none of the four changes alters a locked section, in five places, by mouse and by keyboard, but for the one paragraph that FR-013 names.
- **SC-003**: An Editor adds a fourth card and fills it in without leaving the page.
- **SC-004**: A site without a profile, without the ability given to anyone and without `hideTemplates` has the same editor, roles and pages as before.
- **SC-005**: `wp corex seed` run twice on an empty site changes nothing the second time.
- **SC-006**: No visitor's page loads a byte more.

## Design first

| Design | What is drawn | Slices that wait |
|---|---|---|
| 153-D1 | "Add item" after a row, a grid and a stack of cards, at rest and in focus; the checks in the publish panel and in the page's settings, with one, several and no findings; Arabic; the choices | 5, 9 |

The rest is WordPress's own screens, one row more in the Access matrix (spec 133) and one menu entry in words, so nothing else is drawn. Drawn 2026-12-23 and
recorded in `design/handoffs/spec-153-editor.md`; it waits for the owner's approval. Nothing is approved until the owner says so.

## Client impact

- **Muva** and **Perego**: nothing changes. No profile, no role, no switch, no command runs by itself. The Access screen shows one ability more, which nobody but administrators holds.
- **Mizzey** is not on this line.
- **A site whose own role has `edit_theme_options`**: that role keeps all it can do.
- **Code of a site that asks `current_user_can( 'edit_theme_options' )`**: is still told the truth, and the new role is refused there.

## Out of scope

- A screen for the profile, and a lock per person.
- Asked for by no gap, and here because the rest is hard to use without it: `--from` (FR-040) and `corex.publishChecks` (FR-053).
- A list of Columns that takes a column: a pattern uses `corex/items` there.
- Pages in several languages in the seed: a translation is an entry the site makes itself.
- Speed, accessibility and secret checks in the client's workflow (G-043, spec 152).
- Rules on the server for what markup a page may hold.
- Showing the page with its template around it by default: one public call, `setRenderingMode`, that a site makes itself. The lock is tested there (FR-016).

## Slices

One pull request each, test first, merged into `main` on green.

| Slice | What | Requirements | Waits on | Principles | Rests on |
|---|---|---|---|---|---|
| 0 | This spec, DECISIONS #807 to #812, the gap rows, the drawing | | | X | nothing |
| 1 | The ability, the parts and menus by REST, the ready role, the table of who may do what | FR-001 to FR-003, FR-006, FR-007, the `marketing_role` key of FR-010 | 0 | III, IV, VII | nothing |
| 2 | "Site parts": the page, its entries, closed screens | FR-004, FR-005, FR-006, FR-007 | 1 | VII, VIII | slice 1 |
| 3 | The profile's server side: patterns, blocks, code editor, per role and post type | FR-010 to FR-012, FR-017 | 0 | III, IV, IX | nothing |
| 4 | The held lock, with `canLockBlocks` on the server | FR-013 to FR-016 | 3 | VI, VIII | slice 3 |
| 5 | Items in a locked section | FR-020 to FR-024 | 4, 153-D1 approved | V, VI, VIII | slice 4, spec 136 slice 1 |
| 6 | `hideTemplates` for a page's choices | FR-030 to FR-032 | 0 | I, III | spec 135 slice 6 |
| 7 | Seed: menus and synced patterns, and the two helpers | FR-040 to FR-044 for them | 0 | III, IV, VII | nothing |
| 8 | Seed: pages | FR-040 to FR-042 and FR-044 for pages | 7 | III, VII | slice 7 |
| 9 | Checks before publishing | FR-050 to FR-053 | 3, 153-D1 approved | VI, VIII | slice 3 |
| 10 | Pattern parity, on CoreX's own patterns | FR-060 to FR-062 | 0 | X | nothing |
| 11 | Parity in the workflow stub, and the profile in `make:site` | FR-063, FR-072 | 1 to 5, 7 to 10 | X | those slices |

FR-070 and FR-071 hold for every slice. Slices 1 to 4 first: a marketing team can work after them. Slice 4 before 5, since an open lock makes the items' rule worth nothing.
