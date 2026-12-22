# Feature Specification: Page parts: breadcrumbs, section navigation, article parts

**Feature Branch**: `spec/150-page-parts` (the spec), then one branch per slice

**Created**: 2026-12-22

**Status**: Draft

**Input**: The Blackstone gap programme (DECISIONS #651), wave `v0.51.0` (DECISIONS #701). Gaps G-014 (the breadcrumb
trail), G-058 (a short breadcrumb name, #763), G-015 (section navigation), G-017 (article parts), G-016 (images with no
`srcset` or size) and G-019 (the copyright sentence). Planning workspace story US-BLK-11, whose criteria are used here,
and the reading time, contents list and author criteria of US-BLG-01. Decisions #760 to #762.

## Why this spec exists

An inner page needs a trail that says where it is, a long page needs a way to its parts, and an article needs a list of
its headings and a word about who wrote it. CoreX's trail prints Home and the title only, and it has none of the others.

### What was measured (`main` at `fd8ce54c`, WordPress 7.1.3, 2026-12-22)

- `BreadcrumbsRenderer.php` prints Home and `get_the_title()`. It knows no parent, archive, search or missing page.
- WordPress 7.0 has its own block, `core/breadcrumbs`. Its trail was run for a page, a post, an entry of another type,
  three archives, a search and a missing page. It gives the parent pages, the posts page, the category with its parents, the archive's plain
  name, "Page not found" and a page number, and passes the steps through the filter `block_core_breadcrumbs_items`.
  Three things in it are wrong for us:
  - a parent that is a draft is listed, with a link;
  - a category, author or date archive has no posts page step;
  - every step without an address is marked as the current page.
- WordPress has a reading time block since 6.9, `core/post-time-to-read`. It has no contents list block in 7.1.3.
- `corex_job` has no `custom-fields` support, so its post meta is not in the REST answer. `post` and `page` have it.
- A bar about 60px tall, fixed near the foot of the window, hid the focused control on 8 (Chromium), 6 (Firefox) and 28
  (WebKit) of 40 presses of Tab. With `scroll-padding-block-end` on the page it hid none in any of the three.
- A closed `<details>` shows its content above a chosen width with the `::details-content` selector, without a script,
  in all three browsers.
- `GalleryRenderer.php` and `TeamRenderer.php` print an `<img>` from an address: no `srcset`, `width` or `height`.
- `CopyrightRenderer.php` prints one fixed sentence.

### Decisions this spec settles

- **#760 The trail is WordPress's, corrected, and one service feeds the trail and its data.**
- **#761 Section navigation and the contents list are two blocks on one script.**
- **#762 Article parts: what CoreX adds, what WordPress already has, and the author as a value a site can fill.**

## What is CoreX's and what is the site's

| Feature | Where | Why |
|---|---|---|
| The trail, its data, the breadcrumb name | CoreX, `corex-ui` | every site has inner pages |
| Section navigation, contents list, author box | CoreX, `corex-ui` | every long page and every article |
| Related by topic | CoreX, `corex-blocks` | a Query Loop variation beside "Chosen records" (spec 149) |
| Reading time | WordPress, `core/post-time-to-read` | it exists |
| Names of the parts, colours, the author's record | the site | its content and its look |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The trail says where the visitor is (Priority: P1)

A visitor on a page three levels deep sees each parent and can go up. A search engine reads the same steps.

**Independent Test**: a site with a posts page, nested pages, nested categories and one post type with an archive; the
trail and its data are compared on each kind of page.

**Acceptance Scenarios**:

1. **Given** a page "Team" under "About", **When** it is opened, **Then** the trail is Home, About, Team, and only Team
   is marked as the current page.
2. **Given** a posts page "Blog" and a post in "Engineering", **When** the post is opened, **Then** the trail is Home,
   Blog, Engineering, the post; with "Show the category" off it is Home, Blog, the post.
3. **Given** a category, tag, author or date archive, **Then** the trail is Home, Blog, then the archive's name without
   "Category:".
4. **Given** an entry of a post type with an archive, **Then** the archive is the step after Home.
5. **Given** search results and a missing page, **Then** the last step says so, and no step names a post.
6. **Given** a parent that is a draft or private, **Then** a visitor sees no step for it.
7. **Given** no SEO plugin, **Then** the page has one `BreadcrumbList` with the linked steps of the trail and the last
   one. **Given** Yoast SEO, Rank Math, All in One SEO or SEOPress, **Then** CoreX prints none.

### User Story 2 - A page has a short name in the trail (Priority: P1)

An editor whose page title is a full sentence types "Breadcrumb name: Outsourcing" in the page's settings.

**Acceptance Scenarios**:

1. **Given** a breadcrumb name, **When** the page or a page under it is opened, **Then** that step shows the name. The
   title, the menu and the address do not change.
2. **Given** an empty name, **Then** the step shows the title.
3. **Given** a page that only groups others, with "Link this page in breadcrumbs" off, **Then** its step is plain text,
   it is not marked as the current page, and the data leaves it out.

### User Story 3 - A visitor moves between the parts of a long page (Priority: P1)

An editor adds "Section navigation", picks four parts of the page and types a short name for each. A visitor sees them in
a bar at the foot of the screen, with the part being read marked.

**Acceptance Scenarios**:

1. **Given** a floating bar, **When** the visitor reaches the first listed part, **Then** the bar shows; after the last
   listed part ends, it goes.
2. **Given** a link, **When** it is chosen, **Then** the page goes to that part, clear of a sticky header, and the
   keyboard goes on from there.
3. **Given** names that do not fit on one line, **Then** the bar is one button with the current part's name, which opens
   the list. With "On small screens" set to "Do not show", there is no bar instead.
4. **Given** a listed part that is not on the page, **Then** its link is left out. With fewer than two left, there is no
   bar.
5. **Given** scripts off, **Then** the links are a plain row where the editor put the block.
6. **Given** a keyboard user, **Then** no focused control is ever under the bar.

### User Story 4 - A reader sees an article's headings and its author (Priority: P2)

**Acceptance Scenarios**:

1. **Given** an article with three or more second-level headings, **Then** "On this page" lists them, beside the text on
   a wide screen and as one closed line above it on a phone. With fewer there is no list.
2. **Given** a heading that an editor renames, **When** the article is saved, **Then** the list follows.
3. **Given** the visitor scrolls, **Then** the heading being read is marked.
4. **Given** "Show the minutes left" on, **Then** the number goes down as the visitor reads.
5. **Given** an author who is a record and not a user, given by the site, **Then** the author box shows that person.
6. **Given** an author with no picture, job title or biography, **Then** each missing part leaves no gap.
7. **Given** "Related by topic", **Then** it lists entries with a term of the current one, never the current one.

### User Story 5 - Pictures and the copyright line (Priority: P3)

**Acceptance Scenarios**:

1. **Given** a gallery or team picture picked from the library, **Then** it has `srcset`, `sizes`, `width` and `height`.
2. **Given** a copyright line typed with the year placeholder, **Then** the page shows this year in its place.

### Edge Cases

- **The home page**: no trail and no data. Today's block prints "Home" and the title there.
- **A page in several categories**: the first one WordPress gives, as `core/breadcrumbs` does. A site chooses another with
  WordPress's own filter `block_core_breadcrumbs_post_type_settings`.
- **Page 2 of a list**: the list is a linked step and "Page 2" is the last one.
- **A title with markup**: the step is its plain text.
- **Two trails on one page**: both show; the data is printed once.
- **A part shorter than the window at the end of the page**: when the page cannot scroll further, the last listed part in
  view is marked.
- **A part that is a heading, not a section**: it lasts until the next listed part or the next heading of its level.
- **The Assistant's button, a cookie notice**: the bar and the Assistant's button do not overlap (FR-037).
- **A bar inside an element that has a `transform`**: the browser fixes it to that element and not to the window. The
  editor's note says to put the block at the top level of the page.
- **Two headings with the same words, a heading with no Latin letters**: each gets its own id (FR-042).
- **A password-protected article**: no contents list until the password is given.
- **An article split into pages**: the list holds the headings of the page being read.

## Requirements *(mandatory)*

### The trail (G-014, #760)

- **FR-001**: One service MUST build the steps of the current request. `corex/breadcrumbs` prints them, FR-008 prints their
  data, and nothing else in CoreX works out a trail.
- **FR-002**: The service MUST take its steps from WordPress: it renders `core/breadcrumbs` for the queried object and
  reads the steps from `block_core_breadcrumbs_items`. It MUST NOT change a `core/breadcrumbs` block that a site placed
  itself.
- **FR-003**: It MUST then correct them. The service knows the request's own chain: the queried entry or term, its ancestors, the
  posts page and the chosen term. It walks WordPress's steps beside that chain, the current step first, and uses the address
  only to confirm a pair: the current step has none, and two steps may share one. A step it cannot pair is left as WordPress
  gave it. The corrections:
  1. leave out a parent that is not publicly viewable;
  2. add the posts page, when one is set, before a category, tag, author or date archive, and a post type's archive before
     an archive of a taxonomy that belongs to that type alone;
  3. from slice 2, put in each page's breadcrumb name (FR-010) and take away the address of a page set not to be linked
     (FR-011).
- **FR-004**: `corex/breadcrumbs` MUST have one setting, "Show the category", on by default. Off leaves out the term steps
  of an entry. An archive of terms keeps its own.
- **FR-005**: The filter `corex_breadcrumb_steps` MUST receive the finished steps, each with its label, its address or
  none, its kind and its id, and whether it is current. A step a site adds with no address prints as plain text.
- **FR-006**: The markup MUST stay a `nav` named "Breadcrumb" with an ordered list. Only the last step has
  `aria-current="page"`. The separator MUST NOT be read aloud, and MUST be mirrored right to left. The look is the approved
  kit's and is not changed here.
- **FR-007**: A breadcrumbs block saved before this change MUST show the new trail without being edited. In the editor it
  shows the trail of the entry being edited; in a template it shows a sample trail.
- **FR-008**: With no SEO plugin active, the first trail on a page MUST be followed by one
  `<script type="application/ld+json">` holding a `BreadcrumbList`: the steps that have an address, with absolute
  addresses, then the current step, numbered from 1. A step with no address is left out, because a list item other than the
  last needs one. There is none on the home page, search results, a missing page, in the editor or in a feed. A name is the
  step's plain text: tags removed and entities decoded. The whole is encoded by `wp_json_encode()` with `JSON_HEX_TAG` and
  `JSON_HEX_AMP` and without `JSON_UNESCAPED_SLASHES`, because a title or a site's own step may hold `</script>`. A test MUST
  cover a title with `</script>`, an ampersand and a curly quote.
- **FR-009**: CoreX MUST print no such data by default when Yoast SEO, Rank Math, All in One SEO or SEOPress is active (found by the
  constant each one defines). The filter `corex_breadcrumb_data` receives that default and decides either way, because a site
  may have such a plugin with its breadcrumbs off. Spec 144's add-on takes the steps from FR-001 and answers false when it
  prints them in its own graph.

### The breadcrumb name (G-058, #763)

- **FR-010**: Every public post type that uses the block editor MUST have a "Breadcrumbs" panel in the document settings,
  with "Breadcrumb name": plain text, optional, described as "Used in breadcrumbs. Leave it empty to use the title."
- **FR-011**: The panel MUST have "Link this page in breadcrumbs", on by default, described as "Turn it off for a page that
  only groups other pages."
- **FR-012**: Both MUST be kept as post meta (`_corex_breadcrumb_name`, `_corex_breadcrumb_unlinked`) and reach the editor through one
  REST field made with `register_rest_field()`, not through `custom-fields` support: adding that support to a type would show
  its other REST meta too. The field is written only by someone who may edit that entry, and the name is cleaned as plain text
  on the server. They MUST be deleted with the entry. A `wpml-config.xml` in the add-on, which Polylang also reads, says to
  translate the name and copy the other.

### Section navigation (G-015, #761)

- **FR-020**: A block `corex/section-navigation` MUST hold a list of links, each to an anchor on the same page with its own
  short name. It is used once per page.
- **FR-021**: The editor MUST offer the parts of the page by the words of their first heading: every block with an anchor,
  and every top-level block that can have one. Choosing a part without an anchor gives it one, made from its heading. An
  editor never has to know what an anchor is. Names are typed in place; links can be reordered and removed by keyboard. A
  link whose part is gone says so. An anchor can also be typed, for a part that no block makes, such as a year of a grouped
  list (spec 149 FR-102); the editor says that it cannot check that one.
- **FR-022**: Settings: "Place" (Floating at the foot of the screen, the default; Under the header), "Show" for the
  floating place (While its parts are read, the default; Always), and "On small screens" (A button that opens the list,
  the default; Do not show).
- **FR-023**: It MUST be a `nav` with a name an editor can change ("On this page" by default) and plain links. The part
  being read has `aria-current="location"` and nothing else has it.
- **FR-024**: A part is being read while the reading line is inside it. The line stands at a share (`readingLine`) of the free height
  between what is fixed at the top of the window and the bar. What is fixed at the top is one page-level token,
  `settings.custom.page.top`, so that every block and every listed part can read it. It is 0 by default: a theme with a sticky
  header sets it to the header's height, and CoreX's own theme does. Between two listed
  parts nothing is marked.
- **FR-025**: With "While its parts are read", the bar MUST show from the moment the first listed part reaches the reading line until
  the last listed part has passed it. While it is away it is clear (`opacity: 0`) and takes no press (`pointer-events: none`), its
  links stay in the page for the keyboard and a screen reader, and it shows as soon as the focus enters it, so nobody loses
  what a page without scripts gives them. "Do not show" on small screens is different: there it is not displayed at all.
- **FR-026**: When the names do not fit on one line in the space there is, whatever the screen, the bar MUST become one
  button with the current part's name (its own name when none is current), or not show, by the setting. The button has
  `aria-expanded`. Its list opens above it (below it under the header), closes on a choice, on Escape and on a press
  outside, and gives the focus back to the button on Escape.
- **FR-027**: "Under the header" MUST be a row where the editor put the block, which then stays below a sticky header or at
  the top of the window.
- **FR-028**: Choosing a link MUST use the browser's own move to the anchor, so the address changes and Back works. The part lands below
  `page.top` and below a row under the header (`scroll-margin-block-start` on the listed parts). The next press of Tab MUST go
  on from that part in the three browsers; where a browser does not do so, the script moves the focus. CoreX adds no gliding
  of its own under reduced motion.
- **FR-029**: While the bar floats, the page MUST have `scroll-padding-block-end` of the bar's height, its offset and a gap, so no
  focused control is hidden by it (WCAG 2.4.11). The height changes when a name takes two lines and when the bar turns into a
  button, so the script writes the measured height to a property; the tokens' sum stands until then. A test MUST cover a name on two lines.
- **FR-030**: Text in the bar MUST be at least 4.5 to 1 and the current part's ground at least 3 to 1 against the bar. The
  default bar is opaque, so what is under it does not matter. The docs MUST give the rule for a client theme that makes the
  bar translucent: mix its ground over white and over black, and both results must pass. A blur does not count.
- **FR-031**: A link whose anchor is not on the page MUST NOT show. The server looks in the parsed blocks of the entry, with synced
  patterns resolved: the anchor setting and the id in a block's saved markup. It cannot see a part that comes from a template,
  a template part or the headings of a list grouped by year (spec 149 slice 9). So when the section navigation
  stands outside the entry, or the entry holds a Query Loop grouped by year, every link is printed, and the script takes away
  the ones that lead nowhere. Fewer than two links left means no `nav` at all.
- **FR-032**: With scripts off the block MUST be a plain wrapping row of links in the flow of the page. Where the browser says scripts
  are on (`@media (scripting: enabled)`), CSS alone floats the bar from the first paint, so nothing jumps, and keeps it clear
  until the script has said whether it shows. When the script has not said so within two seconds, the bar shows: a script
  that failed never takes the links away, and one that comes late takes over from there. The wait is a delay and not a
  movement, so it is the same under reduced motion.
- **FR-033**: It is not printed. It stands below dialogs and the phone menu.
- **FR-034**: In the editor's canvas the floating bar is drawn in the flow, with a line that says where it will stand.
- **FR-035**: The names in the button and in the list MUST go on to a second line rather than be cut.
- **FR-036**: Moving in and out is a fade, with no movement, and none under reduced motion.
- **FR-037**: At 320, 375 and 1280px the bar MUST NOT overlap the Assistant's button when both are on the page. The bar yields: it reads
  one property on the page's root, `--corex-foot-end-room` (0 by default), the room kept free at the end of the screen's foot; it stays centred while it fits beside that
  room, and otherwise moves towards the start and turns into its button. The Assistant's stylesheet only sets that property on `:root`. The rule
  belongs to corex-ui, and another fixed button can set the same property.

### The contents list (G-017, #761)

- **FR-040**: A block `corex/contents-list` MUST list the second-level headings of the entry it stands in, in order, each a link to its
  heading. They are the `core/heading` blocks of level 2 in the entry's parsed blocks, at any depth, with synced patterns
  resolved, but not inside something that can be closed (tabs, an accordion, a modal, a drawer, WordPress's Details) or a block
  that WordPress hides; the entry is never rendered a second time to find them. The script takes away a link whose heading is
  not displayed. A heading that a block prints itself, or that is typed in a
  Classic or Custom HTML block, is not listed, and the block's help says so. The list's title is typed in place ("On this
  page" by default).
- **FR-041**: It MUST print nothing with fewer than three headings. The number is a setting ("At least").
- **FR-042**: A heading keeps the anchor an editor gave it. One without gets an id when the heading block is drawn, made from its
  words with the prefix `section-`, so it cannot meet an id of the template, unique on the page and the same on every view. It
  is never written to the content. Each listed heading lands below `page.top`, as FR-028. Ids are added only on a page that has a contents list.
- **FR-043**: The block MUST stand before the text in the page's order, which is also the order a screen reader and a phone
  need. A layout places it beside the text with a grid. In a template where it comes after the text, it lists only the
  headings that already have an anchor, and the editor says why.
- **FR-044**: From `wideWidth` up it MUST show open and stay in view beside the text, scrolling inside itself when it is taller than the
  window. Below, it MUST be one closed line that opens in place, with and without scripts. It is one `details` element. On a
  wide screen CSS shows its content from the first paint, and the script sets it open, takes its title out of the keyboard's
  path and stops a press on the title from closing it, so a screen reader does not hear "collapsed" over a list that shows.
  When the window becomes narrower than `wideWidth`, it closes the line and gives the title back. With scripts off on a wide screen that word is
  heard and the title stays a stop that does nothing visible: accepted, because the list is there.
- **FR-045**: The heading being read MUST be marked by the same script and rule as FR-023 and FR-024.
- **FR-046**: "Show the minutes left", off by default, MUST show the minutes left under the title: the words of the entry still below
  the reading line, worked out as `core/post-time-to-read` works out one number (the same speed, the same rounding, never below
  1), so at the top of the text the two agree when that block shows one number and not a range. The server prints the words for
  each number, with `_n()`, so plurals are right in every language. Changes are not announced. With scripts off it does not
  show.
- **FR-047**: It MUST NOT show in the content of a password-protected entry before the password is given, and MUST NOT
  list headings from outside the entry's own content.

### The author box (G-017, #762)

- **FR-050**: A block `corex/author-box` MUST show who wrote the entry: a picture, a name as a second-level heading, a job
  title, a short text, and links. Each part but the name can be turned off.
- **FR-051**: The author MUST be a value: name, job title, text, picture, the address of their articles, and named links. By
  default CoreX fills it from the WordPress user (display name, biography, avatar when the site shows avatars, author
  archive; no job title). The filter `corex_article_author` receives it with the entry's id and may replace it or return
  none, in which case the block prints nothing. Spec 143's people record fills the same value.
- **FR-052**: A missing part MUST leave no element and no gap. An address that is not `http` or `https` is dropped.
- **FR-053**: The section MUST have the name "About the author" for a screen reader. A picture beside the name has an empty
  alternative text.

### Related by topic (G-017, #762)

- **FR-060**: The Query Loop MUST have a variation "Related by topic": entries of the same post type that share a term with
  the current one, newest first, never the current one. The taxonomy is a setting; the default is the type's first
  hierarchical one.
- **FR-061**: "Fill with the newest", on by default, MUST complete a short list with the newest other entries.
- **FR-062**: With no entry to show, the whole Query Loop MUST print nothing, its heading included.
- **FR-063**: It MUST work on WordPress 7.0, whose Query Loop has no `excludeCurrent`.

### Pictures and copyright (G-016, G-019)

- **FR-070**: `corex/gallery` and `corex/team` MUST save a library picture's id with its address and print it with
  `wp_get_attachment_image()`, with `sizes` worked out from the least column width of the block's grid (both
  grids fill the row by themselves and have no number of columns), keeping today's classes, alternative text and
  lazy loading, and still passing through the filter `corex_media_optimize_image`. As the hero does (`HeroImage.php`), it MUST
  first check with `wp_image_file_matches_image_meta()` that the id is that picture: an imported id may be another one. A
  picture saved without an id, or with one that does not match, prints as today, until it is picked again. The gallery's editor
  is still pending (G-003), so slice 7 brings it to the editor standard too.
- **FR-071**: `corex/copyright` MUST have its sentence typed in place, with links, bold and italic only, and a button that inserts the
  year as `{year}`. The year is worked out when the page is drawn, in the site's time zone. The sentence is cleaned to those
  tags on the server. An empty one prints today's words, so no saved footer changes.

### Restyling and every slice

- **FR-080**: Spec 149's FR-080 to FR-083 and FR-087 MUST hold here: every visible value is a property
  `--corex-<block>-<name>` with the token `settings.custom.<block>.<name>` as its default, ending in a literal; media
  widths are read by PHP from `theme.json`; stable classes are listed in `addons/corex-ui/README.md`.
- **FR-081**: The tokens are at least:

| Block | Tokens (`settings.custom.<block>.*`) and defaults |
|---|---|
| `sectionNav` | `background` primary, `color` surface, `backgroundCurrent` surface, `colorCurrent` primary, `border` 1px at 28% of the text colour, `radius` 999px, `listRadius` 1rem, `gap` 0.25rem, `padding` 0.5rem, `offset` 1.5rem, `itemHeight` 2.75rem, `shadow` the large preset, `fade` 150ms, `readingLine` 0.33; `rowHeight` 3.25rem, `rowBackground` surface, `rowLine` border, `rowLineCurrent` accent, `rowMark` 3px |
| `contentsList` | `color` ink-soft, `colorCurrent` ink, `lineColor` border, `lineColorCurrent` accent, `lineMark` 3px, `foldedHeight` 3rem, `background` none, `padding` 0, `radius` 0, `offset` 1.5rem, `readingLine` 0.33; `wideWidth` 1024px (`theme.json` only) |
| `page` | `top` 0px: read by both blocks and by every part they link to |
| `authorBox` | `background` surface-alt, `padding` 1.5rem, `radius` 1rem, `pictureSize` 4rem, `gap` 1.25rem |

- **FR-082**: A fixture theme MUST override each token and a browser test MUST prove each one changes what renders (spec 149
  FR-085). One fixture MUST make the bar translucent and prove FR-030's rule on both grounds.
- **FR-090**: Spec 149's FR-090 to FR-095 MUST hold for every slice: translation, tokens and logical properties only, the
  editor standard of spec 136, what the slice rests on, the client impact lines (listed for `v0.51.0`) and the docs. `corex/breadcrumbs` and
  `corex/author-box` are `records` blocks; the section navigation, the contents list's title and the copyright line are
  typed in place.
- **FR-091**: Every visible slice MUST be measured at 320, 375, 782 and 1280px, light and dark, left to right and right to
  left, by keyboard, with scripts off and with reduced motion, in Chromium, Firefox and WebKit.

## Design first

| Design | What is drawn | Slice that waits |
|---|---|---|
| 150-D1 | Section navigation: the bar over a light and a dark part, the row under the header, dark theme with the focus, the phone's button closed and open, Arabic, a long name, the choices | 3 |
| 150-D2 | The contents list beside the text and on a phone, the author box, dark theme, Arabic, long headings, an author with a name only, the choices | 4, 5 |

Both wait for the owner (`design/handoffs/spec-150-section-navigation.md`, `spec-150-article-parts.md`). The trail, the
line under an article's title and the related cards are in the approved visitor kit and are not drawn again.

## Success Criteria *(mandatory)*

- **SC-001**: On each kind of page of User Story 1 the visible trail is as written there, and where FR-008 prints data it holds
  the same linked steps.
- **SC-002**: A saved breadcrumbs, gallery, team or copyright block shows the same or the new correct output with no edit.
- **SC-003**: No press of Tab, forwards or backwards, leaves the focus under the bar in three browsers.
- **SC-004**: The section navigation and the contents list cause no layout shift.
- **SC-005**: Zero serious or critical axe findings on each block's test page, in both directions.
- **SC-006**: A page without these blocks loads none of their files.

## Client impact

- **Muva** and **Perego** use none of `corex/breadcrumbs`, `corex/gallery`, `corex/team` or `corex/copyright` in their
  site folders. Perego switched corex-ui and corex-blocks off on its live site on 2026-10-24
  (`perego/sites/perego/DECISIONS.md:4272`). Muva has both on, so it gains the new blocks, the "Breadcrumbs" panel and the
  Query Loop variation in the editor; nothing on a page changes until an editor uses one. No step is needed.
- **Mizzey** is not on this line.
- **Any site that placed `corex/breadcrumbs`** sees the full trail after the update, and the data when it has no SEO
  plugin. The changelog says so first.
- **CoreX's own theme**: the footers that use `corex/copyright` print the same words. `single.html` is not changed here.

## Out of scope

- CoreX's own article template: the contents list, the author box and the related list placed in `single.html`, the reading
  progress bar, Previous and Next, the featured post and the category links of US-BLG-01. They belong to the theme's
  redesign.
- A byline under the title: WordPress has the date, author and reading time blocks.
- The SEO add-on (spec 144), the people record (spec 143), a list grouped by year (gap G-061, spec 149 slice 9).
- The eleven other blocks of G-003 whose editors are still pending, and the account block's editor. They are this spec's last
  slice by #701 and are written as an amendment before they are built (slice 9).

## Slices

One pull request each, test first, merged into `main` on green.

| Slice | What | Requirements | Waits on | Principles | Rests on |
|---|---|---|---|---|---|
| 0 | This spec, DECISIONS #760 to #762, the gap rows, the two drawings | | | X | nothing |
| 1 | The trail and its data | FR-001 to FR-009, without FR-003 point 3 | 0 | III, IV, VII, IX | spec 136 slice 4 (on `main`) |
| 2 | The breadcrumb name and the unlinked page | FR-010 to FR-012, FR-003 point 3 | 1 | III, VII, IX | slice 1 |
| 3 | Section navigation | FR-020 to FR-037, FR-080 to FR-082 | 0, 150-D1 approved | V, VI, VIII, IX | spec 137's sticky header (on `main`) |
| 4 | The contents list | FR-040 to FR-047, FR-080 to FR-082 | 3, 150-D2 approved | V, VI, VIII | slice 3's script |
| 5 | The author box | FR-050 to FR-053, FR-080 to FR-082 | 0, 150-D2 approved | III, V, VII, VIII | nothing |
| 6 | Related by topic | FR-060 to FR-063 | spec 149 slice 1 | III, VI | spec 149 slice 1's Query Loop filter |
| 7 | Pictures of the gallery and the team, and the gallery's editor | FR-070 | 0 | VI, VII, IX | spec 136 slice 1 |
| 8 | The copyright sentence | FR-071 | 0 | VII, VIII | nothing |
| 9 | The rest of G-003's editors | to be written | an amendment of this spec | to be written | spec 136 slice 1 |

FR-090 and FR-091 hold for every slice. Slices 1, 2, 7 and 8 draw nothing new and can be built while the drawings wait.
Slice 1 first: every inner page waits for it.
