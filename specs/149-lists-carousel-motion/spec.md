# Feature Specification: Lists, the carousel, the ticker and motion

**Feature Branch**: `spec/149-lists-carousel-motion` (the spec), then one branch per slice

**Created**: 2026-11-23

**Status**: Draft

**Input**: The Blackstone gap programme (DECISIONS #651, #652), ordered by #701: the first spec after wave 1,
released as `v0.50.0` on `release/gap-line`. Gaps G-008 (a record picker), G-010 (a carousel of records and a
partner ticker), G-012 (reveal on scroll and count-up, moved here from spec 150) and G-009 (visitor-side filters),
in that order, from the Blackstone eIT site's fit check. Planning workspace stories US-BLK-03 (the part spec 136
left, #674) and US-BLK-07, whose acceptance criteria are used here as written. Decisions #722 to #731.

## Why this spec exists

The Blackstone site's rule (its decision 29) is that every visible slice matches its Figma frame, and a slice waits
rather than differs. Its Home page waits on four CoreX gaps: a carousel of eight newest articles that moves by
itself with an edge fade (HOM-4), three hand-picked stories in the order picked (HOM-5), a ticker of partner logos
(HOM-8), and figures that count up (HOM-2, and the hero's stats scene). Every section of every page reveals as it
comes into view (SHR-4). Its list pages (SSL-3, LLL-2, EVT-2, later the jobs list) need filters a visitor sets.
These are not Blackstone's alone: any product CoreX builds lists records, shows a carousel and a logo strip.

### What was measured (`main` at `26083a55`, 2026-11-23)

- `corex/posts` (`addons/corex-ui/src/Blocks/posts/`) has one attribute, `count` (1 to 12). It reads only `post`,
  newest first, and prints a linked title per item (`PostsRenderer.php:42-46`). `corex/projects`
  (`addons/corex-kit-portfolio`) reads `corex_project` and prints a thumbnail and a title; `corex/jobs`
  (`addons/corex-careers`) reads `corex_job` and prints a title and one line of terms. None has a post type,
  taxonomy, order, pages, card layout or a choice of records.
- No CoreX code registers a Query Loop variation, filters `query_loop_block_query_vars`, or registers a block
  support. The theme uses core's Query Loop in six templates: `archive.html`, `index.html` and `search.html`
  inherit the main query; `archive-corex_project.html`, `single-corex_project.html` and `single.html` have their
  own query.
- `corex/carousel` has `slides` (text strings), `perView` (1 to 6, one number for every width), `autoplay` and
  `label`. Its script advances every 5000 ms (`view.js:110`), wraps to the first slide, stops on hover, focus and
  a hidden tab, and never runs under reduced motion. There is no Pause button, no loop or control option, and the
  arrows and dots show with scripts off. `corex/slide` does not exist yet: it is spec 136 slice 7 (#675).
- `corex/stat` prints its value as plain text; no block has a script for count-up or reveal. The only
  IntersectionObserver in CoreX is the carousel's.
- Motion tokens differ between `main` and the line. On `main`, `settings.custom.motion.duration` is instant 80ms,
  fast 140ms, base 200ms, slow 320ms, with `.easing` standard and emphasized, from `0a71df17` (spec 121, #470).
  `v0.48.1:theme/theme.json` has fast 150ms, base 250ms, slow 400ms and no `instant`, and the line never carries
  `0a71df17`. `custom.control.height` and spacing `25` are `main`-only too.
- `section-selected-work.php`, `page-about.html` and `page-landing.html` are CoreX's own `theme/` files in the
  forks. Both clients run their own themes (`muva-theme`, `perego-theme`), and no site theme or site plugin uses
  `corex/projects`, `corex/stat`, `corex/stats` or `corex/carousel`. Muva has `corex-kit-portfolio` off
  (`muva/sites/muva/DECISIONS.md:45-47`), has corex-blocks and corex-ui active (`muva/sites/muva/DECISIONS.md:45`),
  and runs no corex-ui block and no portfolio kit, as spec 136 says. Perego switched off corex-ui and corex-blocks
  on its live site on 2026-10-24 (`perego/sites/perego/DECISIONS.md:4272`), so nothing in this spec runs there.
  What reaches Muva is the Chosen records variation, the filter blocks and their hooks, which change nothing on a
  page without a filter bar (FR-063), and, because corex-ui is active there, the Reveal setting on core's Group,
  Cover and the other listed blocks, with its `render_block` hook; nothing on a page changes unless an editor sets
  it. Its saved content was not read.

### Decisions this spec settles (DECISIONS #722 to #731)

- **#722 Lists are WordPress's Query Loop.** CoreX adds a record picker to it and retires `corex/posts` and
  `corex/projects` from the inserter. Saved copies keep rendering. `corex/jobs` is retired by spec 141, which
  gives jobs their card and filters (G-036).
- **#723 A carousel's items come from its slides, from one Query Loop, or from one Gallery.**
- **#724 The carousel's options**: sizes per screen, controls, loop and timing, and what a carousel saved before
  the change keeps.
- **#725 The ticker is a mode of the carousel**, with a Pause button that is always shown.
- **#726 Reveal is a CoreX block setting** that never hides content from a reader without the script.
- **#768 A client theme may start a reveal from nothing, and a block may reveal as the page opens.** Both are off
  until a site asks for them; it amends #726.
- **#767 A carousel may open on a chosen slide, a centred row lets every slide reach the middle, and a client theme may
  lay the side arrows over the slides.** All of it is off until chosen; it adds to #724.
- **#727 Count-up is an option of `corex/stat`** and a documented attribute that any block may use.
- **#728 Filters live inside the Query Loop they filter**, as a form that works without the script; the address
  carries term ids.
- **#729 What is CoreX's and what is the site's.**
- **#730 The slices, what each rests on, and the line.**
- **#731 Every visible value is a token a client theme can change**, tested with a fixture theme.

## What is CoreX's and what is the site's (#729)

| Feature | Where | Why |
|---|---|---|
| Record picker on Query Loop | CoreX, `corex-blocks` | every product hand-picks records for a home page |
| Carousel sources, sizes, controls, loop, timing | CoreX, `corex-ui` | the carousel is CoreX's block |
| Ticker mode | CoreX, `corex-ui` | logo strips are common; the Pause rule is CoreX's (#652) |
| Reveal setting, count-up | CoreX, `corex-ui` (one script each) | every page section may use them |
| Filter blocks | CoreX, `corex-blocks` | every archive of every product |
| Card patterns (`lens-card`, `story-card-bento`, `story-card-glass`), the bento layout, the coverflow style, card hover dimming | Blackstone, its site plugin and child theme | the site's own look, drawn in its Figma |
| Story, event and office post types, their taxonomies and fields | Blackstone (spec 151 for what CoreX generates) | the site's content model |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - An editor hand-picks records in the order wanted (Priority: P1)

A marketing editor places a Query Loop, switches it to "Chosen records", searches for stories by title, adds three,
puts them in order and publishes. The page and the editor's canvas show those three, in that order, in the site's
card pattern.

**Why this priority**: HOM-5 and SSL-2 wait for it, and it is the base the record carousel stands on.

**Independent Test**: insert the variation, pick three posts out of date order, check the canvas and the page show
them in the picked order; unpublish one and check the page shows two and the editor names the missing one.

**Acceptance Scenarios**:

1. **Given** a Query Loop set to "Chosen records" for a post type, **When** the editor adds records by searching
   their titles, **Then** the canvas shows them in the order they were added.
2. **Given** chosen records, **When** the editor moves one up or down with the keyboard or removes one, **Then**
   the canvas and, after saving, the page follow.
3. **Given** a chosen record that is later unpublished or deleted, **When** the page renders, **Then** it is left
   out without an error, and the editor's panel names it as unavailable with a button to remove it.
4. **Given** no record chosen yet, or a filter that returns none, **When** the editor looks at the block or a
   visitor opens the page, **Then** the result is empty and the canvas and the page show the Query Loop's own "No
   results" content; the panel says to choose records.
5. **Given** a page with `corex/posts` or `corex/projects` saved on it, **When** it renders, **Then** it prints
   what it printed before; **When** an editor opens it, **Then** the block offers "Replace with a Query Loop",
   which an editor must press.

---

### User Story 2 - A carousel of records that fits every screen and can be stopped (Priority: P1)

An editor puts a Query Loop of the eight newest articles inside a carousel, sets slide width or slides per view,
turns on "Advance by itself" and an edge fade. A visitor on a phone sees whole slides, can swipe, and can press
Pause.

**Why this priority**: HOM-4 (Leadership Lens) and SSL-2 (featured stories) wait for it; US-BLK-03's criteria
are owed since spec 136.

**Independent Test**: a carousel holding a Query Loop of eight posts, a carousel holding a Gallery, a carousel of
slides; each checked at 375, 782 and 1280px, light and dark, left to right and right to left, with and without
scripts, with reduced motion, with keyboard only.

**Acceptance Scenarios**: US-BLK-03's criteria, as written (below), and:

1. **Given** a carousel holding one Query Loop, **When** the page renders, **Then** each record is one slide, and
   the record picker of User Story 1 works inside it.
2. **Given** a carousel holding one Gallery, **When** the page renders, **Then** each image is one slide with its
   alternative text, and an image set to "Expand on click" opens WordPress's own larger view.
3. **Given** "Advance by itself" on, **When** the page loads, **Then** a Pause button is shown and the carousel
   advances at the seconds set, never below 4.
4. **Given** an edge fade at the end, **When** the page is right to left, **Then** the fade is on the left.
5. **Given** five slides, three in view, the current one in the centre and "Opening slide" 3, **When** the page loads,
   **Then** slides 2, 3 and 4 are in view with 3 in the middle, its dot is the current one, nothing slides to get there and
   the page itself does not scroll; the same holds right to left.
6. **Given** the same carousel with scripts off, **When** the page loads, **Then** it opens on slide 3 where the browser
   can do so without a script, and on slide 1 elsewhere, with every slide in reach.
7. **Given** a theme that sets the arrows' inset to a negative length, **When** the arrows stand at the sides, **Then**
   both lie over the outer slides at the same distance from the row's edges, left to right and right to left.

**US-BLK-03 acceptance criteria (as written; the first criterion's image and the last were met by spec 136):**

* A slide can be a testimonial (quote, name, role, photo or initial), an image (with its alternative text, opening a
  larger view), a logo, or a project card; a text slide still works
* The number of slides in view drops with the screen: a 6-up carousel shows at most two on a phone and four on a
  tablet; the 2-up carousel shows part of the next slide
* Dots are at least 24 by 24px including their spacing, and arrows at least 44px
* When autoplay is on, a visible Pause button stops it and becomes Play; autoplay still stops on hover, on focus and
  when the tab is hidden, and never runs with reduced motion
* With scripts off, no arrow, dot or Pause is shown, and the row still scrolls by swipe and keyboard
* On touch screens the arrows are hidden and the dots stay
* Images beyond the visible and next slides load lazily and keep their space
* In right-to-left pages the slide order and the arrows follow the page direction
* Carousels saved before the change keep their slides

---

### User Story 3 - A ticker of partner logos with a Pause button (Priority: P1)

An editor adds a Gallery of partner logos to a carousel and chooses "Ticker". The logos move in one continuous
line with edge fades; a visitor can pause them, and a visitor who asked for reduced motion sees them still.

**Why this priority**: HOM-8 waits for it.

**Independent Test**: a ticker of fourteen logos at 375 and 1280px, left to right and right to left; Pause and
Play by mouse and keyboard; hover and focus stop it; reduced motion shows a still row; scripts off shows a still
row; a screen reader hears each logo once.

**Acceptance Scenarios**:

1. **Given** a ticker, **When** the page loads with no reduced-motion preference, **Then** the items move in one
   continuous loop with no gap or jump, and a Pause button is shown.
2. **Given** a moving ticker, **When** a visitor hovers it, focuses an item in it, presses Pause, or hides the
   tab, **Then** it stops; Play, leaving it, or showing the tab again resumes it, except after Pause, which only
   Play undoes.
3. **Given** reduced motion or scripts off, **When** the page renders, **Then** the items are shown still, every
   item reachable, and no Pause button is shown.
4. **Given** a right-to-left page, **When** the ticker moves, **Then** it moves in the page's reading direction.
5. **Given** a ticker, **When** a screen reader reads it, **Then** each item is read once: the copy that makes
   the loop seamless is hidden from it and cannot take focus.

---

### User Story 4 - Figures count up when they come into view (Priority: P2)

An editor turns on "Count up" on four `corex/stat` blocks in a KPI band. A visitor scrolling to the band sees each
figure count from zero to "120+", "1,300+", "9" and "50+".

**Why this priority**: HOM-2, WWA-4 and CAP-6 wait for it, and the site's hero scenes take the same script.

**Independent Test**: four stats with count-up on, in Latin and Arabic-Indic digits; check the start, the end, no
layout shift, reduced motion, scripts off, and what a screen reader hears.

**Acceptance Scenarios**:

1. **Given** count-up on, **When** the figure first comes into view, **Then** it counts from zero to its value
   once, keeping its prefix, suffix, grouping and digits.
2. **Given** reduced motion, scripts off, or a value the script cannot read as a number, **When** the page
   renders, **Then** the final value is shown as written.
3. **Given** a screen reader, **When** it reaches the figure, **Then** it hears the final value once, never the
   numbers in between.
4. **Given** the count runs, **When** the numbers change, **Then** nothing around them moves.

---

### User Story 5 - Sections reveal as they come into view (Priority: P2)

An editor sets "Reveal" on each section's top Group. A visitor scrolling down sees each section fade and rise in.

**Why this priority**: SHR-4: every section of the site's design reveals.

**Independent Test**: a page of eight Groups with reveal on; check the page with scripts off, with reduced motion,
in the editor's canvas, when printed, and its layout shift and largest paint.

**Acceptance Scenarios**:

1. **Given** reveal on a block below the fold, **When** it comes into view, **Then** it moves from the design's
   start state to its end state once.
2. **Given** a block already in view when the page loads, **When** the script starts, **Then** it is shown as it
   is, not animated, unless "Also when the page opens" is on (criterion 6).
3. **Given** scripts off, reduced motion, the editor's canvas, or print, **When** the page or canvas renders,
   **Then** every block is shown in its end state.
4. **Given** "Inner blocks one after another", **When** its direct inner blocks come into view, **Then** each
   reveals as it comes up itself, and those that come up together reveal in order, a short step apart.
5. **Given** a client theme that sets `reveal.opacityStart` to 0, **When** a visitor scrolls to the end of the page,
   **Then** every block has been shown, and criterion 3 holds as with CoreX's default.
6. **Given** "Also when the page opens" on a block of the first screen, **When** the page opens, **Then** the block
   moves to its place once, from the first frame a person sees, and the page's largest paint is the same element
   as without it and does not wait for the movement.

---

### User Story 6 - Visitors filter a list and share it (Priority: P2)

A visitor on the success stories page opens "Industry", ticks Government and Banking, and the list shows only those
stories, with chips for the two and a count read out. The address carries the filter; a colleague opening it sees
the same list.

**Why this priority**: SSL-3, LLL-2 and EVT-2 wait for it, and later the jobs list (spec 141). It ships in
`v0.50.0` if it is on `main` when the first three gaps are, otherwise with the next tag (#701).

**Independent Test**: a Query Loop of a post type with two taxonomies and a date, the filter bar holding two term
filters, a year filter and a status filter; each checked with and without scripts, at 375 and 1280px, right to
left, keyboard only, with a screen reader.

**Acceptance Scenarios**: US-BLK-07's criteria, as written (below), and:

1. **Given** a term filter, **When** a visitor ticks more than one term, **Then** the list shows items in any of
   them, and the control says how many are selected.
2. **Given** a year filter, **When** a visitor picks a year, **Then** only items dated that year are listed.
3. **Given** a status filter on a date field, **When** a visitor picks "Upcoming", **Then** only items whose end
   date (or start date, with no end) is today or later in the site's time zone are listed, as FR-061 says.
4. **Given** "Load more" in place of page links, **When** a visitor presses it, **Then** the next page's items are
   added below and focus moves to the first new item; with scripts off it is a link to the next page.
5. **Given** a phone and the script, **When** the page renders, **Then** the filters fold into one "Filters" button
   that names how many are active and opens them in a sheet; without the script they stay a form with Apply.
6. **Given** a filtered address, **When** a search engine reads it, **Then** the page asks not to be indexed and
   its links are still followed.

**US-BLK-07 acceptance criteria (as written):**

* A filter bar block on an archive offers a choice for each category-like grouping of the items listed (for projects:
  Type and Status)
* Applying a filter lists only matching items; the address carries the filters, so a shared link shows the same list
* Each active filter shows as a chip with a button named "Remove filter: <value>", and "Clear all" removes them all
* The bar works with scripts off, as a form that reloads the page
* With no match, the list says no items match these filters and offers Clear all
* The number of results is announced after filtering
* Labels are translatable and the bar mirrors in right-to-left pages

### Edge Cases

- A chosen record of another post type than the Query Loop's: it is not shown; the panel searches only the Query
  Loop's post type.
- A site with Polylang or WPML: a chosen id may belong to another language. A filter (`corex_chosen_records`) lets
  the language adapter of spec 148 map each id to the page's language; with no adapter the ids are used as saved.
- A carousel holding a Query Loop and slides at once: the editor allows one source only; the placeholder offers the
  three.
- A carousel with fewer items than fit in view: no arrows, dots, Pause or movement; the items are shown still.
- A ticker whose items are fewer than the screen is wide: the loop is filled by repeating the copy as often as
  needed, every copy hidden from screen readers.
- A count-up value with text around it ("Over 120 projects"): only a value that is a number with an optional
  prefix and suffix counts; anything else is shown as written.
- Reveal on a block inside a carousel, a ticker, a modal or a drawer: not offered there; a saved one is ignored.
- "Also when the page opens" on a block that is below the first screen (on a phone, say): it reveals on scroll, as any
  other block does.
- Two Query Loops with filters on one page: each reads only its own part of the address (the Query Loop's id).
  Two filtered loops with the same id: the editor warns and gives the second a new id (FR-060).
- A term filter whose taxonomy has no terms with items: it is not printed.
- A filtered list that is also paged: changing a filter goes back to the first page.
- Page links in place of "Load more": the first amount for a small screen (FR-074) is not offered, because a page would then
  hide items with no way to them.
- A link to an item that is hidden on a small screen: the item and those before it are shown.
- A list grouped by year with one year only: it shows its heading. A list with no item prints none.

## Requirements *(mandatory)*

### Lists and the record picker (G-008, #722)

- **FR-001**: CoreX MUST register a Query Loop variation named "Chosen records" whose query holds an ordered list of
  record ids (`query.corexChosen`) and a post type. The variation hides core's query controls (`allowedControls`
  empty). The post type is chosen in the variation's panel, and a site's pattern MAY lock it.
- **FR-002**: Its block settings MUST offer, built only from WordPress's own components: a search by title in the
  Query Loop's post type, the chosen records in order, a button to move each up and down, and a button to remove
  each, all usable by keyboard and named for a screen reader.
- **FR-003**: On the page, a Query Loop with chosen records MUST list exactly those that are published and readable
  by the visitor, in the chosen order, ignoring every other query key (taxonomy, author, search, order, offset,
  sticky, page size). With no chosen id, or a filter that returns none, the result MUST be empty (`post__in` of
  `[0]`) and the loop's "No results" content MUST show, on the page as in the canvas.
- **FR-004**: The editor's canvas MUST show the same records in the same order. WordPress 7.1 forwards extra query
  keys to the REST request (`block-library.js`, `restQueryArgs`). The work is a `rest_{$post_type}_query` filter
  for every REST post type (including ones registered later) that overrides `per_page`, `offset`, `order`,
  `orderby` and `sticky` when the key is present. A test MUST compare the canvas with the page.
- **FR-005**: A chosen record that is no longer published or readable MUST be left out of the page without an
  error, and named in the panel as unavailable, with a button to remove it.
- **FR-006**: A filter `corex_chosen_records` MUST receive the ids, the post type and the block, and return the ids
  to use, so a language adapter can map them (spec 148).
- **FR-007**: `corex/posts` and `corex/projects` MUST leave the inserter and MUST render content saved with them as
  before. Each MUST offer a transform "Replace with a Query Loop" that writes a Query Loop of the same post type and
  count with a post template that prints what the block printed: it writes the Query Loop with the class
  `corex-posts` (or `corex-projects`), the wrapper the old block's grid sits on, beside the classes
  `corex-posts__item` and `corex-posts__title` (for projects `corex-projects__item`, `corex-projects__thumb` and
  `corex-projects__title`, read from `ProjectsRenderer.php:44,64`). CoreX enqueues the retired block's stylesheet
  when a Query Loop with that class renders. A browser test measures the transformed list against today's render.
  It runs only when an editor presses it. Both become kind `records` in spec 136's table; spec 136's pending list
  and count already say so (this change edited them), so slice 1 does not edit spec 136.
- **FR-008**: The corex-ui pattern `corex/news`, the only pattern holding `corex/posts` (`PatternLibrary.php:218`),
  MUST insert a Query Loop instead. The company kit applies that pattern (`CompanyBlueprint.php:74`), so a kit
  applied after the change writes the Query Loop; pages written by an earlier apply keep `corex/posts`. Slice 1
  MUST also change `theme/patterns/section-selected-work.php:31` and
  `addons/corex-kit-portfolio/src/PortfolioBlueprint.php:79,86` to Query Loops, and
  `packages/cli/src/Release/ComponentCoverageDefaults.php:74-75`, which names `corex/posts`.
- **FR-009**: `corex/jobs` is not changed here (spec 141).

### Carousel items (G-010, #723)

- **FR-010**: `corex/carousel` MUST accept as its items exactly one of: its `corex/slide` blocks (spec 136 slice
  7), one Query Loop (each record of its post template is an item), or one Gallery (each image is an item). The
  editor's placeholder MUST offer the three; once one is placed the other two are not offered.
- **FR-011**: The renderer MUST mark each item as a slide in the markup the carousel's script and styles read,
  whatever the source, and MUST keep the source block's own markup inside it. Inside the carousel the post
  template's grid and the Gallery's columns are overridden so that each item is one slide.
- **FR-012**: An image item set to "Expand on click" MUST open WordPress's own larger view; CoreX MUST NOT draw
  its own (#652: where WordPress's own block does the job, CoreX uses it).
- **FR-013**: The visible and next slides MUST take WordPress's own loading decision; only slides beyond them MUST
  be forced lazy, and all keep their space (HOM-4 and HOM-8 sit below the first screen, and the site's FR-037
  wants them lazy). An image whose size neither its markup nor the library gives keeps WordPress's
  decision, since a lazy one could not keep its space (#834).

### Carousel options (G-010, US-BLK-03, #724)

- **FR-020**: Size MUST be set one of two ways: slides per view for desktop, tablet and phone, or one slide width
  (a length or a spacing token) with as many in view as fit. Media queries cannot read custom properties, so the
  tablet and desktop widths are tokens (`settings.custom.carousel.tabletWidth` and `.desktopWidth`) that PHP resolves
  from the merged theme JSON into the rule it prints for the block, the way spec 137 FR-004 prints the header's
  width, without depending on spec 137's code. The defaults are the tag's own: `carousel.tabletWidth` 782px
  (`v0.48.1:theme/theme.json` `custom.nav.breakpoint`) and `carousel.desktopWidth` 1200px (its `wideSize`); 149-D1
  may change them. PHP accepts a px value only and falls back to the default otherwise, as spec 137 FR-004 does.
  The per-screen counts work without scripts.
- **FR-021**: When the tablet and phone counts are not set on a new carousel, they MUST follow US-BLK-03: at most
  four on a tablet, at most two on a phone, and a 2-up or 3-up carousel shows one slide on a phone with part of the
  next. A saved carousel follows this only when an editor turns on "Fit the screen" or sets a count (FR-029).
  "Fit the screen" is a `fitScreen` attribute, false in `block.json` and set true by the editor when a new carousel
  is inserted, so saved carousels keep their count at every width.
- **FR-021a**: The carousel MUST offer "Below the phone width, stack the first N items": those items are shown
  stacked, with no movement (SSL-2, drawn in 149-D1), and the rest are not shown on a phone: the client's drawing has seven
  in the carousel and three on a phone. It is off by default.
- **FR-022**: The gap between slides MUST be a spacing token, and the current slide MUST be alignable to the start
  or the centre. The slides in view MUST carry a class and the current one `aria-current`, so a site style (such
  as a coverflow) can draw them differently.
- **FR-022a**: The carousel MUST offer "Opening slide", a number from 1 (`openingSlide`, default 1: the first slide, as
  today). A number past the last item opens on the last. The page opens with that slide at the chosen alignment and
  current (its dot, `aria-current` and the class); the order of the slides does not change. The renderer MUST mark it
  `is-opening`. The style sheet opens the row on it with `scroll-initial-target: nearest`, which needs no script; where
  the browser lacks that property the script MUST set the row's position once, without animation, and MUST NOT scroll the
  page. With scripts off in such a browser the row opens on its first slide. FR-013 counts the visible and
  neighbouring slides from the opening one. Advancing by itself starts from it and goes back to the first slide after the
  last (FR-025). It changes nothing where the items stand still or stacked (FR-021a), and the ticker does not offer it.
- **FR-022b**: With the current slide in the centre, every slide, the first and the last too, MUST be able to stand in the
  middle, so the row keeps empty space before the first and after the last. With the current slide at the start, the first
  slide stands at the start of the row and the last at its end, with no empty space. Loop wraps the movement, not the row:
  no copy of a slide is shown. So that a filled row can be added later without a break, a slide's number MUST be its place
  among the items and never among the elements of the row, for the dots, the arrows, the script and the opening slide, and
  the README (FR-083) MUST tell a style to use the classes, never `:first-child` or `:nth-child()`.
- **FR-023**: Arrows and dots MUST each be shown or hidden by the editor. Dots MUST be at least 24 by 24px with
  their spacing and arrows at least 44px, sized from tokens. On touch screens arrows MUST be hidden and dots kept.
  The editor MUST choose where the arrows stand: under the row (the default) or at the sides (149-D1).
- **FR-023a**: At the sides, CoreX's own look keeps each arrow in a column of its own, 16px from the slides (149-D1). A
  client theme MAY lay them over the outer slides by setting `arrowInset` (`--corex-carousel-arrow-inset`) to a negative
  length: minus the arrow's size puts the arrow just inside the row's edge, and more moves it further in. So the inset
  MUST be a margin and never a grid gap (a gap cannot be negative), both arrows MUST stand the same distance from their
  edge at any inset, and an arrow MUST be drawn above the slides. When focus moves to something under an arrow, the row
  MUST scroll it clear, as FR-026 does for a fade (WCAG 2.4.11). The theme that does this answers for the arrow's 3:1
  contrast over its own pictures. Where the carousel is narrower than 16rem, as with text at 200% on a phone or in a narrow
  column, the arrows MUST stand under the row as they do by default, or the slides would have no width to be read in.
- **FR-024**: "Advance by itself" MUST take seconds with a floor of 4, MUST show a Pause button that becomes Play,
  MUST stop on hover, on focus and when the tab is hidden, and MUST never run under reduced motion. Hover and focus
  mean the slides: the focus on Pause or Play MUST NOT hold it (149-D1). The focus is one the browser shows: what a tap
  leaves, with no ring, MUST NOT hold it. A player in the slides MUST hold it while in use or heard; a video without
  sound MUST NOT. After Pause
  only Play starts it again: hover out and focus out do not (before slice 3 `view.js` restarted it on both, a WCAG
  2.2.2 defect). An arrow, a dot and a swipe MUST stop it until Play too (149-D1), and an open dialog that the carousel is
  not in, such as WordPress's larger view, MUST hold it. The page prints the button, so that nothing moves as the script runs.
  The button MUST keep one width for both its words, in any language and at any text size, so that nothing moves as it is pressed.
- **FR-025**: "Loop" is off by default, as today. Off: the arrows stop at the ends (the control at an end uses
  `aria-disabled`, never `disabled`, so focus is not lost, WCAG 2.4.3) and advancing by itself goes back to the first slide after the last. On: the arrows and advancing both
  wrap. A new carousel turned on to advance by itself does so every 5 seconds.
- **FR-026**: An edge fade MUST be offered at the start, the end, both or neither, drawn with a mask whose gradient
  direction is chosen from the page direction (a rule for `[dir="rtl"]`), since CSS gradients have no logical
  direction, and MUST never cover a control. When focus moves to an item under a fade,
  the row MUST scroll it fully into view (WCAG 2.4.11). Below the tablet width no start fade is drawn (149-D1). A fade
  shows only on a side where slides are hidden, and the current slide stands clear of the one at the start, unless it is as
  wide as the row. A slide too wide to stand clear MUST NOT be faded while it holds the focus.
- **FR-027**: With scripts off no arrow, dot or Pause MUST be shown, and the row MUST scroll by swipe and keyboard.
  The per-screen widths of FR-020 work without scripts. Where scripts run the row shows no scrollbar (149-D1 draws none),
  except in a carousel with no arrows, no dots and no fade at the end, where nothing else says there is more.
- **FR-028**: In right-to-left pages the slide order, the arrows and the direction of advance MUST follow the page.
- **FR-029**: A carousel saved before the change MUST keep today's layout and loop: `perView` stays the count at
  every width unless an editor sets the tablet or phone count; the arrows clamp at the ends and advancing by itself
  wraps, as today. Only two changes reach it, because they are WCAG 2.2 AA defects: the Pause button when it
  advances by itself, with "Pause stays until Play" (2.2.2), on a line of its own under the other controls, and the 24px dot
  and 44px arrow targets (2.5.8). Its arrows and dots do not stop it for good, as they did not. With scripts off its dead controls
  are also hidden (a dead control is a defect). FR-023's hidden arrows on touch screens and FR-025's disabled end
  control do not apply to it: its arrows stay shown and clamp without being disabled, as today. It gains the
  in-view classes and `aria-current` of FR-022, which change nothing a visitor sees. A saved carousel is one with
  none of this spec's attributes saved; setting any of them in the editor makes it a new one. The slice MUST record
  in its pull request each visible difference.
  This is a named exception to #652's third rule, recorded in #724, that the owner may overrule through the
  coordinator.
- **FR-029a**: In the editor's canvas the carousel MUST never advance and the ticker MUST never move; every item is
  still and editable (the site's FR-031, ES-018).

### The ticker (G-010, #725)

- **FR-030**: The carousel MUST offer the mode "Ticker": the items move in one continuous line at one of three named
  speeds (values set by the approved design), with no arrows or dots.
- **FR-031**: A ticker MUST always show a Pause button that becomes Play (WCAG 2.2.2), MUST stop on hover, on focus
  inside it and when the tab is hidden, and after Pause MUST move again only on Play. Focus inside it means on an
  item: the focus on Pause or Play MUST NOT hold it (149-D2).
- **FR-032**: The copies that make the loop seamless MUST be hidden from screen readers and unable to take focus
  (`aria-hidden` and `inert`); the first copy is the one read.
- **FR-033**: Under reduced motion and with scripts off, a ticker MUST show its items still, as the approved
  design's still state, every item reachable, with no Pause button.
- **FR-034**: A ticker MUST move in the page's reading direction and MUST take the edge fade of FR-026: in a
  left-to-right page items travel from right to left, and the reverse in a right-to-left page.

### Count-up (G-012, #727)

- **FR-040**: `corex/stat` MUST offer "Count up", off by default.
- **FR-041**: The page MUST carry the final value as text. The script MUST count from zero to it once, when the
  figure first comes into view, over the duration and easing of the approved design, from tokens. A figure in view
  when the script starts MUST be shown at its final value, not counted (as reveal), except as FR-041a says. The count
  MUST last under 5 seconds (WCAG 2.2.2).
- **FR-041a** (added 2026-12-23, #833; it amends the third sentence of FR-041): `corex/stat` MUST offer "Also when the page
  opens", shown only while "Count up" is on, and off by default. With it off the page, the count and the script's load are
  what they were. With it on, a figure on screen when the script starts counts too, once:
  - At once, whatever share of it is on screen, so it neither waits at zero nor goes back to it on a scroll. A figure out of
    view at that moment, below or above the window, MUST count as FR-041 says. (At an address with a fragment the browser can
    draw the top of the page before it goes there: a figure drawn then has counted, and has its value.)
  - Its final value MUST be drawn before the count covers it, and nothing but the script MUST hide it. The value is so seen
    for a moment first; the script MUST be loaded so that this is short, and MUST stay deferred.
  - A page opened in a tab nobody looks at keeps its values, and counts when it is looked at. One that the browser's back
    button brings back as it was MUST NOT count again.
  - A site's own block asks for it with the attribute's word, `data-corex-count-up="always"`. Any other word is as none.
  - FR-042 to FR-044 and FR-046 hold.
- **FR-042**: The count MUST keep the value's prefix, suffix, decimals, grouping and digit script (Latin or
  Arabic-Indic). A value that is not a number with an optional prefix and suffix MUST NOT count.
- **FR-042a** (added 2026-12-23, #837, gap G-080; it amends #828): A value drawn by a gradient that its text cuts out
  (`background-clip: text`), with a see-through text fill and a visible `color`, MUST count in that `color` and have its gradient
  again with the value. While it waits at zero and while it counts, nothing the text cuts out may be seen; a border and the other backgrounds stay.
  Neither change may show a transition of the theme's. Every way a count ends MUST bring the gradient back and leave the page's markup as it was. A
  value whose `color` is see-through too (it covers a tenth or less), or whose gradient also draws words beside the figure, MUST NOT count.
  Nor may one whose gradient is still there once it was to be away, as under a stronger rule of the theme's or in a browser without
  adopted sheets: that figure MUST stand at its value, and the others MUST count. A gradient that comes while a figure waits is taken away before it counts.
- **FR-042b** (added 2026-12-23, #837): The running number MUST take the value's own digits. `corex/stat` sets digits of one width on
  its value, and keeps them.
- **FR-043**: A screen reader MUST hear the final value only; the changing numbers MUST be hidden from it.
- **FR-044**: The figure MUST keep the final value's width while counting, so nothing around it moves (layout shift
  0 in the test).
- **FR-045**: The count-up MUST be a registered script handle with a documented attribute
  (`data-corex-count-up` on the element holding the value), so a site block such as the Blackstone hero's stats
  scene uses the same script, never its own. The attribute and the handle are written in `addons/corex-ui/README.md`.
- **FR-046**: Under reduced motion and with scripts off, the final value MUST be shown at once.

### Reveal (G-012, #726)

- **FR-050**: CoreX MUST add a "Reveal" block setting to core's Group, Cover, Columns, Media and Text, Image,
  Gallery and Query Loop and to every CoreX block, with a filter `corex_reveal_blocks` to change the list. Its
  values: none (the default), "Fade", "Fade and rise". With either, "Inner blocks one after another" MAY be turned
  on, and so MAY "Also when the page opens" (FR-052a). Both are off by default.
- **FR-051**: Reveal MUST be a registered attribute (`register_block_type_args` and `blocks.registerBlockType`),
  never written into the saved HTML, and printed by `render_block` as a data attribute on the block's first tag;
  nothing else in the markup changes, and the stylesheet and script load only on pages that use it. A test MUST
  show that with corex-ui off no block turns invalid.
- **FR-052**: A block MUST be hidden or moved only by the script, and only when it is out of view when the script
  starts; one inside another is held when the outer one is over (FR-053b), and only when it is out of view then. A block in
  view at that moment MUST be shown as it is. With scripts off, under reduced motion, in print
  and in the editor's canvas, every block MUST be shown in its end state. FR-052a is the one exception to the
  first two sentences, and never to the third.
- **FR-052a**: "Also when the page opens" MUST be off by default, and with it off nothing about a page changes. With it
  on, a block in the first screen moves from its start state to its end state once, as the page opens (#768):
  - The style sheet does it, with an animation that ends by itself, not the script, so the block is never shown, hidden
    and shown again, and a late or failed script cannot leave it hidden. The rule MUST sit inside
    `prefers-reduced-motion: no-preference`, `scripting: enabled` and `screen`, so FR-052's third sentence holds. The
    animation is printed only when its style sheet is in the page's head; otherwise the block is shown as it is.
  - Its start strength MUST NOT go under 0.3, whatever `reveal.opacityStart` is, because a headline that starts at 0
    delays the largest paint until the fade ends (measured in #768). The other values are reveal's own tokens. The wait
    of the last inner block is `reveal.staggerMax` at most.
  - It MUST move words, not pictures: on Cover, Media and Text and `corex/hero` it applies to the content and not to the
    picture, the video or the background; it is not offered on Image and Gallery.
  - A block that is out of view when the script starts MUST reveal on scroll, as FR-053 says.
- **FR-053**: A block MUST reveal once, when its top has come into view by the threshold share of the viewport
  height, or the threshold share of the block is in view, whichever comes first, so a block taller than the
  viewport still reveals; the threshold, the duration, the distance and the easing are the approved design's, from
  tokens. A test MUST use a block three viewports tall at 375px.
- **FR-053a**: `reveal.opacityStart` MUST accept any value from 0 to 1. CoreX's default stays the approved 0.9
  (149-D3), so nothing changes for a site that does not set it; a client theme sets it as FR-081 says, for the whole
  site or for one block style. The script clamps a value outside 0 to 1 and falls back to the default for one it cannot
  read; a unit test sets 0, 1, -1, 2 and a word. Because a start of 0 hides the words until they reveal:
  - The script MUST hide a block only in the step that begins to watch it. In a browser without
    `IntersectionObserver`, or when that step fails, every block is shown.
  - A block MUST be shown at once when it, or something in it, takes the focus or is the target of the address's
    fragment, when the page is printed, and when reduced motion is turned on while the page is open.
  - A browser test MUST set the start to 0 and scroll to the end of a page whose last block is short, at 375 and 1280px
    and in a 320 by 256 window (1280px at 400% zoom), and find every block at full strength. It MUST repeat scripts off,
    reduced motion and print.
  - The documentation MUST say that a start above 0 and below what holds 4.5:1 leaves weak text a reader can rest on,
    at the foot of the screen. A site picks 0, or a value whose contrast it has checked.
- **FR-053b** (2026-12-23): Reveal MUST move one level at a time. Strengths multiply and distances add, so two blocks
  held one inside the other put soft text at 4.02:1, and three at 3.38:1, where 4.5:1 is promised.
  - What moves MUST NOT be inside something that is held or moving. While the outer one waits or moves, the inner one
    stands in its place at full strength.
  - When the outer one is over (its movement ended or was cancelled, or it was shown at once), each inner one that is
    still ahead of the visitor MUST be held and watched from then on; one in view or passed is left as it is. This holds
    at any depth.
  - "Also when the page opens" on a block inside another that has it MUST be ignored: only the outer one moves as the page
    opens.
  - A browser test MUST read the strength and the drop of words at depths 1, 2 and 3 from the page, at 375 and 1280px.
- **FR-053c** (2026-12-23): With "Inner blocks one after another", each inner block MUST start when it has itself come up,
  by FR-053's threshold. Those of one block that come up together MUST go in reading order, `reveal.stagger` apart, and
  none waits over `reveal.staggerMax`. A browser test MUST see each of six cards move, at 375 and 1280px.
- **FR-054**: Reveal MUST NOT be offered on a block inside a carousel, a ticker, a modal or a drawer, and a saved
  one there MUST be ignored.
- **FR-055**: A page with reveal on its sections MUST have a layout shift of 0 and the same largest paint element
  as without it, measured by the quality suite. The suite's page MUST also hold a first screen with "Also when the page
  opens" on and `reveal.opacityStart` at 0, and its largest paint MUST NOT wait for the animation.

### Filters (G-009, US-BLK-07, #728)

- **FR-060**: CoreX MUST add a filter bar block placed inside a Query Loop, which reads that Query Loop's id and
  query from its context. It holds filter blocks, MUST show the active filters as chips with "Clear all" when a
  filter is active (US-BLK-07), and MUST show the number of results (FR-070). A filter applies only to the Query Loop that
  holds the filter bar (the server checks the loop's own inner blocks); a loop without a bar ignores `filter-*`
  parameters, so a Chosen records carousel with the same id is never filtered. Two filtered loops with the same id
  on one page: the editor warns and gives the second a new id; patterns CoreX ships (FR-008) carry no fixed
  `queryId`. A test MUST cover two loops from one pattern on one page.
- **FR-061**: Three filter blocks MUST exist: by terms of one taxonomy (multi-select; shown as a dropdown of
  checkboxes, as chips, or as tabs for one choice), by year (of the publish date or of a date field named in its
  settings), and by status from a date field (upcoming or past, in the site's time zone). Year and status also
  come as chips, tabs or a dropdown (LLL-2 draws year chips "All years", "2026"; EVT-2 draws tabs All, Completed,
  Upcoming). Status reads a start date and an optional end date: Upcoming while the end (or the start, with no
  end) is today or later in the site's time zone, otherwise Completed; the labels are editable. Each label MUST be
  editable in place, with a translatable default. US-BLK-07 criterion 1 MUST be tested with the portfolio's
  `project_type` and a status from a date field on a fixture post type (the portfolio has no status).
- **FR-062**: The bar MUST be a form that submits by GET and works without the script. The address MUST carry each
  filter under a name made from the Query Loop's id (`filter-<id>-<taxonomy>`, `filter-<id>-year`,
  `filter-<id>-status`), with term ids as values, never slugs. The form MUST carry every current query argument as
  a hidden field except its own `filter-<id>-*`, `query-<id>-page` and `paged`, and its action MUST drop
  `/page/N/`. Tests MUST cover plain permalinks (`?page_id=`) and `?lang=`.
- **FR-062a**: A status filter MUST report its post type and its date fields through spec 156's action `corex_page_shows` when that spec is
  built, so the pages that show it follow the calendar. Until then the docs say that a page cache keeps yesterday's status.
- **FR-063**: The server MUST apply the address to that Query Loop only: through `query_loop_block_query_vars` for
  a Query Loop with its own query. For one that inherits the main query (an archive template), the main query MUST
  NOT be changed, because it runs before the template, and so the bar, is known: when an inheriting Query Loop that
  holds a bar renders, CoreX runs the main query's arguments with the filters as a query of its own and gives it to
  that loop's inner blocks (post template, pagination, no results) for the length of its render, then restores the
  main query. It does so only on an archive, the posts page or a search, never on a singular request. Because the main query is never changed,
  an empty filtered result never turns into a 404 (core `WP::handle_404()` acts on the main query). The filters
  apply to a Query Loop whose parsed inner blocks hold a bar and whose own parameters are present (the loop's query
  runs in its post template, which may render before a bar placed below it, so the bar is looked for in the parsed
  blocks, not waited for); `noindex` and the `X-Robots-Tag` header are set once such a loop has rendered (a block
  theme renders the template before `wp_head` and before output). An address with `filter-*` parameters and no bar
  in any loop on the page changes nothing. Tests MUST cover a page and a single post that carry a `filter-*` parameter (no 404, no change),
  an archive whose template has no bar (its list unchanged), and a site with corex-blocks active and no bar.
  Changing a filter MUST go back to the first page.
- **FR-064**: Each term control MUST say how many terms are selected (slice 7a). Counts per option (slice 7b) MAY be turned on; they
  count items of the Query Loop's own query, without the other filters, and are cached until an item of that post
  type or a term of the filter is saved or deleted. A count that depends on a date has the site's day in its key, so it is
  worked out again after midnight.
- **FR-065**: Each active filter MUST show as a chip with a button named "Remove filter: <value>", and "Clear all"
  MUST remove them all. With no match, and only while a filter is active, the list MUST say "No items match these
  filters." with Clear all, inside the Query Loop's "No results" block, where the sentence is editable. An empty
  unfiltered list shows only the loop's own "No results" content.
- **FR-066**: With the script, a change MUST update the list without reloading the page (in the phone's sheet, when its button is
  pressed: FR-072), update the address, keep
  focus where the visitor was (when the chip a visitor pressed disappears, focus moves to the next chip, or to the
  first filter control when none is left), and announce the number of results in a polite live region. A "Load more" block MUST
  add the next page's items and move focus to the first new one; without the script it is a link to the next page.
  When an update in place or Load more fails, the list MUST stay as it was and a message MUST say it did not load,
  with a retry; with no script the form and link still work.
- **FR-067**: Below the tablet width the filters MUST fold into one "Filters" button that names how many are active
  and opens them in a sheet, as the approved design draws it; the chips stay outside it. The filters fold only once the script runs: without it they show as the form at every
  width, with its Apply button, and a no-script phone test MUST show that (149-D4 draws it). The tablet width is the
  token `settings.custom.filters.sheetWidth`, default 782px (the tag's `custom.nav.breakpoint`; a theme may change
  it), which PHP resolves from the merged theme JSON into the rule it prints (as FR-020, px only, with the same
  fallback).
- **FR-068**: A page whose address carries a filter MUST print `noindex, follow` through `wp_robots` and MUST also
  send `X-Robots-Tag: noindex, follow` as a header, so an SEO plugin that replaces core's robots tag does not drop
  it. Both are set once a Query Loop that holds a bar, with its own parameters present, has rendered (FR-063); an
  address with `filter-*` parameters and no bar gets neither.
- **FR-069**: A Query Loop that holds a filter bar MUST be navigated by CoreX's script only. Core disables client
  navigation page-wide (`wp_interactivity_config('core/router')`), and its editor turns "Reload full page" back on
  by itself (EnhancedPaginationModal) for a loop with a block that does not declare client navigation. Core builds
  inner blocks, with their attributes, when their parent is built (`class-wp-block.php:171` and `:198`), before
  `render_block_data` runs for them (`:614`), so the filter MUST act on the top-level block: CoreX's
  `render_block_data` filter, for every top-level block (`blocks.php:2474`), walks its parsed inner blocks and
  sets `enhancedPagination` to false on each `core/query` whose own inner blocks hold a filter bar, at any depth.
  That loop never asks core for client navigation, core's router never intercepts its links, and CoreX's script
  handles that loop's links. CoreX draws no editor note of its own (core shows its own). A test MUST cover a Query
  Loop nested in a Group (as `theme/templates/archive.html` nests it in `<main>`), and MUST show that another
  Query Loop on the same page keeps core's client navigation.

### The numbers around a list (G-062, #797)

- **FR-070**: Every number of this section MUST be worked out by the server. The number of results, the numbers of FR-071 and
  the numbers of years are in the page before any script runs, and follow the filters. (The sheet's number comes when a
  visitor changes a choice; the counts per option do not follow the other filters.) They mean:
  - `{total}`: the items that the pages of this list hold together: what the query finds, less its offset, and never more
    than "Max pages" times the items of a page;
  - `{shown}`: the items that a visitor has on the page, counted from the first page. After "Load more" from page 1 it is
    the sum. On page 2 opened by its address it is a range, "Showing 7 to 12 of 14 articles", with `{from}` and `{to}`;
  - `{left}`: `{total}` less the last item shown.
  A list that shows sticky posts first (WordPress's default for posts) adds them to page 1 without counting them, so a loop with
  "Load more", a number of results or "Group by year" leaves them in their own place, and its editor says so. A loop with its
  own query gets `ignore_sticky_posts`. For one that inherits, on the first posts page and only while a post is sticky,
  CoreX runs the loop's query of its own by the path of FR-063, filter bar or not.
  The default words are CoreX's, with `_n()` ("7 items"; "7 articles" for posts). An editor MAY type other words with
  the placeholders `{shown}`, `{from}`, `{to}`, `{total}` and `{left}`. Each place has its own fields: the words, and the words
  for exactly one; the line under a list also has the words for a range; the sheet's button also has the words while the
  number is not known. An empty field for one takes the first text, and the editor shows how it reads with 1. An empty
  field for a range or for an unknown number takes CoreX's default. The filter
  `corex_list_count_text` receives the words, the numbers and the post type, so a site can use `_n()` with its own noun:
  Arabic has six forms, and one typed text cannot hold them.
- **FR-071**: The "Load more" block MUST work in any Query Loop, with or without a filter bar. FR-069 holds for a loop with either
  of the two: CoreX's script moves it, and core's router does not. While more items exist it shows
  a line, "Showing 6 of 14 articles", over the button. Two settings: "Show the line" and "Say how many are left on the
  button" ("Load more (8 remaining)"). Each is on its own, so a site can have both or neither. The line is on by default and the number on the button is off (149-D4). When every item is on the page, the line and the
  button do not show.
- **FR-072**: In the phone's sheet a choice MUST NOT change the list behind it. The button at the foot of the sheet applies the
  choices, and closing the sheet without it keeps the list and the address as they were. That button says "Show 7 articles" (149-D4): the script asks for the filtered page 300ms after the last change, cancels an earlier
  request, reads the number from the answer, and uses the same answer when the button is pressed. So a number costs one page
  view per pause and no new route; when the button's words hold no number, the page is asked for only when it is pressed. Until the number is known, or when the request fails, the button reads "Show results". It
  is never disabled: with no match it reads "Show 0 articles" and leads to the message of FR-065. On a wide screen a choice
  still changes the list at once (FR-066).
- **FR-072a**: Closing the sheet without its button (the cross, "Cancel", Escape, a press outside) MUST also put every option
  back as it was when the sheet opened. The focus returns to the "Filters" button either way.
- **FR-072b**: The sheet MUST have these settings, because a style alone cannot move a control without the reading and focus
  order going wrong:
  1. where its actions stand: at the foot (the default) or in a row at its top. At the top the row holds the way out, the
     title and the button that applies, in this order on the page and on the screen, and "Clear all" starts the line after the row;
  2. the way out: a cross (the default) or a word, "Cancel";
  3. "Show the choices in the sheet", off by default: the ticked options as chips after "Clear all", in one line that scrolls and
     that the keyboard can reach. Its cross unticks the option in the sheet only, and the focus goes on as in FR-066.
  The words of the title, the way out, "Clear all" and the button that applies are typed by an editor, the last with the
  placeholders of FR-070, such as "Show ({total})".
- **FR-072c**: The distance of the sheet from the screen's sides and foot and its corners are tokens (`sheetInset`, 0 by default;
  `sheetRadius` for the upper corners, `sheetRadiusEnd` for the lower ones, 0 by default), so a theme can let it float.
- **FR-073**: Counts per option (FR-064) are a setting, off by default (149-D4). They MUST cost one grouped query per
  filter, never one per option, and be read from the cache on later views. A screen reader hears the option and the number as
  one name: "Design, 4 articles". They count each option alone, so they do not follow the other filters (#728).
- **FR-074**: "Load more" MUST have a setting, "Items at first on a small screen", empty by default: the same as elsewhere. With
  a number, the server still prints the whole page of items and marks the ones after that number. One rule, under
  the width of FR-067, hides them while the Query Loop's wrapper has the class `is-short`. A line of script printed as the wrapper's first child sets
  that class on it, before the list is read, so nothing moves after the first paint. The line does nothing once the page has
  loaded: an optimiser that delays scripts then leaves the whole page of items, never a list that jumps. It carries the attributes by which
  the plugins of spec 156 leave a script alone, and no visitor is guessed from the browser's name, which a page cache could
  not keep apart. The same line takes the class away when CoreX's script has not started by the time the page has loaded, so a
  script that failed never leaves items that nobody can reach. "Load more" then shows the marked items first,
  the same number each time, with no request, and asks for the next page after them. The line and the button of FR-071 are
  right on both widths before the script runs: both forms are printed and the same rule shows one. A page with scripts off
  shows the whole page of items.
- **FR-075**: The bar MUST have a setting for the row of chips: on every screen (the default, as US-BLK-07 asks) or on small
  screens only. When the row does not show and a filter is active, "Clear all" stays in the bar.
- **FR-076**: Each list with a filter bar or "Load more" MUST have one polite live region, and the phone's sheet one of its own inside
  it (outside a modal dialog nothing is read), and say one sentence for each change that a visitor makes:
  the number of results after a filter, "Showing 12 of 14 articles" after "Load more", the number on the button after a pause
  in the sheet. Counts per option and years are not announced.
- **FR-077**: A filter by a taxonomy that has no public pages MUST work: a site may keep its terms out of the addresses.

### Lists grouped by year (G-061, #798)

- **FR-100**: The Query Loop MUST have a setting "Group by year": off (the default), by the published date, or by a date field
  named as in FR-061. Grouping orders the list by that date, newest first or oldest first, and the setting says so. A loop that inherits the main
  query groups by the published date only, and keeps the archive's order: when that order is not by date, the setting says that
  it does nothing here. By a date
  field, items without a date stand last, under "No date".
- **FR-101**: Each year MUST be a section with a heading, the number of items, and its own list with the Post Template's own
  classes and layout, so columns and gaps stay as the editor set them. It is made on the server: while the Post Template
  renders, CoreX marks each item with its year through `post_class`, then divides the finished list at each new year. It works
  with scripts off. In the canvas the Post Template is WordPress's own and cannot be divided, and a heading put
  into an item would stand in one column of a grid. So the canvas shows the items in the order of the years without headings,
  and a line in the settings says that the page shows them, with the preview one press away.
- **FR-102**: The heading MUST be level 2 by default, with a setting for 2, 3 or 4. The editor warns when the titles of the
  items are not at a lower level. The number stands after the heading and is not part of its text, so a list of headings
  reads "2026", "2025". Each heading has an id made from the list's anchor and the year, such as `news-2026`, so a link can lead to it.
- **FR-103**: The number MUST be the whole year's items in the list with the present filters, on every page, not the items on
  this page. Its words follow FR-070, and a setting hides it.
- **FR-104**: A year that runs over two pages MUST have its heading again on the second page, with the same number. "Load more"
  MUST add items of a year already on the page to that year, with no second heading, and a new section for a new year. The
  focus goes to the first new item, as in FR-066.
- **FR-105**: The numbers MUST cost one grouped query for the list. They are cached as in FR-064 only when no filter is active. With a
  filter they are worked out for that view and not kept, so a visitor cannot fill the database with combinations.
- **FR-106**: Headings and the year filter MUST work out the year the same way, in the site's time zone. With one year chosen,
  one group shows.
- **FR-107**: Each heading MUST have an anchor, `year-2026`, or `year-2026-2` when the page has it already. A link in spec 150's
  section navigation can use it. After the script changes a list, it raises the event `corex:list-updated` on the list. Slice 9
  makes the section navigation, when spec 150 has built it, look at its links again on that event.
- **FR-108**: On a small screen with FR-074, a year whose items are all hidden MUST be hidden with its heading.

### Restyling by a client theme (#731)

A client site must match its own design to the pixel (the Blackstone site's decision 29) without CSS that fights
CoreX's. So every visible value of every block this spec adds or changes is a token a client theme can change.

- **FR-080**: No block of this spec MAY hold a fixed size, colour, radius, gap, offset, speed, duration, easing,
  distance or threshold. Each is read from a property named `--corex-<block>-<name>` set on the block's root,
  whose default is the token `settings.custom.<block>.<name>` in `theme/theme.json`
  (`--wp--custom--<block>--<name>`), itself made from the theme's presets where one fits. Every `var()` in the
  blocks' style files carries the default as its fallback, and every fallback chain ends in a literal (a preset
  used as a fallback carries a literal fallback of its own), so a theme without CoreX's tokens (Muva, Perego, a
  standalone theme) still draws the blocks (US-BLK-16).
- **FR-081**: A client theme MUST be able to change each value two ways: in its own `theme.json`
  (`settings.custom.<block>.<name>`), and in a block style or class that sets `--corex-<block>-<name>`.
  The widths marked "theme.json only" in FR-084 are the exception: media queries cannot read a property, so PHP
  resolves them from the merged theme JSON into the rule it prints, and a block style cannot change them.
- **FR-082**: Values a script needs (the ticker's speed, the reveal's and the count-up's duration, step and
  threshold) MUST be read by the script from the computed property when it starts, never written in the script.
- **FR-083**: The markup MUST carry stable classes for every part a style may target (`corex-carousel__row`,
  `__arrow`, `__arrow--prev`, `__arrow--next`, `__dot`, `__pause`, `__fade`, `__slide`, `is-current`, `is-in-view`,
  `__line`, `is-opening`, and on the root `is-still`, `has-more-before` and `has-more-after`; `corex-filters__control`, `__panel`, `__chip`, `__count`, `__clear`, `__sheet`, `__more`; the reveal
  and count-up data attributes), and these MUST be listed in `addons/corex-ui/README.md` and
  `plugins/corex-blocks/README.md` as a public contract.
- **FR-084**: The tokens are at least:

| Block | Tokens (`settings.custom.<block>.*`) |
|---|---|
| `carousel` | `gap`, `peek`, `fadeSize`; `arrowSize`, `arrowIconSize`, `arrowColor`, `arrowBackground`, `arrowBackgroundHover`, `arrowBackgroundActive`, `arrowBorder`, `arrowRadius`, `arrowInset`, `arrowGap`, `arrowColorDisabled`, `arrowBackgroundDisabled`, `arrowBorderColorDisabled`; `dotSize`, `dotSizeCurrent`, `dotTarget`, `dotGap`, `dotColor`, `dotColorCurrent`, `dotRadius`; `controlsGap`, `controlsOffset`; `pauseSize`, `pauseColor`, `pauseBackground`, `pauseBackgroundActive`, `pauseBorderColorActive`, `pauseRadius`, `pauseInsetBlock`, `pauseInsetInline`; `slideDuration`, `slideEasing`; `tabletWidth`, `desktopWidth` (theme.json only) |
| `ticker` | `speedSlow`, `speedMedium`, `speedFast` (pixels per second), `gap`, `fadeSize`, `pauseSize`, `pauseColor`, `pauseBackground`, `pauseRadius`, `pauseInsetBlock`, `pauseInsetInline` |
| `reveal` | `distance`, `opacityStart`, `duration`, `easing`, `stagger`, `staggerMax`, `threshold` |
| `countUp` | `duration`, `easing`, `threshold` |
| `filters` | `gap`; `controlHeight`, `controlPadding`, `controlRadius`, `controlBorder`, `controlBackground`, `controlColor`; `panelBackground`, `panelRadius`, `panelShadow`, `panelMaxHeight`; `chipBackground`, `chipBorder`, `chipColor`, `chipRadius`, `chipPaddingStart`, `chipPaddingEnd`, `chipGap`, `chipRemoveSize`; `countColor`, `countSize`; `clearColor`; `moreGap`, `moreColor`; `optionHeight`; `barBackground`, `barBorder`, `barPadding`, `barPaddingSmall`, `barRadius`; `sheetBackground`, `sheetRadius`, `sheetRadiusEnd`, `sheetInset`, `sheetPadding`, `sheetBackdrop`, `sheetMaxHeight`; `sheetWidth` (theme.json only) |
| `yearGroup` | `gap`, `countColor`, `countSize`, `lineColor`, `lineWidth` |

- **FR-085**: A fixture client theme in the test suite MUST override every token of FR-084 with a value unlike its
  default, and a Playwright test MUST prove from the computed style that each one changes what renders, at 375
  and 1280px. A unit check MUST fail when a style file of these blocks holds a length, colour, time or easing
  literal (0, `100%` and keywords excepted; a literal is allowed only inside a `var()` fallback).
  Speeds, thresholds and durations are proved by a script test that reads the value the script used, not by
  computed style. For the widths it MUST prove the layout changes at the new width and not at the default one.
- **FR-086**: Each design (149-D1 to 149-D4) MUST name its values as the tokens of FR-084, with their defaults, so
  the code and the drawing hold the same names.
- **FR-087**: The tokens of FR-084 are new keys, placed by hand on the line. Their defaults MUST be literal values
  or presets that `v0.48.1` has (from the approved drawings), with colours as presets so the dark variation
  applies, never references to tokens only `main` has (the motion durations of spec 121,
  `custom.control.height`, spacing `25`). Every script MUST fall back to a stated default when a property is
  missing or unreadable (as #698 does).

### Every slice (the gap programme's rules)

- **FR-090**: Every string a person reads MUST go through the translation functions with the plugin's text domain,
  in PHP and in scripts. No lookup by an English slug; Polylang and WPML are never required; new strings are
  written so a `wpml-config.xml` can name them. Counts ("2 selected", the Filters button, the results count) MUST
  use `_n()` plural forms.
- **FR-091**: Styles MUST use `theme.json` tokens and logical properties only; a block's assets MUST load only where
  the block is. A new token is added to `theme/theme.json` beside the tag's own tokens.
- **FR-092**: Every block this spec adds or changes MUST meet the editor standard of spec 136 (its kind declared,
  its parity fixture passing): the canvas shows the page, and every text is typed in place.
- **FR-093**: Each slice's pull request MUST say what it rests on that `main` gained after `v0.48.1`.
- **FR-094**: Each slice MUST add its `### Client impact` lines to `CHANGELOG.md` under `[Unreleased]`, in a
  sub-list "Gap programme, v0.50.0", naming Muva, Perego and Mizzey.
- **FR-095**: Each slice MUST update the docs that describe its blocks (`addons/corex-ui/README.md`, the portfolio
  README, `docs-app` `guides/blocks.md`, `design-system/patterns.md`, `client-readiness.md`) where they name these
  blocks.

### Key Entities

- **Chosen records**: an ordered list of ids in a Query Loop's query (`corexChosen`), of the Query Loop's post type.
- **Item source**: what a carousel's items are: its slides, one Query Loop, or one Gallery.
- **Ticker**: a carousel mode; its seamless copy is decoration, never content.
- **Reveal**: a block attribute (none, fade, fade and rise; one after another), printed as a data attribute.
- **Count-up**: an option of `corex/stat` and the attribute `data-corex-count-up` any block may print.
- **Filter state**: the address's `filter-<id>-*` values for one Query Loop.

## Design first

The Figma frames of the Blackstone site set what the blocks must be able to show; the CoreX look of each visible
part is drawn on the CoreX design system in Claude Design and approved by the owner before its slice is built
(`AGENTS.md`, "UI, UX and front end"). Each approval is recorded in `design/handoffs/spec-149-<name>.md`. Every
board is drawn at 375, 782 and 1280px (the handoff says why when a width is only described), light and dark, left to right and right to left (Arabic), and names each
value as its FR-084 token with the default (FR-086): the board sets defaults, a client theme may change any of them.

| Design | What is drawn | Slice that waits |
|---|---|---|
| 149-D1 | Carousel controls: arrows (44px) and dots (24px targets) placed below and at the sides, Pause and Play, the disabled end arrow, the touch state (dots only), the scripts-off row, part of the next slide, the edge fades, a long caption, a carousel of records and of logos; centre alignment, fewer items than fit (still, no controls), the phone stack of FR-021a, the "Fit the screen" state | 3 |
| 149-D2 | The ticker: the moving strip with edge fades, the Pause and Play button's place and look over a light and a dark band, the still state under reduced motion and with scripts off (wrapped or scrolling), the three speeds | 4 |
| 149-D3 | Motion: reveal's start and end states (opacity, distance), duration, easing and the step between inner blocks, the share in view that starts it; count-up's duration and easing; both written as tokens | 5, 6 |
| 149-D4 | Filters: the bar with a dropdown of checkboxes ("2 selected", Clear inside), the chips and tabs forms, the year dropdown, active chips with Remove and Clear all, the results count, the no-results state, Load more and its loading state, the phone's Filters button and sheet, keyboard focus; the Apply button shown without the script, the no-script phone state, the status and year forms, counts per option, the failure state of FR-066; the numbers of FR-070 to FR-074; the heading of a year | 7a, 7b, 8, 9 |

149-D4 was approved by the owner as drawn on 2026-12-23 (DECISIONS #805).

The record picker (slice 1) and the carousel's item sources (slice 2) draw nothing new: the picker is built from
WordPress's own components, and the sources keep the approved kit's carousel. The kit's rule stands: nothing moves
by itself unless a site turns it on, never under reduced motion, always with a control a person can see (#652).

## Success Criteria *(mandatory)*

- **SC-001**: The Blackstone Home sections HOM-2, HOM-4, HOM-5 and HOM-8 can be built from CoreX blocks and site
  patterns alone, with no site script or site CSS standing in for movement, picking or counting.
- **SC-002**: Every US-BLK-03 criterion this spec takes and every US-BLK-07 criterion passes a browser test.
- **SC-003**: Every page in the quality suite that uses reveal, count-up, a carousel or a ticker keeps a layout
  shift of 0 at 375 and 1280px and passes the accessibility checks with no new violation. One exception (#839): a carousel of
  one slide width, where only the page can tell how many slides fit, loses its controls and the room they took, and a centred
  row its room at the ends, as the script runs when all its slides fit.
- **SC-004**: With scripts off, every list, carousel, ticker and figure shows all its content (what an editor left out of a
  phone by FR-021a aside), and every filter works by reloading the page.
- **SC-007**: On a list of 14 items in two years, one of them sticky, once with an offset of 2 and once with "Max pages" at 2, filtered and not, over two pages and after "Load more", every number of
  FR-070 to FR-076 and FR-103 equals a direct count, at 375 and 1280px, with and without scripts.
- **SC-005**: A non-technical editor can pick records, build a carousel of records, a ticker of logos and a
  filtered list in the editor's canvas without code, each shown in the canvas as on the page.
- **SC-006**: A client theme that sets only `theme.json` tokens and block styles changes every value listed in
  FR-084, proved by the fixture test of FR-085, with no CSS that overrides a CoreX selector.

## Client impact

- **Muva** runs its own theme (`muva-theme`) and no site theme or site plugin uses `corex/projects`, `corex/stat`,
  `corex/stats` or `corex/carousel`; the portfolio kit is off. The `theme/` files this spec changes are CoreX's own
  and are not Muva's. It has corex-blocks and corex-ui active (`muva/sites/muva/DECISIONS.md:45`) but runs no
  corex-ui block and no portfolio kit. What reaches it is the Chosen records variation, the filter blocks and their
  hooks, which change nothing on a page without a filter bar (FR-063), and the Reveal setting, which appears on
  core's Group, Cover and the other listed blocks (corex-ui is active) with its `render_block` hook running;
  nothing on a page changes unless an editor sets it. No step is needed.
- **Perego** runs its own theme (`perego-theme`) and switched off corex-ui and corex-blocks on its live site on
  2026-10-24 (`perego/sites/perego/DECISIONS.md:4272`), so nothing in this spec runs there. No step is needed.
- **Mizzey** is not on this line.

## Assumptions

- WordPress 7.0's Query Loop, Gallery, Image "Expand on click" and `query_loop_block_query_vars` behave as in 6.x;
  slice 1 measures the editor preview path (FR-004) before building it.
- CoreX adds two width tokens for the carousel and one for the filter sheet, defaulting to the tag's own widths
  (`carousel.tabletWidth` 782px, `carousel.desktopWidth` 1200px, `filters.sheetWidth` 782px; 149-D1 and 149-D4 may
  change them), printed by PHP the way spec 137 FR-004 prints the header's width, without depending on spec
  137's code.
- Chips, the dropdown and the sheet are built on the approved visitor kit's components where they exist.
- The site's story, event and job post types and their taxonomies exist before its list pages are built (site work
  and spec 151); the filter blocks need only a post type and a taxonomy.

## Out of scope

- A filled row: copies of the last slides before the first and of the first after the last (#767). It would be a setting of
  its own, off by default.
- Card patterns and the bento layout of the Blackstone site (its own patterns), the coverflow style (a site style
  on FR-022's classes), card hover effects.
- `corex/jobs` and the jobs list (spec 141), the content model and generators (spec 151), the visible breadcrumb
  trail (spec 150), language adapters for chosen ids (spec 148), search and sort on a list.
- Counts that follow the other filters (#728), a list that loads by itself while a visitor scrolls, a first amount for a tablet.
- The header's scroll distance (spec 137 slice 6), the hero's headline scenes (a Blackstone block that takes FR-045).
- A tag, and the line `release/gap-line`: the coordinating session's.

## Slices

One pull request each, test first, merged into `main` on green. "Rests on" names what `main` gained after
`v0.48.1` that the slice needs, for the cherry-pick to the line (#730).

| Slice | What | Requirements | Waits on | Principles | Rests on |
|---|---|---|---|---|---|
| 0 | This spec, DECISIONS #722 to #731, the gap table rows | | | X | nothing |
| 1 | The record picker; `corex/posts` and `corex/projects` retired with their transform; the `corex/news` pattern | FR-001 to FR-008, FR-090 to FR-095 | 0, spec 136 slice 4 (it rewrites `posts/index.js`) | IV, VI, IX | spec 136 slices 1, 2a, 3 and 4, carried in wave 1 |
| 2 | Carousel items from a Query Loop or a Gallery; lazy images; the larger view (the carousel's current styles, no new token) | FR-010 to FR-013 | 1, spec 136 slice 7 on `main` | VI, VIII | spec 136 slice 7 (`corex/slide`), carried in wave 1 |
| 3 | Carousel sizes, controls, loop, timing, edge fade, scripts off, touch, right to left, saved carousels | FR-020 to FR-029a (with FR-021a, FR-022a, FR-022b and FR-023a), FR-080 to FR-085 and FR-087 for the carousel | 2, 149-D1 approved | V, VI, VIII | slice 2; the new tokens are new keys placed by hand in `theme/theme.json` on the line beside the tag's tokens (#701), with literal defaults or presets the tag has, ending in a literal, never references to `main`-only tokens (FR-087) |
| 4 | The ticker | FR-030 to FR-034, FR-080 to FR-085 and FR-087 for the ticker | 3, 149-D2 approved | V, VI, VIII | slice 3; tokens as slice 3 (FR-087) |
| 5 | Count-up on `corex/stat` and its documented attribute | FR-040 to FR-046, FR-080 to FR-085 and FR-087 for count-up | 149-D3 approved | V, VI | spec 136 slice 3 (stat's parity fixture); the motion tokens are new keys with literal defaults, not `main`'s spec 121 durations (FR-087) |
| 6 | Reveal as a block setting | FR-050 to FR-055 (with FR-052a and FR-053a), FR-080 to FR-085 and FR-087 for reveal | 149-D3 approved | V, VI | nothing past wave 1; the motion tokens are new keys with literal defaults, not `main`'s spec 121 durations (FR-087) |
| 7a | Filters that work as a form: the bar, the term filter, chips, Clear all, no results, the address and hidden fields, the server query (own and main), `noindex` | FR-060 to FR-063, FR-064 (the "N selected" sentence), FR-065, FR-068, FR-070, FR-075, FR-077, FR-080 to FR-085 and FR-087 for the filters | 1 | III, VI, VII, VIII | slice 1 |
| 7b | The year and status filters and counts per option | FR-061 (year and status), FR-062a, FR-064 (counts per option), FR-073, FR-080 to FR-085 and FR-087 for the filters | 7a | III, VI, VII, VIII | slice 7a |
| 8 | Filters in the browser: no reload, the count announced, Load more, the phone sheet, core's page links, the failure state | FR-066, FR-067, FR-069, FR-071, FR-072 to FR-072c, FR-074, FR-076, FR-080 to FR-085 and FR-087 for the sheet and Load more | 7a | VI, VIII | slice 7a |
| 9 | Lists grouped by year | FR-100 to FR-108, FR-080 to FR-085 and FR-087 for the heading | 7b, 8 | III, VI, VII, VIII | slices 7b and 8 |

Slices 1 and 2 draw nothing new and are built while the drawings wait for the owner; 5 and 6 may be built in either
order after 149-D3. Slices 1 to 9 (7a and 7b included) change what a visitor may see and run the UI steps of
`AGENTS.md`; slice 1's browser test measures the transform's list against today's render (FR-007). Every
slice runs the Guard Gate, `corex-reviewer` and the two-model review before its pull request.

**For the line (#730).** Measured on 2026-11-23: since `v0.48.1`, `main` changed the carousel, posts and stat
blocks only through wave 1 (spec 136 slices 1, 3 and 2a: seven files, 95 lines). It also changed
`addons/corex-kit-portfolio` (3 files, spec 136 slices 1, 3 and 2a) and `theme/theme.json` (specs 121 and 134), so
the measure covers both. Every slice can be carried once wave 1 is, with the `theme/theme.json` risk #701 names:
the spec's tokens are new keys with literal defaults (FR-087). `v0.50.0` holds slices 1 to 6; slices 7a, 7b, 8 and 9
join it if they are on `main` when 1 to 6 are, and otherwise ship with the next tag.
