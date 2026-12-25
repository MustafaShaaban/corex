# Changelog

All notable changes to Corex are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project adheres to
[Semantic Versioning](https://semver.org/) (pre-1.0: the API may still move).

## [Unreleased]

Gap programme, wave 1 (the Blackstone gap programme, DECISIONS #651 and #652): fixes to what a client site is
generated with and checked by, and to what an editor can do with a CoreX block (DECISIONS #656). These lines move
to the wave's own entry when a release is cut; none is dated yet (DECISIONS #758).

### Added

- **A CoreX block prints its anchor, its alignment and its extra class** (spec 136 slice 1, gap G-005; FR-001 to
  FR-006; DECISIONS #670). The block registrar passes every renderer's markup through one collaborator,
  `Corex\Blocks\BlockWrapper`, which merges what `get_block_wrapper_attributes()` returns into the block's root
  element: each class added, a style appended, an attribute the root already has kept. Empty markup stays empty.
  A block whose markup does not always start with its root lists the classes its root can carry in `block.json`
  (`corex.root`); `corex/form` does (`corex-flow`, `corex-form`), so a test site's notice before a form does not
  take the anchor, and a form drawn from a flow puts it on the flow's section. The account block
  (`corex/account`) goes through the same collaborator.
- Every block a person can insert declares `anchor`, the account block included; hero, cta, team, posts,
  gallery, tabs, accordion, carousel, newsletter signup, jobs, projects, testimonial and pricing declare wide and
  full alignment. The six blocks of `corex-forms` declare `"className": false`, so they print no generated class.
- The editor's server-rendered preview (WordPress's block renderer route) gets the previewed block's markup
  without the merge, since the editor's own wrapper already carries the attributes (FR-006a; DECISIONS #676).
- A hero or a call to action set to full width has square corners, since it reaches both edges of the screen.
- **The editor standard: every block declares its kind, and the editor draws the page** (spec 136 slice 3, gap
  G-003; FR-010 to FR-013, FR-017; DECISIONS #656, #671). Every `block.json` declares `corex.editor`:
  `in-place` for hero, cta, stat and team, `records` for posts, jobs, breadcrumbs and `corex/form`, `none` for
  the assistant, `pending` for the 21 whose turn has not come. An `in-place` block keeps a `parity.json` beside
  its `block.json`, and two tests find every one by search and compare the tree of the block's elements (tag,
  block classes, nesting) with it: one draws the block through WordPress, the other renders its `edit` with one
  shared set of stand-ins for the `@wordpress/*` packages. A gate fails a block with no kind, an `in-place` block
  without a fixture or with a server-rendered preview, a `records` block without one, and `pending` on a block
  outside its waiting list. The helper is exported as `@corex/build-tools/parity`. The hero is a `section` in the
  editor as on the page, and the hero's and the call to action's button is a link typed in place, without the
  extra wrapper; its address field, and team's photo, add and remove buttons, are marked as the editor's own.
- **`make:block` generates a block edited in place** (spec 136 slice 3, gap G-003; FR-014 to FR-016, SC-004;
  DECISIONS #656). By default the block declares `in-place`, draws its renderer's elements with its title typed on
  the canvas, comes with its `parity.json` and imports no server render; `--records` gives a block that shows
  records, previewed by the server render inside its wrapper and inert. Both declare `anchor`, print one root
  element and leave the wrapper attributes to the registrar; their strings are translated with the configured
  text domain and their style sheet uses theme.json tokens and logical properties only. A test generates each
  shape and proves, without touching the files, that both pass the gate and the in-place one passes the parity
  comparison. The `make:site --starter` example block declares `records`, previews its server render inert, and
  passes its markup through `Corex\Blocks\BlockWrapper`, so an anchor or class set on it reaches the page. The
  build-tools and CLI READMEs and the docs site state the rule: a static block is edited in place, a block that
  shows records keeps a server render.
- **Margin, padding and colour on the CoreX blocks** (spec 136 slice 2a, gap G-005; FR-007, FR-008). Every block
  a person can insert supports a top and bottom margin, the six `corex-forms` blocks and the account block
  included (the assistant, which a person does not insert, does not); `make:block` generates blocks with it
  (DECISIONS #680). Hero, cta, team, posts, gallery, tabs, accordion, carousel, newsletter signup, jobs,
  projects, testimonial, pricing, stat and alert support padding set by axis (top and bottom together, left and
  right together), never one side alone. The section blocks and stat support a background and a text colour,
  with no gradient or link colour. A chosen text colour reaches the block's headings, text and links, on the
  page and in the editor's preview: each one's style sheet makes its text, its headings and its links (but
  its buttons) inherit it, and its cards (team, posts, gallery, accordion, tab panel, jobs, projects) drop
  their surface so the text sits on the background it was chosen against. Buttons, fields and carousel
  controls keep their own colours; the tab shown is marked by a line under it. Cta, hero, pricing,
  testimonial and stat set their text colour on their root, so WordPress's contrast check reads it; they draw
  as before. A test checks every `block.json` for these supports and every one of these style sheets,
  compiled, for the rule, an integration test reads the margin from WordPress's registry, and a browser test
  measures the colours.
- **Copyright, newsletter signup and social share are edited in place; the records blocks say what they are
  doing** (spec 136 slice 4, gap G-003; FR-018 to FR-020; DECISIONS #671, #673). The three are drawn in the
  editor with the elements their page prints, without asking the server: the copyright line with the year and
  the site's name (decoded, so an apostrophe or an ampersand in it shows as itself), the share bar with its
  chosen networks, and the newsletter's form, whose heading, button label and consent text are typed where
  they stand (an empty one shows the words the page prints in its place). What is typed or pasted there is
  kept as plain text, since the renderer escapes it. With the newsletter add-on off, the editor draws the
  renderer's note that signup is not available, as the page does; the server tells the block's editor script
  which (`Corex\Blocks\NewsletterSignupEditor`). The newsletter's form never submits in the editor. Each has
  its `parity.json` and declares `in-place`, and the gate's waiting list loses them. Posts, jobs, breadcrumbs
  and `corex/form` preview their server render inert, inside the block's wrapper; the first load and an empty
  render are named in WordPress's own Placeholder, a later load is WordPress's own (the last preview dimmed
  under a Spinner), and a preview that failed is WordPress's Notice with WordPress's message. `corex/form` with
  no form chosen asks which one on the canvas, with WordPress's selects, and a block inserted from the
  inserter starts with none; a choice there draws the form. The chooser tells an empty list from one that
  failed, and tells a person who may not list the forms so. A parity fixture may now say the page needs a
  plug-in active (`"needs": [ "plugin:<folder>/<file>.php" ]`), and the parity helper's stand-ins cover
  `@wordpress/data` and `@wordpress/core-data`. A browser test opens the editor on all seven. The new words
  have a first Arabic draft, waiting for review.
- **An accordion answer holds any blocks, and an accordion can open one question at a time** (spec 136 slice 5,
  gap G-004, US-BLK-02; FR-030 to FR-032, FR-039, FR-040; DECISIONS #672, #675, #683). `corex/accordion` holds a new
  child block, `corex/accordion-item` ("Corex Accordion item"), whose question is typed in place in its
  `<summary>` and whose answer holds any blocks: paragraphs, lists, images, buttons. The markup stays native
  `<details>` and `<summary>`, so a question opens and closes with Enter and Space with scripts off. Two
  settings, both off by default: "Open one at a time", which gives the items of one accordion the same `name`
  of `<details>`, so the browser closes the open one, with or without scripts, and the questions' heading
  level (2 to 6), which makes each question a heading of that level inside its `<summary>`; Chromium's tree
  then reads a heading inside a control announced as expanded or collapsed. Each question ends with the kit's
  chevron, pointing forward when closed and down when open, mirrored in Arabic, turned without a transition
  under reduced motion; the browser's triangle is not drawn. A question whose answer is empty, or holds only
  empty paragraphs (the one an item starts with, left blank), opens to nothing: no empty answer is printed.
  An accordion saved before keeps its questions and answers and is drawn from them in the new markup;
  opening it in the editor turns each one into an accordion item holding a paragraph, losing none. The
  older shape, one `Question | Answer` per line of text (spec 029 replaced it in June), has printed nothing
  since then, because WordPress drops text from a list attribute; it still prints nothing, and opening it in
  the editor now turns its lines into accordion items too. The FAQ pattern now inserts an accordion with
  three questions as headings 3, marked as sample content, so a visitor sees none until someone edits one,
  and WordPress then loads no accordion style sheet for that visitor. Both
  blocks are `in-place` with a `parity.json`, and the accordion leaves the gate's waiting list. The parity
  standard now compares a block that holds blocks as its contract says: the page's side marks what each child
  block drew (`data-corex-parity-child`) and leaves it out, so the element that holds them is compared and the
  children through their own fixtures; a fixture may give the block context a parent gives a child
  (`context`), and a child block's first root carries a class of its parent's prefix. A browser test covers
  TC-BLK-02-01 to 06 on one site, with scripts on and off and in Arabic. The new words have a first Arabic
  draft, waiting for review.
- **An accordion item can be open when the page loads, and an accordion can always keep one open** (spec 136 slice
  10a, gap G-056, US-BLK-02; FR-041, FR-042, FR-044; DECISIONS #769, #830). `corex/accordion-item` has a setting,
  "Open when the page loads", printed as the `open` attribute of its `<details>`, so it works with scripts off; in an
  accordion that opens one at a time only the first printed item that asks is open. `corex/accordion` has "Always keep
  one open", shown once "Open one at a time" is on: the first item opens with the page unless another is set to, and
  pressing the open question, by mouse, touch, Enter or Space, leaves it open and keeps the focus. A screen reader hears
  that question as expanded and unavailable, and this moves with the open item. One view script of 745 bytes does it, and
  loads only on a page that has such an accordion; with scripts off one item starts open and a visitor can close it. A
  link or a search that opens another answer still does. Both settings are off by default, and an accordion without them
  prints the same bytes as before. The new words have a first Arabic draft, waiting for review.
- **An accordion item can show a picture beside its question** (spec 136 slice 10b, gap G-056, US-BLK-02; FR-043,
  FR-044; design D-4; DECISIONS #766, #769, #831). `corex/accordion-item` has a "Picture" panel: one picture of the
  media library, chosen, replaced or removed, and a description, empty by default, so a screen reader passes over the
  picture. The page shows it at the start of the question, closed and open, as a 48px square with 6px corners, cut from
  the middle, 16px before the words; the whole line still opens the item. WordPress prints it from its attachment, lazy,
  with its size and a `sizes` that follows the theme, so nothing moves as it arrives and no large file is sent. A picture
  deleted from the library prints nothing, and the panel says so. The size, the corners and the space are new tokens,
  `settings.custom.accordion.pictureSize`, `pictureRadius` and `pictureGap`, each with a fallback for a theme without them;
  a theme can hide the picture on an open item by style alone (`addons/corex-ui/README.md`). An item with no picture
  prints the same bytes and looks the same. The new words have a first Arabic draft, waiting for review.
- **Tabs hold any blocks and behave as tabs** (spec 136 slice 6a, gap G-004, US-BLK-01; FR-033, FR-034, FR-039;
  DECISIONS #675, #748). `corex/tabs` holds a new child block, `corex/tab` ("Corex Tab"): a label typed in place and
  a panel that holds any blocks (cards, a pricing group, a table, a form, an accordion); tabs are added, moved and
  removed as blocks. Each tab has an address fragment, the `id` of its panel: made from the label while the tab is
  new, kept when the label changes later, shown and editable as "Tab address" in its side panel. It keeps the
  letters of any script (an Arabic label gives an Arabic fragment), and a fragment another tab already printed on the
  page gets a number added, so two tabs with the same label, in one block or two, differ (an anchor another block
  prints stays the editor's to keep unique). A label keeps bold and italic only. The page prints every panel under
  its label, so with scripts off all show in order. One view script, loaded only where the block is, makes them a
  tab list at and above the theme's navigation breakpoint (the `nav.breakpoint` token, 782px in the CoreX theme): a
  tab list, each tab with its selected state, each panel named by its tab; Left and Right move between tabs
  (reversed right to left), Home and End go to the first and the last, and Tab moves into the panel; a link to a
  tab's fragment opens it (on load, scrolled into view), and choosing a tab changes the address without a history
  step. Below the breakpoint the same content is an accordion drawn with the accordion block's rows and chevron,
  one section open. Convert is one Undo step. Two tabs
  blocks on a page, and tabs inside a tab, work apart. A tab with no label is shown in the editor and not printed.
  Tabs saved before keep printing exactly their old markup, radio inputs and no script (the view script is not
  loaded for them), until an editor presses "Convert" in the notice the editor shows above them, which turns each
  tab into a Corex Tab holding its text as a paragraph; saving the page for another reason leaves them as they were.
  Both blocks are `in-place` with a `parity.json`, and the tabs leave the gate's waiting list. A browser test covers
  TC-BLK-01-01 to 07 on one site, in English and Arabic, with scripts on and off and at 375px. The new words have a
  first Arabic draft, waiting for review.
- **Tabs can advance by themselves, with a Pause button** (spec 136 slice 6b, gap G-004, US-BLK-01; FR-035; design
  D-1; DECISIONS #737, #753). `corex/tabs` has a setting, "Advance by itself", off by default, and the seconds
  each tab stays: 5 unless an editor changes it, from 4 to 60. When it is on, the next tab is chosen after that time,
  the first after the last, and a Pause button stands at the end of the row of tabs, first for the keyboard. Pause
  stops the movement until Play; so does a person choosing a tab, by pointer, by keyboard or by a link to it. The
  pointer or the focus inside the block (in an embedded player too), or a hidden page, holds it, and a full interval
  starts when they let go; the focus on the button itself does not hold it, and tabs in a closed accordion item wait. Advancing never changes the address, moves the focus or scrolls the
  page. It never runs, and no button is drawn, under reduced motion, below the navigation breakpoint, with scripts
  off or with one tab. Tabs that hold blocks take the kit's look at and above the breakpoint, whether they advance or
  not: a hairline under the row, 24px between tabs, a 2px accent line under the chosen one, and a panel with no card;
  when they do not fit, the row scrolls, with no scrollbar and a part of the next tab in view, and the button stays.
  They keep 24px of room at the sides at full width, and all round on a background, unless an editor sets a padding; in
  forced colours only the chosen tab has a line. Their panel no longer reaches past the page on a phone.
  Tabs in the old shape are as they were. The new words have a first Arabic draft, waiting for review.
- **Tabs can stay tabs on a phone** (spec 136 slice 11b, gap G-059, US-BLK-01; FR-046, FR-047; design D-5; DECISIONS
  #764, #824). `corex/tabs` has a setting, "On a phone": "Accordion", the default and what it does today, or "Tabs". With
  "Tabs", below the theme's navigation breakpoint the tab list, its roles and its keys are the wide page's, on one line
  that a person swipes; the page does not move sideways. The line fades over 32px at an end while there are more tabs that
  way, never over the chosen tab, its focus ring or the hairline, and not in forced colours. A label takes at most three
  quarters of the line and then wraps. The chosen tab is brought into view with a part of its neighbour: on load, by a
  key, by a press, when the phone turns, and when a dialog, an answer or a tab around it opens. A press between two labels
  chooses the nearer one. Tabs that advance stand still there, with no Pause button. Two new tokens,
  `settings.custom.tabs.phoneFade` (2rem; `0px` turns the fade off) and `phoneLabelMax` (75cqi), and two elements with a
  class each, `corex-tabs__scroll` and `corex-tabs__list`, let a client theme draw the line its own way. Tabs at the
  default print the same bytes as before; tabs in the old shape offer the setting once they are converted. A theme that
  defines none of CoreX's spacing, control and border tokens now gets their CoreX values in the wide tab list too: 24px
  between tabs, tabs 48px tall, a line under the chosen one. The new words have a first Arabic draft, waiting for review.
- **A tab can be the one that opens when the page loads** (spec 136 slice 11a, gap G-059, US-BLK-01; FR-045, FR-047;
  DECISIONS #764, #832). `corex/tab` has a setting, "Open when the page loads", off by default: that tab opens in place of
  the first. Turning it on for one tab turns it off for the others of the same block, as one undo step, and leaves tabs in
  another block or inside a panel alone; where saved content has several, as after a copy, the first that prints opens. An
  address that names another tab, or something inside one, still wins. Opening it changes no address, moves no focus and
  does not scroll the page. Below the breakpoint it is the open section, or the chosen tab in view; tabs that advance start
  from it; with scripts off every panel is shown in order, as before. The view script grows by 512 bytes, to 8,591. The line of tabs
  kept as tabs on a phone, too, now stays where a visitor has scrolled it when its size changes. Tabs
  without it print the same bytes as before; tabs in the old shape offer it once they are converted. The new words have a
  first Arabic draft, waiting for review.
- **Tabs can have a breakpoint of their own** (spec 136, FR-046). A theme whose long menu folds early sets
  `settings.custom.tabs.breakpoint` in its `theme.json`, a width in px and never below 600px, and its tabs keep the wide
  form down to there: the accordion, tabs kept on a phone and tabs that advance all follow it. A theme that sets none, or
  one that cannot be read, has what it had: the navigation breakpoint, then 782px. The help of "On a phone" says so, with
  a new Arabic draft, waiting for review.
- **A carousel slide holds any blocks** (spec 136 slice 7, gap G-004, US-BLK-03; FR-036, FR-039; DECISIONS #675,
  #750). `corex/carousel` holds a new child block, `corex/slide` ("Corex Slide"), which holds any blocks: a
  testimonial, an image, a logo, columns, text. The page's markup, the options (slides per view, autoplay, the
  accessible label), the arrows and the dots are as they were; the "1 of 3" labels, the dots and the total count the
  slides that print, and a slide whose blocks draw nothing is skipped. The editor draws the carousel as the page does,
  slides one after another in the same row, each edited where it stands; its arrows and dots go to a slide by
  selecting it, and "Add slide" is in the block's toolbar. A new carousel starts with two slides. A carousel saved
  before keeps its slides and prints the markup it printed; opening it in the editor turns each slide into a slide
  block holding a paragraph, and a slide with no text stays as an empty one. A carousel inside a slide works on its
  own: the view script wires each carousel's own slides, arrows and dots, and slides per view reaches a carousel's own
  slides only. Both blocks are `in-place` with a `parity.json`, and the carousel leaves the gate's waiting list. A
  browser test covers it at 1280px and 375px, in English and Arabic, with scripts on and off. The larger view of an
  image, the counts per screen, the Pause button and the control sizes stay with spec 149. The new words have a first
  Arabic draft, waiting for review.
- **A modal holds any blocks** (spec 136 slice 8a, gap G-004; FR-037 to FR-039; design D-2; DECISIONS #675, #754).
  `corex/modal` holds whatever an editor puts in it, an image, a form, a video, drawn as its own block draws it; it
  used to take a text and remove the rest. In the editor the button and the open panel stand in place, and the title,
  the button's label and the blocks are typed there. The panel takes the approved design: up to 512px wide and 24px
  clear of the window on every side, a header that stays while the body scrolls, a 44px close button with the kit's
  cross, blocks 16px apart, and an entrance of 320ms. However it closes, a video or a sound in it stops, and an
  embedded player (YouTube, Vimeo, Spotify and the like) is taken out of the page and starts from its beginning when
  the modal opens again; a call, a captcha, a map, a payment or a booking in a frame is left as it is. A modal inside a modal
  works on its own, and closing the outer one closes and stops the inner. A modal saved before keeps its title, its
  label and its text on the page, and opening it in the editor turns the text into blocks, less what the page always left out, such as a script (the
  accordion's and the carousel's old texts take the same care). The block is `in-place` with
  a `parity.json`, whose rule now lets any root carry the block's class, since a dialog's button comes before the
  dialog. The markup, the view script, the styles and the editor are shared parts, which the drawer takes too. The new words
  have a first Arabic draft, waiting for review.
- **A drawer holds any blocks** (spec 136 slice 8b, gap G-004; FR-037 to FR-039; design D-2; DECISIONS #675, #755).
  `corex/drawer` is the modal's parts on one side of the window: it holds whatever an editor puts in it, everything in
  it is typed where it stands, closing it stops what plays in it, and one saved before keeps its title, its label, its
  side and its text and becomes blocks when it is opened in the editor. The side stays a setting, "Slide from". The panel
  takes the approved design: up to 384px wide and 48px short of the window, as tall as the window, its edge and its
  round corners on its inner side, and an entrance of 320ms from its own edge. A modal in a drawer and a drawer in a modal
  each open over the other in their own place. In both blocks, what a script puts in the panel after the page loaded is
  in reach of the keyboard when it is more than fits. The block is `in-place` with a `parity.json`, so no block that
  holds blocks is left on the gate's waiting list. The new words have a first Arabic draft, waiting for review.
- **The hero has layouts, a second action, a scrim and a slot, and its picture is delivered as it should be** (spec 136
  slice 9a, gaps G-011 and G-051; FR-050 to FR-054, FR-057; US-BLK-14, US-BLK-06; designs D-3 and D-3a; DECISIONS #677,
  #679, #681, #756). In the side panel: **Split**, the picture beside the text in a 4 by 3 frame; the text at the start;
  a **second action**, an outline button or a text link, each action drawn only with its words and its address; and a
  **scrim** over the picture, Light, Medium or Strong, under which the hero is the dark band and its text, its buttons'
  edge and its focus ring hold WCAG AA contrast over any picture with CoreX's own colours. A picture with no scrim warns in the editor. A
  picture of the media library is printed from its attachment, with its width, height, `srcset` and `sizes`; the page's
  first hero picture has `fetchpriority="high"` and is not lazy, later ones are lazy. A slot holds the blocks a site
  names (`allowed_blocks`, through `register_block_type_args`) in place of the title and the text; none can go there by
  default. A hero with none of these set prints the markup it did, but for its picture's attributes.
- **The hero can have a background video, with a Pause button** (spec 136 slice 9b, which closes gap G-011; FR-055,
  FR-056; US-BLK-14; design D-3; DECISIONS #677, #757). In the side panel, "Background video": a WebM file, an MP4 file
  or both, over the hero's picture, behind the text or in Split's frame. The picture is the poster: it is printed as any
  hero picture is and shows first, and the video over it is not counted as the page's largest paint; with no picture the
  page draws no video and the editor says why. The video is silent and repeats. It is asked for once the page has loaded
  and the hero is in view, and never under reduced motion, with data saving, on a slow connection or with scripts off:
  the poster then stays, with no button, as it does when the file cannot play. Pause stops it and becomes Play; it
  waits, and plays on by itself, when the hero is out of view, in a closed dialog, a hidden tab or a slide not shown, or
  the page is in the background. The room for the button follows the theme's spacing, and is 96px with CoreX's own. The
  script and the style load only on a page with such a hero. The new words have a first Arabic draft, waiting for
  review.
- **The editor shows a section band's colours on a page saved with one**: the band sheet was lost when the editor
  preloaded the page, so its canvas drew the band with no ground (spec 136 slice 9a; `BlockStyles`).
- **Corex Media keeps an image a block printed from an attachment**: `corex_media_optimize_image` takes the attachment's
  id (`attachment`), wraps the `<img>` it was given in a `<picture>` and leaves its sizes and priority as they are.
- **`npm run verify:client-theme`** checks every client theme that is a child: a preset list it declares names
  every entry of the CoreX theme's (WordPress replaces the parent's whole list with a child's), in its
  `theme.json` and its style variations, and every font file it lists exists. The generated site workflow, the
  update checklist and CoreX's own CI run it. `verify:dist` fails a theme whose parent is not in the package.
- **A language switcher block and the source it reads** (spec 137 slice 2, gaps G-013 and G-054; FR-021, FR-029
  to FR-035, FR-032a; DECISIONS #694, #697, #702, #703). `corex-blocks` binds `Corex\Blocks\Languages\LanguageSource`
  in the container: one method returning the request's languages, each with its code, its name in its own
  language, its direction, the address of this page in it (or its home page) and whether it is current. The
  source CoreX ships reads WordPress alone, which has one language; it calls no multilingual plugin, fetches
  nothing and finds nothing by its slug. A site, or spec 148's Polylang and WPML sources, binds another in its
  place. The block `corex/language-switcher` ("Language switcher") prints nothing, not even its wrapper, with
  fewer than two languages, and its editor then shows WordPress's placeholder. With two or more it prints the
  form an editor chose: **menu** (the default: a ghost button naming the current language over a Dropdown of every
  language, opened by click or keyboard, Escape back to the button, kept inside the window by opening from the
  button's other side when it must; the list without script), **list** (every
  language in a row, the current one ticked, tinted, `aria-current` and not a link) or **toggle** (with exactly
  two languages one link naming the other language in its own script, "العربية" on an English page; the list
  with three or more). Every name carries its own `lang` and `dir` and is drawn in its own face; every link has
  its `hreflang` and a 44px target. Its script and style load only where it prints something. It sits beside a
  Navigation block, never inside one. `docs/internal/COREX-FRAMEWORK.md` describes the source in place of the
  `I18nHandler`, which was never built.
- **The corporate header has a utility row** (spec 137 slice 5a, gap G-013; FR-036, FR-037, FR-040; DECISIONS
  #745). A new `utility-menu` template part shows the `corex/utility-menu` pattern: a Navigation block named
  "Utility" that never folds, whose links are the Brand phone (`tel:`) and email (`mailto:`) until an owner edits
  the part. `corex/header-corporate` holds it and the language switcher in a quiet row above its bar; a row with no
  link and no button takes no room, and below the breakpoint the row leaves the bar.
- **The SaaS and sticky headers search with WordPress's Search block** (spec 137 slice 5c, gap G-013; FR-039,
  FR-020; DECISIONS #747). Their raw-HTML search is the Search block's button-only form: an icon button that opens a
  14rem field over the end of the menu, so nothing in the bar moves, with focus moved into it and Escape closing it.
  The SaaS header loses its `details` mega panel beside the menu (a mega item now lives in the menu, slice 3). No
  shipped pattern, part or template holds a `wp:html` block. The raw search's script and styles stay for headers
  saved earlier.
- **Every CoreX header with actions offers the language switcher** (spec 137 slice 5b, gap G-013; FR-038; DECISIONS
  #746). The default `header` part and the docs, SaaS, simple, sticky and transparent header patterns hold
  `corex/language-switcher` in its menu form after the menu and before the call to action; the corporate header
  holds it in its utility row. With the site's one language it prints nothing; below the breakpoint it leaves the
  bar for the phone menu's own Language row.
- **A phone action bar** (spec 137 slice 4c, gap G-013; FR-027, FR-028; DECISIONS #742). The pattern
  `corex/mobile-action-bar` puts the Brand call to action in a full-width button fixed to the foot of the screen
  below the navigation breakpoint, on one line. The page is padded by the bar's height so its last content stays
  readable above it; the bar steps aside while the phone menu is open, keeps clear of the safe areas on a site that
  sets `viewport-fit=cover`, and prints nothing when no call-to-action link is set. Its rules load under a header
  with no menu too. The slide-in drawer is recorded in `ROADMAP.md` as later work.
- **A theme sets how far the page scrolls before its header changes** (spec 137 slice 6, gap G-013; FR-046 to
  FR-048; DECISIONS #744). The token `settings.custom.header.scrollDistance` (`8px`) is the distance past which a
  transparent or sticky CoreX header takes its scrolled state; a child theme sets its own in `theme.json`. Only
  pixels are read: anything else, or no token, is 8px, as before.
- **The phone menu is drawn and behaves as approved** (spec 137 slice 4b, gap G-013; FR-023, FR-024, FR-025,
  FR-025a, FR-026 and FR-018's group; DECISIONS #740, #741). Below the breakpoint a header whose phone menu holds
  its actions shows the logo and the menu button only, on one row. The opened menu takes the theme's surface and
  ink in light and dark; the menu and close buttons are 44px; every row is 48px and the menu's width, its label
  wrapping, in the Arabic face on an Arabic page. Groups start collapsed and open one at a time, a mega item and a
  WordPress sub-menu alike. The brand and the close button stay at the top while a long menu scrolls inside itself.
  Focus stays in the opened menu, and Escape and the close button return it to the menu button (WordPress's own,
  proven in a browser on WordPress 7.0 and the newest). A phone menu the Site Editor gave the fallback menu's `ref`
  still shows the header's menu.
- **The phone menu shows the header's own menu and action** (spec 137 slice 4a, gap G-013; FR-022 to FR-024;
  DECISIONS #739). The theme ships three phone menu template parts in WordPress's `navigation-overlay` area
  (`mobile-menu`, `mobile-menu-search`, `mobile-menu-utility`) and a `header-actions` part whose pattern prints the
  Brand call to action (the Brand label, or "Get started"; nothing without a Brand link). Every header with a menu
  names its phone menu and shows that part, so the bar and the phone menu hold the same action. While a header
  renders, its phone menu's empty Navigation block takes the header's menu. `corex/header-saas` no longer has a
  "Sign in" button, and a header's action no longer falls back to the contact page. The phone menu's look, its
  groups and the action bar follow in slices 4b and 4c.
- **A mega menu is an item of the menu** (spec 137 slice 3, gap G-013; FR-009 to FR-021 but the phone group of
  FR-018, slice 4's, and FR-020's first sentence, slice 5's (FR-039); US-NAV-02 but its phone criterion, US-NAV-04;
  DECISIONS #691, #705, #706, #738). The CoreX UI add-on adds the block "Mega menu item" (`corex/mega-menu`), which the
  Navigation block accepts beside its links, and the template part area "Mega menu panels" (`mega-menu`). An item
  holds a label, typed in place in the menu, and its panel, a template part of that area chosen in the item's
  settings, which also open the panel for editing and make a new one from a panel pattern. The label takes one line.
  On the page the item is a list item of the menu holding a button and its panel: the panel opens under the header,
  as wide as the header's content, inside the window in both directions, and the header keeps its height. A mouse
  resting on the item for 150ms opens it; a click, a tap, Enter or Space opens and closes it; it closes when focus
  leaves it, on a click outside and on Escape, which returns focus to the button; arrow keys, Home and End move
  among its links and among the menu's items, mirrored right to left. Without the script a panel opens while the
  pointer or the focus is in its item, and its caret turns. In a panel, an entry whose title is a link is one target: the link reaches across the entry, which lights on hover and takes the focus ring; an entry that is a group of links does not light as one, and a badge does not lift its entry off its row. The mouse leaving does not close a panel while keyboard focus is in it; a key
  pressed with Alt, Ctrl or Meta stays the browser's; opening a panel closes the menu's open WordPress sub-menu, and
  opening a sub-menu closes the panel. An item with no label or no panel, or whose panel was deleted, is a draft or
  shows nothing, is not shown, and a panel that holds its own menu is drawn once. The trigger is drawn in the menu's
  face, the Arabic face on an Arabic page; its caret turns, without motion under reduced motion. Inside WordPress's
  opened phone menu the panel shows in place for now: the group that opens one at a time is slice 4's. The four mega
  menu patterns (`corex/megamenu-simple`, `-services`, `-product`, `-docs`) are now the content of a panel, kept out
  of the inserter and offered where a panel is made, and say how to put one on an item. A child theme ships a panel
  as a file in its `parts/`, listed in its `templateParts` in the `mega-menu` area after the CoreX theme's two
  entries. Headers saved with a `<details>` panel keep working; `corex/header-saas` still places one beside its menu
  until slice 5 (FR-039). The parity standard's fixtures may now say a page `needs` a `panel`.
- **A CoreX header's menu is drawn as the kit's bar** (spec 137 slice 3, the measured UI review; DECISIONS #705). In a
  CoreX header every top-level item of the menu, WordPress's links and sub-menu toggles and the mega trigger, is 40px
  tall with 12px on each side, weight 500, ink-soft at rest and ink on the quiet ground on hover, 4px apart, so the
  row has one rhythm. A menu given a text colour keeps it. The opened phone menu is unchanged.
- **Three scrim tokens in the CoreX theme** (spec 136, for its slice 9; DECISIONS #751).
  `settings.custom.scrim` holds `light` (`0.75`), `medium` (`0.82`) and `strong` (`0.9`), the opacity of a layer in
  the band colour between a picture and the text over it. A test holds the band's text and links at 4.5:1 and its
  brass edge at 3:1 over a white picture. No block uses them yet, so no page changes and there is no upgrade step.
- **Chosen records: a list of records picked by hand** (spec 149 slice 1, gap G-008; FR-001 to FR-008; DECISIONS
  #722, #759). The inserter has "Chosen records", a variation of WordPress's Query Loop from `corex-blocks`. Its
  settings choose a post type and search its records by title; buttons move a record up, move it down and remove it,
  every change is said to a screen reader, and the keyboard is never lost. The canvas and the page list the same
  records in the same order: published ones without a password only, up to 100, with no pages and no sticky posts
  pushed in. A chosen record that is unpublished or deleted leaves the page and is named in the panel; nothing chosen
  shows the loop's "No results". Any Query Loop can become one and keeps its post type, and "Change design" keeps the
  records. Filter: `corex_chosen_records` (ids, post type, block). A pattern may fix the post type with
  `query.corexLockPostType`. The REST request the canvas makes is changed only when it carries `corexChosen`, and
  never lists more than a visitor sees.
- **"Replace with a Query Loop"** in the toolbar of `corex/posts` and `corex/projects` writes a Query Loop with the same
  records, count and look (spec 149, FR-007). The block's stylesheet loads where such a loop is, and nowhere else.
- **A carousel of records or of images** (spec 149 slice 2, part of gap G-010; FR-010 to FR-013; DECISIONS #723, #834).
  `corex/carousel` takes its slides from one place: its own slides, one Query Loop, each record a slide, or one Gallery,
  each image a slide. A new carousel asks "What goes in this carousel?", and an undo asks again. The loop and the gallery are WordPress's own
  blocks, edited where they stand: the record picker, the page's own query, offsets and page links work as they do
  elsewhere, and an image keeps its alternative text, caption, link and larger view, which hands the focus back to an
  image in view. Their grid and columns give way to the carousel's "Slides per view", inside a carousel only. A loop with
  no records shows its "No results" and no controls. The new words have a first Arabic draft, waiting for review.
- **A carousel's sizes, controls, timing and fade** (spec 149 slice 3, part of gap G-010; FR-020 to FR-029a, FR-080 to FR-087; design 149-D1;
  DECISIONS #724, #767, #839). `corex/carousel` shows its own number of slides on a desktop, a tablet and a phone, or one slide
  width with as many as fit; "Fit the screen" is on for a new one. A phone can stack the first slides. The current slide stands at the start or in the
  middle, the page can open on any slide, arrows and dots are shown or not, and the arrows stand under the slides or at the sides. There is a dot for
  each place the row can stop, and an arrow at an end says so or, with "Loop", goes round. "Advance by itself" takes its seconds, 5 and never
  under 4, and has a Pause button: Pause, an arrow, a dot or a swipe stops it until Play. The row can fade at its ends where slides are hidden, and
  what takes the focus is brought clear of the fade. 37 new tokens, `settings.custom.carousel.*`, and a list of classes a theme may style, in
  `addons/corex-ui/README.md`. The script is 9.2 KB (3.6 KB compressed; 2.5 and 1.0 before) and the sheet 23.1 KB (3.7 KB compressed; 3.4 and 0.9
  before). The new words have a first Arabic draft, waiting for review.
- **Figures count up** (spec 149 slice 5, part of gap G-012; FR-040 to FR-046; design 149-D3; DECISIONS #727, #828).
  `corex/stat` has a setting, "Count up", off by default: the value counts from zero in 1.2 seconds, once, when half of it
  has come into view, and keeps its prefix, suffix, decimals, grouping and digits, Latin or Arabic-Indic. The page holds the final
  value from the first byte to the last, which is what a screen reader, a copy and a search get; nothing around a figure
  moves. It does not count in view as the page opens, under reduced motion, in print, or for a value that is not clearly one
  number. A site's own block uses the same script, by the handle `corex-count-up` and the attribute `data-corex-count-up`.
  Three new tokens, `settings.custom.countUp.duration`, `easing` and `threshold`. A stat at the default prints the same bytes
  as before, and the script (8.7 KB, 4.0 KB compressed) loads only on a page with a figure that counts. The new words have a first
  Arabic draft, waiting for review.
- **A figure on screen as the page opens can count up too** (follow-up to spec 149 slice 5, gap G-012; FR-041a; DECISIONS #833).
  `corex/stat` has a second setting under "Count up", "Also when the page opens", off by default. A visitor sees the final value
  for a moment first, a little longer on a slow connection. A site's own block asks for it with `data-corex-count-up="always"`.
  On a page with such a figure, in a block theme, the script loads from the head, still deferred; on every other page nothing changes. The new
  words have a first Arabic draft, waiting for review.
- **A figure drawn by a gradient counts up in its colour** (gap G-080; spec 149, FR-042a, FR-042b; DECISIONS #837). A value with
  `background-clip: text` and a see-through text fill stood still. It now counts in its own `color`, and has its gradient again
  at the end. With a see-through `color`, where the gradient draws other words too, or where it cannot be taken away
  (`!important` in a `style` or a cascade layer, Safari before 16.4), it still stands at its value. Every figure now counts in the
  digits of its value, not in digits of one width, so the number is not set in others as the count ends. `corex/stat` keeps
  its digits of one width.
- **Blocks reveal as a visitor scrolls to them** (spec 149 slice 6, closes gap G-012; FR-050 to FR-055; design 149-D3; DECISIONS
  #726, #768, #838). WordPress's Group, Cover, Columns, Media and Text, Image, Gallery and Query Loop, and CoreX's blocks, have a
  "Reveal" panel, off by default: "Fade", or "Fade and rise", for the block or its inner blocks one after another, and "Also when
  the page opens" for a block of the first screen. Each inner block moves as it comes up itself, and those that come up together go
  80ms apart. One level moves at a time: in a block that waits or moves, no other does. Only a block below the window is held
  back, by the script, and it is shown at once for the
  focus, the address, print, reduced motion and a script that fails. Seven new tokens, `settings.custom.reveal.*`, and the
  filter `corex_reveal_blocks`. A block without the setting prints the same bytes as before. The sheet (2.6 KB) and the script (5.8 KB, 2.6 KB
  compressed) load only on a page with a block that reveals. The new words have a first Arabic draft, waiting for review.

- **A client repository may leave out the assistant files** (gap G-071; DECISIONS #825). `.claude/`, `.agents/`,
  `.specify/`, the root `CLAUDE.md` and the root `AGENTS.md` join `clientMayRemove` in
  `.github/repository-ownership.json`: deleting one is `REMOVED`, not drift, and editing one is still drift. The root
  Jest and Pest checks pass without them in a client repository, and the framework's own still fails when one its checks
  read is missing. The merge check before a tag keeps deleted what a client deleted and may. No CoreX behaviour changes.

### Changed

- **A carousel's pictures out of sight load lazily** (spec 149 slice 2, FR-013). Past the slides in view and the next one, an
  image whose size is known gets `loading="lazy"`, and its width and height where the page had left them out. This is the
  only change to what a saved carousel prints. The parity helper of `@corex/build-tools` takes more than one fixture for a
  block: `also` in `parity.json`.

- **`corex/posts` and `corex/projects` are retired** (spec 149 slice 1, FR-007, FR-008; DECISIONS #722). They are out of
  the inserter; a page saved with one prints what it printed, and nothing converts by itself. The "Latest news" pattern,
  the "Selected work" pattern and the portfolio kit's pages are written with Query Loops of the same look. Without the
  portfolio kit, "Selected work" shows its heading and no list. The editor's preview of `corex/projects` is inert
  now, as the other record blocks' previews are.

- **The CoreX admin has its new colours, type and parts** (spec 133 slice 1, FR-001 to FR-006; DECISIONS #795, #796).
  Every CoreX screen, the sign-in page and the access-denied page take the approved values, dark and light. A main button
  is brass with a dark word in both themes, and brass is never a text colour: links, current lines and field edges have
  colours of their own that meet contrast. Buttons and fields are 40px tall (44px on a phone), a checkbox is 18px, cards
  have one line and no shadow, a state is an outlined chip, and the focus ring is 3px wide and 2px away everywhere.
  Layouts and names are as they were. Emails, the theme, the Maintenance page, the plain Coming soon page and the bar over
  a site in preview do not change.
- **The CoreX admin has a new menu, a top bar and shorter names** (spec 133 slice 2, FR-010 to FR-018; DECISIONS #820).
  Every CoreX screen lists the screens the person may open at its side, in groups: Work, Insights, Site and Account. Inbox
  and Notifications show how many are unread. The top bar holds the bell and, while the site is not in Production, its
  mode. Above each heading stands its group's name, where "Corex / " and the heading again stood. On a phone the list
  opens from a button. On a CoreX screen, WordPress's own menu shows CoreX as one item.
  Submissions is now Inbox, Email Studio is Email, Blog Pro is Blog, Insights is Performance, Operations & Security is
  Security & mode, Releases is Updates, Setup Wizard is Setup, and Access & Abilities is Access. Addresses, abilities and
  settings are the same.
- **`corex_admin_screens`,** a filter that places a client's page in the menu's groups, with an icon and an order.
- **Each person chooses dark or light for themselves, and the CoreX admin has a search** (spec 133 slice 3, FR-020 and
  FR-021; DECISIONS #823). A button in the top bar, and the foot of the menu on a phone, sets Dark, Light or System for
  the person signed in, on every computer. The setting in Settings, Brand & appearance is now for whoever has not
  chosen, the sign-in page and the pages a visitor sees. A new install starts Dark. The search opens WordPress's command
  palette, which now also finds settings, forms and guides, and submissions by who sent them, each only for a person who
  may open it. `corex_admin_search_results` is a filter for adding results to it.
- **The Overview is drawn anew** (spec 133 slice 4, FR-030 to FR-036; DECISIONS #827). Its heading says how the site
  stands and how many things need the person: site health, submissions waiting more than two days, failed email, a CoreX
  update, captcha keys, the From address, and login protection on a live site. It counts submissions, by day and by form,
  email and refused sign-ins for 7, 30 or 90 days, each chart with a table under it, and shows the last performance
  checks. A number that cannot be read is said to be missing and is never a 0. The Attention required card is gone from
  it: the bell and the Notifications screen hold the same list. The Integrations card is gone too, and what it warned
  of is in "Needs you".
- **Settings is six pages of cards** (spec 133 slice 6, FR-030 to FR-041; DECISIONS #829): Brand & appearance, Email &
  forms, Media, Performance checks, Data retention and Advanced. Captcha and the support form of Guides are cards of
  Email & forms, and an old address of either opens its card. An add-on that is off closes its own card and no other.
  The save bar counts the unsaved changes, and a link away from them asks first. On a phone the pages are a list to
  choose from. Every setting keeps its key and its value.
- **Data retention is a Settings page.** It sets how long submissions and their trash are kept, applies the period for
  whoever may, and lists how long CoreX keeps everything else, read from what deletes it. A number of days it cannot take
  is refused by name.
- **The Inbox is drawn anew** (spec 133 slice 5, FR-030 to FR-041; DECISIONS #835). The list has one line per submission
  with the start of what was said, tabs for the inbox and the trash, a choice of dates in words, **Unread only**, and
  every filter kept in the address. On a phone the filters are behind one button that says how many are in use. How long
  submissions are kept is set in Settings; the Inbox says it, and still offers **Apply it now** when some are due.
- **A submission opens in a panel over the list**, with **Previous submission** and **Next submission** across the
  list's pages, status and owner at the top, one list of checks and emails, and a history that names who did what.
- **Anonymize one submission.** At the foot of its panel, for whoever may delete for good: who sent it and what they
  said are removed, the record that it was sent stays. New route: `POST /corex/v1/submissions/{id}/anonymize`.
- **A submission can be given to anybody whose inbox can hold it:** the people who manage submissions, and those whose
  inbox shows only what is assigned to them. The panel and the bulk actions offer the same people.
- **For a client site:** nothing to do. Every address, ability and setting of the Inbox stays. CSS of your own that
  targets the Inbox's classes may need a look, because the list and the panel are rebuilt.

### Fixed

- **A client's own admin pages in the new admin** (spec 133, User Story 5; DECISIONS #843). A page drawn with
  `AdminPage::open()` gets the frame's styles and scripts whatever its slug and menu; without them its signs filled the window.
  On an option page: labels can be read in dark, a save stays on the page and says "Settings saved.", a refused save says so, a
  saved password is said to be saved and can be removed, and "Select image" opens the media library.
- **A notification that cannot be stored no longer throws at the code that publishes it.** `NotificationService::publish()`
  reports it in the PHP error log and gives the notification back without an id, so the others sent for the same event still
  go out. A repeat that could not be written is reported too (DECISIONS #841).
- **Resolving a notification asks whether you may see it**, as opening, reading and dismissing it do. One that is not
  yours to see answers "not found" (DECISIONS #841).
- **A redirect that only mentions `wp-login.php` arrives as it was written.** With a login address of your own, a sign-in
  with another service whose address carried the way back to `wp-login.php` was sent to your own login page. Only this site's
  own `wp-login.php` is changed now, told by its host (DECISIONS #841).
- **`options.php` is hidden with the rest of the admin** from visitors who are not signed in, when the admin is hidden
  (spec 124, FR-013; DECISIONS #841).
- **An inbox that could not be read says so.** A database failure was answered as an empty list, so the screen said there
  were no submissions. The list and the export now fail, and the list offers **Try again**; the
  admin's search leaves submissions out and still finds the rest (spec 133, FR-036).
- **The current tab is told from the others in forced colours**, on every CoreX screen with tabs.
- **A CoreX select reads out its field's help and error.** The button drawn over a native select had its name but not what
  describes it, so a screen reader said neither why a value was refused nor what the field is for (spec 133 slice 6).
- **Escape closes a mega menu panel the mouse opened, wherever the focus is** (gap G-074, spec 137, US-NAV-04; WCAG 2.2,
  1.4.13). It worked only with the focus inside the menu item. With the focus elsewhere the panel now closes at once, a
  hover about to open one is cancelled, the focus stays where it is, and the panel opens again only when the mouse leaves
  and comes back. A panel opened by a click closes the same way, as in Safari, where a click gives a button no focus. The
  phone menu is unchanged.
- **A page with tabs no longer jumps when their script arrives** (gap G-077, spec 136, US-BLK-01; FR-034a; DECISIONS
  #836). Until the script
  ran, every panel took room, so on a slow connection what stood below moved by up to a few screens (a layout shift of 0.2 to
  0.8 on most test pages). Now only the tab that will open takes room, the one the address names included, under the row of tabs, or
  among the accordion's rows on a phone, as they will stand: the script's arrival shifted nothing in 130 of 132 measured cases, and
  0.0001 in the two others (short tabs beside other blocks in a row). The page waits five seconds from when it opens, once. Then every
  panel is back under its title, as with scripts off, so a script that never comes loses nothing. **A script that comes later than
  that moves the page twice:** when the panels come back, and when it arrives. Firefox does not wait, and still jumps as before: it keeps the
  waiting rules after their time (measured in 155), which would leave panels hidden. So does a browser without style queries. With
  scripts off, on paper and in the editor nothing changes, and the tabs' markup is the same. A page with tabs that hold
  blocks carries 5.2 KB of style more (1.1 KB compressed) and one line of inline script, which marks the tab the address names and ends the wait. Where a
  site's content policy refuses it, such an address may still move the page. Tabs in the old shape load neither. In `corex-core`,
  `NavigationBreakpoint::width()` takes several tokens and reads the first that is a width, and space around a token no longer
  makes it fall back, for the menu too.
- **An Arabic sentence is drawn in one font.** IBM Plex Sans Arabic was limited to Arabic letters, on the site and in
  the admin, so a sentence's spaces, digits, full stops and Latin names came from a system font, a different one on
  each computer, and lines broke in other places. The whole sentence is now in IBM Plex Sans Arabic, and a page in
  English still loads none of its files (spec 121, FR-013 and FR-014 amended; DECISIONS #822).
- **A link reached with the keyboard no longer stops behind the phone menu's top bar**, as it did on a phone turned
  on its side, or under any menu longer than the window.
- **Old faults in the admin's parts, fixed with the new look** (spec 133 slice 1, FR-002, FR-004, FR-006). In the dark, the links
  under the sign-in form and the help text of a form flow had too little contrast. The focus ring was cut off on the
  Email Studio tabs, the access matrix and the Assistant's services on a phone. On a phone, "Mark all as read" was off
  the screen, and an iPhone zoomed into every field. The buttons that move or remove a flow's fields, and Blog Pro's
  Refresh, looked like the browser's own. An email template's status was the server's English key on every site, and is a
  word in the site's language now.

- **A native select in the admin can be read in the dark while it is pointed at or focused** (spec 133 slice 4).
  WordPress turned its text nearly black in both states. In a forced-colours mode the icon in a state chip shows, and an
  Arabic page's name above its heading is in the Arabic font.
- **CoreX's update check records that its source gave no answer**, where the Overview would have read it as "no update".

- **Overview and the Inbox open fast on a site with many submissions** (DECISIONS #821). With 500 submissions of a form
  defined in code, the open and unread ones were not counted in 12 seconds. They are counted in about 20 ms with 2,000.
  The Inbox of someone who sees only what was given to them did not answer in 8 seconds with 2,000, and takes about half a
  second. That person's submissions are now found three to four times faster again, and so are the ones one person
  owns (DECISIONS #827).

- **A notification of something that happened again has the button it has now.** Its words were brought up to date and its
  button kept the label and the address of the first time.

- **`build:dist` builds the same package wherever the checkout is.** In a checkout under a folder the package may never hold,
  such as a worktree under `.claude`, it copied no plugin and no theme, and its own check then refused the package. It also
  packed an empty plugin folder when only another version's build output was left there; that folder is now left out, with
  a warning.

- **An email in a form is typed left to right on an Arabic page** (spec 138 slice 1, gap G-065; FR-001), as a phone and a
  web address were. The text of all three now stands at the right there, in line with the other fields; a phone and a
  web address stood at the left. Every form built in Forms & Flows or in code has it, except a control the form's
  own markup writes by hand, and so has the newsletter signup's email. A field whose own `attrs` set a `dir` keeps
  that one, printed once: a phone and a web address printed it twice. A left-to-right page looks as it did.

- **A validation rule with a comma is no longer cut in two** (spec 138 slice 1, gap G-065; FR-002). The Validation tab of
  Forms & Flows split a field's rules at every comma, so editing a field that had `required_if:type,company` broke it. Rules
  are now written one per line, and the tab lists the rules the site has. Saved rules keep their meaning, and opening the
  tab changes nothing. A line that may hold two rules, such as `max:80, email`, is read as one, and the tab says so
  under the field. A form that cannot be published for a rule the site does not have names the field and the rule. The new
  words have a first Arabic draft, waiting for review.

- **The Inbox's count is marked as loading while it loads,** as its list already was, so a screen reader is told the same of
  both. It showed only on a slow server.

- **A Settings save's result is no longer overwritten by a second save** (#474; DECISIONS #646). The result of a save
  (its toast and the saved bar) was kept in one slot for each person, so two saves made before either page was drawn,
  from two tabs or by two sessions of the same administrator, left the first page without its answer. Each save now
  waits under its own id: the page's form posts to an address with `corex_saved=<id>`, the redirect carries the same
  id, and only a version 4 UUID is read. WordPress drops the parameter from the address bar. No setting changes.

- **The forms list says it is ready only once its flows are here** (#560). The catalogue on CoreX > Forms & Flows
  carries `data-status`, and it said `ready` between the first draw and the first answer, while the list was still a
  placeholder. It now says `loading` until the flows have been answered once or the first request has failed. Nothing a
  person sees changes: only browser tests read the attribute.

- **The records of sent email are deleted after 180 days** (DECISIONS #794). The mail log keeps the full address and
  the subject of each email it records, and Email Studio keeps a delivery record of each of its own, and nothing
  removed either. The daily clean-up that deletes captured emails after their 30 days now deletes these after 180.
  The inbox says when there is no delivery record of a submission's email, and no longer offers a resend that could not
  work or a log that opened empty. A reply still continues the conversation after the records of its earlier emails are
  deleted, and deleting or anonymizing a submission still removes an email of it that was sent again later.

- **A WordPress installed under a path can hide its login** (spec 124). On a site such as `example.com/blog/`, and on
  every site of a subdirectory network, the login guard compared the whole path with the login address and never
  recognised its own: with `wp-login.php` hidden, both addresses answered "not found" and nobody could sign in without
  the recovery line or the command line. The guard now reads the path from the site's home. A site at the root of its
  domain behaves as before, and no setting changes.

- **Activity entries and blog reading events are deleted when their time is up** (DECISIONS #793). CoreX says both are
  kept 180 days, and each is stored with the date it is kept until, but nothing removed either, so they stayed for
  good. The daily retention run now deletes the ones whose date has passed. An entry kept for another period goes on
  its own date: a refused email's after 30 days, a template fallback's after 90, a data export's after a year. The
  Security events card in Insights no longer says it has records from before the 180 days they are kept.

- **Social share's copy and device-share buttons stay hidden until its script shows them.** Their sheet's
  `display: inline-flex` beat the `hidden` they are printed with, so both showed from the first paint: without
  scripts, and the device-share button on browsers that cannot share, where it did nothing. A `[hidden]` rule hides
  them again; the view script still shows each where the browser can copy or share.

- **A new client repository is checked before it has a remote** (spec 135 slice 1, gap G-001; DECISIONS #661).
  `npm run verify:framework` took a repository with no `origin` for the framework's own and passed without
  comparing a file. A repository nothing names is now a client when it records a baseline
  (`sites/<client>/corex-baseline.json`). A checkout that resolves to the framework by its name while holding a
  baseline fails and says to set `COREX_REPOSITORY_ROLE=client`. A role stated in that variable still wins.
- **The agent files `make:site` writes teach the CoreX loop** (spec 135 slice 2, gap G-002). The generated
  `AGENTS.md` and `CLAUDE.md` taught the command chain CoreX retired on 2026-11-11. They now hold the loop's
  steps as a client site runs them, with the site's own path for every file the loop writes (a file written at
  the repository root is drift), the model routing table and the UI steps. `corex-builder` used to refuse every
  `sites/<client>/` folder: it now works in one when its brief says the slice is a client site's, and then
  edits nothing outside it.
- **The theme `make:site` writes is a child of the CoreX theme** (spec 135 slice 3, gap G-006; DECISIONS #655,
  #660, #663). A generated theme had an empty `theme.json` and no parent, so CoreX's block styles read tokens
  nobody defined and the header, mega menu and footer did not exist for it. Its `style.css` now names
  `Template: corex`, and its `theme.json` lists every colour, font family, font size, spacing size, shadow and
  custom token of the CoreX theme with CoreX's values, read from the CoreX theme's own file when the site is
  generated, for the client to change. It writes no index, front page, header or footer: those are the CoreX
  theme's until the client's design replaces them. `make:site --force` keeps an existing theme's `style.css`
  and `theme.json`.
- **The site plugin `make:site` writes boots, and a block of the site's own registers and builds** (spec 135
  slice 5, gap G-007; DECISIONS #662, #665). The generated plugin ended in a comment and booted nothing, so a block
  `make:block` wrote into it was never registered and had nothing to build it. The plugin now declares
  `Requires Plugins: corex-core`, autoloads its namespace and boots its provider once through `Corex::onReady`,
  whichever plugin loads first. The provider registers the blocks in the plugin's `build/blocks` (or `src/Blocks`
  before a build) through `corex-blocks`, and the plugin has a `package.json` that builds them with
  `@wordpress/scripts`. The `--starter` example uses the same plugin file and its block is discovered like any
  other. A block's editor strings are bound to its own text domain (`corex` for every CoreX block, as before).
  `verify:dist` warns, without failing, about a block of a site plugin that names a file its folder does not
  hold (a compiled stylesheet, say) and has no build; a block written by hand with all its files is left alone.
- **A child theme may keep the CoreX theme's patterns out of its editors' way** (spec 135 slice 6, gap G-048;
  DECISIONS #664, #667, #668). A switch in the child's own `theme.json`, `settings.custom.corex.parent.hidePatterns`,
  off unless set, takes the CoreX theme's patterns out of the inserter and the Site Editor's Patterns screen;
  every template and page that uses one still draws it. Hiding the CoreX theme's templates was withdrawn (the
  editor finds a page's template in the same list) and moves to spec 153. A child's `customTemplates` is completed with CoreX's six, so a client adds its
  own without copying them, and `verify:client-theme` no longer asks for them there.
- **A CoreX header changes form at one width, its navigation breakpoint** (spec 137 slice 1, gap G-013;
  FR-001 to FR-008; DECISIONS #692). WordPress folded the header's menu at 600px, the theme switched its mega and
  search panels at 768px, and the token `settings.custom.nav.breakpoint` said 782px and was read by nothing. Every
  rule that depends on the width is now in `theme/assets/css/corex-navigation-collapse.css`, written at 782px:
  inside `.corex-header`, between 600px and the token the menu stays behind its button, and from the token up the
  menu is inline and the panels are dropdowns. `Corex\Theme\NavigationServiceProvider` serves the file when the
  token is 782px and otherwise prints the same rules inline at the token's width, on the page and in the editor's
  canvas, so a child theme moves the switch from its own `theme.json` with no file copied. Only a number of `px` is
  taken (anything else is 782px) and a value below 600px is read as 600px. It loads where a Navigation block
  renders, and does nothing under a theme that is neither the CoreX theme nor its child. Spec 058's research note
  (R6) said WordPress folds at 782px; it now says 600px.
- **A carousel moves its own row and nothing else, and marks the slide it shows** (spec 136 slice 7; FR-036;
  DECISIONS #750). The arrows, the dots and Autoplay brought a slide into view by scrolling everything around it: a
  carousel with Autoplay on, below the fold, pulled the page down to itself every five seconds, and one inside
  another moved the outer one. They now scroll the carousel's own row only, and Autoplay waits while the carousel is
  not drawn, in a tab not chosen for one. With several slides in view the marked dot was the last slide reported, so
  a carousel of three could open with its second or third dot marked and skip slides on the first press of "next":
  it is now the first slide at least 60% in view, and the arrows still go on to the last slide where the row cannot
  scroll further. When the row itself has the focus its ring is whole on every side, at the page's edge too, and the
  ring of a button or a link in a slide is no longer cut above and below; at the row's sides it still is (spec 149).
  A long word or address in a slide wraps instead of being cut. No slide, block or page changes place for the rings.
- **A page downloads only the header's styles and script it uses** (spec 137, FR-044; DECISIONS #792). The header's
  stylesheet and script had grown with each header feature, and every page loaded all of it: 39,267 bytes of CoreX's
  CSS and JavaScript on a page with nothing but a header, text and a footer, now 14,745. `corex-navigation.css` and
  `.js` keep what every header and footer needs; the older saved headers, the sticky and transparent headers, the bar's
  search, the utility row and the phone menu each have a file of their own, loaded where the page's markup holds what
  it is for. No rule changed. The files are served without comments; the reasons are in
  `specs/137-header-system/design/navigation-assets.md`.

### Client impact

- **Option pages** (spec 133, User Story 5). An option page no longer repeats its title as a tab and a heading, nor shows the line
  "Configure this CoreX application surface.". Its form has no `.corex-settings-tabs` when it has one section. `AdminPage::open()`
  fires the action `corex_admin_frame_open`.
- **A page a client site draws in CoreX's frame** (spec 133 slice 2). The fourth argument of `AdminPage::open()` was
  `$crumbSuffix`, words added after the section's name. It is `$eyebrow` now, the whole line above the title. A call that
  names it (`crumbSuffix:`) stops with an error and has to name `eyebrow:`. A call that passes it by place still works
  and shows only those words.
- **The sign-in page's "SSO" button and the line under it are gone**, with their styles (`corex-login__sso`,
  `corex-login__sso-btn`, `corex-login__sso-icon`, `corex-login__divider`): the button did nothing. A site that draws its own with those
  classes needs its own styles for them.
- **Hiding the admin hides `options.php` too** for visitors who are not signed in. Muva, Perego and Mizzey: no upgrade step.
  Someone whose sign-in ended while a settings form was open gets "not found" when they save, as on every other admin
  screen, and signs in again at the site's own address.
- **The Inbox** (spec 133 slice 5). No upgrade step, and no stored data, route or ability changes. Muva, Perego and Mizzey
  see the new screen with the update. Code that reads `GET /corex/v1/submissions` should expect a 500 where the database
  fails: until now it got an empty list.
- **Tabs' own breakpoint, and Escape on a mega menu panel** (spec 136 FR-046; G-074). No upgrade step, and no stored data
  changes. Muva, Perego and Mizzey: nothing changes. A site whose tabs should not fold with its menu sets
  `settings.custom.tabs.breakpoint` in its theme; a site with a mega menu gets the Escape fix with the update.
- **The assistant files are optional in a client repository** (G-071). Muva, Perego and Mizzey: nothing runs
  differently and there is no upgrade step. A repository that uses no assistant may `git rm` `.claude`, `.agents`,
  `.specify`, `CLAUDE.md` and `AGENTS.md`. A later release may bring some back, with a conflict or without one: the
  update guide has the command to run after each merge. A site's generated `AGENTS.md` cites the root `AGENTS.md`, so
  a repository that works with an assistant keeps them.
- **New names and groups in the CoreX menu** (spec 133 slice 2). Tell the people who use the site. A page added with
  `add_submenu_page('corex-settings', ...)` stands under More unless `corex_admin_screens` places it. What
  `corex_admin_header_actions` adds is at the end of the heading's row. Code that draws CoreX's frame takes `AdminPage`
  from the container: one made with `new` has no bell, mode or counts.
- **An updated site looks as it did.** Its appearance setting is kept, and one that was never saved stays System (spec 133
  slice 3). Only an install made with this release starts Dark.
- **New colours on every CoreX admin screen** (spec 133). Property names are the same and their values change. Client CSS
  that uses `--corex-admin-action` or `--corex-admin-action-hover` as a text colour should use `--corex-admin-link`: the
  action colour is a ground for buttons now, and is about 2:1 as text on a light card.
**Copy the database before you update.** From the first daily run after the update, CoreX deletes old records for
good, on every site that has them, by itself and with no setting to turn it off. Activity entries and blog reading
events go when the date each was given has passed: most are kept 180 days, an email refused or held back with CoreX
Mail off 30 days, an email sent without its template 90 days, a data export, import or migration a year. On a site with
CoreX Mail on, the mail log's lines and Email Studio's delivery records go after 180 days. Deleted records cannot be
brought back (DECISIONS #793 and #794).

- **The CoreX loop (#458, DECISIONS #621).** Muva, Perego and Mizzey: nothing runs differently and there is no upgrade
  step. The pull request rewrote the framework's `AGENTS.md`, `CLAUDE.md`, the agent files under `.claude/agents/`, the
  pull request template and the team-workflow guides in `docs/en/04-team-workflow/` (and their Arabic index). A client
  repository that carries its own edits of any of these files, or that records them in its baseline, meets a merge
  conflict in each when it takes this line: keep the site's own text and take the loop's changes by hand. It is also
  the reason the generated agent files of spec 135 slice 2 reach a client only with this release.
- **Gap programme, wave 1.**
  - **Spec 138 slice 1, two form bugs (G-065).** Muva, Perego and Mizzey: no upgrade step, and no saved form changes. A form's
    email field, and the newsletter signup's, prints `dir="ltr"`, so code that matches its `<input>` by exact
    strings must allow for that. On a right-to-left page the text of an email, a phone and a web address stands at the right; a site that added CSS or a `dir`
    of its own for this can remove it. A flow whose rules were cut at a comma before this has to be corrected by hand on
    its Validation tab.
  - **Spec 136 slice 9a, the hero (G-011, G-051).** Muva, Perego and Mizzey: no upgrade step, and no saved content
    changes. Muva and Mizzey run no CoreX hero on this line. **Perego**, and any site that shows `corex/hero`: a hero with
    no new setting looks as it did; its picture now prints its width, height and sizes when it is of the media library,
    and the first of a page loads at once and not lazily. Code that matches the hero's `<img>` by exact strings must
    allow for that. Code that makes a `HeroRenderer` itself takes it from the container: it has a constructor now.
  - **Spec 136 slice 9b, the hero's video (G-011).** Muva, Perego and Mizzey: no upgrade step, no saved content changes,
    and a hero with no video prints what it did and loads what it did. Code that makes a `HeroRenderer` itself takes it
    from the container: its constructor has one more argument.
  - **The header's files in parts (DECISIONS #792).** Muva and Perego (standalone themes) and Mizzey: nothing changes and
    there is no upgrade step. A child of the CoreX theme that ships its own `assets/css/corex-navigation.css` or
    `assets/js/corex-navigation.js` keeps exactly that file, and the parent's parts of that kind are not added to it. If
    that file imports the parent's, import the parts too. A child that adds CSS to the `corex-navigation` handle, or
    prints the header's wrapper from PHP, reads "Conditional loading" in the navigation docs first.
  - **Old activity and reading events are deleted (DECISIONS #793).** Every site: the first daily run after the update
    permanently deletes activity entries and blog reading events whose time is up, and each daily run after it does
    the same. Most are kept 180 days. Two kinds of activity go sooner: an email held back on a development or staging
    site with CoreX Mail off (30 days), and an email sent without its template (90 days). Deleted entries cannot be
    brought back, so take a copy of the database before the update if you need them. There is no upgrade step.
  - **Old email records are deleted (DECISIONS #794).** Every site with CoreX Mail: the first daily run after the
    update permanently deletes the lines of the mail log and Email Studio's delivery records older than 180 days, and
    each daily run after it does the same. A large backlog takes several days. An email of a submission older than that
    can no longer be sent again from the inbox. Deleted records cannot be brought back, so take a copy of the database
    before the update if you need them. The clean-up runs only while CoreX Mail is on. There is no upgrade step.
  - **Social share's hidden buttons.** Muva and Perego, where a page shows social share: a visitor without
    scripts, or on a browser that cannot share, no longer sees a button that does nothing. Nothing else changes
    and there is no upgrade step. Mizzey is not on this line.
  - **Spec 135 slice 1 (G-001).** Muva, Perego and Mizzey: no page, setting or stored data changes, and there
    is no upgrade step. `npm run verify:framework` answers as before in a repository whose `origin` is the
    client's own. A client clone whose `origin` still points at CoreX's repository now fails that check, with a
    message, until `origin` is re-pointed or `COREX_REPOSITORY_ROLE=client` is set.
  - **Spec 135 slice 2 (G-002).** Muva, Perego and Mizzey: nothing on a running site changes and there is no
    upgrade step. Each site's `AGENTS.md` and `CLAUDE.md` are the client's own and are not rewritten. A site
    that wants the new text generates one under its own name into a scratch folder whose last part is the site's
    folder name (`wp corex make:site Muva --dir=<scratch>/muva`) and copies the two files from it: the files
    carry that name and that folder in their paths. This slice rests on the loop itself (#458), so it reaches a
    client only in a release that carries that too.
  - **Spec 135 slice 3 (G-006).** Muva, Perego and Mizzey: nothing on a running site changes and there is no
    upgrade step. Muva's and Perego's themes stay standalone: `make:site` never converts a theme, and
    `--force` keeps an existing theme's `style.css` and `theme.json`. `npm run verify:client-theme` reports a
    standalone theme and checks nothing in it, so it passes for both. A site that wants to become a child
    follows the steps in `docs/en/04-team-workflow/client-site-workflow.md`. Mizzey has no client theme under
    `sites/`. From this release, a CoreX release that adds a palette slug or a font size says so here, because
    a child theme's list must gain it too.
  - **Spec 135 slice 4 (FR-016).** Muva, Perego and Mizzey: nothing changes. Muva and Perego run their own
    standalone themes, so the CoreX theme's `functions.php` never runs there, and Mizzey's theme names no
    `Template:` line either. A site that runs the CoreX theme itself keeps its favicon. On `main` only: not
    carried to `release/gap-line`, whose CoreX theme links no favicon, so it does not move into the wave's entry.
  - **Spec 135 slice 5 (G-007).** Muva, Perego and Mizzey: no page changes and there is no upgrade step. Their
    site plugins are their own and are not rewritten; Muva and Perego register their blocks with
    `register_block_type` themselves, so the change to how `corex-blocks` binds a block's translations does not
    reach them, and every CoreX block still binds `corex`. `npm run verify:dist` now prints a `WARN` line, and still
    passes, for a block of a site plugin that names a file its folder does not hold and has no build. Muva's
    blocks are written by hand and hold every file they name: no warning. **Perego** will see one per unbuilt
    block when its pipeline packages without building the site plugin (its `build/Blocks` is git-ignored and
    its `azure-pipelines.yml` builds only the workspaces): the fix is to run `npm ci` and `npm run build` in
    `sites/perego/perego-site` before `build:dist`. Nothing fails.
  - **Spec 135 slice 6 (G-048).** Muva, Perego and Mizzey: nothing changes and there is no upgrade step. The
    switch acts only under a child of the CoreX theme that sets it; Muva's and Perego's themes are standalone
    and Mizzey's names no `Template:`. A site on the CoreX theme itself is unchanged even if its theme's file
    held it.
  - **Spec 136 slice 1 (G-005).** No upgrade step, no stored data changed.
    - **Muva** runs no corex-ui block, and its forms print the same bytes as before: the form and flow blocks
      gain an `id` or a class only where an editor set one. Where it shows the account block, that block's root
      gains the class `wp-block-corex-account`. An anchor, an alignment or a class already saved on a block now
      reaches the page: a newsletter signup saved as wide or full is drawn that wide, and a social share saved
      as left, centre or right is placed there.
    - **Perego**: its corex-ui blocks gain the class `wp-block-corex-<name>` on their root (the other CoreX
      blocks outside the forms do too, the account block included, wherever a site uses them). An anchor, an
      alignment or a class already saved on a block now reaches the page, as for Muva. Its form markup is
      unchanged wherever no editor typed a class or an anchor on the form block; where one did, the form's root
      now carries it, which matters to code that matches that markup by exact strings.
    - **Mizzey** is not on this line.
  - **Spec 136 slice 3 (G-003).** Muva, Perego and Mizzey: nothing changes on any page, and there is no upgrade
    step. The hero, call to action and team editors change for the people who edit them (the hero and the call to
    action show their button as the link the page prints); the stat's editor already drew the page. No saved
    content changes, and the renderers are untouched: a hero, call to action, stat or team block saved earlier
    still loads in the editor unchanged, with no block validation message, because none of the four saves
    markup and their attributes are the same. A block generated by `make:block` before this change is not
    altered; a block generated from now on has the new shape. A site generated with `make:site --starter` before
    this change keeps its example block as it is.
  - **Spec 136 slice 2a (G-005).** Muva, Perego and Mizzey: with nothing set, every page prints exactly as
    before, and there is no upgrade step. Editors gain a margin on every CoreX block, padding on the section
    blocks, stat and alert, and colour on the section blocks and stat; what they set is printed
    on the block's root as WordPress's own classes and inline style. The controls appear where the site's
    theme turns them on: the CoreX theme does, through `appearanceTools`; a standalone client theme that does
    not turn them on shows none, and nothing changes. **Perego**: a margin set on a form or flow block adds a
    `style` attribute to the form's root, as an anchor set on it adds an `id` (slice 1), which matters to code
    that matches that markup by exact strings.
  - **Spec 136 slice 4 (G-003).** Muva, Perego and Mizzey: no page changes and there is no upgrade step. No
    renderer and no saved attribute changes, so every page prints exactly as before, Perego's form markup
    included. Editors see copyright, newsletter signup and social share drawn as on the page and type the
    newsletter's words on the canvas instead of in the side panel; posts, jobs, breadcrumbs and the form name
    their loading and empty states, and a form block with no form asks for one on the canvas. An editor who
    may not manage forms is told so there. A newsletter heading, button label or consent text saved earlier
    with markup in it is shown as its text in the editor and keeps printing as before until it is edited. A
    block saved
    earlier loads in the editor unchanged, with no block validation message: all seven save no markup. A form
    block saved earlier with no form named keeps showing the contact form, as its page does; only a form block
    inserted from now on starts with none.
  - **Spec 136 slice 5 (G-004).** No upgrade step, and no stored data changes until an editor opens a page.
    - **Muva** runs no corex-ui block: nothing changes.
    - **Perego** has corex-ui active, and an accordion saved on its pages keeps every question and answer and
      opens and closes as before. Its markup changes inside each `<summary>`: the question, which was the
      summary's bare text, is wrapped in `<span class="corex-accordion__question">`, and the kit's chevron
      follows it (`<svg class="corex-accordion__icon" aria-hidden="true">`); the summary is a flex row, so the
      browser's triangle is no longer drawn and the chevron sits at the end of the line. The root, the
      `<details class="corex-accordion__item">` and the answer's `<div class="corex-accordion__content">` are as
      they were. When an editor opens such a page, the accordion becomes accordion items; once the page is
      saved, each `<details>` also carries `wp-block-corex-accordion-item`, and each answer is a paragraph
      (`<p>`) inside its content `<div>` instead of bare text. A style or a script that matched the old
      summary's text or the bare answer by exact strings needs a look. A page that holds the FAQ pattern by
      reference (`<!-- wp:pattern {"slug":"corex/faq"} /-->`, as the Company kit places it) shows a visitor
      what it showed before (its heading, no question), and an editor sees three sample questions, labelled,
      until one is edited. Where the pattern was inserted by hand, the page holds the bare
      `<!-- wp:corex/accordion /-->` it inserted then: it prints nothing on the page, as before, and shows
      one empty item in the editor, waiting for a question.
    - **Mizzey** is not on this line.
  - **Spec 136 slice 10a (G-056).** No upgrade step, and no stored data changes.
    - **Muva** runs no corex-ui block: nothing changes.
    - **Perego** has corex-ui active: nothing changes. Both settings start off, where the page prints the same markup and
      loads no script. An accordion saved in the old shape offers them once it is opened in the editor, which turns it
      into accordion items.
    - **Mizzey** is not on this line.
  - **Spec 136 slice 10b (G-056).** No upgrade step, and no stored data changes.
    - **Muva** runs no corex-ui block: nothing changes.
    - **Perego** has corex-ui active: nothing changes. An item has no picture until an editor adds one, and without one the
      page prints the same markup. An accordion saved in the old shape offers it once it is opened in the editor. Its own
      theme can set the three tokens, or leave them out: each has a fallback.
    - **Mizzey** is not on this line.
  - **Spec 136 slice 6a (G-004).** No upgrade step, and no stored data changes until an editor presses Convert.
    - **Muva** and **Perego** have tabs saved in the old shape where they use the block (Perego has corex-ui
      active): those print exactly the markup they printed before, radio inputs and no script, and load no new
      file, until an editor opens the page and presses "Convert" on the tabs. Opening and saving the page for
      another reason leaves them as they were. After Convert, the page prints the new markup (each tab's label
      and panel, made tabs by a script) and loads the tabs' view script; a style or a script that matched the
      radio inputs by exact strings needs a look then. Editors gain a notice above old tabs, and the "Corex Tab"
      block inside new ones.
    - **Mizzey** is not on this line.
  - **Spec 136 slice 6b (G-004).** No upgrade step, and no stored data changes.
    - **Muva** and **Perego**: nothing changes. The new look and "Advance by itself" reach only tabs that hold
      blocks, which no release has had; tabs saved in the old shape print and look exactly as before until an editor
      presses "Convert".
    - **Mizzey** is not on this line.
  - **Spec 136 slice 11a (G-059).** No upgrade step, and no stored data changes.
    - **Muva** and **Perego**: nothing changes. The first tab opens until an editor sets another, and without the setting
      the page prints the same markup. Tabs saved in the old shape offer it only after "Convert".
    - **Mizzey** is not on this line.
  - **Tabs keep their room before their script (follow-up to spec 136 slice 6a, G-077).** No upgrade step, and no stored data
    changes: tabs print the same markup.
    - **Muva** runs no corex-ui block: nothing changes.
    - **Perego** has `corex-ui` off on its live site, so nothing changes.
    - **Mizzey** is not on this line.
    - **Any other site** whose theme gives the tabs in the row another height with CSS of its own still sees the page move by
      the difference when the script arrives. A strict content policy has to allow the one inline script, as for any other
      WordPress prints.
  - **Spec 136 slice 11b (G-059).** No upgrade step, and no stored data changes.
    - **Muva** and **Perego**: nothing changes. "On a phone" starts at the accordion, where the page prints the same
      markup, and tabs saved in the old shape offer it only after "Convert". A site that wants tabs on a phone sets it on
      the block; its own theme can set the two tokens, or leave them out: each has a fallback.
    - **Mizzey** is not on this line.
  - **Spec 136 slice 7 (G-004).** No upgrade step, and no stored data changes until an editor opens a page.
    - **Muva** runs no corex-ui block: nothing changes.
    - **Perego** has corex-ui active, and a carousel saved on its pages keeps every slide and prints the markup it
      printed before. Its arrows, dots and Autoplay no longer scroll the page, a long word in a slide wraps, and
      its row has a few pixels of padding above and below with an equal negative margin; a site style that sets
      either on `.corex-carousel__viewport` needs a look. When an editor opens such a page, the carousel becomes
      slide blocks; once the page is saved, each `<li class="corex-carousel__slide">` also carries
      `wp-block-corex-slide`, and its text is a paragraph (`<p>`) instead of bare text, flush with the slide. A
      style or a script that matched the bare text by exact strings needs a look then.
    - **Mizzey** is not on this line.
  - **Spec 136 slice 8a (G-004).** No upgrade step, and no stored data changes until an editor opens a page.
    - **Muva** runs no corex-ui block: nothing changes.
    - **Perego** has corex-ui active, and a modal saved on its pages keeps its title, its button's label and its
      text, and looks different. In the CoreX theme's sizes: the title goes from 48 to 28px, and from 34 to 22px on a
      phone; the panel is always 512px wide where the window has room, also around a title alone, and 327px at 375
      where it could be 345; the close button is 44px with a drawn cross. Perego's theme is its own and has none of
      CoreX's tokens, so there the panel takes the browser's own ground and text colours (it had no ground at all),
      a 24px title and square corners, with no border, no shadow and no scrim, until the theme or a site style gives
      it the look. The × is now an SVG with the class `corex-modal__cross`; a site style on `.corex-modal` needs a look.
      When an editor opens such a page the text becomes a paragraph, saved with the page.
    - **Mizzey** is not on this line.
  - **Spec 136 slice 8b (G-004).** No upgrade step, and no stored data changes until an editor opens a page. Clear the
    page cache on a site that has drawers: a cached page holds the old close button.
    - **Muva** runs no corex-ui block: nothing changes.
    - **Perego** has corex-ui active, and a drawer saved on its pages keeps its title, its button's label, its side and its
      text, and looks different. In the CoreX theme's sizes: the title goes from 48 to 28px, and from 34 to 22px on a
      phone; the panel stays 384px wide, and is 327px at 375 where it was 337; it gains a 1px edge on its inner side; the
      close button is 44px with a drawn cross; the text starts 24px under the header where it was 8px; the line under the
      header is paler; in dark the panel's ground is lighter; the entrance takes 320ms. Perego's theme is its own and has none of CoreX's
      tokens, so there the panel takes the browser's own ground and text colours (it had no ground at all), a 24px title
      and square corners, with no edge, no shadow and no scrim, until the theme or a site style gives it the look. The ×
      is now an SVG with the class `corex-drawer__cross`; a site style on `.corex-drawer` needs a look. When an editor
      opens such a page the text becomes a paragraph, saved with the page.
    - **Mizzey** is not on this line.
  - **Spec 137 slice 1 (G-013).** No upgrade step, no stored data changed.
    - **Muva** runs its own theme, which ships no `corex-navigation-collapse.css`, so the breakpoint writer does
      nothing there: its pages print the same markup, scripts and styles as before.
    - **Perego** runs its own theme too: the same holds, and its own header is untouched.
    - **Mizzey** is not on this line.
    - **A site on the CoreX theme**, or on a child of it: its header now folds at 782px instead of at 600px for
      the menu and 768px for the mega and search panels, so between 600px and 781px a visitor gets the menu
      button where the menu used to be inline. A child that sets `settings.custom.nav.breakpoint` folds at its
      own width. In the Site Editor the header is drawn folded whenever the canvas is narrower than the token,
      since the canvas measures its own width, not the window's: an editor on a laptop with the sidebars open may
      see the menu button where visitors see the menu. No client runs the CoreX theme.
  - **Spec 137 slice 2 (G-013, G-054).** No page changes, no stored data changes, and there is no upgrade step.
    - **Muva**: its editor gains one block, "Language switcher", in the CoreX category. It prints nothing unless
      it is placed, and then only on a site with two languages: Muva's source is WordPress's, with one.
    - **Perego**: the same. Its own language toggle is untouched: nothing of CoreX replaces it or reads it.
    - **Mizzey**: not on this line.
  - **Spec 137 slice 3 (G-013).** No upgrade step, no stored data changed. Slices 1 (#520, `fbe03540`) and 2
    (#522, `78b00c0e`) and slice 3 (#535) are merged. Slice 3 rests on slice 1,
    on spec 136's renderer base (#496, #506, #511) and on spec 121 (#470: the Arabic catalogue, its glossary and
    review, and the e2e Arabic fixture), all after v0.48.1; carried to `release/gap-line` only with slice 4.
    - **Muva** runs no CoreX UI block, and the spec's client notes record the add-on only on Perego: its pages
      print the same markup, scripts and styles as before. Where the add-on is on, its editor gains the item and
      the area as Perego's does, and both do nothing until used.
    - **Perego** has the CoreX UI add-on on: its editor gains "Mega menu item" in the Navigation block's inserter
      and its Site Editor the area "Mega menu panels". Both do nothing until used, and its pages print the same
      markup, scripts and styles as before. Its own header and language toggle are untouched.
    - **Mizzey** is not on this line.
    - **A site on the CoreX theme**: the four mega menu patterns change. They are now panels, offered when a
      panel is made, no longer `<details>` blocks to place in a header; a header that already holds one keeps it
      and it keeps working. Their titles and descriptions change with them. Its header's menu is drawn as the kit's
      bar: its links gain padding, a hover ground and the ink-soft colour, and sit 4px apart instead of the block
      gap, which `corex-navigation.css` sets (that file holds what every header needs and is 3,976 bytes since the header's
      files were put in parts, DECISIONS #792). Muva and Perego run
      their own themes, which load no `corex-navigation.css`.
  - **Spec 137 slice 5a (G-013).** No stored data changes, and there is no upgrade step.
    - **Muva** and **Perego** run their own themes, so nothing changes.
    - **Mizzey** is not on this line.
    - **A site on the CoreX theme** that uses the corporate header: its top bar becomes the utility row, with the
      phone first, then the email (the bar had the email first), and the language switcher where the site has more
      than one language. A phone with no digit or an address that is not valid is no longer printed as plain text.
      The same links are now in the opened phone menu. A header saved into the site's database before this keeps its old top bar, which is still styled.
  - **Spec 137 slice 5c (G-013).** No stored data changes, and there is no upgrade step.
    - **Muva** and **Perego** run their own themes, so nothing changes.
    - **Mizzey** is not on this line.
    - **A site on the CoreX theme** that inserts the SaaS or sticky header from now on gets the Search block and,
      for the SaaS one, no Product panel beside the menu. A header inserted before keeps its saved markup, and its
      search and panel keep working.
  - **Spec 137 slice 5b (G-013).** No stored data changes, and there is no upgrade step.
    - **Muva** and **Perego** run their own themes, so nothing changes.
    - **Mizzey** is not on this line.
    - **A site on the CoreX theme** with more than one language (a multilingual plugin that binds a language
      source): its header shows the language menu beside the call to action. A one-language site sees no change.
      A site that edited its `header` part in the Site Editor, or inserted one of these header patterns before,
      keeps that saved markup and gets no switcher until the block is added there.
  - **Spec 137 slice 6 (G-013).** No page changes, no stored data changes, and there is no upgrade step.
    - **Muva** and **Perego** run their own themes, which ship no `corex-navigation.js`, so nothing changes.
    - **Mizzey** is not on this line.
    - **A site on the CoreX theme**: its transparent and sticky headers turn at 8px as before. A child theme that
      sets `custom.header.scrollDistance` moves that point; one that does not is read as 8px.
- **Gap programme, v0.50.0.**
  - **A child of the CoreX theme: what its own `theme.json` needs since v0.48.1.** Where it declares its own lists, add the
    font sizes `3xl` and `display` and the spacing step `25`; `npm run verify:client-theme` names each one missing. The
    palette has no new name. These new `settings.custom` values come from the parent unless the child sets them:
    `color.onAccent`, `accentHover`, `accentSubtle`, the four soft status colours, every `color.band*`, and `scrim.light`,
    `scrim.medium` and `scrim.strong`. Check the hero's scrim with your own colours: a bright `bandLink` such as `#00C1FF`
    has 3.98 to 1 on the Light scrim over a white picture, and passes on Medium and Strong. A heading font is preloaded
    only when the family with the slug `heading` declares a WOFF2 file of the theme.
  - **The hero's video in Safari and Firefox.** They do not report the connection's speed, so a visitor on a slow one is sent
    the video too, unless they asked for less motion. Keep the file small.
  - **Spec 149 slice 1, chosen records (G-008).** No saved content changes and there is no upgrade step.
    - **Muva** runs neither `corex/posts` nor `corex/projects`, and the portfolio kit is off. With `corex-blocks`
      active, its editors see "Chosen records" in the inserter. No page changes.
    - **Perego** has `corex-ui` and `corex-blocks` off on its live site, so nothing changes.
    - **Mizzey** is not on this line.
    - **Any other site** with `corex/posts` or `corex/projects` on a page: the page looks as it did. Editors no longer
      find the two in the inserter; they use a Query Loop, or "Replace with a Query Loop" on the block. This rests on
      spec 136 slices 1, 2a, 3 and 4.
  - **Spec 149 slice 5, figures that count up (G-012).** No saved content changes and there is no upgrade step: every stat
    prints what it did, and the setting is off until an editor turns it on.
    - **Muva** runs no corex-ui block: nothing changes.
    - **Perego** has `corex-ui` off on its live site, so nothing changes.
    - **Mizzey** is not on this line.
    - **Any other site** can turn it on for a stat, or use the handle in a block of its own. On a theme without CoreX's
      tokens a count takes CoreX's own values. Code that makes a `StatRenderer` itself takes it from the container: it has
      a constructor now.
  - **Figures that count up as the page opens (follow-up to spec 149 slice 5, G-012).** No saved content changes and there is
    no upgrade step: the setting is off until an editor turns it on, and a figure without it prints and does what it did.
    - **Muva** runs no corex-ui block: nothing changes.
    - **Perego** has `corex-ui` off on its live site, so nothing changes.
    - **Mizzey** is not on this line.
    - **Any other site** can turn it on for a stat, or write `data-corex-count-up="always"` in a block of its own.
  - **A figure drawn by a gradient counts up in its colour (G-080).** No saved content changes and there is no upgrade step.
    - **Muva** runs no corex-ui block: nothing changes.
    - **Perego** has `corex-ui` off on its live site, so nothing changes.
    - **Mizzey** is not on this line.
    - **Any other site** that uses `data-corex-count-up` on a value drawn by a gradient: it now counts, so check its `color`. A figure
      of its own that should count in digits of one width sets `font-variant-numeric: tabular-nums` on the value.
  - **Spec 149 slice 2, a carousel of records or of images (G-010).** No saved content changes and there is no upgrade step.
    - **Muva** runs no corex-ui block: nothing changes.
    - **Perego** has `corex-ui` off on its live site, so nothing changes.
    - **Mizzey** is not on this line.
    - **Any other site** with a carousel: its slides print what they did, but a picture past the next slide loads as it comes near.
      A new carousel starts with a question, not with two empty slides. This rests on spec 136 slice 7.
  - **Spec 149 slice 3, a carousel's sizes, controls, timing and fade (G-010).** No saved content changes and there is no upgrade step. A
    saved carousel prints the same bytes and keeps its number of slides on every screen, until an editor changes one of the new settings.
    - **Muva** runs no corex-ui block: nothing changes.
    - **Perego** has `corex-ui` off on its live site, so nothing changes.
    - **Mizzey** is not on this line.
    - **Any other site** with a saved carousel sees two repairs for accessibility. Its arrows are 44px where they were 32px, and what is pressed of a dot
      is 24px wide and 44px tall where it was 8px, so the line under the slides is 12px taller. Its dots stand 24px apart rather than 12,
      and at 375px ten or more wrap to two lines. A dot looks as it did, but its mark is
      now the dot's `::before`: a site's own CSS for `.corex-carousel__dot` that sets a size, a colour or an edge goes there.
    - **One that advances by itself** also gets a Pause button, centred on a line of its own under the arrows and dots, 56px more. Pause stays until Play,
      where before it started again as the pointer left. An open dialog holds it too, and so does a video or a sound that plays in a slide.
      After a tap or a click on a slide it goes on, where before the focus it left there held it. For a visitor who asked for less motion there is no button and no
      movement, as before. With scripts off no carousel shows arrows or dots, which did nothing there.
    - This rests on spec 136 slices 6b and 7 and on spec 149 slices 2 and 5.
  - **Spec 149 slice 6, blocks that reveal (G-012).** No saved content changes and there is no upgrade step: a block prints what it
    did until an editor sets "Reveal" on it.
    - **Muva** has `corex-ui` active, so editors find a closed "Reveal" panel on Group, Cover and the other blocks. No page changes
      until one is set.
    - **Perego** has `corex-ui` off on its live site, so nothing changes.
    - **Mizzey** is not on this line.
    - **Any other site** can set it on a block, change the list of blocks with `corex_reveal_blocks`, and set the seven tokens in
      its own `theme.json`. On a theme without CoreX's tokens the movement takes CoreX's own values.

Submissions: anonymizing takes the whole person out (spec 105 slice 5; DECISIONS #771).

### Fixed

- **"Anonymize personal data" also removes the files people uploaded**, the records and captured copies of the emails
  sent about the submission, and the second copy the flow kept of hidden fields, campaign data and consent. What stays
  is a named list: the form, dates, status, owner and a history without free text. Any other data CoreX stores on the
  submission goes. A run now acts only on the responses the person running it may see, as "Move to trash" does, and
  the activity log has one entry for it.
- **Submissions anonymized by an earlier release are finished.** They kept a second copy of hidden fields, campaign
  data, consent and recipients. They count as due again, and the next "Anonymize personal data" run removes it.
- **What Email Studio keeps of an email sent about a submission is forgotten whole** when the submission is anonymized or deleted for good: the
  record of every recipient, not only the first, and the captured copy of an email from a form defined in code. That
  form's submissions now show in their history how each email went. The mail log's own line for such an email stays until its 180 days are up (DECISIONS #794).
- **A file counts as removed when it is gone from the disk.** If the server refuses, the submission is left as it was
  and stays due, and the panel says how many were left. Deleting a submission for good from the trash checks the
  same way; before, it could report a file as removed that was still on the server. The trash's own clock no longer
  stops at such submissions, and the activity log says how many it left.

### Client impact

- **Muva and Perego**: nothing happens on update. From this release, applying retention with "Anonymize personal data"
  deletes the uploaded files of those submissions, and that cannot be undone. Muva's brief form takes files; keep any
  you still need before a run. The number of due submissions can rise after the update: those are the ones an earlier
  run left data on. Files left on the server by earlier runs are not found by this release. An export made earlier
  keeps its copy of the answers until it expires.
- **Mizzey** is not on this release.

The CoreX theme in CoreX colours (spec 134, revamp release R2.2; DECISIONS #633 to #647, #649). Built on the visitor kit
the owner approved on 15 November 2026 and the logo set he approved on 16 November 2026. Every template before and
after, in light and dark: `specs/134-theme-graphite-brass/evidence/`.

**Read Client impact before updating.** The CoreX theme's look changes on any site that runs it, Muva's sign-in
shows the whole CoreX mark, and corex-ui's block styles start drawing for visitors on both clients.

### Added

- **Section bands** (US-BRD-01, FR-013 to FR-015; DECISIONS #640, #642). corex-ui registers three Group styles, the
  quiet, dark and brass bands, with a sheet of their own that loads only where a band is drawn. The dark band is
  dark in both styles and hands everything inside it the band's colours, so a button, link, card or field draws
  right with no rule of its own; the brass band draws graphite text and a graphite button. They exist only where
  the theme can draw them (the CoreX theme, whatever palette a `brand.json` gives it); under a client palette the
  class is inert. The hero pattern is the dark band, the call-to-action pattern the brass band.
- **The logo set** (US-BRD-05, FR-018 to FR-024; DECISIONS #647). Fixed-colour lockups for light and dark grounds,
  stacked lockups, the symbol in both, a graphite knockout on brass, and a favicon as SVG and PNG at 16, 32, 180
  and 512px, all written by `scripts/generate-logo-assets.py` and listed in `logo-manifest.json` with their use,
  colours and hash. The CoreX theme links its own favicon copies when a site has no site icon and it is the active theme
  itself, never under a client's child theme (spec 135 slice 4, FR-016); the Coming soon
  page links none.
- **The theme preview is a capture** (US-BRD-07, FR-025 to FR-027; DECISIONS #638). `npm run theme:preview --
  --url=<address> --wp-path=<folder>` takes the front page of a scratch site with the Company kit at 1200 by 900
  and writes a fingerprint of the palette beside it; a test fails, naming the command, when the colours change
  without a new capture. The new `theme/screenshot.png` shows the theme as it is.
- **A token for a control's height**, `settings.custom.control.height` (3rem; DECISIONS #644).

### Changed

- **The CoreX theme is graphite and brass** (US-BRD-01, FR-001 to FR-010; DECISIONS #633, #641): a white page,
  graphite text and headings, brass `#ad8643` (light) and `#c9a25e` (dark), every value bound to the brand
  contract; no text on brass is white. The main button is brass with a graphite label, 48px tall, one height for
  every style (FR-011); links are the darker brass, underlined; a 2px brass focus ring for links, buttons and
  fields; selected text in the selection colours (FR-012).
- **The login's lockup follows its card**: the dark lockup on a Dark card, the light one on a Light card, the
  dark one under System, where the card is dark first (FR-020). "Core" is drawn in the neutral colour, only the
  "x" and the centre in brass (FR-018). A logo set in CoreX Settings still replaces it.
- Secondary, Ghost and Card take the kit's tokens. Five front-end pages that draw a band carry the band sheet in
  their byte budget (DECISIONS #645).

### Fixed

- **corex-ui's block styles reach visitors** (DECISIONS #643). On a block theme WordPress enqueued their sheet
  after the page was drawn, so Card, Section and the rest never drew on the front end.
- **The login's glow stops under reduced motion and is centred right to left.**
- **A Branding logo address with a query string** is no longer mangled on the login.
- **The hero and call-to-action buttons keep a focus ring under a client theme** (#484): the ring's tokens have
  keyword fallbacks, so a theme without them no longer loses even the browser's ring.
- **The newsletter's submit reads on the brass band** (#485): it is the band's plain button, graphite on brass.

### Removed

- `corex-mark.svg` (the symbol files replace it), and the Editorial style variation.

### Client impact

- **Muva**: its sign-in shows the whole CoreX mark, "Core" neutral and the "x" brass (its corner modules read
  1.20:1 on the dark card before). Its own theme is not touched. An exported PDF's CoreX logo draws "Core" in
  graphite where it was brass.
- **Perego**: shows its own logo on sign-in, unchanged. Its theme lacks most of the CoreX palette roles, so no band
  is offered there: a hero or call to action inserted after the update draws with Perego's defaults (a new call to
  action no longer puts Perego's accent behind its page text, which read about 2.9:1). Content already saved does
  not change.
- **Both**: corex-ui's block style sheet now loads for visitors, so content saved with Card, Section, Empty state,
  Striped, Secondary or Ghost starts drawing those styles; under their palettes the colour declarations mostly
  draw nothing, while padding, corners and edges do. The form's required mark turns from `accent` to
  `accent-dark`. The inactive CoreX theme's card image changes in Appearance, Themes. `corex-mark.svg` leaves the
  plugin folder (nothing used it). A keyboard user on their sites now sees a focus ring on the hero and call-to-action
  buttons, in the system's highlight colour (#484).
- **A site on the CoreX theme**: its colours, its button and its dark sections change; with no site icon of its
  own, its tab shows the CoreX favicon. Its CoreX emails, where Mail settings set no accent, draw their edge in
  the theme's `primary`: navy before, graphite now. A `primary` that would vanish on the white card (the Dark
  style's near-white) gives way to the email's standard edge. Set an accent in CoreX Settings, Mail, to choose the
  edge (brass is `#ad8643`); DECISIONS #649. A site that chose Dark keeps its saved values until it chooses Dark again.
  Editorial is no longer offered.
- **Mizzey**: not on this release. No upgrade step, no stored data changed, no client file edited.

Tokens and type (spec 121, revamp release R2.1, the first of stage 2; DECISIONS #460 to #468).

**Read Client impact before updating.** The CoreX admin and its login change look on every client site, and
CoreX now speaks Arabic wherever a site or a user runs WordPress in Arabic.

### Added

- **CoreX in Arabic** (US-NFR-02; DECISIONS #466, #467). corex-core ships an Arabic catalogue,
  `languages/corex-ar.po` and `.mo`, for every CoreX string: the admin screens, the account block, the forms and
  their messages, the emails, the theme's patterns. Admin scripts get their Arabic from it when the bundles are
  built. `languages/glossary-ar.md` holds its terms and style. The catalogue was drafted by machine; its review by
  a native Arabic speaker is owed before this release ships (`specs/121-tokens-and-type/arabic-review.md`).
  A language pack a site installs is accepted as WordPress's `.l10n.php` file as well as a `.mo`. Admin scripts
  take their Arabic from CoreX only when WordPress asks in its own plug-in pack folder, so a pack the site
  installed wins. The IBM Plex Sans Arabic, Space Grotesk and JetBrains Mono licences (OFL) are in
  `plugins/corex-core/assets/fonts/licenses/`, beside the fonts.
- **An Arabic proof in the quality checks.** Every admin screen and tab, every theme template and the Contact form
  with its errors run in real Arabic, right to left, at 375 and 1280px, light and dark. A CoreX string with no
  Arabic fails the run with its text and screen; a missing catalogue fails it as itself. Screenshots are kept for
  the reader. CI also checks the catalogue against the generated template on every pull request
  (`node scripts/i18n-arabic.mjs check`).
- **One brand contract** (US-BRD-02, #460). `design/tokens/brand-contract.json` lists every brand colour, shadow,
  radius and motion value, taken from the shipped admin set; a unit test fails, naming the token, when the admin
  tokens, the email palette or the theme's radius and motion hold another value. The theme's colours join it when
  the theme moves to graphite and brass (R2.2).
- **The Foundations docs page is written from the shipped tokens** (US-DOC-07, #468):
  `node scripts/foundations-tokens.mjs --write`. The docs build and the test suite fail, naming the token, when
  the page and the files disagree.
- **The catalogue check is strict on a release branch.** On a pull request from a `release/*` branch, CI fails on
  any CoreX string with no Arabic (`--strict`). On other branches it lists them and passes.

### Changed

- **The CoreX theme draws its own scales** (US-BRD-03, #462). WordPress's own spacing sizes, font sizes and
  shadows are off for the CoreX theme. Every page of the theme moves (before and after screenshots of every
  template are in `specs/121-tokens-and-type/evidence/`):
  - spacing renders 4, 8, 12, 16, 24, 32, 48, 64 and 96px (slug 40 was 16px on the page, it is now 24px; a new
    slug `25` is 12px); the page's side gutter is 24px;
  - headings follow the design's type scale: h1 64px, h2 48px, h3 36px at desktop width, scaling down on a phone,
    weight 600, with negative tracking (h1 was the browser's 32px);
  - font sizes are named by their role (Caption, Small, Body, Lead, Title, Heading 3, Heading 2, Heading 1, and the
    new Display); slugs are unchanged;
  - radius is 3, 6, 10, 16px and full; buttons use the 6px CoreX radius (8px before);
  - motion is 80, 140, 200 and 320ms; buttons change colour over 140ms.
- **Arabic pages use IBM Plex Sans Arabic** (US-BRD-04, #463): body text at line height 1.8 and headings at 1.3 on a
  page in a language written in Arabic script. The Arabic font files load only on a page that draws Arabic text.
- **Headings and interface labels in Space Grotesk, long text in the system font** (US-BRD-09, #464): buttons,
  tabs, navigation and form labels on the CoreX theme, in the CoreX admin and on the login. Emails keep the system
  font.
- **The CoreX theme preloads its heading face** on left-to-right pages (#631), so a page is drawn in Space Grotesk
  from the first frame and nothing moves when the face arrives. Arabic pages do not preload it.
- **Avatars load lazily on the CoreX theme** (#632): a comment avatar is never the page's main image.
- **The admin's Light and System modes are one** (#461). Choosing Light now gives the light shadows, overlay, login
  card and backdrop (it kept the dark ones); System on a light computer draws graphite shadows, not navy. The admin's
  motion follows the design: entrances take 320ms (900ms before), spinners keep their speed. In Arabic (right to
  left) the admin's base line height is 1.8.
- Content a site already wrote with WordPress's own Large or Extra Large font sizes, or its shadow presets, loses
  that size or shadow on the CoreX theme, because those presets are off (`ThemeDefaultPresets`). No CoreX pattern
  or template uses them.
- `brand.json` still overrides the **theme only**; it does not reach the admin, the login or the emails.

### Fixed

- Every CoreX string on an Arabic site stayed English when the CoreX theme was active: WordPress kept an empty
  catalogue for the `corex` domain, which the theme shares. corex-core now loads its catalogue itself (#466).
- Strings the translation template could not see: the Insights screen and the setup wizard used a helper WordPress's
  extractor does not read, and did not load their script translations; data table names are translated at run time
  (#466).
- The call to action block's heading size never applied: it named a custom property WordPress does not print.

### Removed

- The retired navy and cyan logo, `plugins/corex-config/assets/corex-logo.svg` (US-BRD-08, #465). Spec 111's
  detection rule sends the Core X symbol instead.

### Client impact

- **Muva** (CoreX admin and login, English). After the update its administrators see buttons, tabs and form
  labels in Space Grotesk, and an administrator on Light or System in light mode sees graphite shadows and the
  light overlay. The login's labels and button change face; its logo does not change here (R2.2). Muva's own
  theme is standalone and is not touched by the theme scale change. CoreX turns Arabic only for a user who picks
  Arabic as their admin language.
- **Perego** (bilingual, Arabic pages). The same admin and login changes, and in Arabic the admin uses IBM Plex
  Sans Arabic at line height 1.8. On Perego's Arabic pages, CoreX strings that Perego does not translate itself
  (form messages beyond its own list, the account block) turn from English to Arabic; its `gettext_corex` wording
  still wins where it has some. Check the Arabic contact form after the update. Perego's own theme, fonts and
  spacing are untouched.
- **Mizzey**: not on this release.
- **Build before you package.** `npm run build:dist` and `npm run release:push` now exit 1 when the package has no
  Arabic script translations, which `npm run build` writes. On a checkout where `npm run build` was not run,
  run it first. A client's pipeline that packages without building must add that step.
- The CoreX theme's look changes on any site that runs it (the inactive CoreX theme card in Appearance does not
  change here). A client theme generated by `make:site` is standalone and is not changed.

Modes that do what they say (spec 124, revamp release R3.8, slices 1 to 11; DECISIONS #520 to #526, #625 to #630, #650, #772 to #774, #776, #777).

### Added

- **Flow block notices** (spec 124 slice 7, FR-021; DECISIONS #650; design approved 2026-11-15). On a Development or
  Staging site (or one locked there) every flow block, and a code-defined form in the Form block, shows a test-site
  notice above the form saying what the mail gate does with its emails: kept, delivered, or not delivered. In Forms
  paused a visitor gets spec 122's panel instead of the form: "Paused", the owner's message or the default, and a
  back-by line when a time is set (the message and time are stored from slice 9; until then the default and no
  line). A form loaded before the pause and sent after it draws the same panel above the form, keeps the answers,
  says it once and gives focus back to the button. A closed or scheduled flow keeps its own notice.
- **Forms paused, a sixth operations mode** (spec 124, FR-003, FR-004). The site stays open and every public
  submission (code-defined forms, flows, the newsletter, bookings, job applications, account registration and the
  Assistant's callback form) is refused with HTTP 503, `Retry-After: 3600`, the code `forms_paused` and "Forms are
  paused for a short while. Please try again later."; a signed-in administrator still submits. Maintenance and
  Forms paused now refuse through one gate (`Corex\Config\Operations\PublicSubmissionGuard`, which replaces
  `MaintenanceSubmissionGuard`), so they close exactly the same routes. Set it with
  `wp corex mode set forms-paused --acknowledge`; it needs "Manage operations" and "Run dangerous actions" from the
  screen, writes the same history row, survives an `APP_ENV` lock and answers "production" for mail. It is not
  offered in the mode chooser until the mode cards are drawn (slice 8). The Assistant's chat
  (`POST corex/v1/assistant`) is no longer a public submission: it keeps its token and limits and answers in
  Forms paused and Maintenance; only its hand-off is refused (DECISIONS #522).
- **Development and staging sites keep search engines out** (spec 124, FR-002, DECISIONS #625). A site whose
  environment is development or staging, declared, locked or inherited (the mode chosen, `APP_ENV` in `.env`, the
  network's lock, the `corex_app_env` option, or WordPress's environment type), carries a robots `noindex` in the page
  and an `X-Robots-Tag: noindex` header on every front-end response: pages, feeds, sitemaps, 404s and attachment
  pages (`Corex\Config\Operations\ModeRobots`, on `wp_robots` and `wp_headers`). A site locked to development or
  staging does so in every mode, Coming soon, Forms paused and Maintenance included, and the Coming soon page of a
  theme with no block templates says it too. Without a lock, Coming soon, Forms paused and Maintenance are
  production, so an environment inherited from WordPress keeps `noindex` only while no mode is stored. A production site adds neither. Files the web server serves straight from `wp-content/uploads` never reach
  WordPress and get neither. Settings > Reading (`blog_public`) is never written, so going live removes the
  `noindex` with no other step.
- **A mode change clears page caches** (spec 124, FR-004b, DECISIONS #524). Every change of mode, from the screen,
  the command line or a launch, asks each active page-cache plugin to clear its pages through its own purge:
  WP Rocket (`rocket_clean_domain()`), W3 Total Cache (`w3tc_flush_posts()`), LiteSpeed Cache
  (`do_action('litespeed_purge', '*')`), WP Super Cache (`wp_cache_clear_cache()`, this site only on a network),
  WP Fastest Cache (`wpfc_clear_all_cache()`) and SiteGround Optimizer (`sg_cachepress_purge_cache()` with this
  site's address); none of them flushes an object cache (`Corex\Config\Operations\PageCachePurge`). CoreX keeps no
  page cache of its own. Cloudflare's plugin offers no purge CoreX can call and is not cleared. The activity log's
  mode-changed event says which plugins were asked to clear their page cache and which could not be cleared (a
  purge that throws or answers that it failed); a purge that fails never fails or undoes the change.
- **A lockout names its account** (spec 124 slice 3, FR-016, the record half). When the locked-out username belongs to
  an account (its login, or its email typed as the username), the lockout row keeps the account's id and the
  notification names it: "Repeated login failures locked out “<display name> (<login>)”", or the login alone when
  the display name is the login (a display name is the account holder's to choose, so alone it could point a notice
  at a colleague). Otherwise the notification says
  "Repeated login failures locked out an unknown username" with a short fingerprint. The account is looked up once,
  on the attempt that starts the lockout, and what a visitor sees does not change with whether it exists.
- **Data steps in schema migrations.** A `Corex\Database\Schema\SchemaComponent` takes an optional list of
  `Corex\Database\Schema\DataMigrationStep`s, run on every migration path (the admin's self-heal, `wp corex migrate`,
  a release installed from the admin, a new site) in each site's scope, after the component's tables exist and before
  its version is stored. A step that fails leaves the version unwritten and is run again. The product foundation's
  schema is version 5, with one step.
- **A component that fails to migrate is logged and held back.** The admin's self-heal writes the failure to the
  debug log once (through `BootLogger`) and leaves that component alone on that site for 15 minutes, so a failing data
  step no longer reruns, `dbDelta` and all, on every admin page, admin-ajax call and cron run. `wp corex migrate` and a
  release installed from the admin still try at once. `SiteMigrationResult` gains `componentsFailed`, and
  `SiteMigrationRunner::runForSite()` and `isDueForSite()` take an optional list of components to leave out.
- **Three login switches** (spec 124 slice 4, FR-013). Login protection is now three switches that each act on their
  own: hide `wp-login.php`, hide the admin from visitors who are not signed in, and limit failed sign-ins
  (`Corex\Config\Security\LoginProtection\LoginSwitches`, stored as `hide_wp_login`, `hide_admin` and
  `limit_attempts` in `corex_login_protection_settings`). The site's own login address works whenever any switch is
  on. Hiding `wp-login.php` needs a usable address: a save that hides it with the address cleared or unusable is
  refused (`LoginSettingsRefused`, with the field and the reason code) and nothing is written. `admin-ajax.php` and
  `admin-post.php` stay reachable in every combination. The Login Protection tab's data
  (`loginPolicy`) carries each switch, and the screens draw them since slice 10.
  Hiding `wp-login.php` alone does not keep the own address private: a signed-out visit to `/wp-admin/` is
  redirected to it, as scenario 1 asks, so 2 of the 8 combinations (`wp-login.php` hidden and the admin not, with or
  without limits) give no obscurity for the address. Only hiding the admin as well keeps it private. With
  `wp-login.php` hidden, `/login`, `/admin` and `/dashboard` are not found either (WordPress's shortcut redirects are
  taken off whole).
- **The operations mode is chosen from cards that say what would change** (spec 124 slice 8, FR-001, FR-011; design
  approved 2026-12-22). Forms paused can now be chosen on the screen. Each mode is a card with its tone in words and
  one sentence; a card that cannot be chosen says why. A table compares email, form submissions, search engines and
  analytics now and after, from the mail gate's and the environment's own answers. Apply waits for the confirmation
  the chosen mode needs and says what is missing. The form still works with scripts off. The mode in force never
  asks for a confirmation: applying a mode the site had only inherited from WordPress's environment type keeps it, and
  the history says it was chosen here. A refused change takes the person to its reason.
- **Going live over a blocking check needs its own phrase, and is recorded** (spec 124 slice 8, FR-005, FR-006).
  `PRODUCTION` is enough only when nothing blocks; otherwise the owner types `GO LIVE ANYWAY`. The checks are read
  again at submit, and a check that began to block since the page was opened refuses the launch and is named. The
  mode history says "Went live with 2 blockers overridden" with their names, and the activity log gets a security
  event. The Setup Wizard's launch step and `wp corex mode set production` follow the same rules.
- **What visitors read in Maintenance and in Forms paused is yours to write** (spec 124 slice 9, FR-007, FR-008; design
  approved 2026-12-22). A "Messages for visitors" card under the mode cards takes, for each of the two modes, one
  message per language of the site (up to 300 characters) and an optional time the site will be back. The maintenance
  page shows the site's name, every language and the brand's email address; a paused form shows the message in the
  language of its page, and a refused submission in the language of the request. An empty message shows CoreX's own
  words. `Retry-After` follows the time in both modes, and a time that has passed is cleared when its mode is turned on.
  The form works with scripts off, and a refused save keeps everything typed. A save writes only what the person
  changed, and says so before it replaces what somebody else saved meanwhile.
- **The maintenance page has a preview, and a site can bring its own** (spec 124 slice 9, FR-009, FR-010). The preview
  shows people who manage operations what a visitor would get, in any mode. A readable `wp-content/maintenance.php`
  replaces CoreX's page; CoreX sends the 503, `Retry-After` and no-cache headers first, without the message and time
  saved for its own page.
- **The Login Protection tab has its three switches, and Release buttons** (spec 124 slice 10, FR-013, FR-015, FR-016).
  A card says how sign-in is protected now, from what is saved; the form says when it has unsaved changes, warns
  before a save hides `wp-login.php`, says when a login address is public because the admin is not hidden, and lists a
  refusal's problems with a link to each field. The counting window and the lockout are in minutes, and a stored
  length that is not whole minutes is kept while its field is empty. A save sends only what changed, keeps what is
  typed while it is on its way as unsaved, and says so when there is nothing to save. The Lockouts panel ends one
  lockout, or all of them after a confirmation; while failed sign-ins are not limited, a lockout that has not ended
  reads "Not applied". The Recovery panel gives the way back with and without a command line.
- **A saved login address that cannot be used is repaired by the next save** (spec 124 slice 10, FR-015). A save that
  changes any setting stores the address in force in its place.
- **`wp corex security reset-login --help`** says what the command does, and the command turns all three switches
  off in both stored shapes.
- **Sign-in records are deleted after the retention period.** "Keep sign-in records" (30 days by default) did
  nothing: no row was ever deleted. The attempts table is now one of the stores the daily retention sweep prunes, on
  each site, by when each attempt happened; a lockout still in force is kept however old.

### Changed

- **Development and Staging no longer warn about checks that matter only on a live site** (spec 124 slice 11, FR-018;
  DECISIONS #777; design approved 2026-12-22). HTTPS, hidden debug output and search indexing are listed under "Before
  going live" on the Hardening tab and the Overview, and are left out of the counts there, of "Hardening warnings", of
  the Insights score and of the notifications. One raised earlier is resolved the next time the checklist is read, and
  raised again after the site leaves these modes if it is still not met. An Insights result is the last run's: run it
  again after changing the mode. The launch gate, "Production readiness", the
  Environment tab, the Dashboard widget and the Setup Wizard count and block on everything in every mode, as before.
- **The hardening checks say what to do in fewer words** and no longer say "production site". The Hardening tab and the
  Overview draw a constant or a file name as code, left to right in Arabic too (spec 124 slice 11, FR-018).
- **A notification whose problem ended and came back is new again for everyone** (DECISIONS #777), also for a person who
  read or dismissed the earlier one. It used to go straight to their History. A snooze still holds until its time, and
  a dismissal holds while the problem stays open.
- **An event that happens again is unread again for everyone** (DECISIONS #779). CoreX merges repeats into one
  notification, and a person who had read or dismissed the notice for a form was never told of its later submissions:
  the count grew in their History and the bell stayed still. The same held for failed emails, lockouts and jobs that
  failed again. A condition that is only said again (a readiness blocker, an email design that cannot be used, a site
  not set up to send email) keeps what each person did with it until it is resolved, and is no longer counted again:
  each Email Studio preview of a broken design added to its count. A snooze holds until its time, and dismissing a
  snoozed notice ends the snooze. Assigning a submission to the person who already has it does not return a notice they
  have read or dismissed.
  `Notification::create()` takes `isCondition: true` for such a condition.
- **The front-end runtime keeps a REST refusal's own code** (spec 124 slice 7, DECISIONS #650): `normalise()` passes
  the error's `code` and `data` through (`details`), so a script can tell `forms_paused` from another refusal. An
  error with no code of its own is still `'error'`; no CoreX script changes behaviour.
- **Login settings are read in both stored shapes and written in both** (spec 124 slice 4, FR-014). Settings saved by
  the previous release keep their meaning and are not rewritten: protection on with hiding on reads as all three
  switches on with the same address; protection on without hiding reads as limits on, with the own address beside
  `wp-login.php`; protection off reads as all three off, whatever "hide" was stored as. A save from a screen that still
  sends `enabled` and `block_default_endpoints` is read the same way. A save now writes the three switches and the
  two old keys beside them, so a site that later runs an older CoreX does the closest thing that hides nothing the
  owner did not ask to hide: `enabled` is on whenever any switch is (the own address keeps working there, with limits),
  and `block_default_endpoints` is on only when both `wp-login.php` and the admin are hidden. When an older CoreX
  changes the two old keys after a save (its recovery command turns them off and keeps the switches), the old keys
  win, so that recovery is not undone by updating again. `LoginProtectionSettings` gains `hideWpLogin`, `hideAdmin`,
  `limitAttempts`, `of()` and `switches()`; `enabled` now means "a switch is on", and `blockDefaultEndpoints` is the
  stored or written old key and decides nothing. Attempts are limited only by `limitAttempts`
  (`LoginProtectionEnforcer`, `LoginProtectionService`), and `LoginAddressState` follows `hideWpLogin`.
- **The recovery constant reopens `wp-login.php` and the admin whatever the switches say.**
  `define( 'COREX_LOGIN_UNGUARD', true );` in `wp-config.php` keeps the custom address working, as before.
  `LoginAddressState` now says `recovery` whenever the constant is set and any switch is on, not only when
  `wp-login.php` is hidden, so a forgotten line that reopens a hidden admin is reported.
- **Hiding the login without limiting failed sign-ins now reads "Partly on"** (spec 124 slice 10, DECISIONS #628). The
  Overview tile, the Overview row and the Operations summary take their word, tone and detail from one place
  (`Corex\Config\Security\LoginProtection\LoginProtectionSummary`): "On" is only for a site that limits failed
  sign-ins, "Off" for all three switches off, "Recovery on" while the recovery line is set, and "Could not check"
  when the settings cannot be read. The detail under the word names both the limits and the address.
- **Buttons and switches in the CoreX admin show their state** (spec 124 slice 10). A primary button in focus keeps
  its own colours, a busy or unavailable button stays readable, and a switch shows the focus ring when it is reached
  with the keyboard. These rules are the admin shell's, so every CoreX screen gets them.
- **Successful sign-ins are recorded as before**: whenever "Record successful sign-ins" is on and any switch is on.
  Only failed sign-ins need the limits switch.
- **The login settings route saves only what a request changes** (spec 124 slice 5, FR-015, DECISIONS #629).
  `POST corex/v1/security/login-protection` takes any subset of the settings and leaves every other stored value as it
  is, so a 30-second window set from the command line stays 30 seconds when only Max attempts is saved; before, a
  field left out was reset to its default. A field sent with the value in force is no change either: it is neither
  checked nor written, so the route's own answer can be posted back with one field changed. It takes the three
  switches (`hide_wp_login`, `hide_admin`, `limit_attempts`; one sent alone leaves the other two as they are), the
  counting window and the lockout in whole minutes (`window_minutes` 1 to 1,440, `lockout_minutes` 1 to 10,080), and
  the previous screen's `enabled`, `block_default_endpoints`, `window_seconds` (60 to 86,400) and `lockout_seconds`
  (60 to 604,800), for other clients. Beside their new equivalents they must agree (the old keys what the switches
  write, minutes x 60 the seconds, or `null` minutes beside the seconds of a length that is not a whole minute); a
  pair that disagrees is refused under the old field sent. The previous screen's two old keys sent as they are in
  force change no switch. `max_attempts` is 1 to 50 and `retention_days` 1 to 365. A switch is true or false (an
  empty string is refused). `trusted_proxies` is text with one IPv4 or IPv6 address or CIDR range per line, or a
  list of them, at most 100, each stored in one spelling (`2001:DB8::1` is stored as `2001:db8::1`). A `/0` range
  (`0.0.0.0/0`, `::/0`) is refused: it would make every client a trusted proxy, free to choose the address its
  sign-in attempts are counted by. `wp corex security trusted-proxies` asks the same rule (`TrustedProxyRange`): it
  refuses a `/0` range and a 101st entry with an error and exit 1, and stores the same spelling.
  `trusted_proxy_mode` follows the list when it is not sent. A refusal answers 422 in spec 043's validation shape
  (`ok: false`, `code: validation_failed`, `message`, `errors` keyed by field with a translated sentence that names
  the range or the bad proxy line, and `details.fields` with the reason, `min`, `max` and the refused `lines`), and
  nothing is saved, not even the valid fields of the same request. A request that names no setting answers 422 with
  `errors.request` (reason `nothing_to_save`). A save answers with the settings as stored: the switches (not the two old
  keys, since slice 10), `window_minutes` and `lockout_minutes` (`null` when the length is not a whole minute) beside `window_seconds`
  and `lockout_seconds`, the trusted proxies and `trusted_proxy_mode`. The route still needs "Manage operations" and
  the REST nonce. `LoginProtectionSettingsStore` gains `update()` and `rewrite()`.
- **One write of the login settings at a time** (spec 124 slice 5, FR-015). The route, `wp corex security
  trusted-proxies` and `wp corex security reset-login` change the settings under one MySQL named lock per site
  (`LoginSettingsLock`), reading the row as it is when the lock is had and deciding what a request changes from
  that read (`LoginProtectionSettingsStore::updateWith()`), so two saves at once no longer lose one's
  change. A save that waits more than two seconds writes nothing: the route answers 409 `login_settings_busy` with a
  translated "try again", and `trusted-proxies` exits 1. `reset-login` is how a locked-out owner gets back in, so it
  writes anyway, without the lock, releases the lockouts, and prints a line saying the other save may have been
  overwritten (`LoginProtectionSettingsStore::rewriteForRecovery()`). Both commands now take the store from the
  container.
- **A trusted proxy list that trusts every address is a Hardening finding** (spec 124 slice 5, FR-015). A list stored
  before the rule (a `/0` range, while proxies are trusted) is still used as stored, since ignoring it would count
  every visitor behind a CDN as the CDN; the Hardening tab's new "Trusted proxies name only your proxies" check warns
  and says how to fix it. Like the other hardening checks it is in the launch checklist, so it blocks Production
  until fixed or overridden.
- **A lockout, or every active one, is released through the REST API** (spec 124 slice 6, FR-017, DECISIONS #630).
  `POST corex/v1/security/lockouts/{id}/release` ends the lockout of a Lockouts panel row, and every active lockout of
  the same username from the same network (two failures at once can each start one); the same username from another
  network stays locked. `POST corex/v1/security/lockouts/release-all` ends every active lockout and changes no setting
  and no lockout that had ended on its own. Both need "Manage operations" and the REST nonce. A release answers 200 in
  spec 043's envelope with `data.released` (stored rows ended) and `data.lockouts` (the panel's rows, redrawn); a
  release with nothing to end answers 409, `lockout_already_ended` (the lockout had ended, or another release ended it
  first) or `no_active_lockouts`, and an id that names no lockout 404 `lockout_not_found`, each with a translated
  sentence and the rows in `details.lockouts`. The released account signs in at once from the same network. Each
  release is published once, on `corex_login_lockout_released` (the actor's id, rows ended, the account's id or 0, the
  identity and network fingerprints) or `corex_login_lockouts_released` (the actor's id, rows ended), and recorded in
  the activity log as `security.login.released` (who released whose lockout: the account as the lockout notice names
  it, or an unknown username's fingerprint) or `security.login.released_all` (who, and how many). No stored hash, typed
  username or address is published or recorded. The panel's Release controls come with its redesign; the routes are
  there for them and for anyone calling the REST API.
- **The Lockouts panel's rows name a lockout by its stored row** (FR-017). A row's `id` was
  `<identity fingerprint>-<unix time of its end>`; it is now the stored row's number, which the release route takes,
  so two networks locking out one username in the same second no longer share one. Rows gain `released` (true for a
  lockout released from the screen or by `reset-login`, with `reason` `released_by_owner` or `released_by_recovery`).
  The screen draws the panel on load from the same rows a release answers with (`Corex\Config\Security\LockoutRows`).
- **A release restarts the count of failed sign-ins** (FR-017). The failed attempts before a release stay recorded
  and no longer count toward the next lockout of the same username and network, so one mistyped password after a
  release does not lock the person out again; as many failures as the limit do. This holds for
  `wp corex security reset-login` too: before, its release left the earlier failures counting, and the next failure
  in the window locked the person out again at once.
- **A trusted proxy address is compared as an address.** A single trusted address is matched by its bytes, so one
  stored as `2001:DB8::1` or written in full trusts `2001:db8::1`. An IPv4-mapped address (`::ffff:10.0.0.1`) is not
  taken for the IPv4 address it carries, either way: list the spelling the server reports. A stored line that is
  not an address or range (`10.0.0.0/`, `10.0.0.0/x`, which the release before could store) trusts nobody; it was
  read as prefix 0 and trusted every IPv4 peer. Hardening's trusted proxy check now warns about such a line too,
  with its own sentence. A well-formed `/0` is still honoured, and still reported.
- **The launch checklist's "Login protection on" passes only while failed sign-ins are limited** (limits are the
  defence, hiding is obscurity). Its sentences are now "Failed sign-ins are limited" and "Failed sign-ins are not
  limited" (they were "Login protection is on" and "Login protection is off"); the check's key and label are
  unchanged.
- **The Security Center's "Default login endpoints" says what each address does**: "Hidden" (both), "wp-login.php
  hidden, wp-admin reachable" with a note that a signed-out visit to wp-admin is sent to the login address, so it is
  not private, "wp-login.php reachable, wp-admin hidden", or "Reachable". It said "Reachable" with the admin
  hidden.
- **`Corex\Security\LoginLockoutEvent` carries no typed username and no address** (FR-020). Its constructor is now
  `(?int $userId, string $identityFingerprint, string $networkFingerprint, DateTimeImmutable $lockedUntil)`; the
  `identity` and `clientIp` properties are gone, and the constructor refuses anything that is not a 12-character
  fingerprint.
- **`LoginAttemptStore::failures()` and `latestLockout()` take a `LoginAttemptKeys`** (both the keyed pair and the
  plain pair stored before the update) instead of two hashes, and `LoginProtectionPolicy` and
  `LoginProtectionService` take a `LoginHashKey` and a `LoginAccounts` from the container.
- **A lockout of an existing account names it by its display name and login, on purpose** (FR-016 beside SC-003).
  The spec asks for the account to be named, so the notice reads "<display name> (<login>)", or the login alone when
  the two are the same. When what was typed is the account's login, or its email and the email is its display name,
  that text appears in the notice. It is the account's name, already in `wp_users`, shown only to people who manage
  operations. Every other typed username (an unknown one, or an email typed for an account whose display name is
  something else) is kept nowhere.
- **Lockout notices merge by keys the release before could not write.** New keys are
  `security.lockout.account:<id>`, `security.lockout.identity:<fingerprint>` and, for a rewritten old notice,
  `security.lockout.legacy:<id>`, with a dot after `security.lockout`. Old keys were `security.lockout:` and the typed
  username, so a visitor who typed `legacy:12` or `account:1` had made a key of the new shape: the first stopped the
  rewrite on the unique key for good, the second would have taken an account's first notice. The rewrite now also
  skips a notice it cannot write, rewrites the rest, and reports the ones it could not, which the next run takes
  again.

### Security

- **Sign-in records are keyed with the site's own secret** (spec 124 slice 3, FR-019). The typed username and the
  visitor's address were stored as plain SHA-256, which anyone holding the table could read back by hashing a list of
  usernames or the IPv4 range. Both are now HMAC-SHA256 with a key made from WordPress's auth salt and the site's id,
  so the same username makes different values on two sites, a network's included. A username and an address are
  hashed in separate domains, so an address typed as a username no longer makes the same value as that address, and
  neither do their fingerprints. Attempts stored before the update are counted until they leave the window, deleted
  within the retention period (30 days by default); a lockout active when the site updates holds until its end.
  While the site's salts are not defined in `wp-config.php`, WordPress keeps them in the `auth_key` and `auth_salt`
  options, and a copy of the database then carries the key; the Hardening checks report that state.
- **Nothing CoreX stores or shows about a lockout holds the typed username or a full address** (FR-020). The lockout
  notification kept both in plain text (its title, body, merge key, source and details); it now keeps an account id
  or a fingerprint, and the network only as a fingerprint. On update, every lockout notice stored before, open or
  resolved, is rewritten once to the same rule and reads "unknown username", since an old lockout recorded no account.
- **The Lockouts panel no longer shows prefixes of the stored values** (FR-020). It showed the first 12 characters of
  each lockout's identity and network hash. For a row stored before the update those are a plain SHA-256, and 12
  characters of a plain hash of an address give the address back to anyone who hashes the IPv4 range. The panel, the
  lockout notice and the `LoginLockoutEvent` now all show one fingerprint: the first 12 characters of an HMAC, with
  the site key, of the stored value (in its own domain for a username and for an address). It is the same for a
  keyed row and a plain one, cannot be checked without the key, and lines a notice up with its row. Only the values
  change; the panel's markup does not. Its rows' `id`
  (a React key, used for nothing else) changes with them.

### Client impact

- **Repeated notifications (DECISIONS #779)**: on every site, a notice that was read or dismissed returns as unread with
  the next submission, failed email or lockout of its kind. Nothing changes for a notice until something happens
  again. A client's own producer that publishes the same open problem each time it looks now makes it unread each
  time: pass `isCondition: true` to `Notification::create()` there.
- **Slice 7 (flow notices)**: Muva and Perego run Production, so their visitors see no notice; their staging and
  local copies show the test-site notice on flow blocks. A client script that read a REST refusal's `code` as
  `'error'` now gets the refusal's own code (`forms_paused`, `flow_closed`, ...). The Arabic wording of the paused
  message is a new draft, owed to the native review.
- **Muva and Perego**: nothing changes unless someone chooses Forms paused, except on a site running the Assistant
  add-on (neither does today), whose chat now answers in Maintenance too. Maintenance's refusal keeps its code
  `site_in_maintenance` and its sentence exactly. Perego, which maps refusals by exact string, can map the new code
  `forms_paused` and its sentence "Forms are paused for a short while. Please try again later." The Assistant's
  callback form now shows the server's sentence when a refusal names no field. A client repository that carries
  copies of CoreX's tests takes the updated `tests/Integration/Operations/MaintenanceClosesSubmissionsTest.php`
  (both modes; the chat route is no longer one they close), and `MaintenanceDecisionTest`, `MaintenanceGuardTest`
  and `MaintenanceModeTest` (`MaintenanceDecision` now takes `Corex\Http\PublicSubmissionPause`), plus
  `OperationsModeTest` and `ModeCommandTest` (the mode order).
- **Muva and Perego, before taking this release** (DECISIONS #526, #625): read the mode in force on the live site,
  with `wp corex mode get` or on the Operations & Security screen, not the stored option, and check the three locks
  that decide before it: `APP_ENV` in `.env`, the network's lock, and the `corex_app_env` option. After the update a
  site whose environment comes out as development or staging answers every page with `noindex` and leaves search
  results, in every mode. That includes a live site that stores `production` with `APP_ENV=staging` left in `.env`,
  and one in Coming soon, Forms paused or Maintenance under such a lock (`wp corex mode get` then names the visitor
  mode, so read the lock too). A site that stores `staging` under a production lock is safe: the lock wins. With
  nothing stored and no lock, WordPress's environment type decides, and `staging`, `development` or `local` keeps
  search engines out. Fix the lock or set Production first. On a staging copy that is the intended result.
- **Muva and Perego, after taking it**: a mode change now clears the page cache of WP Rocket, W3 Total Cache,
  LiteSpeed Cache, WP Super Cache, WP Fastest Cache or SiteGround Optimizer when one is active (DECISIONS #625). A
  client repository that carries copies of CoreX's tests takes `ActivitySentencesTest` (the mode-changed sentence
  can now say which plugins were asked to clear their page cache) and `ComingSoonTemplateTest`,
  `ComingSoonGuardTest` and `ComingSoonNoticeTest` (`ComingSoonTemplate` now also takes `ModeRobots`).
- **Muva and Perego, sign-in privacy (slice 3)**: on the first admin page or cron run after the update, every stored
  lockout notice is rewritten: it reads "unknown username" with a fingerprint instead of the username, and no longer
  shows the address. Its merge key changes, so the next lockout of the same username opens a new notice instead of
  adding to the old one. A lockout active at the update holds until its end. A client listener of
  `LoginLockoutEvent` that read `$event->identity` or `$event->clientIp` stops working: read `$event->userId` and the
  fingerprints. A client repository that carries copies of CoreX's tests takes the updated
  `LoginProtectionServiceTest`, `LoginLockoutNotificationProducerTest`, `ProducerActionCoverageTest`,
  `LoginProtectionEnforcementTest`, `SecurityEventsTest` and `PasswordSignsInEverywhereTest` (attempts are found by
  the keyed address), `SiteMigrationRunnerTest` and `SchemaSelfHealTest` (`SchemaSelfHeal` now takes a `BootLogger`).
  Sign-in records older than "Keep sign-in records" are now deleted by the daily sweep, the rows stored before the
  update included.
- **Muva and Perego, login switches (slice 4)**: both sites store protection on, hiding on and the address
  `corex-login` with the default limits (as their own docs record: `/corex-login/` signs in, `/wp-login.php` and a
  signed-out `/wp-admin/` answer 404). After the update those settings read as all three switches on with the same
  address, and `/wp-login.php`, `/wp-admin/` and `/corex-login/` answer exactly as before; nothing is rewritten on
  update. The first save of the login settings after the update writes the three switches and the two old keys
  beside them. Perego's `.htaccess` rule that answers 403 at `/wp-login.php` is its own and is not affected. A client
  repository that carries copies of CoreX's tests takes `LoginProtectionSettingsStoreTest` (an unusable address is
  refused while `wp-login.php` is hidden), `SecurityResetLoginCommandTest`, `LoginAddressStateTest` (recovery is
  reported with any switch on), `OverviewTruthTest`, `RecoveryOnTest`, `LaunchChecklistTest` (the login check's
  sentences) and `LoginProtectionEnforcementTest`. Both sites limit failed sign-ins, so their launch checklist's
  login check still passes.
- **Muva and Perego, the login settings route (slice 5)**: a script that posts to
  `corex/v1/security/login-protection` and leaves a field out no longer resets that field to its default; it stays as
  stored, the login address included. A refused save now answers 422 with `code: validation_failed` and an `errors`
  object keyed by field, where an unusable login address answered 400 with `code: corex_invalid_login_slug` and a
  `message`; read `errors.custom_slug`. Out-of-range numbers, which WordPress refused with `rest_invalid_param` and
  400, now answer the same way. Neither client's own code calls the route today. A client repository that carries
  copies of CoreX's tests takes the updated `LoginPolicySaveTest` (the controller comes from the container),
  `SecurityTrustedProxiesCommandTest`, `SecurityResetLoginCommandTest` (both commands write under the settings' lock)
  and `HardeningChecksTest` (seven checks). On each site, before taking this release, read the stored trusted
  proxies with `wp corex security trusted-proxies` (it prints the list). A `/0` range keeps working as before, but
  is now a Hardening finding and blocks Production in the launch checklist until it is replaced with the proxies'
  own ranges; a list of more than 100 entries keeps working and cannot be saved again as it is. A deploy script that
  passes a `/0` range or a 101st entry to the command now exits 1 and changes nothing.
- **Muva and Perego, the lockout release routes (slice 6)**: nothing a visitor or an owner sees changes; the panel
  gains no button until its redesign. After `wp corex security reset-login`, one more mistyped password no longer
  locks the person out again. A client script that read a Lockouts row's `id` as `<fingerprint>-<time>` reads the row
  number instead (neither client does today). `ActivitySentences` now takes a `LoginAccounts`,
  `OperationsSecurityScreen` takes `LockoutRows` where it took `LoginProtectionPolicy`, and
  `WpLoginAttemptStore` also implements `LoginLockoutReleases`; all come from the container. A client repository that
  carries copies of CoreX's tests takes the updated `ActivitySentencesTest` (a `LoginAccounts` beside
  `OperationsMode`) and the new `LockoutReleaseTest` and `LockoutReleaseRouteTest`.
- **Muva and Perego, the login protection screen (slice 10)**: both sites have all three switches on, so their
  Overview reads "On", with "Failed sign-ins limited, login address private". The route still accepts `enabled` and
  `block_default_endpoints`; its answer no longer has them, nor does `window.corexSecurity.loginPolicy`. A script that
  read them reads `hide_wp_login`, `hide_admin` and `limit_attempts` (neither client does today). The sentence for
  releasing all lockouts is now "%s lockouts were released.", with a translated singular and plural. A client
  repository that carries copies of CoreX's tests takes the updated `OverviewModelTest`, `OverviewTilesTest`,
  `OverviewTruthTest`, `RecoveryOnTest`, `SignInPrivacyTest`, `LoginSettingsRouteTest` and `LockoutReleaseRouteTest`.
- **Muva and Perego, the mode screen and going live (slice 8)**: a deploy script that runs
  `wp corex mode set production --phrase=PRODUCTION` now exits 1 while a launch check blocks, and names the checks;
  fix them, or pass `--phrase="GO LIVE ANYWAY"`. The mode a site is already in needs no flag and exits 0, whichever
  mode it is (`mode set maintenance` on a site in Maintenance used to ask for `--acknowledge`). The command's answers
  are reworded and name a mode by its label ("Coming soon"), not its slug: a script reads the exit code, not the
  text. `ProductionLaunchService` refuses `PRODUCTION` while a check blocks, for a caller of the class too.
  `ModeChangeResult::blocked()` now fills `proposed` with the mode asked for. `ModeDisclosure::describeAll()` is
  removed. A site with no mode stored that follows WordPress into Production can apply Production without a phrase; it
  is recorded as chosen, not as a launch, and `corex_operations_mode_changed` then fires with the same mode twice, so
  a listener that acts on a change compares the two.
  The mode form posts its ticks as `corex_confirm[]`; the single `corex_confirm` is still accepted. The mode screen's
  markup is new: a client's browser test that used `.corex-opsec__env` or the disclosure blocks
  reads `[data-corex-mode-form]` instead. The hook `corex_operations_mode_changed` passes a fourth argument, the
  overridden checks; a listener that takes three is not affected. `ModeDisclosure::describe()` no longer returns
  `reference`, and `OperationsSecurityScreen`, `ReadinessController`, `ActivitySentences` and `ModeHistory` take different constructor arguments; they
  come from the container. A client repository that carries copies of CoreX's tests takes the updated
  `OperationsModeTest`, `ModeChangeServiceTest`, `ProductionLaunchServiceTest`, `ModeDisclosureTest`,
  `ModeCommandTest`, `ActivitySentencesTest`, `MailGateTest`, `SiteEnvironmentTest`, `ModeChangeClearsCachesTest`,
  `OperationsModeControllerNoticeTest`, `PageCachePurgeTest`, `PreviewLinkScreenTest` and `OperationsSectionsTest`, and the new
  `ModeGuardrailsTest`, `ModePanelTest` and `OperationsModeRedirectTest`.
- **Muva and Perego, messages for visitors (slice 9)**: the maintenance page has a new look, and shows the brand's
  email address when one is set in Settings > Brand; clear it there if it must not be public. A readable
  `wp-content/maintenance.php` now takes the page over: neither client's repository has one, so look on the server
  too. `Retry-After` on the page and on a refused submission follows the time saved in "Back by"; with none saved it
  is 3600, or 600 once it has passed. `MaintenanceGuard`, `OperationsSecurityScreen` and `PublicSubmissionPause::retryAfter()` take different
  arguments; all come from the container, and neither client's own code uses them. A client repository that carries
  copies of CoreX's tests takes the updated `ActivitySentencesTest`, `FlowBlocksTest`, `FormBlockRenderTest`,
  `PublicSubmissionPauseTest`, `MaintenanceGuardTest` and `MaintenanceModeTest`, and the new `VisitorMessagesTest`
  and `tests/Unit/VisitorMessages/`.
- **Muva and Perego, hardening by mode (slice 11)**: a live site counts and says what it did, in shorter words. Its
  staging and local copies stop warning about HTTPS, debug output and search indexing, and a notice raised there
  earlier is resolved the next time a screen reads the checklist. On every site, a notification whose problem ended and came back is
  new again for people who had dismissed or read it. `LaunchChecklist`, `ReadinessCard`, `ReadinessProvider`,
  `ReadinessNotificationProducer` and `ReadinessScorer::score()` take new arguments; neither client's own code uses them. A client repository
  that carries copies of CoreX's tests takes the updated `LaunchChecklistTest` (both suites),
  `WpNotificationRepositoryTest`, `InsightWidgetsTest`, `ReadinessScorerTest`,
  `ReadinessNotificationProducerTest`, `HardeningChecksTest` and `RecordingNotificationService`, and the new
  `HardeningByModeTest`.
- **Mizzey** is pinned to v0.42.0 and is not affected until it moves; then slice 8's line above applies to it too. When it moves, its own listener
  `StaffActivityLog::lockedOut()` (`platform/mizzey-site/src/Security/StaffActivityLog.php`) stops recording who was
  locked out: it reads `$event->identity` and `$event->clientIp` behind `isset`, which are gone, so it silently writes
  a lockout of user 0 with no identity. It must read `$event->userId` (null for an unknown username) and the
  fingerprints `$event->identityFingerprint` and `$event->networkFingerprint` instead, and stop keeping the address.

Flows that stay live and route to people (spec 122, revamp release R3.9, DECISIONS #470 to #479).

### Added

- **Publish changes to a live flow without taking it offline.** A saved draft of a published flow becomes the live
  version with **Publish changes**, and the form stays on every page throughout. A page loaded before the change is
  accepted and its submission records the version the visitor saw. The editor header shows the flow's state as a
  chip and "Live: version N, published {date} by {name}", or "Live version is up to date". A **Versions** tab lists
  each publication with its date and author and copies any of them into the draft. Someone else's newer save refuses
  the publish with "This flow changed since you opened it. Reload to see the latest draft."
- **Routing assigns a real person or team.** Targets are User, Team, Role, Flow owner, Page owner (the author of the
  page the form was sent from), Field value (a value-to-owner table) and registered routing extensions, each picked
  by name. A target that names nobody falls back to the flow's fallback, then to the flow's owner, and the
  submission's history says why. Teams are made on a new **Teams** view in Forms & Flows; a removed team's key is
  never given to a new one. A person who does not manage submissions sees in their inbox the flow submissions
  assigned to them, their team or their role, and only those flows in its form filter. A submission of a form
  defined in code that a manager once assigned to them opens no inbox and is not listed.
- **"Routed owner" as an email recipient**: the person, every team member, or every holder of a role (up to 20 by
  default). With nobody to reach, the flow's fallback address or the site administrator gets it, and the delivery
  record and the history say so. The Emails tab shows who it would be for each rule, by name and address, and
  where a rule that names nobody goes instead. "Send again" in the inbox reaches the same people.
- **Flow actions, email variables and routing targets run.** Registered through the filters
  `corex_flow_actions`, `corex_flow_email_variables` and `corex_flow_routing_targets` (or the registries): an
  action chosen on the Success tab's "After submission" runs once per stored submission and its result is on the
  history; a variable is offered in Email Studio and filled in; a target assigns the owner it returns. The
  corex-forms README shows each.
- **Closed and scheduled flows.** A new **Availability** tab sets "Opens on", "Closes on", "Stop after N responses",
  the closed message and another way to get in touch (a link or an email address), saved at once without
  publishing. A closed, expired or not-yet-open flow shows its heading, the message and the alternative instead of
  vanishing; a submission sent after it closed keeps the visitor's answers and shows the same notice. A draft or
  missing flow shows nothing to visitors and a note to signed-in editors. The list shows Expired with its reason.

### Changed

- **"Move to draft" is "Unpublish"** and asks first: the form leaves every page that shows it.
- **The submit route of a flow that is not taking answers answers 409 `flow_closed`** with the notice, instead of
  404 "This flow is not available for submissions." A draft or missing flow still answers 404.
- **Every visual flow's pipeline has an eighth stage, `actions`**, and runs in this order: validation, protection,
  storage, routing, inbox, timeline, email, actions. The assignment and the routing history come before the emails,
  and an email that cannot be sent is recorded without stopping the actions. When the submission was stored and only
  its email failed, the visitor gets the form's normal success instead of a 502, so nobody sends it twice; the
  failure stays on the submission and its history, and the site's failure alert still goes. The `actions` stage
  always succeeds.
- **A capped flow counts and stores under one lock, and only those two.** A visitor who waits more than ten
  seconds for it is answered 503 `flow_busy`, "Many people are sending this form right now. Please try again in a
  moment.", and nothing is stored. Both of CoreX's database locks are named after the site's table prefix. A cap
  that is not a whole number of at least 1 is refused when availability is saved.
- **Flow submissions are assigned to a user, a team or a role.** Ones stored before this release with a route's
  own type ("flow_owner", "page_owner"…) are given to their flow's owner once, 200 at a time, from a signed-in
  admin page and then WP-Cron, never from a visitor's request; the step is recorded as done only after the last
  batch, and the Forms & Flows list then says how many. Nothing is deleted.
- **Email Studio reads its variable list when a template is first checked**, so a plugin can add variables on
  `init` through `corex_email_variable_schema`.

### Client impact

- **Muva and Perego**: their forms are code-defined, so none of this reaches their visitors: no routing, availability,
  closed notice or flow action runs for them, and the upgrade step finds no flow submission to move. The visitor
  runtime gains a branch for answers (`flow_closed`, `flow_busy`) their routes never give. Their inbox opens for
  nobody new: only a flow submission assigned to someone opens it for a person who does not manage submissions,
  neither site stores one, and no one on either site is in a team. A code-form submission a manager assigned to
  someone in the inbox stays visible to managers only, as before. On the Forms & Flows screen
  they see a Flows/Teams switch and their code forms as before.
- **Mizzey** is pinned to v0.42.0 and is not affected until it moves.

Abilities that mean something (spec 117, revamp release R3.1, DECISIONS #420 to #429) and one launch checklist
and an honest Overview (spec 118, R3.2, DECISIONS #430 to #439).

**Read Client impact before updating.** Every CoreX screen starts checking its own ability, so access
granted earlier, by approving a request or by an Allow in the role matrix, starts to work. Review CoreX →
Access & Abilities first.

### Added

- **"See CoreX screens without changing them"** (spec 117, #422), held by no role until an owner allows
  it: Overview, Settings and Insights open read-only, with a "Read only" chip, a sentence naming the
  ability that makes changes, and every control marked unavailable and saying why. Filters, pagers, links
  and the browser's own keys keep working. Operations & Security does not open for it: it shows the login
  policy, the trusted proxies and locked-out accounts by name.

One launch checklist and an honest Overview (spec 118, revamp release R3.2, DECISIONS #430 to #439), and
Settings that save what you changed (spec 119, revamp release R3.4, DECISIONS #440 to #447), and the
CoreX Assistant add-on (spec 129, DECISIONS #600 to #619).

Emails that send what was designed (spec 120, revamp release R3.11, seven stories; DECISIONS #450 to #458).

**Read Client impact before updating.** Every email CoreX draws looks different after this release. Messages a
client site's own code hands to the shared mailer are sent exactly as before.

### Added

- **CoreX Assistant, a new optional add-on** (spec 129, #600). A round chat button on every public page
  answers visitors from the site's own content, through the free tiers of Google Gemini, Groq, OpenRouter
  and Mistral asked in turn; when one service's free limit is spent, the next answers, and a key or model
  error rests a service an hour while a refused message rests none. It says it is an AI that answers from
  the site only and can be wrong, and names no AI company to visitors. Replies are short, in the language
  of the visitor's last message (or the one they ask for), and link only to pages the knowledge names;
  email addresses and international numbers are removed from them. When it cannot help, or a visitor asks for a
  person, a callback form opens inside the chat and arrives in Submissions with the team notified (with
  or without an email). The chat code and styles load on first use only; right to left, keyboard,
  reduced motion and WCAG 2.2 AA (axe) are covered. Visitors are limited to one question at a time, 20
  an hour and 60 a day (an IPv6 network counts as one), the site to 600 a day by default. Off until
  activated, switched on and keyed: nothing changes on any site by updating.
- **Paid fallbacks, last and capped** (#611): OpenAI (`gpt-5-mini`) and Anthropic Claude (`claude-haiku-5-5`,
  through Anthropic's own Messages API) can follow the free tiers. They are off until the owner turns them
  on, and answer at most 50 times a day by default.
- **Visitors pick a time** (#612): with booking on, the callback form lists the next times the team takes
  calls, in the visitor's own time zone; the team reads the picked time in both zones (written by the site
  since #618). A time the team confirms, not a reservation. A call or WhatsApp now
  needs a number and an email an address (`required_if`), the other being optional.
- **CoreX → Assistant** (#609, #610): a screen of its own in the CoreX rail. The switch, the button image and
  each language's name, welcome and suggestions; the services in the owner's order, each with a switch, a
  write-only key (lockable from `.env` as `ASSISTANT_<SERVICE>_KEY`), a model and its state and last failure;
  the booking hours with a preview in other zones; the limits (per visitor an hour and a day, site-wide and
  sent to paid services a day); and **Check services**, which asks each service with a key, on or off, a real
  visitor's question and times it.
- **A time one visitor asked for is not offered to the next** (spec 129 slice 3, #617). Each time picked in the
  assistant's callback is claimed once; the slots route leaves claimed times out, and the second of two visitors
  who send the same time is answered `slot_taken`, with the chat listing the times still open. A time is offered
  again when its request is moved to the trash or deleted in Submissions, and taken again on restore while free;
  a time whose request died before it was stored is offered again after 15 minutes.
- **Booking hours on a site set to an offset** (#617): a WordPress time zone such as "UTC+2" (`+02:00`) is kept
  and listed as `UTC+02:00` on CoreX → Assistant. Slice 2 read such a site's hours in UTC. A place's older name
  (`Asia/Calcutta`, `Europe/Kiev`), which some browsers still report, is read as its current one, for the site and
  for the visitor.
- **The team's time line is written by the site** (#618): the inbox and the team's email read "Thu 12 Nov,
  7:00 pm Riyadh = Thu 12 Nov, 6:00 pm Cairo" in the site's language and time format, from the moment and the
  visitor's zone. The visitor's browser no longer writes it, so a request written by hand cannot put a made-up
  line in the inbox; `slot` is stored as `2026-11-12T16:00:00Z`.
- **Forms: `Form::prepare()`** (#618). A form defined in code gets the last word on its answers, after every rule
  and after files are stored, before any listener; it may refuse there with
  `Corex\Forms\Validation\AnswersRefused`, answered 422 like a rule's refusal, with the request's files removed.
- **Forms: `required_if:FIELD,VALUE,...`** (#619), a built-in rule, applied the same way in the browser and asked
  of a field the request left out too.
- **Forms: one listener that fails no longer stops the form's others** (#617). A form defined in code ran its
  listeners as one, so an email that threw skipped every listener after it. Each failure is now logged
  and the form's next listener runs.
- **The knowledge refreshes as soon as it changes** (#616): a page saved, published, unpublished, binned or
  deleted, the site's name or tagline, a finished update. A site's own knowledge provider hears
  `corex_assistant_knowledge_forgotten` and asks for a refresh with `corex_assistant_forget_knowledge`.
  **Check services** also tries keys whose service is switched off.
- **Seven filters for a site's own assistant** (#603, #604, #606, #608, #610): `corex_assistant_languages`
  (the languages the owner writes words in), `corex_assistant_preview_zones` (where the booking hours are
  previewed), `corex_assistant_knowledge_provider`
  (return a `Corex\Assistant\Knowledge\KnowledgeProvider` with the site's own words and pages),
  `corex_assistant_strings` (every visitor string, per language), `corex_assistant_voice` (rules for how
  replies read, per language), `corex_assistant_phone_countries`
  (the callback form's default and first countries) and `corex_assistant_callback_listeners` (the
  callback form's listeners, for a site that sends its own designed email). The colours follow the theme's tokens through
  `--corex-assistant-*` properties a theme can set (#607). Guide: `/guides/assistant/`.
- **One launch checklist** (spec 118, revamp release R3.2). The Overview, every tab of Operations &
  Security, the readiness notifications, the CoreX widget on the WordPress Dashboard and the Setup
  Wizard's launch step show the same checks in the same states, in two groups: **Security and
  hosting** (the six hardening checks, which can block going live) and **Site and content** (Brand
  set, Kit applied while a kit add-on is active, Front page, Privacy page published, Terms page
  published, Test email sent, Login protection on), which advise and never block. Each check says
  its state in a word beside an icon, and every check that is not ready links to where it is fixed.
  The Overview's "N of M" and Operations' "N of M ready" are the same numbers.
- **The Setup Wizard's launch step** shows that checklist and, while the site is not live, **Go live**
  through the Operations screen's own mode form: the same confirmation, the same history row, and
  back to the wizard. Its Done step says how many checks still block going live, or that the site is
  live.
- **A "Terms page" choice** on Settings → Brand, read by the checklist.
- **The Overview opens with four state tiles**: Site health (CoreX's health checks and the last PHP
  fatal error of the last 7 days, with the plugin or theme for administrators), Environment, Login
  protection and Add-ons. CoreX now records a PHP fatal error's time, type and the plugin or theme it
  came from, and nothing else, for 30 days.
- **The Overview's forms card** counts Open, Assigned to you and Unread submissions, each a link to
  the inbox with that filter. The inbox gains an **Open (new or in progress)** status filter and an
  **Unread only** box, and opens with the filters in its address.
- **Repeated notices are grouped**: unread "Export finished" and "Background job failed"
  notifications of one kind of job are one item ("3 exports finished") with each member listed; the
  bell and the Overview count it once. Nothing stored changes.
- **Email Studio's Preview is the email that is sent.** It is drawn on the server, by the code that sends it, from
  the draft being edited (saved or not): its layout, partials and the frame, with a believable sample for every
  variable ("Jane Cooper", "jane@example.com", the site's real name and address), its layout's too (a newsletter
  footer's Unsubscribe and Preferences). The samples are listed beside it and can be changed for that preview;
  nothing is saved. Desktop (600px), Mobile (375px) and Right to left show
  the same email. A template that cannot be drawn names the variable or the partial in place of the email.
- **Test send sends exactly the previewed email** to one address, with "[Test]" before its subject, under the
  site's delivery rules, and says what happened in words ("Captured: nothing left this site", "Delivered to the
  mail server", "Blocked: no mail provider is set"), with the reason and a link to its row in the log. An address
  that is not one is refused before anything is sent.
- **Default emails.** A new site starts with four active templates: Contact confirmation, Admin notification,
  Double opt-in and Newsletter welcome; with the account add-on also Password reset and Welcome to your account.
  A flow made on the New flow form is bound to the first two (the admin notification names the form and links to
  the submission); one created through the API from a configuration of its own is not. On a site not set up to
  send email (production with no provider, or live delivery off, as a new site starts) Email Studio refuses them,
  and the submission records its email as not configured, as a form with no email did, not as a failed email. The
  newsletter sends Double opt-in and, once confirmed, Newsletter welcome when they are active. **Reset to shipped
  version** puts a default back, after a confirmation, as a new version.
- **Variables a template can use**: any field of a form (`{{ submission.<field> }}`) and `{{ form.answers }}`, every
  answer with its label in the form's order. The Variables tab groups them by the emails that supply them, each
  with its sample. A variable with no value when an email is sent is left out with the label it was the point of,
  and the log row says "Sent without: …" (a newsletter or account email's row on the shared mailer names it
  too). A link whose address is made only of empty values is left out with its words, in the HTML and the plain
  text, so a newsletter's "Preferences" is not drawn where the site gives no page for it. Once the values are in,
  every link's address must be http, https, mailto or tel and every image's source http or https, read as a browser
  reads the markup; any other address is taken off and the words stay. One no email supplies is refused when the template is saved, by name;
  saving warns of one the template's emails do not supply, and a flow will not publish a binding that uses one
  until "Send it without them" is ticked.
- **The account emails are designed.** A reset asked on the account page is drawn in the frame, says which account
  and when, has a button and a plain link back to that page's reset form, says how long the link works and what to
  do if you did not ask, and never shows the login address. A new member who chose a password gets a welcome that
  links to the account page, with no "set your password" link. Where either template cannot be drawn, WordPress's
  own email is sent and the activity log says so.
- **A finished message on the shared mailer can carry its own plain text**: `new MailRequest(..., plainText: $text)`,
  the last argument, optional. It is sent beside the HTML; an empty one is none.
- **`Corex\Mail\DesignedEmails`** sends an Email Studio template by its slug through the shared mailer; and
  `KindAwareEmailDesign` lets a site's own design say which kinds of email it draws.

- **Settings are pages, each saved on its own** (spec 119, #440). Settings is seven pages listed under
  Settings in the CoreX rail: General and appearance, Email, Captcha, Media, Insights, Guides and
  Advanced, each with its own address. A bar at the bottom says "No changes", "Unsaved changes" or
  "All changes saved"; Discard puts the page back without a reload; leaving with unsaved changes
  asks first. A save writes only that page, lands back on it, and a reload does not send it again.
  A refused value stays in its field, named, and a save that does not go through says so and keeps
  the edits. Without scripts each page still saves with its own button.
- **A value set in the site's `.env` or by the network shows as locked** (#441): the value in
  force, read-only, with "Set in the site's .env file" or "Locked by the network administrator". A
  save never writes it, and Captcha and Insights count keys set in `.env` as set.
- **Provider settings say what is missing and remember their last test** (#442). Captcha names the
  missing key and what it means for forms; Insights says what happens without a PageSpeed key and
  names the missing half of the Cloudflare pair. PageSpeed and Cloudflare gain **Test connection**,
  and each provider, captcha included, shows "Last test failed on <date>: <reason>", "Last tested on
  <date>: working" or "Not tested yet" until a key changes. No key is ever sent to the browser or
  kept with a result.
- **The Media library can be converted to WebP from the admin** (#443). Settings > Media has
  **Convert existing library**: it runs in the background, shows converted, skipped and failed of the
  total (also after the page is reopened), can be cancelled, runs once at a time, lists files that
  failed with the reason, and is recorded in the activity log. Images it converts are tracked for
  delivery as uploads are. It converts ten images a step, so a shared host's time limit does not
  cut a step short. A background job cancelled while a step runs now stays cancelled (any CoreX
  job, not only this one).
- **A save that names no Settings page says nothing was saved** instead of showing the page as if
  nothing had been asked. A secret the network locks reads "Set by the network", not "Set in .env".
- **A saved provider secret can be removed** (#446): Remove asks first, naming what stops working,
  and the save deletes it; the removal is in the activity log without the value. A secret set in
  `.env` has no Remove. The Add-ons captcha card says when a key is missing.
- **Brand has "Login logo link"** (#447), where the login screen's logo takes people; blank keeps
  the home page.

### Changed

- **Checkboxes and radios on every CoreX admin screen are drawn in CoreX's colours** (DECISIONS #515).
  wp-admin draws both itself, in its theme's blue with a white tick, which the shell's `accent-color`
  never reached. A checked box or radio is now brass with a tick, dash or dot in the action ink, the
  unchecked edge is dark enough to see (3:1 in both appearances), a disabled one is dimmed in its own
  colours, and a click no longer leaves a blue ring: the keyboard gets the CoreX focus ring. Light and
  dark, left-to-right and right-to-left, and the system's forced colours are covered. The input is
  still the browser's own, so keyboard, labels and what a form posts are unchanged. The Settings
  switches and the front end are not touched.

- **Every CoreX screen opens for the people given its ability** (spec 117, #420). Each screen, its routes
  and its save actions ask for the CoreX ability that names it: Forms & Flows "Manage forms and flows",
  Email Studio "Manage Email Studio", Settings and the captcha test "Manage settings", Operations &
  Security and the login protection settings "Manage operations and security", Access & Abilities
  "Manage access", Blog Pro "Manage Blog Pro", Setup Wizard "Manage setup", and Overview, Add-ons and
  Insights "Access CoreX admin". The Assistant (spec 129) asks for "Access CoreX admin" too, and
  Settings' provider test and Corex Media's library conversion "Manage settings" (#420). Switching to
  Production or Maintenance also needs "Run dangerous actions", and the inbox's retention forms appear
  only to people who may use them. A refused route or save answers 403 and is counted once in the access
  audit (no longer twice for a REST call, and never for a reader who only opened a page). The CoreX menu
  of someone who holds a few abilities lists only their screens.
- **Site administrators hold every CoreX ability** (#421), and the role matrix can no longer deny one to a
  role that administers the site. A Deny stored there before is kept, not applied, and listed on the
  Access Overview.
- **The role matrix is a grid** (#424): CoreX abilities by area down the side, roles across the top, each
  cell in words: Allowed (set here), Denied (set here), Allowed through site administration, Not granted,
  or Locked, with why on focus. "Edit" on a role opens its editor. The WordPress capability grid is gone
  from the tab.
- **The Access overview counts CoreX abilities** (#425): each role's count out of all of them, every
  ability by area with its risk, each screen with the ability it needs, and how you hold yours (site
  administration, your role, or a grant until a date).
- **One access history** (#426) on the Audit log tab: role changes, refused role changes with the reason,
  requests and their decisions, grants revoked or ended, and refused visits and actions, by day, 25 a
  page, filtered by kind and by person.
- **Ability and area names are translated** (#427); the access-denied page and a refused change name the
  ability, not its key.
- **Email Studio opens for "Manage Email Studio"** (#423). Choosing the delivery provider and turning live
  delivery on or off stay with site administration; anyone else sees them read-only, with a sentence.
- **Only a site administrator may widen access to the parts of CoreX that control the site** (#428).
  Allowing a Critical ability for a role, approving a request for one, changing a role the person
  making the change holds, and deciding their own access request each need site administration. A
  holder of "Manage access" who is not a site administrator can still allow and deny the other
  abilities for other roles and decide other people's requests; for these four they are refused with
  a sentence saying a site administrator does it, and the refusal is in the access history.
- **"Capture only CoreX mail" stays with site administration** (#423, #429), like live delivery: a holder of
  "Manage Email Studio" sees the switch unavailable, with a sentence.
- **A captured email's content is shown only to site administrators** (#429). Anyone else who holds "Manage
  Email Studio" sees each captured email's subject, recipients, what sent it, its state and when.
- **Refused calls to the flow, activity and Blog Pro routes are counted in the access audit** (#429), under
  Forms & Flows, Overview and Blog Pro, like every other CoreX route since spec 117.
- **At a phone's width the role matrix folds into one list per ability** (#424), each state named with its role,
  and its text meets WCAG 2.2 AA contrast in both themes.
- **The token inventory accepts a component's own properties** (#607): a `--corex-*` property a
  package's stylesheet declares resolves for that package only.
- **Each Overview card loads on its own** (spec 118). A card whose data cannot be read says "Could
  not load" with "Try again", never a 0 or another cause, and an administrator reads a reference that
  is also in the PHP error log. The rest of the page still renders.
- **Recent activity reads as sentences** ("Mustafa moved 25 submissions to the trash"), with the
  person's display name and a link to what was changed; the Insights security card and the Access
  audit log use the same sentences. The card's "Audit log" link is gone until a list of all activity
  exists.
- **The Overview's data card lists the site's own data** (form submissions, newsletter subscribers,
  job applications, …) with "Can edit" or "Read only", each a link to it on the Data screen; CoreX's
  logs stay on the Data screen.
- **A readiness notification is raised once** when a check starts to fail and resolved when it
  passes; opening pages no longer adds to its count, and only rewords it in the language of the
  person who opened them.
- **The Development and Staging modes say what happens to email**: kept in Email Studio (on
  Staging, until a mail provider and live delivery are set). They said analytics should be off,
  which CoreX does not do.
- **A kit applied from the Setup Wizard is recorded as applied**, and a site whose wizard applied the
  kit before is recognised from its pages. An apply that failed on a page is not recorded.
- **Insights**: each widget's state has its own chip (an icon and a word: Live, Connected, No data
  yet, Not connected, Needs attention, Could not load) and each widget an icon for its subject; the
  screen is titled "Insights" and the agent card "AI and agent readiness". A forms count that cannot
  be read says "Could not load".
- **Every email CoreX draws wears one frame**: a reply, a form notification, a newsletter email, an Email Studio
  template, an account email. Before: replies had the card design with the Mail settings' logo, accent and footer;
  everything else had a plain wrapper whose logo never showed and whose accent never applied, and a non-contact form
  notification had no frame at all. After: all of them have the site's logo or name in a band, the accent along the
  card's top (the Mail settings' accent, else the theme's `primary` colour), the message on a card, and a footer
  with the site's name, a line saying why the person receives the email ("You receive this email because you wrote
  to Acme.") and links (the privacy page where one is published; Unsubscribe on newsletter mail). Each carries a
  plain-text version that ends with the footer's line, the reason and the email's own links (a newsletter email's
  Unsubscribe and its address). A reply's plain text ends as it did before, with the footer's line only.
- **A template sends what it says.** An email from a template (a flow binding, a route, a resend, a test) leaves
  from the template's From name and From address when they are set, and from Settings → Mail's sender otherwise;
  the From address is now optional. A template saved before this release stored its From and never sent it: it
  keeps leaving from Settings → Mail's sender until it is saved again, and from then from the From it shows. It carries a plain-text part: the one written by hand, or one made from the HTML
  that keeps paragraphs, line breaks, list items and every link's address. A value such as "under <500 EGP" is kept
  whole. An invalid From address or a From name with a line break is refused on save, by name.
- **A site's own design (`corex_email_design`) still draws replies only**, unless it says it accepts another kind.
- **A flow's submitter confirmation with no address to send to** is recorded as "no recipient", not as a failed
  email. **A flow's team notification whose template has nothing to send** goes out as CoreX's own form
  notification, so the admin is still told. One routed by its trigger that no route matches sends nothing, as
  before.
- **A code-defined form's notification on a new site** is drawn in the frame (the contact form through its
  template, every other form through `form-notification`), and without CoreX Mail it is plain text, one answer per
  line. **A site that had form submissions when it updated sends them as before**: the contact form through its
  template, every other form as the same HTML message, with the same HTML without CoreX Mail. Decided once, the
  first time this release runs, and kept (`corex_forms_notification_style`).
- **Email Studio's log** shows a kept email's HTML and plain text ("Show the email"), and a flow's Emails tab names
  each email in words.

### Removed

- **The old Data CSV download** (`admin-post.php?action=corex_data_export`, #429). Nothing in CoreX linked to it;
  exports are made on the Data screen, which applies the export checks for withheld models and personal data.

### Client impact

**Spec 117, abilities that mean something:**

- **Muva and Perego: no administrator loses access.** Anyone who can administer the site holds every
  CoreX ability, and the screens look as before to them.
- **Grants made earlier start to work.** Every request approved in the past and every Allow in the role
  matrix now opens its screen. Before updating, open **CoreX → Access & Abilities**: on the Role matrix
  tab, read the grants list and Revoke what should not stand, and read the grid.
- **Review every Critical ability Allowed for a role that does not administer the site.** "Manage
  access", "Manage operations and security", "Install releases" and "Run dangerous actions" Allowed
  for a role earlier stay Allowed and now open their screens. Only a site administrator could store
  them, and only a site administrator can now allow them again; set to Deny any that should not
  stand.
- **Check for a Deny stored on the Administrator role.** It is kept, ignored, and listed on the Access
  Overview under "Stored but not applied".
- **Blog Pro opens for "Manage Blog Pro"** and site administrators. Editors and writers who used it since
  v0.47.0 need "Manage Blog Pro" allowed for their role.
- **Email Studio opens for anyone granted "Manage Email Studio"** before; check who holds it. Such a person who
  is not a site administrator sees captured emails listed, not their content.
- **Who gains or loses a screen (Muva, Perego).** A person granted "Manage settings" gains Settings, its provider
  test and, with Corex Media on, the library conversion; they never change the delivery provider or live delivery.
  A person granted "See CoreX screens without changing them" gains Overview, Settings and Insights read-only, and
  **not Operations & Security**, which has no read-only view (it opens only for "Manage operations and security").
  The Assistant stays with site administrators ("Access CoreX admin"), so nobody gains or loses it (Muva has it off;
  Perego can adopt it with this release).
- **Only a site administrator can allow a Critical ability, change a role they hold, or decide their own access
  request.** A holder of "Manage access" who is not a site administrator is refused these with a sentence.
- **A bookmark or script that downloaded `admin-post.php?action=corex_data_export`** stops working; export from
  CoreX → Data instead. Search a client repository for `corex_data_export` before updating.
- A client repository carrying copies of CoreX's tests takes the updated
  `tests/Unit/Access/AccessMatrixTest.php`, `AccessPolicyTest.php`, `AccessServiceTest.php`,
  `ScreenAbilitiesTest.php`, `AccessAuditLogTest.php`, `tests/Unit/Retention/RetentionControllerTest.php`,
  `tests/Integration/Access/AccessAuditLogWritesTest.php`, `ScreenAbilitiesAccessTest.php`,
  `tests/Integration/Config/SettingsProvidersTest.php`, `SettingsLockedValuesTest.php`,
  `SettingsSaveChangedOnlyTest.php`, `tests/Support/SettingsScreen.php` (`SettingsSaver::save()` and
  `SettingsPageRenderer::render()` take who is saving or reading) and
  `tests/Integration/Blog/BlogProPermissionMatrixTest.php`, and drops `tests/Unit/Data/DataExportControllerTest.php`
  and `CsvWriterTest.php`. A Settings save refused for want of "Manage settings" now ends in `wp_die` (403).
  Client-guide screenshots of the Access screen go stale.
- **Mizzey** is pinned to v0.42.0 and is not affected until it moves.

**Spec 118, one launch checklist and an honest Overview:**

### Fixed

- **A Settings page whose add-on is off says so** (spec 119, #444): "Corex Media is off. These
  settings apply when it is on." with **Open Add-ons** to its card, and the fields read-only. Guides
  now follows Corex Guides. A page whose add-on is not installed is not listed, and its address says
  it is not available.
- **Every word on Settings can be translated** (#445): titles, labels, help, choices, notices and
  the environment name on Advanced. A unit test fails on a Settings label added without translation.
- **On/off settings are switches** (#445) that say On or Off, as on the Add-ons screen; they still
  save "1" or "0".
- **A web address field refuses a bare word** (#447): "example" was saved as `http://example`.
- **Activity times can be read** (DECISIONS #516): on the Overview's recent activity, the Access audit
  log and the Insights security card, each event's time is drawn in the muted text colour (5.8:1 or
  more, in light and dark) and not the subtle one (about 3:1). The Insights card says the time as the
  Overview does, `10 November 2026 at 7:36 AM` in the site's timezone, not `2026-11-10 07:36` in UTC.
  At 200% text on a phone, an event's summary no longer runs onto its time. The quality checks' seed
  now records three refusals, so CI measures these screens with activity on them.

- **Text enlarged to 200% stays on its own lines on every CoreX screen** (DECISIONS #517). The admin
  shell had no line height of its own and inherited wp-admin's as a fixed 18.2px, so 28px letters ran
  onto the next line. `.corex-admin` now sets `--corex-admin-line-base` (1.4, new), headings and the
  large numbers on Email Studio, the Overview and Insights set `--corex-admin-line-tight` (1.2).
  Screens are up to about 3% taller or shorter: 14px lines gain 1.4px, 12px lines lose 1.4px.
- **Blog Pro's rows keep the name and the count apart on a phone** (DECISIONS #517): "admin1
  published post" is "admin" and "1 published post" again, side by side or on two lines.

- **The Submissions inbox's From and To dates fit on a phone** (DECISIONS #518). The range was two
  columns at every width, so on a phone each date field was wider than its half: it spilled into the
  other date, "From" lay over "To" with text at 200%, and in right to left the From field ran off the
  screen. "To" now goes under "From" when the two do not fit side by side. On the desktop the range is
  never narrower than its two dates, so the To field stays inside the panel; form, status and owner
  give up 4px each at 1280px.

- **`npm run env:start` reads CoreX's wp-env configuration** (DECISIONS #735). The committed file was named
  `wp-env.json`, and `@wordpress/env` only looks for `.wp-env.json`, so the script warned that it found no
  configuration and started a WordPress release with no CoreX plugin or theme. The file is renamed
  `.wp-env.json`, which `wp-env start`, `stop`, `run`, `reset` and `destroy` all find without `--config`.
  Measured against Docker on 2026-12-06: no warning, WordPress 7.3-alpha from trunk, `corex-core`,
  `corex-blocks` and `corex-config` listed as active, ports 8888 and 8889 answering, and `npm run env:stop`
  leaving no container.
  - Found by this measurement: CoreX did not start in that environment. The root `vendor/` folder was not
    mapped into the container, so the three plugins found no autoloader and stayed dormant. Fixed in the next
    entry.
  - The setup guides are corrected to what was measured: wp-env does not match CI, which does not use it; the
    theme is mapped as `theme` and has to be activated; `wp-env reset` replaces `clean`; and the four native
    guides ask for Node.js 22.22.2 or later, as `package.json` does, where they said 20.

- **CoreX starts under wp-env** (DECISIONS #736). `.wp-env.json` mapped three plugins and the theme, and not the
  root `vendor/` folder their classes are loaded from, so WordPress listed the plugins as active and CoreX never
  ran there: `wp corex` was not a registered command. The file now maps what the root autoloader names, at the
  paths it has in the repository: `vendor/`, `packages/cli` and `addons/` under `wp-content/`, `corex-forms` as a
  fourth active plugin (a core provider is in it), and the theme as `corex`. It also maps `composer.json` and
  `composer.lock`, so `npx wp-env run cli --env-cwd=wp-content composer install` writes `vendor/` with no PHP on
  the host.
  - Measured against Docker on 2026-12-06, starting with no `vendor/` folder: the start, Composer in the
    container (83 s), `wp theme activate corex`, then `wp corex doctor` passes, the tests site answers
    `wp corex` too, `corex/v1` is a REST namespace, CoreX's tables exist, three CoreX admin screens answer 200 with no PHP notice, and no
    `debug.log` is written.
  - `tests/wp-env-config.test.js` fails when `composer.json` autoloads from a folder the file does not map.
  - The add-ons are mapped for their classes and are not activated; the theme is activated by hand. The wp-env
    guides give the steps as they were run.

### Security

- **Six dependency advisories are closed, and the `glob` 7 exception is deleted**
  ("Validate dependency advisories" passes again). Two ship to sites, so a client that runs `composer update`
  picks them up:
  - `setasign/fpdi` 2.6.8 to 2.6.12 (PKSA-1fxj-39k4-szvc and PKSA-f9nt-2wxy-64rf; `mpdf/mpdf` asks for `^2.1`) and
    `vlucas/phpdotenv` 5.7.0 to 5.8.1 (PKSA-z26z-pvg7-6wn1 and PKSA-w814-cy5q-nwjc; `^5.6` in the root and in
    `plugins/corex-core`). Neither constraint changes.
  - `semver` (GHSA-rfgr-cjwv-66j6, ReDoS in range parsing; build and test tooling only): each copy moves to the patched
    release of its own major, 5.7.2 to 5.7.3, 6.3.1 to 6.3.2 and 7.8.5 to 7.8.6, in the root and in the docs site. No
    parent's range changes.
  - `parse5` (GHSA-wp8c-jm64-5g84, denial of service; build and test tooling only): the docs site takes
    `hast-util-from-html` 2.1.0 and `hast-util-raw` 9.2.2, which ask for `parse5` 8, so `parse5` goes from 7.3.0 to
    8.1.1 and `entities` from 6.0.1 to 9.0.0. In the root, `jsdom` 26 (under Jest's environment) asks for `parse5`
    7 and no release of it does otherwise, so a root `package.json` override takes `parse5` `^8.1.1`; the whole
    Jest suite passes on it (162 suites) and the docs site builds (59 pages).
  - The `glob` 7 exception (GHSA-c6wh-w8c3-cv3g) is deleted: the advisory now covers only `glob` 14.0.0 to 14.0.5, so
    7.2.3 is not affected. The policy file holds no exception.
- **Three `css-what` advisories are closed with its patched release** (DECISIONS #743; GHSA-2xp8-p559-r942,
  GHSA-4x64-245j-54h4 and GHSA-9j36-46c5-8qff, moderate, published 2026-12-10). Both npm trees take `css-what`
  8.1.0 through an override, in place of 6.2.2 (root, under `svgo` 3 and `css-select` 5) and 7.0.0 (docs site, under
  `svgo` 4 and `css-select` 6). "Validate dependency advisories" passes again.
- **The four `simple-git` advisories are closed: `@wordpress/env` 12 is installed and their exceptions are
  deleted** (DECISIONS #734; GHSA-x6jw-m9v5-85vh and GHSA-v5rq-49vh-5v5c, critical; GHSA-g4wm-2vf7-vfgr and
  GHSA-858h-whjf-mvg5, high). They had been bounded since 2026-10-07 because the fix is in `simple-git` 4 and
  `@wordpress/env` 11 could only run `simple-git` 3. `@wordpress/env` goes from 11.16.0 to 12.3.0, which depends
  on `simple-git` `^4.0.2`: the tree now holds `simple-git` 4.2.0 and no 3.x. The WordPress Playground packages
  under it move from 3.1.47 to 3.1.67 with it. One exception is left in the policy file, `glob` 7.
  - No CI job runs wp-env, so it was measured by hand against Docker, on 11.16.0 and again on 12.3.0:
    `wp-env start --config wp-env.json` cloned `WordPress/WordPress#master`, activated the three mapped CoreX
    plugins and answered on ports 8888 and 8889, `start --update` fetched again, and `stop` left no container.
    The plugin and theme lists were the same on both versions.
  - `@wordpress/env` 12 requires Node.js 22.13 or later (its `engines` field). CoreX already asks for 22.22.2; the wp-env setup guide,
    which still said 20, is corrected.
  - The 183 built files are byte-identical before and after.
  - Found by that measurement: `npm run env:start` passed no `--config`, and wp-env looks for `.wp-env.json`, so
    it started a WordPress with nothing of CoreX mapped, on 11 and on 12 alike. The file is renamed in this
    release (DECISIONS #735, under Fixed).
- **Thirteen dependency advisories published from 2026-12-01 to 2026-12-04 are closed or bounded**
  (DECISIONS #732). They failed "Validate dependency advisories" on every pull request
  from 2026-12-01. All are in build, test or local-development tooling.
  - Patched releases inside the ranges already asked for: `cross-spawn` 7.0.6 to 7.1.2 (GHSA-ghv9-86vm-4v8m,
    critical, and two high: command and argument injection on Windows), `minimatch` 11.0.5 to 11.0.10, `glob`
    14.0.4 to 14.0.7, `terser` to one 5.51.4, `http-proxy-middleware` 4.2.0 to 4.2.2, `fast-xml-parser`
    5.12.0 to 5.12.1, `ws` 7.5.13 to 7.5.14. The floors of the `glob` and `minimatch` overrides are raised to
    the first patched releases, `^14.0.6` and `^11.0.8`.
  - One new root `package.json` override, `ws@>=8.0.0 <9.0.0`: `^8.23.0` (GHSA-37g9-w4hg-h9qr, high):
    `@php-wasm/node` and `@php-wasm/xdebug-bridge`, under `@wordpress/env`, pin 8.21.0 exactly. PHP inside
    `@php-wasm/node` was run on 8.23.1 and reached a local server through it.
  - Of the 183 built files, 181 are byte-identical. The assistant block's `view.js` and `view.asset.php` change
    by one version string each, because the build mixes terser's version into the address of the chat script
    `view.js` loads on demand. No minified code changes.
- **`glob` 7 is a bounded exception** (GHSA-c6wh-w8c3-cv3g, moderate): the only patched release is 14.0.6, and
  `npm-packlist` 3, which `@wordpress/scripts` requires, needs glob 7's callback form. It never passes the
  `ignore` option the defect is in, and only `wp-scripts plugin-zip` loads it, which CoreX does not run. Review
  by 2027-02-28.
- **Seven dependency advisories published from 2026-09-18 to 2026-11-09 are closed or bounded**
  (DECISIONS #514). They failed "Validate dependency advisories" on every pull request from 2026-11-09.
  All are in build, test or local-development tooling; the 169 built files are byte-identical before and
  after. Root `package.json` overrides:
  - `qs` floor raised to `^6.16.1` (GHSA-6pq8-jhm2-2vcw): 6.16.0 to 6.17.1;
  - `glob` 9 to 14 moved to `^14.0.2` (GHSA-3g3m-2fjr-6pw4): Jest, `test-exclude` and `rimraf`
    now get 14.0.4;
  - `minimatch` 7 to 11 moved to `^11.0.1` (GHSA-g3hv-75wg-m249): one 11.0.5 for every consumer
    that asked for 9.x or 10.x; the 3.x copies ESLint 9, its plugins and glob 7 ask for carry no advisory and stay;
  - `isomorphic-git` `^1.38.6` (GHSA-9qw7-j9xw-fv9c, high; GHSA-cw2g-2vwq-88w6; GHSA-96wc-2m84-2cj7):
    1.37.6 to 1.44.12. Nothing loads the installed copy: `@wp-playground/storage` (under `@wordpress/env`)
    bundles its own isomorphic-git code, which this override does not change.
- **`deepmerge` is a bounded exception** (GHSA-gcqx-w48m-w2h4, low): 4.3.1 is the latest release and
  has no fix. Jest merges its configuration with it, and that configuration is written in this repository; the `@wordpress/*`
  packages that also ask for it are never bundled. Review by 2027-01-31.

### Client impact

**Checkboxes and radios (DECISIONS #515):** every CoreX admin screen's checkboxes and radios change
look, from WordPress blue to CoreX brass, on Muva, Perego and any site that takes this release,
including add-on screens inside the CoreX shell (`.corex-admin`), such as CoreX → Assistant (PR #449).
Nothing is stored or posted differently. Client-guide screenshots that show a checkbox go stale. A
client stylesheet that drew its own checkbox inside `.corex-admin` with `appearance: none` now meets
the shell's rule and needs a more specific selector to keep its own look.

**Spec 118, one launch checklist:**

- **Muva**: the owner sees a new Overview (four state tiles, a two-group checklist, activity as
  sentences, its own data only) and the same checklist on Operations & Security and the Dashboard
  widget. Muva runs without a kit, so no kit row counts against it. Nothing new blocks going live:
  only the six hardening checks can, as before. Its open readiness notices get one more occurrence on
  the first page opened after the update, then stop growing. Client-guide screenshots of the Overview,
  Operations and Insights go stale.
- **Perego**: the same new screens. It has no Corex Mail, so "Test email sent" reads "Needs Corex
  Mail" and is not counted. The kit row reads Done if its wizard applied the Company kit (recognised
  from the kit's pages, nothing applied again).
- **Mizzey**: not on this release (pinned at v0.42.0); nothing changes until it moves.
- **A client repository that carries copies of CoreX's tests** takes the updated
  `OverviewModelTest.php`, `SetupWizardCompletionTest.php` (the kit's unused `LaunchChecklist` class is
  removed) and the specs that name "Readiness & Insights" (now "Insights"). Code that implements
  `Corex\Notifications\NotificationService` or `NotificationRepository` adds `reword()` /
  `rewordByDedupKey()`; no client site implements either.

**Spec 120, emails that send what was designed:**

- **Muva**: its leads and briefs are finished messages and are sent exactly as before (same subject, body, From,
  Reply-To and attachment, no frame, no added plain text). Its inbox replies stay in its own design: its
  `corex_email_design` filter is a reply design and is given nothing else. Email Studio gets the four default
  templates as **drafts**, bound to nothing; nothing it sends changes. A template it made in Email Studio before the
  update keeps leaving from Settings → Mail's sender, as today, until somebody saves it again: check its From name
  and From address before saving it, since from then it leaves from them (an address FluentSMTP has no connection
  for is not delivered). Its code-defined form notifications are sent as before: it has submissions, so the update
  keeps them as they were.
- **Perego**: its form, comment, careers and reply mail are finished messages and are sent as before, with the same
  From (info@, noreply@, contact@), Reply-To and single HTML part, so FluentSMTP routes them as it does now. Its
  renderer may start passing its text version as `plainText` when its session chooses; until then nothing changes.
  It gets the four default templates as drafts. As for Muva, a template it made in Email Studio before the update
  keeps leaving from Settings → Mail's sender until it is saved again; check its From first, as FluentSMTP routes
  on it. Its code-defined form notifications are sent as before, the same HTML body on the `wp_mail()` path it uses
  without CoreX Mail.
- **Mizzey**: pinned to v0.42.0; not affected until it moves.
- **Email Studio's log** names the provider of an email refused because the site is not set up to send
  `delivery-not-set-up` (it was `delivery-policy`, still the name for an email refused for any other reason).
- Neither Muva nor Perego runs corex-newsletter or corex-profile, so the newsletter and account emails do not reach
  them. On a site that does, the new templates are drafts after the update: switch them on in **Email Studio →
  Templates** (open one, then **Activate latest draft**); until then the site sends what it sends today.
- **Code that constructs `ReplyComposer`, `TemplateRenderer` or `EmailTemplateService` by hand** takes an
  `EmailFrame` in place of the removed `Corex\Email\Template\Layout`. No client site does.

**Spec 119, Settings that save what you changed:**

- **Muva** and **Perego**: owners find Settings as pages under Settings in the CoreX rail, with a
  save bar, instead of nine tabs; links to `&corex_tab=` still open the right page. No stored value
  is changed or written by the update. Both have Guides off, so their Guides page becomes read-only
  with a link to Add-ons. Both have Corex Media on and gain "Convert existing library"; nothing runs
  until an owner starts it. A saved secret gains Remove; nothing is removed until an owner presses
  it and saves. A value their host's `.env` sets shows as locked (their `.env.example` files hold
  only `APP_NAME` and `APP_ENV`, neither a Settings field). A client repository that carries copies
  of CoreX's tests takes the updated `tests/Unit/Config/AdminScreenVisualContractTest.php` and
  `tests/Unit/Media/MediaRegenerationJobTest.php`.
- **Mizzey**: not on this release (pinned at v0.42.0); nothing changes until it moves.

**The admin shell's line height (DECISIONS #517):**

- **Muva** and **Perego**: every CoreX admin screen is up to about 3% taller or shorter; nothing
  stored changes. Client-guide screenshots of CoreX screens may show slightly different spacing. A
  client stylesheet that set a line height on a CoreX admin element keeps it.
- **A client repository that carries copies of CoreX's tests** takes the updated
  `tests/e2e/quality/known-failures.json` (one entry fewer, one note longer).

**The inbox's date filters (DECISIONS #518):**

- **Muva** and **Perego**: on a phone the inbox's filter panel is one row taller, "To" under "From";
  nothing stored changes. A client stylesheet that set columns on `.corex-inbox__dates` or
  `.corex-inbox__filter-grid` must say so again: the range is now a wrapping row, and the filter grid
  has four columns where it had five.
- **A client repository that carries copies of CoreX's tests** takes the updated
  `tests/e2e/quality/known-failures.json` (one entry fewer).
- **Mizzey**: not on this release (pinned at v0.42.0).

**Spec 129, CoreX Assistant:**

- **Every site**: nothing shows and nothing is sent anywhere until an owner activates CoreX Assistant on
  Add-ons, turns on **Show the assistant** on CoreX → Assistant and saves a key. A client repository that carries copies of CoreX's tests
  takes the updated `tests/Integration/Operations/MaintenanceClosesSubmissionsTest.php` (the chat route is
  one Maintenance closes) and the regenerated `specs/057-brand-tokens-logo-system/inventories/*.json`.
- **Perego** runs its own copy (its spec 058 with revision 2, released 2026-11-09 and switched off). This
  add-on now does what that copy does, so Perego can adopt it with this release: activate it; on CoreX →
  Assistant enter the same keys (or `ASSISTANT_*_KEY` in `.env`, deleting any `PEREGO_AI_*` constants), the
  service order and switches, the limits, the booking hours (every day 9:00 to 23:00, Africa/Cairo, 30-minute
  slots, 2 hours' notice, 7 days), the image and each language's name, welcome and suggestions; add `ar` with
  `corex_assistant_languages` and Riyadh, Dubai and Cairo with `corex_assistant_preview_zones`; return
  its `AgentProfile` knowledge from a `KnowledgeProvider` on `corex_assistant_knowledge_provider`; move the
  rest of its `AssistantContent` copy into `corex_assistant_strings`, its Gulf Arabic rules into
  `corex_assistant_voice`, its Gulf-first
  country order into `corex_assistant_phone_countries` and its colours into `--corex-assistant-*`; then
  remove its own assistant route (`perego/v1/assistant`), block, settings screen, callback form, its
  `RequiredForChannel` rule and the callback branch of its mail listener, in one change, so two buttons never
  show. Its old `perego_assistant_*` options can then be deleted. Its stored callbacks
  stay in the inbox under `perego-assistant-callback`. To keep its branded team email for callbacks, it
  returns its own mail listener from `corex_assistant_callback_listeners` (and matches the new slug
  `corex-assistant-callback` in it); otherwise the team gets CoreX's form notification.
- **Muva**: no change unless its owner turns the assistant on.
- **Mizzey**: not on this release (pinned at v0.42.0); nothing changes until it moves.

**Spec 129 slice 3, a time asked for once (DECISIONS #617 to #619):**

- **Every site**: nothing changes until the assistant is on with booking hours. Then a picked time is hidden
  from other visitors until its request is binned or deleted. The rows are `corex_assistant_slot_<seconds>` in
  the options table, never autoloaded.
- **A site with its own callback listeners** (`corex_assistant_callback_listeners`): CoreX now adds
  `Corex\Assistant\Forms\SlotClaimListener` after its storage listener and again last, whatever the filter
  returns; nothing to change. A listener that reads `time` gets the site's line; one that read `slot` as `2026-11-12T16:00:00.000Z` now gets
  `2026-11-12T16:00:00Z` (`Corex\Assistant\Booking\SlotMoment::read()` reads both).
- **A site that words the chat with `corex_assistant_strings`**: a new key, `slotTaken`, is said when a time
  was just taken; add it in each language the site words.
- **A form defined in code**: nothing to change. `prepare()` returns the answers unchanged unless the form
  overrides it. A listener that threw to stop the ones after it no longer stops them: refuse in `prepare()`, or
  leave those listeners out of `listeners()`. A site that registered a rule of its own named `required_if` must rename it: the name is now
  taken, and registering it again throws.
- **Perego**: when it moves to the add-on, its `perego_slot_free` rule (`Forms/Rules/SlotFree.php`), its
  `Assistant/BookedSlots` option and the `slot_taken` branch of its own hand-off go with the rest of its copy;
  the add-on does the same, with the race and the binned request handled. Its booked times stay in its own
  option and are not carried over: a time a Perego visitor asked for before the switch can be offered again.

**The wp-env configuration file (DECISIONS #735, #736):**

- **Muva, Perego and Mizzey**: nothing on a site changes; `.wp-env.json` is a file of the framework's repository
  and is in no release package. `make:site` generates no wp-env configuration, so no client repository holds the
  old name through CoreX.

**`@wordpress/env` 12 (DECISIONS #734):**

- **Muva, Perego and Mizzey**: nothing on a site changes; `@wordpress/env` is a development tool and nothing
  under `node_modules` ships. A developer who starts wp-env in a client repository needs Node.js 22.13 or later
  (CoreX already asks for 22.22.2) and should run `npm ci` after the update, so that `simple-git` 4 replaces 3.

**Dependency advisories (DECISIONS #732):**

- **Every client**: no page, setting or stored data changes, and there is no upgrade step. On a site that runs
  the assistant add-on, a visitor's browser fetches the assistant's two
  scripts once more after the update, because their version strings changed; the code in them did not. A client
  repository takes the lockfile, the overrides and the policy file with the framework update; "Validate dependency
  advisories" runs in CoreX's repository only, so it has nothing to keep in step by hand. A developer on Windows
  should run `npm ci` after updating: the three `cross-spawn` advisories are about Windows.

**Dependency advisories (DECISIONS #514):**

- **Every client**: nothing changes on a site. The overrides
  and the lockfile touch only build, test and local-development tooling, and the built files are
  byte-identical. A client repository that copies CoreX's root `package.json` overrides takes the four
  new or changed entries with it, or its own "Validate dependency advisories" run reports the same
  advisories.

The docs site is built for the address GitHub Pages serves, and checked after every deploy, and it moved to
`https://corex-docs.mustafashaaban.com/` on 2026-12-22 (spec 130, DECISIONS #622).

### Changed

- **The docs build follows the Pages address.** `.github/workflows/docs.yml` builds the site for the address
  Pages reports, so the custom domain `corex-docs.mustafashaaban.com` takes effect at the next run once it is set
  in the repository's settings. After every deploy, `scripts/check-docs-host.mjs` checks that the published
  pages, styles and search load, that HTTP is sent to HTTPS and, after the move, that old `github.io/corex/`
  addresses redirect to the same page.
- **The admin's docs links go to the new address** (slice 2): `Corex\Config\Docs\DocsUrl` falls back to
  `https://corex-docs.mustafashaaban.com` when a site sets no `docs.base_url`. A docs build with neither
  `COREX_DOCS_SITE` nor `COREX_DOCS_BASE` set is made for that address too, served from the domain's root.

### Client impact

- **Muva, Perego and Mizzey**: nothing to do. The admin's docs links open the new address; a site on an older
  release keeps its `github.io/corex/` links, which redirect to the same page. A site that sets `docs.base_url`
  sees no change. A repository that builds its own copy of the docs for a `/corex` subpath without setting
  `COREX_DOCS_BASE` now sets it to `/corex`.

## [0.48.1] - 2026-10-25

A release installed from your machine with one command, and CoreX's abilities visible to MCP agents (spec 123,
User Stories 1 and 4; DECISIONS #500, #508, #512, #513).

**Read Client impact before updating.** Nothing changes on a live site until its `wp-config.php` defines
`COREX_ALLOW_RELEASE_PUSH`, or until the MCP Adapter plugin is installed. This release itself is installed from
the Releases screen, as before: it is the first one whose routes accept the command.

### Added

- **A release can be installed from your machine with one command, with no browser** (spec 123, User
  Story 4; DECISIONS #512, #513). `npm run release:push -- --client=<name>` builds the client's package with
  `build:dist --zip`, sends it to the site in parts, installs it through the Releases routes with the
  Releases screen's own client code, then checks that the site runs the new version and its home page
  answers. `--package=<file>` sends a package already built. On a failure after the release was put in
  place it prints the recovery link and the way back, and `--resume` goes on with an installation a run
  did not finish, carrying the installation's key it kept. Guide:
  `docs/en/05-deployment/releases-from-your-machine.md`.
  - Every Releases route now accepts a request signed in with an **Application Password** in place of the
    screen's nonce, only on a site whose `wp-config.php` defines `COREX_ALLOW_RELEASE_PUSH` as `true`,
    only over HTTPS (or on a `local` site), and only for an account that may install releases. Without
    the constant every such request is refused with `push_off`. A request signed in by cookie still
    needs the nonce.
  - The release history and the activity log name the Application Password a release was installed
    with.
  - This supersedes DECISIONS #502 (an Application Password on the three upload routes only).

### Changed

- **CoreX's abilities are visible to MCP agents** (spec 123, User Story 1; DECISIONS #500, #508).
  `corex/site-info` and `corex/list-blocks` now set `meta.mcp.public`, so the official MCP Adapter's
  default server lists them. Before this, an agent connected to a CoreX site saw only WordPress's own
  `core/*` abilities, and asking for `corex/site-info` answered "not found".
  - Both stay on the Abilities REST routes.
  - Both are marked read-only and safe to repeat.
  - Both still need `edit_posts`, because `corex/site-info` carries the CoreX version, which spec 111
    keeps out of every public page.

### Security

- **Ten dependency advisories published since 2026-10-23 (twelve findings) are closed with patched
  releases.** They failed "Validate dependency advisories" on every pull request opened since. Each
  patched release sits inside the range its parent already accepts, and the lockfiles change only those
  entries:
  - root: `body-parser` 1.20.6 to 1.20.9 (and 2.3.0 to 2.4.0 under `webpack-dev-server`, with
    `content-type` 2.1.0), `fast-uri` 3.1.8 to 3.1.9, `serialize-javascript` 7.0.7 to 7.1.4, `zod`
    4.6.5 to 4.6.7;
  - docs site: `undici` 8.10.2 to 8.12.3, `zod` 4.5.4 to 4.6.7.
- The `braces` exception (GHSA-vfj7-8cjw-p6xm) is removed: GitHub withdrew the advisory on
  2026-10-23, and the policy refuses an exception that matches no advisory. No exception is added.

### Client impact

- **Installing releases with one command (Muva, Perego, any client site).** Nothing changes on a site until
  its `wp-config.php` says `define( 'COREX_ALLOW_RELEASE_PUSH', true );`; until then the Releases routes
  refuse every Application Password, and the Releases screen works as before. To use it:
  1. install **this** release from the Releases screen, as now: the release running on a site decides who
     may use its routes, and older ones accept only the screen;
  2. add the line to the site's `wp-config.php` (beside `COREX_ALLOW_RELEASE_INSTALL` on a host that sets
     `DISALLOW_FILE_MODS`);
  3. make an Application Password (Users > Profile) for an account that may install releases, ideally one
     kept for this;
  4. put `{"site", "user", "application_password"}` in `~/.corex/release-push/<client>.json`, outside the
     repository;
  5. run `npm run release:push -- --client=<client> [--with-plugin=<folder>]` from the client repository,
     after any build step of the client's own (Muva runs `sites/muva/deploy/package.mjs --keep` first, or
     wires both into one script of its own).
- **Muva and Perego**: nothing changes until the MCP Adapter plugin is installed on the site. Then
  any signed-in agent sees `corex/site-info` and `corex/list-blocks` listed (the adapter's discovery
  checks no permission), and an author or above can run them. The dependency updates are lockfile
  entries for build, test and docs tooling; no CoreX plugin or theme source imports any of them.
- **Mizzey** is pinned to v0.42.0 and is not affected until it moves.

## [0.48.0] — 2026-10-23

The rest of the CoreX revamp's stage 0 and its first quality release: mail stays where it should
(spec 113, R0.2, DECISIONS #381 to #385), screens that tell the truth (spec 114, R0.3, #390 to
#398), kit and public page safety (spec 115, R0.4, #400 to #407), and quality checks on every
release (spec 116, R1.1, #410 to #419).

**Read Client impact before updating.** Four things can change on a live site:

- A site whose `.env` says `APP_ENV=local`, `development` or `staging`, or whose operations mode is
  Development or Staging, now keeps its mail in Email Studio instead of sending it. Check both
  before updating.
- Kit pages that still reference the stats or testimonial patterns lose those two sections for
  visitors until someone edits them, and pattern buttons with no Brand action link or contact
  page are hidden. Perego runs the Company kit: check its pages.
- The bookings, careers and newsletter routes now judge a reCAPTCHA v3 token by its action,
  hostname and score: a site's own form must request its token under the route's action.
- The Overview, Security Center and Insights now say what is true, so some rows that read "Done"
  or "Hidden" may now read "Not set", "Off" or "Not configured".

### Added

- **Quality checks on every release** (spec 116, R1.1 of the CoreX revamp). A new CI job,
  **Quality checks**, opens every CoreX admin screen and tab and every theme template in eight
  cells (375 and 1280px, light and dark, left to right and right to left) on a WordPress with the
  Company kit applied. It checks for sideways scroll, WCAG 2.2 AA (axe-core, contrast and target
  size included) and raw developer keys. At phone width it checks tables, 44px controls, the rail
  and text at 200%. It also checks focus and Escape, reduced motion, the empty, loading, failed and
  refused states of every screen, untranslated words (a pseudo-locale run) and a front-end budget:
  layout shift, image sizes, lazy images, CoreX bytes per page, and block assets only where the
  block is. What `main` showed when the checks were written is in
  `tests/e2e/quality/known-failures.json`, each entry with the story that fixes it. A new defect
  fails the job. `node scripts/quality-known-failures.mjs` prints the list.
- **The admin's colour tokens are checked for contrast**, dark and light, before any browser opens
  (`ContrastMatrixTest`).
- **A PHP translation lint** (`php scripts/i18n-lint.php`), the **product completion audit**
  (`npm run audit:completion`) and the **admin read and form budgets**
  (`composer test:performance`) run in CI. The translation template `corex.pot` is generated on
  every pull request and attached to every published release.
- **A client merge check** (`scripts/client-merge-check.mjs`) merges a release candidate into a
  throwaway clone of a client repository. It names a conflict in a file the client records as a
  local edit, runs the client's suites and writes a report for the release record. CI proves it on
  a generated client site.
- **`wp eval-file scripts/clean-test-residue.php`** lists and, when told to, removes the
  submissions test runs left on a development site. It refuses a production site.

### Changed

- **One setting decides whether a site is a development site** (spec 113). `APP_ENV` in `.env`, a
  value the network locks or the `corex_app_env` option decides first, and locks the operations
  mode (the Operations screen says what locks it and offers that environment's mode, Coming soon
  and Maintenance); then the operations mode; then WordPress's environment type, where `local` now
  counts as Development. A site in Coming soon or Maintenance stays closed to visitors whatever
  `APP_ENV` says.
  Email Studio, Insights and the Settings diagnostics show the same answer and where it comes from.
- **Mail stays on a development or staging site** (spec 113). Every email, from every CoreX path,
  from WordPress and from other plugins, is captured into `Email Studio → Delivery logs`, named by
  what sent it ("Form notification", "Newsletter: new post", "WordPress: password reset",
  "Other: wp_mail"), and nobody receives it. Staging sends for real once a provider is set and
  live delivery is on. A switch on the Email Studio overview, **Capture only CoreX mail**, lets
  WordPress's and other plugins' mail through. Without CoreX Mail active, such an email is not
  sent and is recorded in the activity log. **A production site, and a site in Coming soon or
  Maintenance with no development or staging `APP_ENV`, sends exactly as before.**
- **A flow's "Run marked test" holds its emails on every site** (spec 113), production included:
  the result lists each with a link to it in Email Studio, and the Test tab says so before the
  button is pressed.
- **Email Studio says on every tab what happens to mail on this site**: delivered for real,
  captured, or blocked, with live delivery, the provider, what decided, and any kind of email that
  does not follow it.
- **Email Studio's log shows the newest mail first** however many emails are stored, the overview
  counts say they are of the last 100 emails, and captured and held emails are deleted after 30
  days (they were kept forever).
- **The Overview shows only true states** (#390). Brand reads "Done" only with a company name and a
  logo, otherwise "Not set" with a link to Brand settings. Insights / PageSpeed reads "Connected"
  only with a saved key whose last run completed, "Key saved, not checked yet", "Keyless (shared
  quota)", or "Error" with the reason after a failed run. Captcha reads "Not configured" for None
  or Honeypot and when the captcha add-on is off. Spam protection says "Honeypot only" or
  "Honeypot and <provider>". Login protection reads the Security Center, and hardening has a row
  of its own. A fact that cannot be read says "Could not check".
- **"Default login endpoints: Hidden" only when they are** (#391). The Security Center row reads
  "Reachable" while login protection or hiding is off, and "Recovery active: the default login is
  reachable" while `COREX_LOGIN_UNGUARD` is set, with how to end recovery. The login guard, the
  Security Center and the Overview ask one rule.
- **A PageSpeed run that could not run shows an error, never a grade** (#392): "Could not run",
  the reason and Retry, with no score. Failed runs stored by earlier releases as 50/D are shown as
  failures with their message; none is deleted.
- **Insights security events are complete** (#393). Operations-mode changes, refused visits to
  CoreX screens (one event per counted entry), sign-in lockouts and access-request decisions are
  in the activity log, and the card shows the newest five of them whatever else happened, and from
  when it has records. Events from before the update stay in their own logs.
- **The Add-ons screen reports what really happened** (#395). A failed activation shows WordPress's
  reason, leaves the add-on off, writes no feature flag and shows no kit prompt. An add-on active
  for the network ("Managed by the network administrator") or installed as must-use ("Must-use:
  always on") has a switch that cannot be used. Each enable and disable is in the activity log.
- **The login screen shows no single sign-on option** (#396), whatever the stored setting says, and
  Settings → Brand no longer offers "Enable SSO login section". The stored value is left in place.
- **Blog Pro says plainly that it does not count readers yet** (#397). Without reading data it shows
  one line instead of the reading-signals panel and the period line, and the Sharing card is gone.
- **Dependency advisories of 2026-10-22**: the docs site takes astro 7.3.3 (GHSA-mpr7-6m5w-76rw,
  low), and the `sprintf-js` exception is removed because GitHub withdrew its advisory
  (GHSA-hp3w-g68c-fv3c). Development dependencies only; no package ships them.
- **A browser test run cleans up after itself.** It prints the site it will write to, refuses one
  in Production mode served from a real host name, removes the submissions it made and fails if it left any
  without a test's marker. The test fixture plug-ins say "Test fixture" where a person sees them.
  **`COREX_BASE_URL` has no default any more**: `npm run test:e2e` and `npm run test:quality` refuse
  to start until it names the site to test (it used to fall back to `http://corex.local`).
- **A Client impact section names each running client site**, Muva, Perego and Mizzey, or says
  that no client site is affected. The changelog test enforces it from this release on.
- **The completion audit's "coming soon" rule** no longer matches the name of the Coming soon
  mode, only a promise ("(coming soon)", "is coming soon"), and the audit reads every folder
  CoreX ships instead of a list that left most add-ons out.
- **In CI, a failing linter no longer stops the audit, the unit tests and Jest** in the same job,
  so one run reports every failure.
- **A reset gives back the pages the owner had** (DECISIONS #400).
  - Applying a kit now records each page it replaces or adopts (title, content, template, status)
    and the site's front-page settings before it changes them.
  - `wp corex reset` restores those pages with the same ID and address instead of deleting them,
    and puts the front page back.
  - A page replaced before this release, with nothing recorded, is kept as it is and listed as
    "kept: no earlier version recorded".
  - `--dry-run` lists each page as created (will be removed), replaced (will be restored) or
    adopted (will be emptied).
- **The setup wizard says what it records** (DECISIONS #401). It no longer says it backs the site
  up. The Backup step lists the pages the plan will record, recommends a full backup with the host
  or a backup plugin, and keeps Apply off until the person confirms they have one.
- **Shipped patterns make no claims for the site** (DECISIONS #402, #403).
  - The stats, testimonial and logo-cloud patterns are marked as samples. A visitor sees nothing of
    them until someone changes them in the editor; an editor sees them labelled "Sample: replace
    before publishing".
  - The theme's header, footer and mega-menu patterns link to the site's real pages or show the
    label as text, and take contact details from Brand settings or leave them out. No shipped
    pattern links to `#` any more.
  - A build check fails when a pattern gains an invented figure, an example address, a 555 number
    or a link to `#`.
- **The front-page hero can be read and its buttons used** (DECISIONS #404). The hero heading is
  readable against the hero in the light and dark palettes. The hero and call-to-action buttons
  stand apart from their section and link to the brand's primary action link or, without one, the
  site's contact page; with neither, they are not shown. Heading colours elsewhere are unchanged.
- **The flow editor never loses edits without asking** (DECISIONS #405).
  - The header says "Unsaved changes" or "All changes saved".
  - Back to flows, Publish, Move to draft, Close and Run marked test ask to save first, so what is
    published or tested is what is on screen.
  - Leaving the page with unsaved changes raises the browser's warning.
  - The Test tab says which version it tests.

### Fixed

- **Email Studio's tabs fit the screen.** A wide delivery log made every tab wider than the page,
  cut off at its edge.
- **Saving Settings changes only what was changed** (#398). A save wrote every field of every
  section, and saved the switches of an add-on that was off as off: saving Brand with Corex Media
  off switched WebP conversion off. Now a section whose add-on is off or not installed is not
  written, and a field is written only when its value was changed.
- **The captcha "Test verification" button appears** (#394). It looked for a field id the Settings
  form does not use and was loaded on a screen name WordPress does not give the Settings screen.
  It now sits under the secret key field once a provider and both keys are saved, and says the
  provider's answer in words (works, wrong key, a key missing, cannot reach the provider) in a
  region a screen reader announces; until then the field says what is needed.
- **Visitors can register, subscribe, request a call and apply for a job when a captcha provider is
  on** (DECISIONS #406).
  - With Turnstile, hCaptcha or reCAPTCHA v3 set up, these four routes refused every visitor for a
    check no form showed.
  - The account registration form and the newsletter signup block now carry the provider's check
    and send its token.
  - The routes answer "Please complete the check before sending." or "The check failed. Please try
    again.", and store and send nothing without a passed check.
  - A site's own call request or job application form carries the check through
    `Corex\Security\FormChallenge`; the bookings and careers READMEs show how.
- **The captcha provider's script is printed on the page** (DECISIONS #407). It was queued after
  WordPress had printed the footer's scripts, so it never reached the page. This affected
  corex-forms' protected forms too.
- **The slug fields of a new flow and of an Email Studio template check what is typed again.** Their
  pattern was invalid under the rules browsers now compile a `pattern` with, so the browser ignored it
  and logged a console error. An unescaped `-` in a character class is now escaped.

### Client impact

- **Before updating a live site, check two things**: its operations mode (CoreX → Operations &
  Security) is Production, Coming soon or Maintenance, and its `.env`, if it has one, does not say
  `APP_ENV=local`, `development` or `staging` (`.env.example` ships `APP_ENV=local`). Either one
  makes the site keep its mail in Email Studio instead of sending it.
- **Production mail is otherwise unchanged.** A client site whose code sends through the `Mailer`
  seam, with no provider and live delivery off, keeps sending.
- **Local and staging copies start capturing mail**: a copy whose operations mode is Development or
  Staging, or whose WordPress environment is `local`, `development` or `staging`, keeps its mail in
  Email Studio instead of sending it. Check a copy's mail there after updating.
- **Muva and Perego**: their production sites send as before if the two checks above hold; their
  local copies keep their mail. **Mizzey** is pinned to v0.42.0 and is not affected until it moves.
- **A test that spies on `wp_mail()` on a development install** now sees mail kept before
  `wp_mail()`: CoreX's own test helper `tests/Support/MailDelivery.php` gains a `DELIVER` mode for
  tests that exercise production sending. A client repository that carries copies of CoreX's tests
  takes the updated helper.
- **Nothing to do for the screens.** Owners of both client sites read different, accurate rows on
  Overview, Operations & Security, Insights and Blog Pro. Muva's captcha test button appears. Muva
  has no PageSpeed key, so its Insights shows "Could not run" with the reason instead of a D.
- **Check the image conversion switches if Corex Media was ever off on a site.** Values already
  switched off by the old save are not repaired. Open CoreX → Settings → Media and read "Convert
  uploads to WebP", "Convert JPEG uploads" and "Convert PNG uploads"; turn back on any the owner
  wants and save. Muva and Perego both have Corex Media on, so their values were not hit.
- **A login screen where an owner had ticked the single sign-on box loses a button that did
  nothing.** A client repository that carries copies of CoreX's own tests takes the updated
  `tests/Unit/Config/LoginSsoTest.php`, `AdminAppearanceTest.php` and `SettingsTabsTest.php`.
- **Code that used `BrandingService::loginSsoEnabled()`, `ControlPanelStatus` or `DomainStatus`**
  must stop: they are removed. No client site uses them.

**Spec 116, the quality checks** (tests, scripts and CI only):

No client site is affected at runtime: this release changes tests, scripts and CI only.

- **Muva** and **Perego**: nothing changes on the site. After the next framework merge, the
  client repository's CI runs the new **Quality checks** job against its CI's own WordPress. That
  WordPress holds the framework's plug-ins and add-ons, not the client's site, so the job checks
  the framework's screens with the same known failures. The browser suite's new teardown fails a
  client's own spec that leaves an unmarked submission behind. The suite refuses to run against a
  site in Production mode served from a real host name, such as a live site. Before a tag, the release is now
  merged into a copy of each client's repository and that client's suites are run.
- **Mizzey**: not on this release (pinned at v0.42.0); nothing changes until it moves.
- **Muva** runs corex-captcha (reCAPTCHA v3) with its own forms. They are not declared to CoreX,
  so its pages load nothing new and its forms keep their own token handling. Nothing to do.
- **Perego** runs corex-ui and the Company kit, and does not run corex-captcha. **Check its pages**
  for references to the corex/stats, corex/testimonial, corex/hero and corex/cta patterns
  (`<!-- wp:pattern {"slug":"corex/stats"} /-->` and the like): such a page changes without being
  edited.
  - The stats and testimonial sections are hidden from visitors until someone edits them.
  - The hero and call-to-action buttons are hidden unless the site has a Brand "Primary action
    link" (CoreX → Settings → Brand) or a published page at `/contact/`. Set one of the two.
  - The newsletter signup block's status line gains a `data-corex-captcha-message` attribute.
    Perego's theme is its own, so its theme patterns are unchanged.
- **Sites that applied the Company kit** stop showing the sample stats and quote to visitors on
  pages that still reference those patterns, until someone edits them. Pages saved in the editor
  before this release keep what they hold.
- **A site with corex-ui active** gets hero and call-to-action buttons that link to its Brand
  "Primary action link" or its `contact` page, and are hidden when it has neither. Set the link
  under CoreX → Settings → Brand.
- **Code that constructs these classes by hand** passes their new arguments; the container does
  this for you:
  - `NewsletterSignupRenderer`: a `Corex\Security\FormChallenge`;
  - `CaptchaAssetController`: a `CaptchaChallenge`, and its forms registry may be null;
  - `FormChallengeContextFactory`: a `Corex\Security\ChallengeSettings` in place of the config;
  - `ResetCommand`: a `KitPageReader`.
- **A site's own call request, job application or newsletter form** that posts to these routes
  with reCAPTCHA v3: the reCAPTCHA v3 token is now judged like a flow's: it must have been requested under the route's action (`corex_register`, `corex_newsletter`, `corex_call_request`, `corex_job_application`), come from the site's own hostname (or `captcha.allowed_hostnames`) and reach the configured score. Request the token with `grecaptcha.execute(siteKey, { action:
  'corex_call_request' })` (or the route's own action), or print the field through
  `Corex\Security\FormChallenge`, which does it for you.
- Neither client runs the CoreX theme, reset, the account add-on or builder flows. Mizzey is not on
  this release.


## [0.47.0] — 2026-10-21

Access and logs (spec 112, the first release of the CoreX revamp), the generator tag (spec 111)
and backslashes kept in submissions on a site with ACF active.

**Read Client impact before updating.** Access granted by approval before this release stays in
effect with no expiry; review it in CoreX → Access & Abilities. In Maintenance, a site's CoreX
forms now answer 503 and store nothing. The foundation schema goes from 3 to 4: five nullable
columns on the access requests table, added by `wp corex migrate` or by the first admin page or
WP-Cron run after the update.

### Changed

- **Access requests and grants** (spec 112). Abilities that control the whole site (CoreX admin,
  access, operations and security, releases, dangerous actions) are granted through the role
  matrix only: a request for one is refused, and their screens' access-denied page says how access
  is given instead of offering a form. Approving a request now shows each ability it grants with
  its risk and the requester's reason, and needs a note, an expiry of 7, 30 or 90 days and, for a
  dangerous ability, its key typed. Access & Abilities lists the access granted by approval, with
  Revoke; once a day CoreX ends the grants whose expiry has passed and tells the person and the
  approver. **Grants approved before this release are listed as having no expiry, stay in effect,
  and can now be reviewed and revoked**: worth a look, because CoreX screens will check their own
  abilities in a later release.
- **The access audit log counts refusals**: one line per person, screen and hour, with how many
  times and from when to when.
- **Maintenance closes public submissions** (spec 112). In Maintenance, CoreX forms, flows,
  newsletter sign-ups, booking requests, job applications and account registration answer 503 and
  store and mail nothing; sign-in and password reset stay open, a signed-in administrator can still
  submit, and Coming soon is unchanged. A REST route of a site's own closes with them when it
  declares `Corex\Http\PublicSubmission::MARKER => true`.
- **Login recovery without a command line.** The Recovery panel gives the `COREX_LOGIN_UNGUARD`
  line to add to `wp-config.php` through a host's file manager, as well as the command, both
  ready to copy; the Security Center says while recovery is on.
- **Blog Pro follows WordPress's permissions** for each post and comment: it opens for anyone who
  can edit posts, a post's figures and moves need permission to edit it (and to publish it, to
  publish or schedule), approving, spamming, trashing and replying to comments need comment
  moderation rights, and a refusal says what is not allowed.
- **Security records on the Data screen** (role ability grants, access requests, sign-in
  attempts) need the ability of the screen they belong to as well as "Manage data"; an export of
  several models leaves such a model out and says why.
- **An email resent from the inbox goes to the people it was sent to.** Flow emails record who
  they were sent to; a resend goes to them, and the drawer names each email, says who a resend
  went to, and says why an email cannot be resent.

### Added

- **Every front-end page says the site runs CoreX** (spec 111). The page head carries
  `<meta name="generator" content="CoreX" />` beside WordPress's own, so technology scanners
  such as Wappalyzer can recognise a CoreX site. It names no version. It is left off the
  Coming soon page a visitor sees, and `add_filter('corex_generator_tag', '__return_false')`
  leaves it off every page of a site. The detection rule for the scanners' lists is in
  `specs/111-generator-tag/contracts/detection-rule.md`.

### Fixed

- **A site with ACF active keeps backslashes in what is submitted** (DECISIONS #375). The ACF
  field driver handed ACF the value as it was, and ACF stores a post's value through
  `update_metadata()`, which takes one level of slashes off. A visitor who wrote `C:\offers\new`
  was read in the inbox as `C:offersnew`. The same was fixed for sites without ACF in v0.46.0.

### Security

- **Dependency advisories of 2026-10-20.** Five advisories published that evening failed the
  advisory check on every pull request. All five are closed by patched releases in the ranges
  the packages that use them already accept, so no exception is added: `launch-editor` 2.14.2
  (three advisories; used by the webpack dev server behind `npm start`), `markdown-it` 14.3.3
  (two; installed for `markdownlint-cli`, with the root override's floor raised from 14.3.2) and
  `vite` 8.1.6 in `docs-app` (the same three `launch-editor` advisories, which vite bundles). All
  three are build and local development tooling. The built plugin assets (169 files) and the
  docs site built without the generated class reference (146 files) are byte-identical before
  and after.

### Client impact

- **Review the access granted by approval** (spec 112) in CoreX → Access & Abilities: grants
  approved before this release are listed with no expiry and stay in effect until revoked.
- **In Maintenance, a client site's CoreX forms answer 503** and store nothing; Coming soon is
  unchanged.
- **Editors and writers can open Blog Pro** and act on what WordPress lets them; administrators
  see no change.
- **A person given "Manage data" who is not an administrator** no longer sees the three security
  models on the Data screen.
- **A site that implements its own `SubmissionEmailGateway` keeps working unchanged**; a resend
  through it goes to each recipient in turn. A site that builds its own `ManagedTable` keeps
  working; it can add `ownerAbility:`. A client repository that carries copies of CoreX's own tests
  takes the updated `tests/Unit/Access/AccessServiceTest.php` with this release.
- **A site with ACF active keeps backslashes in submissions from the update on.** Nothing to do.
  Submissions stored before it are not repaired: what was dropped is not in the database.
- **Every page of a client site gains one line in its head**, `<meta name="generator"
  content="CoreX" />`. Nothing to do. A client that does not want its pages to name CoreX adds
  `add_filter('corex_generator_tag', '__return_false');` to its own plugin or theme, and clears
  its page cache.

## [0.46.1] — 2026-10-18

CoreX → Releases on a shared host, after Perego's second installation from it on 2026-10-18
ended with the site held in maintenance for ten minutes and the release not in place.

**A site that installs from CoreX → Releases should take this release, and read Client impact
first.** The installation that brings it is still run by v0.46.0's code, so on a shared host
the contents of `wp-content/corex-releases/previous/` are deleted in the host's file manager
before it is installed.

**What changed.** The request that puts a release in place no longer deletes the release kept
from the installation before while visitors are held off. An installation's key also travels
in the address, so it gets through WordPress's maintenance answer on a host that drops request
headers, and the screen keeps asking for as long as that answer can last. An installation that
stopped before any folder moved can be given up from the screen, and what an installation left
behind is named and removed when asked. A package that would put a third-party plugin or theme
back to an older version than the site has says so, and installs only when that is confirmed.

Rebuild `plugins/corex-config` after merging: the admin bundle changed.

### Added

- **CoreX → Releases says when a package would put a plugin or theme back to an older version
  than the site has, and installs it only when that is confirmed** (spec 107, FR-029;
  DECISIONS #371). Perego's package of 2026-10-18 held six third-party plugins older than the
  copies updated in the site's admin since it was built; installing it would have put all six
  back without a word. The statement names each with the site's version and the package's,
  before the version is typed, and the confirmation asks for a box to be ticked, which the site
  checks as well. CoreX's own folders are left to the older-release question.

### Fixed

- **The request that puts a release in place no longer deletes the release kept from the
  installation before** (spec 107, FR-024b; DECISIONS #369). A client site's second installation
  from CoreX → Releases on its shared host (Perego, LiteSpeed) ended with "The site did not
  answer after 6 tries", ten minutes of maintenance and the release not in place; its first,
  with nothing kept yet, had finished. Deleting that site's kept release took 11.8 s on a
  development machine, with visitors held off. It is now set aside by one rename and deleted a
  few seconds at a time when Releases is opened.
- **An installation gets through WordPress's maintenance answer on a host that does not hand PHP
  its request headers** (FR-024a, FR-025). Reproduced on a copy of a site with the key's header
  dropped: the same six failed tries. The installation's key now goes in the address as well as
  the header, the maintenance file looks for it in the header, in the headers as the web server
  holds them and in the address, and the screen goes on asking for as long as WordPress's
  maintenance can last, saying that it is waiting. An installation's record says where its key
  was found (`key_from`).
- **An installation that stopped as its release was being put in place, before any folder moved,
  can be given up from CoreX → Releases** (FR-022a; DECISIONS #370). Perego's screen offered only
  "Go on with it" there. Giving it up lets visitors in and removes its recovery plugin and the
  unpacked release; once a folder has moved it is refused, as before.
- **CoreX → Releases names what an installation left when none is in progress, and removes it
  when asked** (FR-022b): an unpacked release, a recovery plugin no installation holds the key
  of, a kept release with no journal. Perego's screen said "No installation is in progress"
  beside them, and the owner removed them in the host's file manager. New route:
  `POST corex/v1/releases/leftovers/remove`.

### Client impact

- **The installation that brings this release is run by the one it replaces**, and so deletes
  the kept release while visitors are held off. Before installing it on a shared host, delete
  the contents of `wp-content/corex-releases/previous/` in the host's file manager (keep the
  folder): it is only the way back to the release before the running one. If it still ends with
  "The site did not answer", wait ten minutes and open **CoreX → Releases**.
- `wp-content/corex-releases/discarded/` is new. It holds the release before the kept one until
  Releases has been opened a few times, and is closed to the web server like the rest of
  `corex-releases/`. Nothing to do.
- **A package that carries third-party plugins (`--with-plugin`) may now ask for one more
  confirmation.** Where a plugin was updated in the site's admin after the package was built,
  Releases lists it with both versions and asks for a box to be ticked before it installs. To
  keep the site's newer copy, build the package again from the plugin folder the site runs now.
  The screen and the site's check come with the release that brings them, so the installation
  of this release itself is not yet asked.

## [0.46.0] — 2026-10-14

Everything merged since v0.45.2: two days of fixes found by using CoreX on the first client
sites, the rest of the reply email's sender, and a boot that asks the database less.

**A site with a form that has a file field should take this release.** A form's file field
is answered by the file the request carried and by nothing in its text; see Security, and
the first entries of Client impact for what a site looks at in what it has stored.

**Replies.** A site names who its replies are from. A reply is kept as a draft, starts with a
subject, is sent in the conversation the person already has or as a new email, and can be
sent again when it did not go. An email is drawn, and worded, in the site's language,
whoever's request sends it.

**The account block.** A forgotten password is reset on the account page. The block says what
happened under the button that was pressed, says so when a request gets no answer, names the
session in use, and its fields tell the browser what they are for.

**Forms and the inbox.** A form built in Forms & Flows is guarded by its trap field and the
site's challenge. A form defined in code raises a notification. What a visitor writes is kept
with its backslashes. On a site without pretty permalinks the inbox and seven other admin
requests are answered.

**Speed.** CoreX's boot asks the database for nothing it does not need on a front-end
request: a setting with no override costs no query, three options read on every request are
stored loaded, and the schema check takes its lock only when a site is behind.

Rebuild `plugins/corex-config` after merging: the admin bundle changed. Read Client impact
before updating a site that has code of its own against CoreX's classes or routes; it is long
because the list of small changes is long, and most entries end "nothing to do".

### Added

- **A site names who its replies are from** (spec 106, slice 5). Three settings under CoreX →
  Settings → Mail: **Reply sender name**, **Reply sender address** and **Replies are answered
  to**. A reply from the Submissions inbox, and one sent again, leaves from them; left blank,
  each falls back to the site's general sender as before. The Mail settings warn when the
  reply address is on another domain than the site's, as they do for the general one
  (DECISIONS #357).

- **The page that shows a new preview link has a button that copies it** (spec 101, FR-011a;
  the owner's ask). The link is in a field of its own, labelled, with **Copy link** beside
  it: one press puts the whole link on the clipboard and the page says "Copied.", to a
  screen reader as well. With scripts off there is no button and the link is copied from the
  field by hand. On a site not served over HTTPS, where a browser gives a page no clipboard,
  the button copies by selecting the field. The link is still shown once and kept nowhere
  (DECISIONS #327).

- **A reply that was begun and not sent is kept as a draft** (spec 106, slice 3). It is
  written down when writing pauses, and is in the box again the next time that person opens
  that submission, on any machine; nobody else is shown it. Sending the reply ends it;
  **Discard draft** removes it; a reply that could not be sent stays a draft. It is kept
  with the submission, so it goes to the trash with it and is removed when the submission is
  deleted or anonymized (DECISIONS #320).

- **A reply that did not go can be sent again** (spec 106, slice 5). A reply listed as "Not
  sent" has a **Send again** button, for anybody who may answer the submission. It sends the
  reply as it was written and adds what happened to that reply, which then says how many
  times sending it was tried. Two people pressing at once send it once: the reply is written
  down as being sent before the email is handed over (DECISIONS #328).

- **A reply starts with a subject** (spec 106, slice 9): "Re: " and the name of the form the
  person filled in, to keep or to change. A form defined in code is named as the inbox's own
  filter names it. The subject started empty and had to be written
  each time. A subject nobody wrote is not kept as a draft, and the box goes back to it when
  a reply has gone (DECISIONS #323).

- **A reply is sent in the conversation the person already has, or as a new email** (spec
  106, slice 10). Where CoreX has a record of an email it sent the person for that
  submission (the confirmation, or an earlier reply), the reply box offers both, with the
  conversation chosen and the subject that answers it. The reply then names the email it
  answers, which is what a mail program reads to put it under that one. Each reply is listed
  with the way it went, and the preview says which it will be. Where there is no earlier email
  on record the reply is a new email, and the box says so. A draft keeps the way it was to
  be sent. Emails sent before this release cannot be continued: they left under an id nothing
  kept (DECISIONS #325).
- **An email CoreX's mail engine sends is sent under an id CoreX chose**, made of the site's
  host, so that a later email can say it answers it: an email Email Studio sends, and one a
  site sends through `Corex\Mail\Mailer`. Not yet checked through a sending service that
  may write its own id, such as the Gmail connection of an SMTP plugin: there a reply would
  arrive and stand alone.

### Changed

- **An admin page, an `admin-ajax.php` call and a cron run no longer write to the options
  table to check the schema.** The check that brings a site's CoreX tables up to date took
  its lock before it knew whether there was anything to do: twelve statements a request,
  four of them writes, on every admin and cron request of a site that needed nothing, and
  an admin screen left open asks `admin-ajax.php` on a timer. It now reads the version of
  every component in one statement, and takes the lock only when one of them is behind.
  Measured on a development install: such a request's boot went from 11.1 ms to 7.4 ms and
  from 23 statements to 12. A site that is behind is brought up to date as before, under
  the lock, and announced once (DECISIONS #360).
- **A setting with no override costs no query, and an override is an option WordPress loads
  with the site's options** (spec 001, FR-011a). On a site with no persistent object cache,
  CoreX's boot asked the database for eleven options that were not there, on every request:
  a third of a fresh site's front page. The config engine now looks for a setting's
  override among the options WordPress has already loaded, and so does the read of an
  add-on's feature flag, which leaves one of the eleven (the login protection settings,
  which are not a setting's override). The front page of a fresh install runs 23 queries
  where it ran 33. An override saved by the Settings screen, by `update_option()` or by
  `wp option update` is read as before, and so is one a `pre_option_` filter answers.
  **An override stored with autoload off is no longer read**; `wp option set-autoload
  <name> on` makes it one again, and `wp option list --search='corex_*' --autoload=off`
  lists what a site has stored that way, which on an install nobody has changed by hand is
  only CoreX's own records (DECISIONS #361).

- **The standard email's header is part of the card, and a logo of any shape fits it**
  (spec 106, slice 8). The site's logo, or its name, is now the first band of the card that
  holds the message, under the brand's edge. It stood above the card, on the canvas, limited
  to 180 pixels of width and nothing of height: a square logo was drawn 180 by 180 over a
  narrow message. A logo from the site's library is now written at the size that fits inside
  180 by 48 pixels, as the image's own width and height, which is what Outlook on Windows
  reads. A square mark has the site's name beside it as text, so the email still says who it
  is from where images are not shown; a logo that is the name written out stands alone. A
  vector logo is passed over, since Gmail and Outlook draw nothing for one.
  `wp corex make:email-design` writes the same header (DECISIONS #322).

- **The list of open access requests is answered to the people who decide them** (spec
  079, FR-011a). `GET corex/v1/access/requests` needs a REST nonce and `manage_options`,
  which is what the Access & Abilities screen and the decision route need. The route's
  two methods were registered together under the check that suits asking for access;
  each now has its own. Asking for access (`POST` on the same route) is open to anybody
  signed in, as it was, and the screen shows its queue as it did (DECISIONS #346).

- **Three options CoreX reads on every request cost no query** (spec 001, FR-011b). The
  login protection settings, the operations mode and the version of the Email Studio's
  installed defaults were each saved with autoload off and read on every request: one
  query each, stored or not, on a site with no persistent object cache. They are now
  stored where WordPress loads them with the site's options. On the first cron or admin
  request after a site takes the release, the rows it already holds are turned over, and
  a site that never saved its login protection or declared a mode is given a row that
  says so. Until then each is read as before, with the same answer: a hidden login
  address stays hidden and keeps its slug. Nothing reads these options differently. The
  front page of a fresh install runs three fewer queries (DECISIONS #366).

### Fixed

- **A careers application is accepted on a Windows host.** On a server that runs Windows,
  every application sent to `POST corex/v1/careers/apply` was refused (422,
  `cv_move_failed`), whatever the CV. PHP names an uploaded file's temporary copy with
  backslashes there (`C:\Windows\Temp\php1A2B.tmp`), and the route passed the whole
  description of the file through `wp_unslash()`, which removed them: the path handed on
  named no file. Measured with a real upload on Windows: refused before, stored after, the
  file kept byte for byte. The route now reads the file as the forms route does, from the
  request, cleans only the name and the type the browser gave, and hands the path on as PHP
  made it. A request that sends several files under the one name (`cv[]`) is answered as
  one with no CV, where it logged PHP warnings. On a Linux host the path has no backslash
  and nothing changes.
- **A form built in Forms & Flows is guarded by its trap field and by the site's challenge.**
  Found by reading and then measured, 2026-10-13. The stage that judges a submission's trap
  field and its challenge token ran after the stage that keeps only the answers of the flow's
  fields, and read both from what that stage handed on, where neither was left. So a filled
  trap field stopped nothing, and on a site with a challenge provider configured every
  submission of such a form was refused, a real visitor's included, because the provider was
  handed an empty token. It has been so since the stages were written (v0.34.0). The stage now
  reads both from the request as it was received. Nothing got past a provider because of
  this. A form defined in code was never concerned (spec 068, FR-042a; DECISIONS #358).
- **On a site without pretty permalinks, CoreX → Submissions opens, and seven other things
  in the admin answer.** Such a site, which is what a fresh install is until its permalinks
  are set, spells a REST route as a query (`/index.php?rest_route=/corex/v1/submissions`).
  Eight admin clients wrote `?` and their own query after it, which made that query part
  of the route, and WordPress answered 404 "No route was found". The inbox opened on "The
  submissions could not be loaded". The same happened to a search or a state filter on
  Forms & Flows, a model's records and its table changes on Data, a template's health
  checks in Email Studio, the email log of a submission, **Refresh** on Blog Pro, and the
  plan step of the Setup Wizard. Each now adds its query as the site spells the address.
  A site with pretty permalinks is asked nothing differently. The browser suite covers it
  on CI's site, which has pretty permalinks, through a fixture that hands a page the other
  spelling (DECISIONS #359).
- **The update guides name the `.env` variable that is read: `UPDATES_ENDPOINT`.** The
  deployment guide, the docs site's update guide and the core README said
  `COREX_UPDATES_ENDPOINT`. Nothing reads that: a config key is written in `.env` in
  capitals with `_` for each `.` and no prefix, as the configuration guide says. A site
  that followed them had no update source, and a missing source is a silent no-op, so it
  was offered no update. The guides also name the option, `corex_updates_endpoint`.
  Three more names that nothing reads are corrected: `COREX_ENV` in the secrets guide (it
  is `APP_ENV`), and `COREX_MAIL_DRIVER` with its host, port and credentials in the mail
  guide and `.env.example`, where the five `MAIL_*` keys the mail add-on reads now are;
  `MWP_I18N_DRIVER` is gone from `.env.example`. The update source's empty default moves
  from `config/app.php`, where its key was `app.updates.endpoint` and nothing read it, to
  `config/updates.php` (DECISIONS #363).
- **The integration suite leaves no post on the install it runs against, and a test that
  would leave one fails.** One run on a fresh install left three logged emails and a
  submission, written by listeners that two test files did not know of. The integration
  test case now watches every post a test inserts; one still stored after the test's own
  clean-up is deleted and the test fails, naming it. No transaction is used: a developer's
  tables may be MyISAM. Posts by type are the same before and after 1,200 tests. Rows the
  suite leaves in CoreX's own tables (notifications, activity, queued jobs) are listed in
  the decision and not fixed. A unit test of Email Studio that passed or failed by the
  order the files ran in now stubs what it calls (DECISIONS #364).

- **CoreX → Data no longer says a site has something to finish because it named no update
  source.** "What this site can do" listed "No update source is configured" under Needs
  finishing on every site, since none is what CoreX ships with, and its Open Settings button
  opened a Settings screen that has no field for it: nine tabs and 39 controls, read on a
  fresh install, none for an update source. The list is for what was chosen and left half
  done, and a notice nobody could close kept it from ever being empty. The notice is removed.
  A site with nothing half done now reads "Nothing is half-configured."; a captcha provider
  with no keys is still listed. The updater is not changed, and the Settings screen gets no
  field for the source: a site that sets one, as the update guide says, is offered updates
  as before (spec 074, FR-5.4; the owner's decision; DECISIONS #365).
- **A CI job no longer stops on `wp: command not found` when setup-php could not fetch
  WP-CLI.** Four jobs in three runs did on 2026-10-13, each before a test had run, and each
  passed when a person ran it again. setup-php asks for WP-CLI once, with no retry, and reports a tool it
  could not fetch in its log only, so its step ended green and the next one had no `wp`. The
  provisioning action now asks `wp` for its version after setup-php. Where there is none it
  installs WP-CLI 2.12.0 from that release's own download, trying again when the connection
  fails, and refuses a file whose SHA-256 is not the one written in the action. The run then
  carries a warning saying so. setup-php is still asked first and still provides the latest
  WP-CLI; WordPress is still installed at `latest`. Nothing a site runs changes
  (DECISIONS #354).
- **An email is in the site's language, whoever's request draws it** (spec 106, FR-011a).
  WordPress answers which way text runs, the page's language and every translated string
  for the request, and in the admin a request is in the signed-in person's own profile
  language. So on an English site, a reply sent by an administrator who reads the admin in
  Arabic went out marked as Arabic, laid out right to left and signed off in Arabic; on an
  Arabic site an administrator who reads it in English sent replies left to right. It
  reached whatever such a person triggered from CoreX's admin screens, which ask their
  routes with `_locale=user`: a reply, its preview, **Send again**, a resent notification
  and a flow's test send; and the newsletter's "new article" email when they published a
  post. A visitor's form and anything sent from cron were the site's already. An email is
  now drawn inside WordPress's own switch to the site's language, and the person's screen
  stays in theirs. The operator's own words keep their own direction, paragraph by
  paragraph, as before. Words made before the mailer is handed them (a code-defined form's
  subject, the Guides support request) are the next entry's (DECISIONS #356).
- **The words CoreX writes into an email are in the site's language too** (spec 106,
  FR-011b). Three kinds of word were still in the language of whoever triggered the email,
  on a site that has CoreX's strings translated. The notification of a form defined in
  code: its subject, the line that says where a file is opened and its link, and "The
  submission contained no fields."; and a flow's notification on a site without CoreX Mail.
  A Guides support message: what it is about, "a signed-in user", "no address given", and
  on a site without CoreX Mail the subject and every line. And what Email Studio stores the
  first time CoreX Mail runs: the names of its layouts and partials and the words of
  "Unsubscribe", "Preferences" and "Privacy", which were in the language of whichever
  administrator's page happened to be first. All are now written in the site's language.
  What a person is told on screen about a send stays in their own (DECISIONS #362).
- **The settings screen says when it did not save a field.** An address, a web address, a
  colour or a choice that was not one was dropped in silence under "Settings saved", and the
  field came back as it had been. The screen now names the field, quotes what was typed and
  says why it was not taken, in a message that stays until it is dismissed; the field is
  marked as not taken. Everything else in the form is saved, as before.
- **An email address is judged as it was typed.** The settings screen cleaned an address
  before checking it, so one WordPress could "repair" was saved as another address:
  `sales@münchen.de` as `sales@mnchen.de`. It is now refused, and said.
- **A From name is sent when the site names no From address.** With a name set and no
  address, no From header was written and the email left as "WordPress". The name is now
  sent over the address WordPress itself sends from, unless a plugin has chosen a name.
- **A From name is cleaned as a header, not as text on a page.** "Tom & Jerry <3" was sent
  as "Tom & Jerry &lt;3". A name is now one line with `<`, `>` and `"` taken out, at most 100
  characters. A name that held something shaped like a tag keeps its words: "Acme <Sales>"
  was sent as "Acme" and is now "Acme Sales".

- **The browser job in CI runs on Ubuntu 26.04 as well as on 24.04.** GitHub moves the
  `ubuntu-latest` label to Ubuntu 26.04 between 2026-10-19 and 2026-11-19, and a run lands
  on either image until it is done. Tried on the new image on 2026-10-13, every job passed
  but the browser job, which stopped on `E: Unable to locate package php8.3-fpm` before a
  spec had run: Ubuntu 26.04's archive has `php8.5-fpm` only. The package was not needed.
  Once setup-php has set up PHP 8.3 a PHP-FPM for it is on the runner, running, on both
  images, and the job now asks apt for `php8.3-fpm` only on a runner that has none. `runs-on` stays
  `ubuntu-latest`. Nothing a site runs changes (DECISIONS #367).

- **A new submission of a form defined in code raises a notification.** Reported on
  2026-10-13 from a client site: dozens of submissions stored and no notification for any of
  them. The notification centre listened for the event of a form built in Forms & Flows, and
  a form registered in code never raised it, so a site whose forms are all in code was told
  of nothing, since the notification centre first shipped (v0.35.0). A stored submission of
  a form defined in code now raises the same **New submission** notification, for whoever
  manages submissions: one item per form that counts its submissions, named as the inbox's
  filter names the form (a form built in Forms & Flows is named so too, where it was called
  by its slug), with a link that opens the inbox on that form's rows. A submission that was
  not stored raises none. When the form's own notification email, the one CoreX sends,
  could not be sent, the **Submission notification email failed** notification is raised
  for it as well (DECISIONS #352).

- **Every request of a site with `WP_DEBUG` on logged "Translation loading for the `corex`
  domain was triggered too early", and an email on a right-to-left site was drawn left to
  right.** Since v0.45.1. The link that opens a file sent with a form was hooked by an
  object made on every request. Making it made the inbox's reader and the mail stack, and
  the email layout read the site's brand as it was made: the theme's settings, which
  WordPress translated before `init`, and the direction of the site's text, asked before
  WordPress knew it. The contact notification was `dir="ltr"` on a site in Arabic, and an
  Email Studio template that has a layout is drawn by the same object; a reply was not
  affected. What answers the link is now made when the link is followed, and the layout
  asks for the brand when it draws an email. While CoreX boots a request also runs four
  fewer database queries. A test loads WordPress in a process of its own and fails if a
  string of the `corex` domain is read before `init` (DECISIONS #351).

- **The account block says which of a person's sessions is the one they are using**
  (spec 068, FR-161h). Under "Active sessions" the session of the browser that opened
  the page is meant to end with " — this device". No row ever did, on any site: the
  list was looked up by a key WordPress does not hand over. The server now knows the
  session by the record WordPress holds for it, and marks that row and no other. A
  request made with an application password has no session and marks none. Two sign-ins
  in the same second from one address and browser read the same, and one of the two is
  marked. **Sign out other sessions** did not rely on the mark and is not changed
  (DECISIONS #349).

- **A row of the account block's two lists is written for a person** (spec 068, FR-161g).
  Under "Recent activity" a row was an internal name and a machine's date,
  `profile.updated · 2026-10-13T13:23:23+00:00`; it is now "Your profile was updated." and,
  under it, "October 13, 2026 at 4:23 pm", in the date format, time format and timezone set
  for the site. Under "Active sessions" a row was the browser's whole identification
  string, three lines of it on a phone; it is now "Chrome on Windows" and, under it,
  "Signed in October 13, 2026 at 4:23 pm". The IP address is not shown. Recent activity
  lists what the block itself records, a saved profile and signing out the other sessions:
  an administrator was also listed what they did in the admin, by its internal name. And a
  saved profile is listed at once: recent activity was asked for only as the page opened.
  The rows have no bullets and start where their heading starts (DECISIONS #348).

- **In the account block, a list that did not load says so, and an empty one says it is
  empty** (spec 068, FR-161f). A signed-in person's "Active sessions" and "Recent activity"
  were a heading with nothing under it in both cases: when the request for the list did not
  arrive, was answered with an error page, or was refused, and when there was nothing to
  list. Each now shows its rows, or "No activity yet." (for sessions, "No sessions are
  recorded for this account."), or, in the box of a refused form, "Your recent activity
  could not be loaded. Load this page again to see it." (for sessions, "Your sessions could
  not be loaded. Load this page again to see them."). The sentence stands where the list
  would: it is not written as the answer to a button, so the page is not moved and no
  other message is taken away. Rows shown earlier are not kept when a later request for
  the list fails. **Sign out everywhere** now loads the page again, which shows the
  sign-in form: it left the signed-out person on the member view, with the list emptied.
  The two session buttons stand one spacing step under the list, which they touched
  (DECISIONS #345).

- **The account block says so when a request gets no answer, and when scripts are off.**
  Two cases in which pressing a button of the `corex/account` block did nothing that could
  be seen. A request that did not arrive (the visitor offline, the request blocked), or
  that was answered with a page and not with JSON (a server's error page, a proxy's), or
  refused with no message, wrote nothing: the form now says "The site could not be
  reached, or its answer could not be read. Please try again." in its own line, under its
  button, and so do the two session buttons. And with scripting off a form was sent to
  the page, which came back with the empty forms: a browser that runs no scripts is now
  shown a note above the forms saying that they need JavaScript. The forms still do not
  work without scripts, and the note names no other place to sign in, because on a site
  with login protection on WordPress's own address is the hidden one (spec 068, FR-161e
  and FR-161d; DECISIONS #339).

- **A member who forgot their password resets it on the account page** (spec 068, FR-158a
  to FR-158c; the owner's decision). The account block asked WordPress for the reset email
  and WordPress wrote its own link into it. Measured on WordPress 7.1.3: the member chose
  the new password on `wp-login.php`, its "Log in" link led to WordPress's sign-in screen,
  and signing in there ended at `wp-admin/profile.php`; the account page was not seen
  again, and had no form that takes a reset key, though the route for one existed. Where
  the Security Center moves the login, the email's link was the moved address. Now the
  email's link is to the page the reset was asked from. That page takes the key out of its
  address, shows a **Choose a new password** form and no other, and once the password is
  saved says so above the sign-in form. A link that was used, or that WordPress no longer
  takes, is answered "This password reset link is invalid or has expired. Please ask for a
  new one." above the forms, one of which asks for one. The email is still WordPress's and is still
  sent by WordPress: one address in it is changed, and only for a reset asked through the
  account block (DECISIONS #341).

- **Asking twice for the same access makes one request** (spec 079, FR-008a; DECISIONS
  #343). `POST corex/v1/access/requests` stored a new request each time the same signed-in
  person asked again for the same ability or area. Measured on WordPress 7.1.3 over HTTP:
  two posts, two requests in the queue, two "created" entries in the audit log, two
  notifications for whoever manages access and, on a site with an email route for
  `access.request.created`, two emails. The form on a denied screen asked first whether a
  request was open; the route did not, and nothing asked about a request for an area. The
  question is now part of storing the request, so no caller can leave it out. A repeat is
  answered `200` with `state: blocked` and the code `request_already_pending`, and nothing
  is stored, audited or sent. Two asks at the same moment make one request as well: 36
  pairs posted to two server processes at once stored one each. A request for something
  else, from somebody else, or made after the first was decided or ran out, is a new
  request. Requests a site already holds twice are left as they are.

- **A long email address registers without a username, and one too long for an account is
  refused with a reason.** The registration form's Username field is optional, and without
  one the login is the email address. WordPress holds a login in 60 characters and an
  address in 100. Measured on WordPress 7.1.3: an address of 61 characters or more with no
  username was answered "Username may not be longer than 60 characters.", to somebody who
  had typed none; and an address of 101 with a username was answered "Your account has been
  created. You can now sign in." with no account stored, because WordPress reports no error
  for an address its database does not take. Now an address of 61 to 100 characters gets a
  login made from the part before the @ (what a login can hold of it, 60 characters at
  most, with `-2` or the next free number when an account has it), and its owner signs in
  with the address as everybody with no username does. The account is named by the part
  of the address before the @, as any account with no username is. When no login can be
  made, the form asks for a username (`username_required`). An address of more than 100
  characters is refused at registration and on the Profile form, which failed silently in
  the same way, with a message that says how long one may be (`email_too_long`). An address
  of 60 characters or fewer is the login, as before. For a developer: `AuthGateway` has a
  new method, `loginForAddress()`, and `createUser()` takes the account's name as a fourth
  argument; a site's own gateway has to add both (DECISIONS #338).

- **A new account with no username is no longer named by its email address.** The
  registration form's Username field is optional, and an account made without one has its
  address as its login. The account add-on handed that login to WordPress as the display
  name, and WordPress made the nickname and the address of the author page from it too.
  Measured on WordPress 7.1.3, for a visitor who is not signed in: a comment by
  `dalia.hassan@example.com` was signed `dalia.hassan@example.com` on the post's page, in
  `wp/v2/comments` and in the comments feed, and its markup had the class
  `comment-author-dalia-hassanexample-com`; once a post was published in that account's
  name, `wp/v2/users/<id>` gave the address as the name and `dalia-hassanexample-com` as
  the slug, and the post's page and the posts feed named the address. Such an account is
  now named by the part of its address before the @: the display name and the nickname are
  `dalia.hassan`, and the author address is `dalia-hassan`. Its login is still the address,
  and its owner signs in with the address as before. An email address typed into the
  Username field is treated the same way. An account with a username that is not an email
  address is named by it, as before (DECISIONS #335).

- **An action is recorded, and its request answered, for a person whose display name is
  longer than 191 characters.** The activity record holds the name of who did something,
  the name of what it was done to and that thing's id in 191 characters each, and WordPress
  holds a display name in 250. A record with a longer name was refused by its table, and
  the request that had already done its work answered 500. Measured over HTTP: a member who
  saved a display name of 192 to 250 characters on the account block was answered 500, with
  the name saved; from then on every save of that profile was, and so was "sign out other
  sessions", which had signed them out. WordPress's own profile screen takes such a name
  from any member (a nickname chosen as the display name), and a person so named who asked
  for access to a part of CoreX was answered 500 with the request stored, once for each
  try. So for every action CoreX records under a person's display name: a role's abilities
  changed, an access request made or decided, a change applied on CoreX → Data. A name, or
  an id, longer than the record holds is now cut to 190 characters and an ellipsis in the
  one place every record is made
  (`Corex\Activity\ActivityService::record()`), and the record is written. The account
  keeps its whole name (DECISIONS #340).

- **A display name too long for an account is refused on the Profile form, and no longer
  answered "Your profile has been saved."** WordPress holds a display name in 250
  characters and does not refuse a longer one: the account kept the name it had, nothing
  else of the account's row was saved, a first name sent with it was, and the form said the
  profile was saved. The same happened to 250 characters with an `&` among them, because
  WordPress keeps `&` as `&amp;`. The account block now refuses a name WordPress would keep
  in more than 250 characters, with a message that says how long one may be, or that a
  character such as `&` is kept as several when that is the reason, and saves nothing
  (`display_name_too_long`). A name of up to 250 characters is saved, in any script: the
  count is of characters (DECISIONS #340).

- **The account block says what happened under the button that was pressed.** The
  `corex/account` block had one message line, above its forms, for everything the server
  answers: a refused sign-in, a refused registration, "a reset link is on its way", a saved
  profile. With the button in the window the line was often outside it: 292 to 340 pixels
  above a desktop window, and up to 521 above a phone's. A screen reader was told; somebody
  looking at the button saw nothing happen. Each form now has a message line of its own
  under its button, and so have the two session buttons. If the line would be outside the
  window the page moves by the least that shows it, at once for a visitor who asked their
  system for reduced motion. One answer is on the page at a time, written in one place, so
  it is announced once; focus stays on the button. The line is as wide as the fields above
  it: those reached 16 pixels past the form's inner edge on one side, and no longer do
  (spec 068, FR-161a; DECISIONS #336).

- **In the account block, every label belongs to the field under it.** A field's id was
  made from its name alone, and the signed-out block prints up to three forms on one
  page: the sign-in form and the forgot-password form each ask for "Username or email",
  and the sign-in form and the registration form each ask for "Password". The second
  field of each pair had the first one's id. Pressing the forgot-password form's label,
  or the registration form's "Password", put the cursor in the sign-in form; in the
  browser's accessibility tree those two fields had no name and the sign-in form's two
  had theirs twice. An id now holds
  the block, the form and the field's name, so it is on the page once, also on a page that
  holds the block twice (spec 068, FR-161b; DECISIONS #337).

- **A field of the account block tells the browser what it is for.** No field of the
  `corex/account` block had an `autocomplete` value, which WCAG 2.2 asks for on a field
  that collects something about the person (1.3.5) and which a browser and a password
  manager read. Measured in Chromium: it read the empty registration form as a form that
  changes a password, an old one and a new one, did not connect the forgot-password form
  to an account, and listed four fields as missing the attribute. The sign-in fields are
  now `username` and `current-password`, registration's email `email` and its two
  passwords `new-password`, the forgot-password field `username`, the two passwords of
  the form a reset link leads to `new-password`, and the profile's
  fields `nickname` (the display name), `given-name`, `family-name` and `email`.
  Chromium now reads registration as a new account and the forgot-password form as one
  with a username. It offered to save the password after sign-in before, and still does.
  Registration's optional username is `username` too, with the account rule of the next
  entry: with the value alone Chromium wrote the person's saved email address into it,
  and an address with a `+` was then refused as a username where the same person
  registered before (spec 068, FR-161c; DECISIONS #342 and #347).

- **A username that is the person's own email address is taken as no username.** The
  registration form's Username field is optional, and with none the login is made from
  the address. Somebody whose address was in both fields was judged by the one in
  Username: `name+shop@example.com` was refused with "A username can have letters without
  accents, numbers, spaces and the characters _ . - @ and no others.", and an address of
  61 characters or more with WordPress's "Username may not be longer than 60
  characters."; the same person registered with the field left empty. A browser puts the
  address there: Chromium writes a saved address into a field marked `username`. The
  account service now takes the person's own address in Username, in any capitals, as no
  username, so the account is the one the address gets with the field empty: the same
  login, the same name, the same answer. Any other username, another address among them,
  is judged as before. Measured in Chromium 153 with the field marked `username`: a
  registration filled from a saved address with a `+` in it had the address in both
  fields and was refused before the change, and is made after it (spec 068, FR-158d;
  DECISIONS #347).

- **An Email Studio template's subject is sent as it was written.** A template's subject
  was stripped of markup when the email was made, and a subject is an email's header, which
  is plain text. A template whose subject is "Price <500 EGP" was sent as "Price";
  "Sam <sam@example.com> asked" as "Sam  asked". A value merged into a subject was stripped
  the same way: with the name "Sam <b>x</b> & co", "Hello {{ user.name }}" was sent as
  "Hello Sam x & co". Both are now kept as they are, by the rule a reply's subject is read
  by (`Corex\Mail\SubjectLine`). The stripping did not take a line break out of a merged
  value: a name or a message with a break in it reached the email's subject, and the copy
  Email Studio keeps, with the break. WordPress's own mailer removes one from a subject as
  it writes it; what another mailer does with one was not measured. The merged subject is
  now one line, with a space where the break was. This is every email sent from a template
  through its route (a form's notification, an access request's emails) and one sent again
  from a submission (DECISIONS #330).

- **What a visitor writes in a form is kept with its backslashes.** WordPress takes one
  level of slashes off a post's fields and off a meta value on their way in, and a
  submission's answers were handed over as they were. A visitor who wrote "C:\offers\new" in
  a contact form was read in the inbox, on CoreX → Data and in an export as having written
  "C:offersnew"; "\\server\share" as "\servershare"; a backslash at the end of a message was
  gone. The same was true of everything stored the same way, and each is now handed over
  with a level of slashes on it and read back as it was given (DECISIONS #331):
  - a submission's answers, its sender's name, the name of its form and what came with it
    (the campaign, the hidden values, the consent wording), for a form defined in code and
    for a flow;
  - a flow: its name, its fields' wording, and its rules. A rule `pattern:^\d{2,4}$` was
    stored as `pattern:^d{2,4}$`, which no longer asks for digits, so a field held to a
    pattern in the builder refused what it should have taken;
  - a note on a submission, the history of a submission, and the key of the team a
    submission is given to. The notes and the history are each written again whole when one
    is added, so an earlier note lost one more level each time;
  - the title, the content and the fields of any model kept through
    `Corex\Repositories\PostRepository`, and any value written through
    `Corex\Fields\MetaFieldDriver`. The inbox's search and a query by a field now find a
    text with a backslash in it; they found nothing while it was stored without.

  Quotes, ampersands, Arabic and accented text were never changed, and a number or a
  switch is stored as it was. The email a form sends is built from what the visitor sent
  and not from what was stored (read in the listener; not sent to check): what was wrong is
  what was kept.

- **A comment, an editorial note, a profile's names, an import's rows and a kit's page are
  kept with their backslashes.** The rest of the same defect, each write measured before it
  was changed (DECISIONS #332):
  - a comment edited or answered from Blog Pro was published without them: a reply saying
    "C:\offers\new" read "C:offersnew";
  - a post's editorial notes lost one more level each time the post's workflow was saved;
  - a display name, a first name and a last name saved on the account page:
    "CORP\salma.h" was saved as "CORPsalma.h";
  - CoreX → Data: an import keeps the rows of its file in its run and commits them from
    there, so a row was imported without its backslashes. A migration is run from the plan
    kept in its run, where `\'` in a statement had become `'`. A Data export and a
    submissions export kept the search they were asked for without them;
  - a page a kit creates, fills or replaces: a block's attributes are JSON, in which
    WordPress writes `&` as `\u0026`, and `"Tom \u0026 Jerry"` was stored as
    `"Tom u0026 Jerry"`. The pages CoreX ships name a pattern each and hold no backslash, so
    none of them was affected; a kit of a site's own with a block's attributes in a page was;
  - the record of a WebP file names the picture and its WebP by their paths. On a Windows
    host every separator of a path is a backslash, so the record named two files that are
    not there, and `wp corex media reset-webp` deletes the file the record names. A Linux
    host's paths have none and its records were right.

  The notification preferences were measured too and lose nothing: they hold a switch for
  each category. A password is not touched by any of this.

- **The inbox no longer fails to load when a submission is deleted at that moment.**
  WordPress finds the ids of a page of submissions and then reads each one; a submission
  deleted between the two, by a colleague or by retention, came back as nothing, and the list
  answered "The submissions could not be loaded" for whoever was opening it. It is now a
  page with one row fewer. The same in the Data screen's list of submissions.

- **A reply no longer keeps another plugin's mail settings from being applied.** CoreX gives
  WordPress's mailer a reply's plain-text version through the `phpmailer_init` hook, and took
  itself off that hook as it ran. WordPress then skips whatever listens at the next priority,
  where something else listens at an earlier one. On a site whose mail server is set up by a
  listener at a later priority (a snippet at 20 or 99, say) behind another plugin's at an
  earlier one, a reply sent since v0.45.0 could leave without those settings. It now does its
  work once and is taken off when the email has gone (DECISIONS #324).

- **A reply's subject reaches the customer as it was typed.** The reply and its preview
  cleaned the subject as the text of an HTML form, and a subject is an email's header, which
  is plain text. "Price <500 EGP" was sent as "Price &lt;500 EGP", and a mail program shows
  that as written; "Sam <sam@example.com> asked" as "Sam asked"; "Save 50%de today" as
  "Save 50 today". A draft had kept the subject as typed since it was built, so a draft gave
  back the right subject and sending it changed it. A reply, its preview and its draft now
  read a subject by one rule, `Corex\Mail\SubjectLine`: the text as typed, on one line of at
  most 300 characters, with a space where a line break or another control character was, so
  that nothing typed after a break becomes a header of its own. Email Studio's **Test send**
  and **Resend** changed a subject the same way and read it by the same rule now. Every place
  a subject is printed was read first: each escapes it where it is printed
  (DECISIONS #326).

- **Email Studio keeps a backslash.** Its store handed its records to WordPress as they
  were, and WordPress takes one level of slashes off a post's title and off a meta value on
  their way in. A backslash was gone from everything the store kept. An email with the
  subject "C:\offers\new" was listed, among the captured emails and the attempts, as
  "C:offersnew", and its body was kept without them too. A template, a layout or a partial
  written with `content:"\201C"` was stored as `content:"201C"`, and an email sent by a
  route is built from what is stored. A name with two backslashes lost one more each time
  its record was saved again. A template version's checksum, taken before the store, was not
  the checksum of what was read back. The store now puts a level of slashes on a record's
  name and on its content before handing them over, as the store of a submission's replies
  does, and each is read back as it was given. A reply's own email always left with its
  backslashes: what was wrong was Email Studio's copy of an email, and what it keeps to
  build emails from. Records kept before this release are not repaired (DECISIONS #329).

- **A username the account form cannot keep is refused, and no longer changed and
  accepted.** WordPress does not refuse a username it does not accept: it removes what it
  does not accept and stores the rest. Somebody who registered on the account block as
  "CORP\salma" was told the account was created, was stored as "CORPsalma", and was then
  refused at the block's sign-in and at `wp-login.php` with the name they had chosen. The
  same with an apostrophe, an exclamation mark, a plus, or a name in Arabic letters, of
  which only the Latin letters and digits beside it were kept. The registration now answers
  that a username can have letters without accents, numbers, spaces and the characters
  _ . - @, and asks for another, by WordPress's own rule for a username
  (`validate_username()`). Spaces before and after a username are taken off, not refused.
  Somebody who types no username is registered as before, with a login made from the
  address, and signs in with the address (DECISIONS #333).

- **A request the Access routes cannot read is answered 400 and says which parameter, not
  500** (spec 079, FR-002a). `POST corex/v1/access/requests` with no reason, a reason over
  2,000 characters, an ability or an area CoreX does not have, both, or neither, was
  answered "There has been a critical error on this website" and wrote a fatal error to
  the PHP log each time; any signed-in person could send one. The role routes
  (`access/roles/<role>`, `/preview`, `/apply`) did the same for an administrator who sent
  an ability or an effect CoreX does not have, a `role` that is not a role key, or a
  confirmation that could not be read. Measured over HTTP on WordPress 7.1.3: 21 such
  requests were 500. Each is now 400 with WordPress's `rest_invalid_param` body: the
  parameter, a message, and a code a script can branch on. Nothing is stored, audited or
  notified. A reason sent as a list was stored as the word "Array" and is now refused. A
  request that can be read and is refused for how things stand (a decision on a request no
  longer pending, a change the safety policy stops, a confirmation for another change) is
  still 200 with a `blocked` result (DECISIONS #350).

- **A password with a quote or a backslash in it is one password at the account block and
  at WordPress's own screens.** WordPress's screens keep and check a password as the text
  of a form, with the request's slashes on it; the account add-on handed over the password
  as it was typed. A member who chose "it's-my-password" on the account block was refused
  at `wp-login.php` with it, and a member who chose theirs on WordPress's own reset
  screen was refused by the account block. The add-on now hands a
  password over the way a WordPress screen does, at registration, at a reset and at
  sign-in. An account that chose such a password through the add-on before this release
  still signs in at the account block, and is moved to WordPress's form as it does, after
  which `wp-login.php` accepts it too. A wrong password is counted as one failed sign-in,
  as before. The owner's decision (DECISIONS #334).

- **The theme keeps a gutter beside what a visitor reads.** On a phone the title, the text,
  the header and the footer of every template began at the edge of the window, and a wide
  block, such as the grid of posts, did the same in a window 1024 pixels wide.
  The theme now has a side padding of its own, from a spacing token, the same on both
  sides: 16 pixels. It is set once, in `theme.json`, and a site that runs the theme changes
  it in its `brand.json`. Measured on every template and every pattern, at 375 and 320
  pixels, left to right and right to left, before and after a kit (spec 068, FR-157a;
  DECISIONS #344).
- **A block set to full width in a page's content is the window's width.** In a page, a
  post or a project it was held to the text column, 768 pixels, on a desktop: a hero
  pattern placed in a page was a band in the middle of the window. A block set to wide was
  held to the same. Both are now what they say, with the text of a full-width block inside
  the gutter (FR-157b).
- **A form fits a narrow phone.** The `corex/form` block could not be narrower than 347
  pixels, so a page that held one scrolled sideways in a window 320 wide: the front page,
  the contact and form templates, and a search that finds nothing. In a window 600 pixels
  wide or less its fields are now one column. Wider than that, nothing changed.
- **The docs header's search field stays inside the header** in a window 320 wide, where
  its button reached the window's edge once the header had a gutter.

- **The guides say which directory the `.env` is read from.** It is the directory two
  levels above the real location of `corex-core`, and no other. Where the plugin is linked
  into WordPress from a repository, as in a development checkout and the VM recipes, that
  is the repository or the release directory, outside the web root. Where it is copied
  into `wp-content/plugins/`, as in the shared-host package, that is `wp-content/`, inside
  the web root, and a `.env` beside `wp-config.php` or above the web root is not read. The
  secrets guide has a new section that says so, with what to do on each kind of install;
  the configuration guide, the core README, the two update guides, the shared-host guide
  and `.env.example` point at it. The secrets guide also said a VM's `.env` is
  "root-only": a file the user PHP runs as cannot read is treated as absent, with nothing
  logged. And it listed the database password and SMTP credentials among what CoreX's
  config reads, which it does not. No code a site runs is changed (DECISIONS #368).

### Security

- **A form's file field is answered by the file the request carried, and by nothing in its
  text** (spec 081, FR-002a). When a request sent no file for a file field, what its body
  said under the field's name was kept as the field's answer, and an answer to a file field
  is read as the number of a stored file: a submission could name a file it was not sent
  with. A file field with no file now has no answer. `required` says the file is missing,
  and an optional one is stored without it. The same holds for a file question of a flow
  built in Forms & Flows, whose route takes no file. The `mime` and `max_size` rules refuse
  text. Reported on 2026-10-13 from a client site (DECISIONS #353).
- **The attachment store reads no file it was not sent** (spec 081, FR-004a). It asks
  whether PHP received the file as an upload before it reads it. WordPress asked the same
  when the file was moved, and nothing was stored; the store had read the file by then.
- **A submission's files are removed with it only where they are its own.** A file is taken
  as a submission's by the answer to the field it came through, and not by any answer that
  holds its number. A file that two submissions name stays until the last of them is
  deleted.
- **The Data import reads the CSV a request carried as a file, and no other.** For a person
  who may manage data: what a request's text said under `file` was read as the upload.
  Found by the review of the change above.

### Client impact

- **Three new settings, `mail.reply.from_name`, `mail.reply.from_address` and
  `mail.reply.reply_to`** (options `corex_mail_reply_from_name`,
  `corex_mail_reply_from_address`, `corex_mail_reply_reply_to`). Blank on every site until
  set. A site whose mail relay sends each address through its own connection has to add the
  reply address there before naming it here. **`Corex\Email\Message\EmailMessage` gains a last,
  optional constructor argument, `fromName`**, and a new class,
  `Corex\Email\Message\SenderName`, holds the rule for one. A site with its own `MailDriver`
  that wants the name has to read it; the reply's arrives cleaned. **The general From name
  may read differently**: see Fixed.
- **A form built in Forms & Flows refuses a submission whose trap field is filled, and takes
  a challenge token.** Nothing to set. A site that has such a form and a challenge provider
  configured (reCAPTCHA, Turnstile, hCaptcha or its own) had every submission of that form
  refused; a submission whose token the provider accepts is now stored. A site that worked
  round that by setting the form to **Never protect this form** can set it back once it has
  seen a submission go through on its own pages: that was not run in a browser against a
  real provider here. The builder's test run still carries no token, so on such a site it
  stops at the protection stage as before. `SubmissionPipelineContext` has a new public property,
  `received`, and a seventh constructor argument that may be left out (DECISIONS #358).

- **A site's own admin script that adds a query to a CoreX REST address by hand does not
  work on a site without pretty permalinks.** CoreX's own screens are fixed (DECISIONS
  #359) and a site has nothing to set. A script of the site's that writes
  `` `${ restUrl }?name=value` `` asks for a route WordPress does not know there. Set the
  parameters on a `URL` instead (`new URL( restUrl )`, then `searchParams.set()`), as the
  Setup Wizard does: CoreX's helper is inside its admin bundle and is not something a
  site can import.
- **Nothing to do for the schema check.** Nothing stored changes: a component's version
  option stays where it is, with autoload off. A site that binds its own
  `Corex\Database\Schema\SchemaVersionStore` has two methods to add, `getMany()` and
  `forget()`. Nothing in the framework binds another.
- **A site whose `.env` has `COREX_UPDATES_ENDPOINT` renames the line to
  `UPDATES_ENDPOINT`.** Until it does it is offered no update. A site that set the option
  `corex_updates_endpoint` changes nothing. `COREX_ENV`, `COREX_MAIL_DRIVER`,
  `COREX_MAIL_HOST`, `COREX_MAIL_PORT`, `COREX_MAIL_USERNAME`, `COREX_MAIL_PASSWORD` and
  `MWP_I18N_DRIVER` in a `.env` did nothing and can be deleted (DECISIONS #363).
- **A client repository's CI may show a framework integration test red where it was green.**
  The suite now fails a test that leaves a post on the install. If a client's own plugin is
  active there and writes a post while a framework test runs, that test fails and names the
  post. Not seen on a client site; the remedy is in the framework's test (DECISIONS #364).

- **Three rows of a site's options table change on its first cron or admin request after
  this release, and there is nothing to do.** `corex_login_protection_settings`,
  `corex_operations_mode` and `corex_email_studio_defaults_version` are stored with
  autoload on; a site that never saved the first or declared the second gains the row,
  holding an empty array and an empty string. Code of a site's own that reads
  `get_option('corex_operations_mode')` and takes `false` for "not declared" gets `''`
  now: ask `OperationsModeStore::isDeclared()`. A site's plugin with an option of its own
  that every request reads can keep it loaded the same way, with
  `Corex\Support\Options\LoadedOptions` (DECISIONS #366).
- **A site with a form that has a file field should take this release, and look at what it
  already stores.** Three things show an answer that was not a file the submission was
  sent with: text where the inbox shows a file's name, a file answer the inbox shows as a
  missing file (which is also what a file removed since looks like), and one file named by
  more than one submission under the same field. Nothing stored is changed by the update.
- **A site's own listener that opens a form's uploaded file asks
  `Corex\Security\Upload\FormUploads::cameThrough($field, $attachmentId)`.** The two post
  meta keys an upload is marked with (`_corex_protected`, `_corex_upload_context`) are the
  framework's to change and are not a contract; a listener that reads them, as MUVA's
  `SendBriefEmails` does, changes to the call. From this release the value a listener is
  handed for a file field in `FormSubmittedEvent` is the number of the file this submission
  stored, or the key is absent: it is never text.
- **Three answers change.** A request that sends text under a file field's name gets a
  response with no value for that field, where it got the text back. A flow with a required
  file question refuses every submission, where it accepted text; a flow has never taken a
  file. `AttachmentStore::store()` answers `not_uploaded` for a file PHP did not receive as
  an upload, where it gave another reason; the careers form's answer for it is
  `cv_not_uploaded`.
- **An email follows the site's language and no longer the profile language of whoever
  triggered it.** Nothing changes for a site whose staff read the admin in the site's
  language. Where somebody's profile language differs, the replies they send, and the
  other emails listed under Fixed, change direction and `lang` to the site's, and CoreX's
  own words in them are the site's translation. Nothing stored changes, and an email
  already sent is as it was sent. A client's own email design and its `corex_email_brand`
  filter are called inside the switch, so a string they translate is in the site's
  language too. In PHP, the constructors of `Corex\Email\Design\ReplyComposer` and
  `Corex\Email\Template\TemplateRenderer` take a `Corex\Mail\EmailLanguage` as
  their last argument; the container gives it, and only code that makes either with `new`
  has to pass one.

- **A form's notification, a Guides support message and Email Studio's defaults follow the
  site's language as well.** Nothing changes on a site that does not translate CoreX's own
  strings: CoreX ships no translations of them, so there they are English before and after.
  On a site that does translate them, those emails stop following the profile language of
  whoever triggered them. **Email Studio's defaults already stored on a site are not
  rewritten**: they stay in the language they were first stored in, and can be edited in
  Email Studio. For code that calls these classes itself:
  `Corex\Forms\Submission\NotificationDispatcher::dispatch()` takes, as its third argument,
  a closure that returns the `Corex\Mail\MailRequest` (it took the request), and its
  constructor takes a `Corex\Mail\EmailLanguage` first; `Corex\Guides\Support\SupportMailer`
  takes one first too; `Corex\Guides\Support\SupportMessage` takes `category`, a key, where
  it took `categoryLabel`; `SupportRequestController::categories()` is
  `SupportCategory::labels()`. The container makes all of them.

- **A site whose forms are registered in code starts to get the New submission
  notification.** Nothing to set. It is raised for submissions stored from now on:
  submissions already in the inbox get none. Its key is `submission.new:<form slug>`, the
  slug the form is registered under, the same shape a form built in Forms & Flows has
  always had; a site that publishes a notification of its own for the same form under that
  key adds to the same item, and under any other key makes a second one. The failed-email
  notification's key is `submission.email_failure:<form slug>`. A site whose form lists a
  listener of its own for the email, in place of `SendEmailListener`, is told of a failed
  email only if that listener says how it went:
  `$event->notifiedAs(NotificationDelivery::fromResult($mailer->attempt($request)))`, where
  the mailer is an `AttemptingMailer` (the one the mail add-on binds is). Without that line
  nothing is raised for the email, as before. That line is for a listener that sends while
  the request runs. A site that queues the email and sends it afterwards (Muva does, from
  WP-Cron) has no result to report then, and nothing in this change takes one later: its
  failed notification emails raise no notification, as before. In PHP: `FormSubmittedEvent` gains
  `notifiedAs()` and `delivery()`; `Corex\Forms\Submission\SubmissionProcessedEvent` is now
  also dispatched for a form defined in code, with `flowId` 0
  (`SubmissionProcessedEvent::NO_FLOW`) and `ownerId` null, so a listener a site has on it
  hears of those submissions too and must not take the id for a flow's;
  `NotificationDelivery` gains `failed()`; `FlowFilterOptions` gains `nameOf()`.

- **A right-to-left site on v0.45.1 or v0.45.2 sends the emails of the shared layout
  right-to-left again.** Those are the contact notification and an Email Studio template
  that has a layout. They have been left-to-right since the site took either release.
  Nothing stored changes, and an email already sent is as it was sent. In
  PHP, `SubmissionFileDelivery::register()` is gone: the provider hooks the action. The
  constructor of `Corex\Email\Template\Layout` also takes a closure that answers with the
  brand; an array is taken as before.

- **A site whose theme is its own is not moved by the theme's new gutter.** The side
  padding and the template changes are in the Corex theme. Muva's, Perego's and Mizzey's
  themes are themes of their own, not children of it, with their own `theme.json` (read on
  this machine, 2026-10-13), so none of their pages moves. A site that does run the Corex
  theme gets the gutter on every page, and a block set to full width or to wide in a
  page's content becomes that wide on a desktop, where it was held to the text column: look
  at pages that hold one. A template such a site saved a copy of in the Site Editor keeps
  the old markup; there, set its Content block to full width, or reset the template. What
  does reach every site is the form: in a window 600 pixels wide or less a `corex/form` is
  one column (`grid-template-columns` on `.corex-form`, and a field is `grid-column: 1 / -1`
  where it was `span 12`). A site that restyles the form's grid at that width should look
  at it on a phone. The form's stylesheet is one of the framework's built files: the
  `npm run build` of a site's update steps makes it, and nothing of the site's own has to
  be rebuilt. Neither Muva's nor Perego's theme sets a root padding
  (read the same day); whether their pages keep a gutter on a phone is theirs to measure,
  and `tests/e2e/theme-gutter.spec.js` shows how.

- **The account block's two lists changed, in the page and in the routes.** Only for a
  site that has Corex Profile on. `GET corex/v1/account/notifications` answers with the
  newest ten events of two kinds, `profile.updated` and `sessions.revoked_others`, and no
  longer with every event the person is the actor of: a site that read that route for a
  person's whole activity reads less. Each event gained `label` and `when`, and each
  session of `GET corex/v1/account/sessions` gained `device` and `signedIn`; nothing was
  taken out of either. In the page a row is `<li class="corex-account__entry">` holding
  two `<span>`s, where it was an `<li>` of text, and the two `<ul>`s have `role="list"`
  and no bullets: a site that styles `.corex-account__session-list li` or
  `.corex-account__notification-list li` itself has to look at it again. Six strings are
  new in the `corex` text domain. Read on this machine on 2026-10-13: nothing under
  `sites/` in the Muva or Perego checkouts names the block, its lists or the two routes.
  Nothing to rebuild: the block's script and stylesheet are not built.
- **A script that reads `GET corex/v1/access/requests` has to be signed in as somebody
  who may open CoreX Access & Abilities.** Anybody else is answered `403`. Nothing in
  CoreX read the list through the route: the screen is handed it with the page. In PHP,
  `AccessController::requests()` is gone; the route's two methods call
  `pendingRequests()` and `createRequest()`.

- **The account block has a new element and a new sentence to translate.** Only for a
  site that has Corex Profile on. `<noscript><p class="corex-account__noscript">` is the
  first child of `.corex-account`, and the second on the two page loads that say what
  became of a password reset, where the reset's message line stays first: a site that
  styles the block itself, or selects its first child, sees it with scripting off only.
  Two strings are new in the `corex` text domain: the note's, and "The site could not be
  reached, or its answer could not be read. Please try again." Nothing to rebuild: the
  block's script and stylesheet are not built.

- **The password-reset email of a site that uses the account block links to the account
  page, and a visitor chooses the new password there.** It applies to a site with the
  Corex Profile add-on active and the `corex/account` block on a page; no other site sees a
  change. The email's subject, wording and sender are unchanged: they are WordPress's. What
  a site has to check: a page cache must pass a request with a query string to WordPress
  (`?corex_reset_login=…&corex_reset_key=…`, then `?corex_reset=1`), which is what caches
  do unless they were told to ignore query strings; and a site with code of its own that
  calls `POST corex/v1/account/reset-request` keeps WordPress's link until it sends the
  forgot-password form's hidden `page` field with the request. A plugin that rewrites the
  whole reset email and leaves no address with the key in it is left alone. A reset asked
  at `wp-login.php` is unchanged. For a site that styles the block itself: on the two page
  loads that say what became of a reset, the block's first child is a
  `.corex-account__status` again, with its `data-state`. Nothing to rebuild: no script or
  style changed. Which client installs have the add-on on is in the entries below, and was
  not read again for this one.

- **A site with an access request store of its own has one method to rename, and a script
  that asks for access has one field to read.** `Corex\Access\AccessRequestStore::create()`
  is now `createUnlessPending()`: it returns `null` when the requester already has an open
  request for the same ability or area, and has to ask and store as one step.
  `AccessService::pendingRequestFor()` is removed; `requestAccess()` answers the question
  itself, with a `blocked` result. A script that posts to `corex/v1/access/requests` is
  answered `200` for a repeat, as it was, and has to read `data.result.state` to know that
  nothing was created (DECISIONS #343). MUVA's and Perego's own code under `sites/` was
  searched on 2026-10-13 and uses none of the three; mizzey was not read. Nothing to
  rebuild: no script or style changed.

- **The account block's message line moved, and its fields are 16 pixels narrower.** Only
  for a site that has Corex Profile on and styles the block itself. The one
  `.corex-account__status` that was the first child of `.corex-account` is gone; there is
  one inside each `.corex-account__form`, after its button, and one inside
  `.corex-account__sessions`. It no longer has the `hidden` attribute: an empty line is in
  the page with no box, so a rule written for `.corex-account__status[hidden]` matches
  nothing, and one for `.corex-account__status` now matches several elements. The fields
  (`.corex-account__row input`) are sized with their padding and border inside their
  width. Read on this machine: nothing under `sites/` in the Muva or Perego checkouts
  names the block. Nothing to rebuild: the block's script and stylesheet are not built.
- **An account registered through the account block before this release, with no
  username, keeps its email address as its display name** and nickname, and keeps the
  address, without its punctuation, in the address of its author page. Nothing rewrites
  them: a display name may by now be one its owner chose, and a changed author address
  breaks the links to it.
  `wp user list --fields=ID,user_login,user_nicename,display_name,user_email` shows them:
  such an account's login is its address. Its owner can change the display name
  on the account block's **Profile** form. That does not change the nickname or the author
  address, and, as measured, it does not change the comments already written: WordPress
  copies the name into each comment when it is posted. From this release, on a site with
  the add-on active and registration open, a new member who typed no username is shown
  "Signed in as" the first part of their address, and their comments are signed with it.
  Nothing to rebuild: no screen, script, style, route or interface changed. The add-on is
  switched off on Muva by its own decision record, and is inactive, with registration
  closed, on the Perego and Mizzey installs of the development machine, as read on
  2026-10-13; their live hosts were not read.
- **A site with a gateway of its own for the account add-on has one method to add.**
  `Corex\Profile\Account\AuthGateway` has a new method, `displayNameAsKept()`: the display
  name as the account would hold it, which the Profile form's length rule is asked of. A
  gateway that keeps a name as it is handed over returns it. Neither the Muva nor the
  Perego site's own code implements the interface, as read in both checkouts on 2026-10-13.
- **A name or an id longer than 191 characters is cut on the activity record.** Code of
  your own that calls `Corex\Activity\ActivityService::record()` may hand it an actor's
  label, a target's label and a target's id of any length: each is kept to 190 characters
  and an ellipsis. Records already written are as they were, and none of them is longer:
  the table refused those. No table changed and there is nothing to rebuild.
- **The ids of the account block's fields changed.** Only for a site that has Corex
  Profile on and selects a field of the block by id in its own stylesheet or script.
  `corex-account-login`, `corex-account-password`, `corex-account-email` and the others
  are gone. An id is now `corex-account-`, the block's number on the page, the form and
  the field's name (`corex-account-1-login-password`), and the number is not promised to
  stay the same: select a field by its form and its name
  (`[data-corex-account-form="login"] input[name="password"]`). The fields' names, the
  forms' `data-corex-account-form` values and every class are as they were. Read on this
  machine on 2026-10-13: nothing under `sites/` in the Muva or Perego checkouts names the
  block or an id of it. Nothing to rebuild.
- **The account block's fields gain an `autocomplete` attribute.** Only for a site that
  has Corex Profile on. Every labelled field of the block has one now; the profile guide
  lists the values. A visitor's
  browser may offer more than it did: Chromium takes the sign-in and the forgot-password
  field for an email address as well as a username, and the registration form's passwords
  for new ones. A site that prints its own sign-in form beside the block, or sets
  `autocomplete` on these fields from its own script, should check that the two agree. No
  id, name, class or route changed. Read on this machine on 2026-10-13: nothing under
  `sites/` in the Muva or Perego checkouts names the block. Nothing to rebuild.
- **A registration with the person's own address as the username can make a different
  account than it did.** Only for a site that has Corex Profile on and registration open.
  Where the address was typed into Username in other capitals than into Email
  (`Kim@Example.com` beside `kim@example.com`), the login was the username as typed and
  the account was named `Kim`; the login is now the address as it is in Email, and the
  name `kim`. Where the address was refused as a username (a `+` in it, or over 60
  characters) the account is now made. The same address in both fields in the same
  capitals makes the account it made before. No method was added to `AuthGateway`, so a
  site's own gateway needs no change. Read on this machine on 2026-10-13: nothing under
  `sites/` in the Muva or Perego checkouts names the block, the account service, the
  gateway or the register route. Nothing to rebuild.
- **A template, a layout or a partial saved in Email Studio before this release, with a
  backslash in it, is still stored without it.** Nothing rewrites it: what was dropped is
  not in the database to put back. Open it, write the backslash again and save. The
  captured emails and the attempts already listed keep the subject and the body they were
  stored with. Nothing to rebuild: no screen changed, and no class or route did.
- **A submission, a note or a flow stored before this release with a backslash in it is
  still stored without it.** Nothing rewrites it: what was dropped is not in the database
  to put back, and a stored "C:offersnew" cannot be told from one that was typed so. A
  submission already received stays as it is listed. A flow whose field has a `pattern:`
  rule with a backslash in it (`\d`, `\s`, `\.`) is not checking what was written: open the
  flow in the builder, write the rule again, save and publish. Whether a site holds such a
  flow was not read.
- **Code of your own that keeps text through `Corex\Repositories\PostRepository` or
  `Corex\Fields\MetaFieldDriver` hands it over as it is**, without slashes, which is what
  both always asked for. Text read from `$_POST` goes through `wp_unslash()` first, as
  WordPress asks; text that was handed over still slashed was stored right by accident and
  is now stored with its slashes. Code that put slashes on to get round the loss takes them
  off. Neither the Muva nor the Perego site's own code calls either class, as read in both
  checkouts on 2026-10-13. Nothing to rebuild: no screen changed, and no class or route did.
- **Rows imported on CoreX → Data before this release, from a file with a backslash in it,
  were imported without it**, and comments, editorial notes and names saved before it are
  stored without theirs. Nothing repairs them: a name or a note is written again, and an
  imported row is corrected where it was imported to.
- **A site on a Windows host has WebP records that name no file.** `wp corex media
  reset-webp` finds nothing to delete for a picture converted before this release, and
  deleting such a picture leaves its `.webp` beside where it was. Read in the command, not
  run on such a site. A site on a Linux host is not affected.
- **A kit of your own that hands `BlueprintActivator::seedPages()` a page** hands it the
  title and the markup as they are. A page it stored before this release with a block's
  attributes in it is stored without their backslashes: apply the kit again and choose to
  replace the page.

- **`POST corex/v1/account/register` answers 422 with the code `invalid_username`** for a
  username it used to change and accept: one with an accent, markup, a backslash, a quote,
  or any character other than unaccented letters, digits, spaces and _ . - @. A page of
  your own that posts to the route shows the message it is given, as the account block
  does. An account registered before this release under a changed username keeps it: its
  owner signs in with the address, or with the username as it was stored.
- **A member whose password has a quote or a backslash in it, and who chose it on the
  account block, is signed out of their other browsers once**: the next time they sign in
  on the account block, when their account is moved (DECISIONS #334). WordPress makes a
  browser's cookie from the stored password, so it does the same after any password
  change; the add-on ends those sessions, so that the account's list shows only ones that
  work.
  A password-reset link that was waiting for that account stops working, and whatever
  listens on WordPress's `wp_set_password` action is told, as read in WordPress. Nobody has
  to do anything. A member with such a password who does not sign in on the account block
  again is not moved, and `wp-login.php` goes on refusing them until they reset it.
- **Code of your own that listens on `authenticate`** is handed a password by the account
  block's sign-in with a level of slashes on it, as it always was by `wp-login.php`. Read,
  not run with such code.
- **`Corex\Profile\Account\AuthGateway` has a new method, `acceptsUsername()`.** A class of
  your own that implements the interface has to add it. Nothing under `sites/` in the Muva,
  Perego or Mizzey checkouts names the interface, as read on 2026-10-13. Nothing to rebuild:
  no screen, script or style changed.

- **A subject can hold `<`, `>` and `&` together now**, in a reply and in an email sent from
  Email Studio's **Test send** and **Resend**. A design of your own registered on
  `corex_email_design` is handed the subject as plain text, as it always was told
  (`$content->subject`: "Escape it before you print it"), and a design made by
  `wp corex make:email-design` escapes it. One that prints the subject without escaping it
  has to escape it: until now a subject with a `<` in it arrived written as entities, or
  without what stood between the angle brackets, and no longer does. Code of your own that reads a reply's `subject`, an attempt's
  or a captured email's, and prints it into a page escapes it there too.
- **An email made from an Email Studio template can have `<`, `>` and markup in its subject
  now**, from the template's own subject or from a value merged into it. Until now both were
  stripped. Code of your own that prints such an email's subject into a page (an attempt's, a
  captured email's) escapes it there, as above. A template whose subject merges a value that
  was written as markup, a field kept as HTML say, now shows the tags in the subject: merge a
  plain value there. A merged subject longer than 300 characters is cut at 300; it was sent
  at any length.
- **New class `Corex\Mail\SubjectLine`** (`SubjectLine::of($typed)`), for code of your own
  that takes a subject somebody typed. Nothing to rebuild: no screen changed.
- **A reply's email looks different at the top**: the header is inside the card, the logo is
  at most 48 pixels tall, and a square logo has the site's name beside it. A site whose logo
  is an SVG now shows its site icon or its name there: set a PNG under CoreX → Settings →
  Mail → **Email logo** to show a logo. A site that registered its own design on
  `corex_email_design` is untouched. A design generated before this release keeps the header it was written with;
  to take the new one, copy the header from a newly generated file.
- **`Corex\Email\Design\EmailBrand` gains `logoWidth`, `logoHeight`, `withLogoSize()`,
  `logoBox()` and `logoIsItsName()`**, and two optional last constructor arguments. A brand
  built in a `corex_email_brand` filter says its logo's size with `withLogoSize()`. A design of your own may draw
  its logo from `logoBox()`; one that does not is unaffected.
- **New route: `POST corex/v1/submissions/{id}/replies/{reply}/send`**, with no body. It
  answers as the reply route does, with `draft_ended` beside `recorded`. Each of a
  submission's `replies` gains `can_send_again`. **`SubmissionReplyStore` gains
  `replace(int $submissionId, SubmissionReplyRecord $was, SubmissionReplyRecord $now): void`**:
  a site that implements that store itself has to add it. A reply being sent again has, for
  as long as that takes, a last attempt in state `sending` with an empty `attempt_id`.
- **`Corex\Mail\SubmissionEmailGateway::reply()` takes a fourth, optional argument**, a
  `Corex\Mail\ReplyConversation`, **and the interface gains
  `conversation(string $recipient, array $attemptIds): ReplyConversation`.** A site that
  implements this seam itself has to add both. A site that uses CoreX's email add-on, or
  none, has nothing to do.
- **A site that sends its own confirmation email** through `Corex\Mail\Mailer` can have
  replies continue from it: where it sends it, call
  `SubmissionConversation::began($submissionId, $request)` with the `MailRequest` it sent.
  It records an email only where the submission's sender is one of the request's recipients.
  The guide "Mail" shows the listener. Without it, replies to that site's submissions are new
  emails until the first reply, which the next one then continues. What it records is post
  meta on the submission, `corex_submission_conversation`: code of your own that copies or
  removes a submission's personal data has to include it.
- **`POST corex/v1/submissions/{id}/reply` takes `thread`**, `conversation` or `new`; left
  out, the reply is a new email, as before. A submission's detail gains
  `reply_conversation` (`{ available, subject }`), and each of its `replies` a `thread`.
- **An email's `Message-ID` is now CoreX's**, `<10 to 20 characters@your site's host>`. A
  mail provider that replaces it with its own (some sending services do) sends the email as
  before, and replies to it cannot join it.
- **CoreX's own listener on `phpmailer_init` now runs at priority 9999**, after the listeners
  that set a mail server up, where it ran at 10. A listener of your own at a later priority
  that changes how an email is sent is not seen by it.
- **An email CoreX sends with a plain-text version or an id carries a header `X-Corex-Send`
  as far as WordPress's mailer**, where CoreX takes it off. A mail plugin that sends without
  firing `phpmailer_init` sends that header with the email; it holds a value made for that
  one email and nothing else.
- **A submission's detail gains `reply_subject`**, and `SubmissionReplyView::of()` takes
  the submission's record where it took its id.
- **New routes: `POST` and `DELETE corex/v1/submissions/{id}/reply/draft`**, and a
  submission's detail gains `reply_draft` (`{ subject, body, saved_at, thread }` or null)
  for the person asking; the route takes `thread` too. A draft is post meta on the submission, `corex_reply_draft_{user id}`. Code
  of your own that copies or removes a submission's personal data has to include it, as it
  does `corex_submission_replies`.
- **`SubmissionControllerServices` takes a `SubmissionReplyDrafts`**, and
  `SubmissionEmailService` an optional `SubmissionReplyDraftStore`;
  `SubmissionReplyView::of()` also takes the id of the person asking. Code that takes them
  from the container is unaffected.
- **The admin bundle changed**: rebuild `plugins/corex-config` after merging.
- **The page that shows a new preview link is marked up differently.** The link is the value
  of the field `#corex-preview-link`, where it was the text of a paragraph in
  `.corex-standalone__detail`. A browser test or a script of your own that read it there has
  to read the field. Two strings in the `corex` text domain are new: "Copied." and "It could
  not be copied for you. It is selected: copy it from the keyboard." The field's label and
  the button use "Preview link" and "Copy link", which the domain already had. Nothing to set
  and nothing to rebuild for it: the page carries its own script.

- **A script that calls `corex/v1/access/...` is answered 400 where it was answered 500.**
  One that treats any status outside 2xx as "not done" needs no change. One that retries
  on 5xx stops retrying a request that could never succeed. The codes are listed under
  "What the REST routes answer" in `docs/en/03-operations/security.md`. A site's own PHP
  that catches `InvalidArgumentException` from `AccessService` or `AccessPolicy` still
  catches: they now throw `Corex\Access\InvalidAccessInput`, which extends it. Read on
  2026-10-13: nothing under `sites/` in the Muva or Perego checkouts names the routes or
  either class (DECISIONS #350).

- **A site installed from the shared-host package should have no `wp-content/.env`.** That
  is the only place such a site's `.env` is read from, and a web server gives the file to
  anybody who asks for it unless it was told not to. If one is there, move its values to
  options and delete it. Nothing in this release changes where the file is read from
  (DECISIONS #368).
## [0.45.2] — 2026-10-11

Two changes on top of v0.45.1, both for a form defined in code.

**A form's notification email names the file it was sent with and links to the submission.**
The email printed the number the file is stored under. It prints the file's name, and a line
under the answers links to the submission in the inbox, where whoever may read it opens the
file. The file is not attached.

**The inbox's search finds a submission by the sender its row shows.** A search for the name or
the email shown in a row answered "0 accessible submissions" for every form defined in code.

Nothing to set and nothing to rebuild. Read Client impact if a site writes its own notification
emails: CoreX's email is not the one such a site sends, and its listener is handed what it
needs to add the same link. A search does more work than it did; the measure is below.

### Changed

- **A form's notification email names the file it was sent with, and links to the submission**
  (spec 081, Phase G; DECISIONS #319). The email printed the number the file is stored under
  ("Cv: 224"). It prints the file's name, and under the answers a line says the file is opened
  from the submission, after signing in to the site, with a link that opens the Submissions
  inbox on that submission. The file is not attached: that is the owner's decision, because a
  file sent to a mailbox cannot be taken back, and the inbox gives it only to whoever may read
  the submission. An email of a submission with no file is as it was.

### Added

- **A form's listener can point at the stored submission.** `FormSubmittedEvent::submissionId()`
  is the id of the submission, once the listener that stores it has run, and
  `Corex\Mail\SubmissionAddress::of($id)` is where it is read in the admin.
  `Corex\Forms\Submission\UploadedFileNames::in($slug, $values)` gives the name of each file
  sent with a form.

### Fixed

- **The inbox's search finds a submission by the sender its row shows** (spec 103, T110 to
  T113; DECISIONS #318). A submission of a form defined in code showed its sender's name and
  email in the row, and a search for either answered "0 accessible submissions": the search
  read two fields only a flow's submission has. It now looks where the row reads the sender,
  in the answers named `name`, `full_name`, `first_name`, `email` and `email_address`. The
  search on CoreX → Data → Form submissions is the same one and finds them too. It does not
  look in the other answers.

### Client impact

- **A site that writes its own notification emails** (a form that lists its own listener) is
  not changed by this: CoreX's email is not the one it sends. To link its own email to the
  submission, list `StoreSubmissionListener` before its listener, read
  `$event->submissionId()`, and ask the container for `Corex\Mail\SubmissionAddress`.
  `$event->values` still holds a file as the number it is stored under.
- **A routed email template that prints a file's answer** (`submission.<field>`) prints the
  file's name where it printed that number. The address is in the context as `submission_url`.
- **Nothing to rebuild**: no script or stylesheet changed.
- **The search finds submissions already stored**: nothing is written to them, and there is
  nothing to run. A form whose name or email question has another name than the five above
  shows no sender in its row, and is found by its form.
- **A search does more work than it did**, because it now reads the senders of forms defined
  in code, which it used to pass over. Measured on 10,000 submissions, the search's statement
  took about a third of a second where it took a tenth; that is still less than listing the
  inbox with no search (DECISIONS #318). It was not measured on a smaller site.

## [0.45.1] — 2026-10-11

One fix, reported from a client site on v0.45.0: a file sent with a form could not be opened
from its submission. Under "Answers" in the Submissions inbox there was the number the file is
stored under and nothing to press. The pane now shows the file's name as a link, an export
names the file, and who may open it is who may read the submission.

Nothing to set and nothing to rebuild. Two things are not changed by it and are still wrong:
the notification email of a form with a file prints that number and carries no file, and
CoreX → Data → Form submissions prints it too.

### Fixed

- **A file sent with a form is opened from its submission** (spec 081, Phase F; DECISIONS #317).
  Reported from a client site on v0.45.0: under "Answers" in the Submissions inbox, a
  submission that carried a file showed the number the file is stored under (`224`) and
  nothing to press. The pane now shows the file's name as a link, and pressing it downloads
  the file. It says "File missing" when the file is gone, and a file question nobody answered
  is not listed. The same in the trash, until the submission is deleted for good.
- **Who may open it is who may read the submission.** The link is to an address of the
  submission's own, checked on every request against the inbox's rule: the person manages
  submissions and their scope allows that one. A role that was given the inbox and is not an
  editor opens the file; an editor who was not given the inbox does not. Signed out, or with a
  link made for somebody else, no file is given.
- **A submissions export names the file.** A file's column held the same number. It holds the
  file's name, or "File missing".

### Client impact

- **Nothing to set, and nothing to rebuild**: no script or stylesheet changed.
- **A site whose own code reads `GET corex/v1/submissions/{id}`** finds, for a file's answer,
  an object (`id`, `name`, `url`, `missing`) where there was a number.
- **Not changed by this, and still wrong**: the notification email of a form with a file prints
  that number and carries no file, and CoreX → Data → Form submissions prints it too. Both are
  in `PROGRESS.md` under "Open, and not hidden".

## [0.45.0] — 2026-10-11

Everything on `main` since v0.44.0, again with no pull request left open behind it: three things
built, and a run of fixes.

**A release is installed from the admin.** On CoreX → Releases a site on a host with no command
line installs its next release, and goes back to the one before. **It has not been run on a
shared host yet**: make the first one a release that changes nothing important, with somebody
watching. This release itself still has to reach a site the old way.

**A reply is a designed email.** It is written in an editor, previewed as the email it will be,
sent with a plain-text version beside it, in the site's own colours, logo and footer or its own
template, and kept on its submission. The reply box says, before anything is typed, when a reply
will not be delivered.

**Several data models are exported in one go**, and a column that holds personal data leaves the
site in a file only with a person allowed to export personal data. Until now subscribers, job
applicants, login attempts and the activity log's actors were exported with no confirmation and
no right asked (Security, below).

**Fixed**, mostly in dialogs: the `corex/modal` and `corex/drawer` blocks (closed by a press that
began inside them, larger than the window, title and close button scrolled away, no name without
a title, nothing to read with scripts off), the admin's own dialogs closed the same way, and a
secondary button drawn with two borders.

Read Client impact before a site takes this. What acts on a running site without being asked: a
person who is not an administrator loses the personal columns in a Data export until given
"Export personal data"; Data export files older than 30 days are removed at the first daily
clean-up; on a production site with no delivery provider, or with live delivery off, Send reply
is switched off; a reply's email looks different; and a cached page holding a `corex/modal` or a
`corex/drawer` has its old markup under the new stylesheet until the cache is cleared. A site
that implements `SubmissionEmailGateway` or `DataExportStore` itself has methods to add. Building
needs a rebuild of `plugins/corex-config` and of `addons/corex-ui`.

### Added

- **A release is installed from the admin** (spec 107, slice 4). On CoreX → Releases a package
  that was read and not refused can be installed. The screen states what installing does and
  gives the recovery link, to copy or save as a file, before it asks for the version to be
  typed. Then the site unpacks the package beside itself, checks each folder against the
  package's own measure, copies CoreX's tables as they are, and puts the release in place by
  renames written down first. The request after that is answered by the release just installed:
  it brings the database to the release and lists what moved, and only then is the release
  recorded as the site's. Each step is its own request, the screen says which one the site is
  at, and an installation whose browser went away is gone on with by whoever next opens the
  screen and may install releases (DECISIONS #307).
- **A folder a release owns is replaced whole.** A file the release before shipped and this one
  does not is not left on the site: it is in the kept previous release. A test is named for the
  day this was missing (2026-10-11, pattern files of an earlier theme left by extracting a zip
  over it). A folder the running release owned and the package does not hold leaves the site
  with the previous release, and the screen names each before the administrator confirms.
- **`COREX_ALLOW_RELEASE_INSTALL`.** A site that sets `DISALLOW_FILE_MODS` could not install a
  release, and the screen told it to lift the setting. One line in `wp-config.php`,
  `define( 'COREX_ALLOW_RELEASE_INSTALL', true );`, now allows a release to be installed from
  the Releases screen and nothing else: WordPress's own installers, updaters and editors stay
  off. The screen gives the line where it is needed.
- **`--with-plugin=<folder>` on the package builder.** A plugin that is neither CoreX's nor the
  site's own (a mail plugin, say) is named to `npm run build:dist`, any number of times, and is
  then a folder of the release like the others: listed, measured, checked on the site and
  replaced whole. `corex-release.json` lists such plugins under `third_party_plugins`.
- **A visitor is held off while a release's files are in place and its database is not.**
  WordPress's own maintenance answer, for those seconds, from the swap until the finishing
  request; it lets through the one request carrying the installation's key.
- **A copy of CoreX's tables before a release changes them**, one for each table in the schema
  registry, named `<table>_cxrel_<yyyymmddhhmm>`. Kept for a person to read from; nothing puts
  one back. One set is kept: an installation removes the copies of the one before it.
- **Going back to the release before, from the screen** (spec 107, slice 5). CoreX → Releases
  shows which release is kept and which replaced it, says what going back does not undo, and
  puts the previous release's folders back in one action confirmed by typing its version. No
  change to the database is reversed, and the answer says so (DECISIONS #310).
- **A return made through the recovery link is found.** The link works without CoreX, so CoreX
  cannot hear of it. When the Releases screen is next opened it finds the folders were put back,
  records the return as one nobody is known to have made, sets the site's record of its release
  right, and removes the newer release's folders and the recovery file.
- **What is kept goes after its time, when the screen is opened.** A copy of the tables after
  14 days; a package, or part of one, that was sent and never installed after 7. No scheduled
  job does this: it happens when somebody opens Releases.
- **What happened here.** The screen lists each installation, refusal, return and installation
  that did not complete or was given up, newest first, with who did it and when.
- **The screen says it is not a backup**, where the running release is stated.
- **Two guides for a host with no command line** (spec 107, slice 6).
  `docs/en/05-deployment/releases-from-the-admin.md`: building the package, a third-party
  plugin in it, the line for a site that sets `DISALLOW_FILE_MODS` and what it gives, what is
  replaced and what is not, the database step, the way back and what it does not undo, each
  refusal, and what is left on the host. `first-installation-by-hand.md`: the one installation
  that is still done by hand, and how a site that has been updated by unpacking zips moves to
  the screen. The other deployment pages point to them.
- **The reply box says, before anything is typed, when a reply will not be delivered, and where
  that is changed** (spec 106, slice 1). On a production site a reply is delivered only when
  CoreX → Settings → Mail has a delivery provider chosen and live delivery on. Nothing beside
  the box said so: a reply written on a site without them was refused. The Reply section now
  says which of the two is missing, links somebody who may change settings to the Mail
  settings, tells anybody else who can, and switches **Send reply** off until it is set. On a
  development site, and a staging site with live delivery off, it says a reply is kept in Email
  Studio and delivered to nobody. The statement comes from the decision the sending itself
  takes, so the two cannot disagree (DECISIONS #305).
- **A reply arrives as a designed email, with a plain-text version beside it** (spec 106,
  slice 2). The site's logo, or its name, above the message on a card with CoreX's brass edge,
  and a footer naming the site and linking to it. It holds at phone width, has a dark palette
  for a mail client that asks for one, reads right to left on a right-to-left site, and lets
  each paragraph take its own direction, so an Arabic line in an English reply starts from the
  right. The same words go with it as plain text, with links written out and list items
  marked, as the alternative part of one message. The reply used to be wrapped in a bare shell
  that set no type, no colour and no footer, and was sent as HTML alone (DECISIONS #308).
- **A site gives its emails its own colours, logo and footer, or its own template** (spec 106,
  slice 4), from its own settings or its own plugin and with no framework file changed.
  CoreX → Settings → Mail has an **Email accent colour**, an **Email logo** and an **Email
  footer line**. The filter `corex_email_brand` reaches the other colours. The filter
  `corex_email_design` replaces the template, and `wp corex make:email-design <Name>` writes a
  working copy of the standard one into the site's plugin to start from. A site's design that
  throws, answers nothing or leaves the message out does not stop a reply: the email goes in
  the standard design, and the people who manage email are told which design failed and how
  (DECISIONS #311). The guide is "A site's own email design".
- **A reply is written in an editor, and previewed as the email it will be** (spec 106,
  slice 3). The message box has bold, italic, bulleted and numbered lists and links, from a
  toolbar or from the keyboard (Ctrl or Cmd with B, I and K; with Shift and 8 or 7 for the
  lists). A link is asked for in the page, and one that goes anywhere but the web, a mailbox
  or a telephone is refused there. What is pasted keeps that formatting and loses the rest.
  Each paragraph reads in the direction of what is written in it. **Preview** shows the email
  the server will send, in the site's design, at the width of a wide screen or of a phone,
  with its plain-text version; the email that is then sent is that one, to the byte. The box
  was a plain text area and there was no preview (DECISIONS #313). A draft kept between
  visits is not built yet.
- **The colours and type of a CoreX email are defined once**, in the email add-on
  (`Corex\Email\Design\EmailPalette`, `EmailBrand`), for every email drawn from them. They
  were inside the Guides add-on's support message.
- **A reply is kept on its submission and listed there**: its subject, its text, who sent it,
  when, and what happened to it. The history held an action and a state and nothing of what was
  said. A reply that was not sent is listed as not sent, with the reason.
- **A model says which of its columns hold personal data, and of which kind** (spec 109, slice
  1). `ManagedTable` takes `personalData`, a column's id to one of the kinds `DataField` has:
  contact details, names and identities, what people wrote, sign-in and security records,
  interests and behaviour, sensitive details, or none. The ten tables CoreX and its add-ons
  ship declare theirs. CoreX → Data → Models says in words what each field holds, where it
  printed a key (DECISIONS #309).
- **One right to take personal data out of the site in a file**: "Export personal data"
  (`corex_export_personal_data`), an ability of its own that an administrator holds and
  CoreX → Access & Abilities can give. Managing data, data models or submissions does not carry
  it.
- **Docs**: [Personal data in exports](docs/en/03-operations/personal-data-in-exports.md), with
  its Arabic page, and a step in the in-admin guide for the Data screen.
- **Several data models are exported in one go** (spec 109, slice 2). CoreX → Data → Export
  lists the models a person may export, in two groups, each with how many records it holds,
  and ticks none. Two or more ticked models open one dialog and are written into one file: a
  workbook with a sheet for each, an archive with a CSV file for each, or a PDF with a section
  for each while their records together fit one. A model that holds no records is left out and
  the dialog says so; a model that goes away while the export is written is left out and named,
  and the rest are written. The tab had one dropdown named "Model" (DECISIONS #312).
- **A Data export's history says what became of each file**: the models it covered, the
  format, the records, the size, who made it, and when its file expires, expired or was
  deleted and by whom. A file can be deleted, after being asked again, and an export that was
  not finished can be taken on from where it stopped. A person sees their own exports and an
  administrator everybody's.
- **`ManagedTable` takes `category`**, `records` or `log`, for the two groups the Export tab
  lists models in. Left out, a table that can be written to is records and any other a log.
- **Docs**: [Exporting data](docs/en/03-operations/exporting-data.md), with its Arabic page.

### Changed

- **The pane says what happened to a reply**: sent, and to which address; kept on the site and
  not delivered; or not sent, with the reason, and what was written left in the box. It said
  "Reply processed by Email Studio." for all three.
- **What is posted as a reply is reduced to the formatting a reply has**: paragraphs, line
  breaks, bold, italic, lists, and links to the web, a mailbox or a telephone. Anything else is
  removed and its words kept. The route used to refuse a body holding a script, an event
  attribute or a `javascript:` address; it removes them now.
- **The Data export offers a column that holds personal data only to a person allowed to export
  personal data**, says how many columns it is not offering, and refuses one from anybody else
  with a 403 whatever was sent. Its confirmation names the kinds of personal data in the
  columns chosen; it said "contains personal data" and named nothing.
- **Every answer of a form submission is personal data on the Data screen**, as it always was in
  the Submissions inbox. The Data screen guessed from an answer's key, so a name, a company and
  a budget were exported with no confirmation.
- **The Submissions inbox asks for the same right.** It let an administrator export personal
  columns and nobody else; it now lets whoever holds "Export personal data". The filter
  `corex_submission_export_personal_data` still has the last word.
- **A Data export's file is removed 30 days after the export was made**, as a Submissions
  export's is; the entry stays. Nothing removed one before, while the notification for a
  finished export said the file "stays available until the export retention window ends".
- **The notification for a finished Data export opens the Export tab.** It opened the Data
  screen's first tab, with nothing to download in sight.
- **The Export tab is shown to a person who manages data.** It asked for the ability to manage
  data models, which no export asks for, so a person who could export from the Records tab was
  not shown the tab made for exporting.

### Security

- **Subscribers, job applicants, login attempts and the activity log's actors were exported from
  CoreX → Data with no confirmation and no right asked.** Every column of every managed table
  was declared as holding no personal data, by the code that read the table and not by the
  table. A column is now what its table declared, and a column nothing was said about is
  treated as personal data. Read from the code on 2026-10-11 while specifying spec 109; nobody
  reported a file taken this way.
- **The Data screen exported a submission's personal columns to anybody who managed
  submissions**, where the Submissions inbox withheld the same records from everybody but an
  administrator. One rule now holds in both.

### Fixed

- **A modal or drawer block is not closed by a press that began inside it, or by a click on
  its own panel.** On a page, pressing the mouse on a button inside a `corex/modal` or
  `corex/drawer`, sliding off it and letting go over the dimmed page closed the dialog, and so
  did a press begun on the dimmed page and let go inside. A click on the panel's own padding
  closed it as well, which in a drawer is all the height its content does not fill. Both blocks
  are now left by a press that starts and ends outside the panel. A click or a tap on the
  dimmed page, Escape and the close button close them as before, and focus goes back to the
  button that opened them.
- **A drawer block fits the window, and the end of what it holds can be read.** A
  `corex/drawer` was taller than the window by twice its padding (752px in a 720px window), so
  a drawer holding more than fits stopped scrolling with its last 16px below the window's
  edge: most of the last line of text, or of a link reached with Tab. Its sizes now count its
  padding. On a desktop it is 384px wide where it was 416px, and on a phone it leaves 38px of
  the dimmed page beside it where it left 6px. A `corex/modal` counts its padding and border the same
  way: it kept inside the window by 2px, and on a phone a modal holding a paragraph was as
  wide as the window, with nothing beside it to tap. It is now at most 512px wide where it was
  546px, 92% of a narrow window, and 19px clear of the window's top and bottom.
- **A modal or drawer block opens at its first line, and its title and close button stay in
  view.** A `corex/modal` or `corex/drawer` whose content held a link opened with focus on that
  link and scrolled to it: with the link at the end of a long text, a visitor was shown the last
  lines and never the title or the first ones. Scrolled by hand, the title and the close button
  went up with the text, and on a phone a visitor at the last line had the strip of dimmed page
  beside the dialog to close it with and nothing else. The title and the close button are now
  in a header that does not scroll, and the content scrolls under it. A dialog opens at its
  first line with focus on the close button. The close button is 30px square where it was 21px
  by 18px, and a long title wraps beside it where it ran under it.
- **A drawer block comes in from its own edge on a site read right to left.** There the drawer
  at the end, which is on the left, began 16px inside the window and moved out to its edge.
- **A modal or drawer block with no title has a name.** A `corex/modal` or `corex/drawer` given
  no title had no name for a screen reader to give: it was a dialog and nothing more. It now has
  the label of the button that opened it as its name, so the dialog opened by "Read the terms"
  is the dialog "Read the terms". One with a title is named by its title, as before. A block
  with no title and no trigger label is named "Open", which is a name and a poor one, so in the
  editor the Title field now says, while it is empty, what the dialog will be named in its
  place, and asks for a title when the trigger has no label either (DECISIONS #316).
- **What a modal or drawer block holds can be read with scripts off.** With scripting off in the
  browser the block's button was shown and did nothing, and its content could not be reached,
  though the block's contract said it could. The dialog is now shown in the page where the
  block is, with its title, and the two buttons nothing answers are not shown. Not covered: a
  browser with scripting on in which the block's script was blocked or did not load.
- **A dialog in the CoreX admin is not closed by a press that began inside it.** Pressing the
  mouse on a button in a submission's pane, sliding off it and letting go over the dimmed page
  closed the pane, and a note being written in it was lost; the button's own action was not
  taken. Every dialog the admin draws with `CorexDialog` did this: the inbox's pane and its
  confirmations, the export dialogs, a record's detail on the Data screen and the changes to a
  role on Access & Abilities. A dialog is now left by a press outside it when the press both
  starts and ends outside. Escape and the close button are as they were.
- **Email Studio lists its captured emails when one of them cannot be read.** One record
  whose contents had not survived being stored took the whole list with it, and the screen
  answered an error.
- **Escape in a dialog opened from another closes that one only.** It closed both: leaving
  a confirmation or a preview opened from the submission's pane took the pane with it.
- **Lines posted as blocks a reply does not have stay apart.** `<div>One</div><div>Two</div>`,
  which is what a browser's editor and many pasted pages write, was reduced to "OneTwo" in one
  paragraph; each is now a paragraph, and so is each cell of a pasted table.
- **A paragraph pasted from a word processor is not broken in the middle of its sentences.**
  A line end inside markup is how the markup was laid out, and is read as a space. Lines
  typed with no markup of their own stay lines, as before.
- **What somebody types between angle brackets in a reply is kept.** "Contact Sam
  <sam@example.com>" reached the customer as "Contact Sam", and "<500 EGP and >300 EGP" as
  "300 EGP": the text was read as markup and deleted.
- **A reply that went and could not then be recorded is answered as sent**, with a line saying
  it is not listed and is not to be sent again. The route could answer an error after the email
  had gone.
- **The history says "Reply kept on this site, not delivered"** for a captured reply, where it
  said "Reply sent", and "Email sent again" for a resent notification, where it said "Reply sent".
- **A secondary button in the CoreX admin has one border, in the CoreX palette.** WordPress
  draws a border of its own on these buttons in its admin accent: blue, red on a destructive
  button, pale grey on a disabled one. CoreX drew its line inside that one and left it alone, so
  "Add note", "Move to trash" and "Send reply" in a submission's pane, and the secondary buttons
  of the Data screen, Data Models and the export dialog, were outlined in a colour that is not
  CoreX's, in the light theme and the dark. No button changes size.


### Client impact

- **Clear the page cache after taking this release, on a site that uses a `corex/modal` or a
  `corex/drawer`.** Their markup changed and their stylesheet with it. A cached page holds the
  markup from before, and with the new stylesheet its title sits against the panel's edge and
  its close button under the content.
- **A site that styles these two blocks should look at them once.** What changed:
  - The title and the close button are in a new `<div class="corex-modal__header">` (or
    `corex-drawer__header`), and the close button comes before `.corex-modal__body`, not after
    it. A selector that reaches them as children of the `<dialog>` no longer matches.
  - The `<dialog>` has no padding and does not scroll. The padding is the header's and the
    body's, and the body scrolls. Padding a site put on `.corex-modal` or `.corex-drawer` is now
    added round both, outside the scrollbar: put it on the header and the body.
  - The close button is laid out in the header and is not positioned. `inset`, `top` or `right`
    set on `.corex-modal__close` or `.corex-drawer__close` do nothing now.
  - The title has no margin under it, and there is a line under the header. The text starts 8px
    lower than it did.
- **By the keyboard, a long dialog is scrolled after one press of Tab.** Focus opens on the
  close button, which is outside what scrolls, so the arrow keys and Page Down do nothing from
  there. Tab goes to the content, which takes focus while it holds more than fits, and the keys
  scroll it. Until now they scrolled at once, and took the title and the close button away.
- **A `corex/drawer` and a `corex/modal` are narrower by their own padding**: the text column
  of each is 32px narrower on a desktop (34px in a modal, with its border), and a modal that
  fills its height is 34px shorter. A site that set a width or a height on `.corex-drawer` or
  `.corex-modal` in its own stylesheet now sets the panel's, padding included, and should look
  at the result once.
- **A site on a host with no command line can take its next release from the admin**, once it
  runs this one. This release itself still has to reach the site the old way. After that:
  build with `npm run build:dist -- --client=<slug> --zip`, open CoreX → Releases, send the
  zip, read the statement, save the recovery link, type the version.
  `docs/en/05-deployment/first-installation-by-hand.md`, "A site that is already live", is the
  move step by step. **It has not been run on a shared host:** make the first one a release
  that changes nothing important.
- **A site that sets `DISALLOW_FILE_MODS` adds one line to `wp-config.php`** to use it:
  `define( 'COREX_ALLOW_RELEASE_INSTALL', true );`. Without it the screen reads and receives
  packages and refuses to install, as before, and says which line is missing. A package is not
  signed: with the line in place, whoever holds `corex_manage_releases` can replace the site's
  code. The ability can be denied to a role on Access & Abilities.
- **A client that adds a third-party plugin to its package after the build names it to the
  builder instead**: `--with-plugin=<folder>`. A plugin copied into `dist/` afterwards is in no
  release path, so an installation from the admin neither unpacks nor replaces it.
- **A package has to be named `corex-release-….zip`**, as `--zip` names it, to be kept by the
  screen. A zip a client names itself is refused for its name.
- **Installing replaces each folder of the release whole.** A file somebody changed or added on
  the host inside a CoreX plugin, an add-on, the site's own plugin or theme, `wp-content/vendor`
  or `wp-content/packages` is replaced. Uploads, `wp-config.php`, `.htaccess`, WordPress itself
  and any plugin or theme the package does not name are left as they are.
- **A plugin the running release carried and the next package does not is removed from the
  site** with the previous release, and WordPress switches it off. The screen names it first.
  The first installation from the admin on a site that was only ever unpacked by hand reads
  what the running release owned from `corex-release.json` in the site's root.
- **A site whose plugins or themes are not in `wp-content/plugins` and `wp-content/themes`**
  (a moved or renamed content folder) cannot install from the admin: the screen says so.
- **The site is in WordPress's maintenance mode for the seconds between the swap and the end of
  the database step.** If the finishing request never comes, WordPress stops holding visitors
  off by itself after ten minutes, the schema is brought up to date by the first admin page or
  cron run as before, and the Releases screen finishes the installation when it is next opened.
- **New in `wp-content/`:** `mu-plugins/corex-release-recovery.php`, written just before a
  release's folders are moved and kept while there is a release to go back to; `corex-releases/`
  holds the previous release's folders, which count against a host's file allowance until the
  next installation replaces them. Tables named `…_cxrel_<minute>` appear in the database and
  are removed 14 days later, the next time somebody opens Releases.
- **Going back does not undo a release's database changes.** The previous release then runs on
  the tables as the newer one left them, and records its own schema version again on its first
  admin page, which adds what is missing and removes nothing. A release whose database changes
  the release before cannot run on has to say so in its notes. Going back removes the newer
  release from the site: to install it again, send its package again.
- **A package left in `wp-content/corex-releases/incoming/` for more than 7 days without being
  installed is removed** the next time Releases is opened, whether it was uploaded or put there
  by hand. Keep your own copy.
- **On a network the table copies are of the main site's tables only.** Every site's database
  is still brought to the release.
- **Code of your own that built `ReleaseDesk` or called `ReleaseHostFacts::ofThisHost()`**:
  `ReleaseDesk` takes a function that answers the host's facts in place of the list of
  folders; `ofThisHost()` takes two more arguments, both optional. `ReleasesController` takes
  two more collaborators. Nothing outside CoreX is known to build either.
- **On a production site with no delivery provider or with live delivery off, Send reply is
  now switched off**, with the reason beside it. Before, the reply was accepted and refused
  without a word. To deliver replies: CoreX → Settings → Mail, **Delivery provider**: WordPress
  wp_mail, and tick **Enable live delivery**.
- **`Corex\Mail\SubmissionEmailGateway` has a new method, `readiness(): ReplyReadiness`.** A site
  that implements this seam itself has to add it. A site that uses CoreX's email add-on, or
  none, has nothing to do.
- **`Corex\Mail\SubmissionEmailGateway` has a second new method,
  `preview(string $recipient, string $subject, string $htmlBody): array`**, answering
  `['html' => …, 'text' => …]`. A site that implements this seam itself has to add it, as it
  does `readiness()`.
- **New route: `POST corex/v1/submissions/{id}/reply/preview`**, taking `subject` and `body`
  as the reply route does, guarded as it is, and answering `{ preview: { subject, html, text } }`.
  It sends nothing and keeps nothing of the reply.
- **The notification about a site's email design that failed now reads "CoreX used its
  standard design for the email instead"**, where it said the email was sent: a design can
  fail while a reply is only being previewed.
- **`POST corex/v1/submissions/{id}/reply` answers 422 where a reply would be refused**, with
  the reason, and sends nothing. It answered 200 with a result whose state was `rejected`. Its
  answer gains `recorded`, false when the email went and the reply could not be kept.
- **A submission's detail (`GET corex/v1/submissions/{id}`) gains `replies` and
  `reply_delivery`.** Replies are stored as post meta `corex_submission_replies`, one row to a
  reply. Code of your own that copies or removes a submission's personal data has to include it.
- **A reply's email looks different.** It was the site's name or logo over a line in the
  theme's `primary` colour; it is now the standard design in CoreX's colours. To put a site's
  own colour back, set **Email accent colour** in CoreX → Settings → Mail; for more than the
  accent, or a template of the site's own, see the guide "A site's own email design".
- **New for a client site, and nothing it has to do:** the filters `corex_email_brand` and
  `corex_email_design`, the command `wp corex make:email-design`, and three settings
  (`mail.brand.accent`, `mail.brand.logo`, `mail.brand.footer`). A site that sets none of them
  sends the standard design.
- **`Corex\Email\Design\SiteEmailBrand` takes a `ConfigInterface`.** Code that takes it from
  the container is unaffected.
- **`Corex\Email\Message\EmailMessage` has a new last argument, `plainText`**, and a message
  that carries one is sent as `multipart/alternative`. Code that builds a message is unaffected.
  A mail driver of your own receives the field and may ignore it.
- **`Corex\Guides\Support\SupportEmailPalette` is removed.** Its values are
  `Corex\Email\Design\EmailPalette::light()` and the constants of `EmailBrand`.
- **`EmailStudioSubmissionGateway` takes a `ReplyComposer` where it took a `Layout`.** Code
  that takes the gateway from the container is unaffected.
- **The admin bundle changed**: rebuild `plugins/corex-config` after merging.
- **A person who is not an administrator loses the personal columns in the Data export** until
  given "Export personal data" on CoreX → Access & Abilities. That is anybody with a role you
  gave "Manage data" or "Manage submissions". They still export the other columns. Decide who
  on the site should hold the right, and give it, when the site takes this release.
- **A table your site registers with `ManagedTable` counts as personal data in every column**
  until it passes `personalData`. Nothing breaks: an administrator exports it as before, after
  a confirmation that now says "data nobody has classified yet", and anybody else is offered
  none of its columns. Declare each column to end that; a column that holds nothing about a
  person is `DataField::PERSONAL_NONE`.
- **Code of your own that read `personal_data_class` from the Data catalog** meets a new value,
  `undeclared`, and form submissions' answers are `content` or `contact` where some were `none`.
- **The Data catalog (`GET corex/v1/data/sources`) answers `permissions.personal_data`** for
  each source. Nothing is removed from it.
- **Data export files older than 30 days are removed** the first time the daily clean-up runs
  after a site takes this release, and every later one 30 days after it was made. Their entries
  stay in the history. Download anything older that is still wanted before updating.
- **The Data catalog (`GET corex/v1/data/sources`) answers `category`** for each source, and a
  Data export run answers `parts`, `file_bytes`, `removed_reason`, `removed_by` and
  `removed_at`. `source_key` and `columns` are still answered, and are the first model's in an
  export of several.
- **New routes** under `corex/v1/data-exports`, guarded as the Data routes are. Nothing under
  `corex/v1/data/{source}/exports` is removed; its list now also holds an export of several
  models that covered that source, and its download refuses a file that was deleted or is past
  its 30 days.
- **Code of your own that implements `DataExportStore`** has three more methods to implement:
  `leaveOut()`, `removeFile()` and `holdingFilesBefore()`. `DataExportAbout::facts()` and
  `DataExportFiles::collect()` and `finish()` take a run's models where they took one source's
  fields.
- **The admin bundle and two stylesheets changed**: rebuild `plugins/corex-config` after
  merging.

## [0.44.0] — 2026-10-10

A release to stand on: everything built since v0.43.5, with no pull request and no issue left
open behind it. A submission can be moved to a trash, restored and deleted for good, and the
trash empties itself. Exports can be PDF. A form defined in code states its own wording, can be
drawn with a site's own markup, and is challenged by reCAPTCHA, Turnstile or hCaptcha. The admin
shows what is coming while it loads, and every action marks the control that was pressed. The
role matrix on Access & Abilities can be saved, which it never could. CoreX → Releases reads a
release package given to a site and says what it is; **it installs nothing yet**.

It is a minor release with a long Client impact, because it is many changes taken at once. Read
that section before a site takes this. The ones that act on a running site without being asked:
a submission in the trash for more than 30 days starts being deleted, with its files; a site
with Turnstile or hCaptcha keys saved starts challenging; a site with the mail queue on and no
Action Scheduler starts deferring its mail to WP-Cron; and a choice field refuses a value its
`options` do not declare. Building needs `npm ci`, `composer install` (a new dependency, mPDF)
and a rebuild of `plugins/corex-config`.

### Added

- **A release can be unpacked beside a site, checked, and put in place by renames that are
  written down first** (spec 107, slice 4, the first part). Only the folders a release owns
  are unpacked, into the installer's own folder, a request at a time; each is compared with
  what the package says it holds before any folder of the site moves. The swap is a list of
  renames in a journal: cut off half way, the next request finishes it, or puts every folder
  back when one will not move. Nothing calls it yet: no route, no screen (DECISIONS #300).
- **An installation has its maintenance answer and its way back** (spec 107, slice 4, the second
  part). While a release is put in place WordPress itself answers visitors "briefly
  unavailable", from a `.maintenance` file that lets through only a request carrying the
  installation's key. A must-use plugin written beforehand puts every folder back when asked
  with that key, and uses nothing of CoreX, so it works when the new release does not load.
  Nothing calls either yet (DECISIONS #301).
- **The Submissions inbox shows what is coming while it loads** (spec 108, slice 6, the last).
  The list is a table of placeholder rows until its first answer, and keeps its rows, dimmed,
  while a filter or a page is on its way; the count above it waits with them. An open
  submission is drawn as its sections until it is read. In the export dialog a count that has
  not arrived is a bar where the number will be, and the past exports are drawn as coming until
  they are known. WordPress's spinner is no longer used anywhere in the CoreX admin
  (DECISIONS #298).
- **Every action in the inbox marks the control that was pressed and cannot be sent twice**:
  Undo, the bulk preview, the three confirmations, and in the pane: restore, mark read or
  unread, send reply, resend, open log, add note, status and owner. In the pane one request is
  out at a time, and the others wait until the submission has been read back.
- **CoreX → Releases: a screen that says what a site is running and reads a package given to
  it** (spec 107, slice 3). It says which release the site is running and for whom, and what
  on the host stands in the way of installing one. A package is chosen and sent in parts, with
  how much of it the site holds as its progress; it goes on from where it stopped if the
  connection drops. Once it is there the screen states what it is before anything changes: its
  release, when it was built and for whom, what it would replace, how many files and how much
  room. A package the site will not take is refused in the site's own words. Nothing is
  installed from this screen yet, and the statement says so (DECISIONS #296).
- **A release package can be given to a site, in parts, and read there** (spec 107, slice 3,
  the server's half). Five routes under `corex/v1/releases`: what is installed and what the
  host cannot do; a package received in parts, which goes on from where it stopped if the
  connection drops and is kept only if it is the file that was sent; and what a package on the
  site is, or why it is refused. A new ability, `corex_manage_releases`, holds them. There is
  no screen yet, and nothing here installs anything (DECISIONS #294).
- **A site can read a release package and refuse a wrong one** (spec 107, slice 2). The
  checks a package gets where it lands, before anything of it is unpacked: it is a zip, it
  describes itself, it is for this site's client, this host can run it, it holds every folder
  it says it does, and nothing in it would be written outside the package. Each refusal is a
  sentence an administrator can act on. Also here: what stops a host installing at all, and
  the installer's own folder, `wp-content/corex-releases/`. Nothing on a site calls any of it
  yet; the screen is the next slice (DECISIONS #293).
- **Insights and the setup wizard show what is coming while they load** (spec 108, slice 5).
  An Insights card shows a placeholder until the last results have arrived, where it read "Not
  run yet" about a check that may have been run an hour before; the widgets under the cards
  hold their place, where the screen was two cards and then seven. The setup wizard shows the
  step that is coming, where the form for a browser without scripts stood and was then
  swapped for the wizard (DECISIONS #291).
- **Forms and flows, and Email Studio, show what is coming while they load** (spec 108, slice
  4). The catalog of forms shows rows that are not there yet, where it showed "Loading forms…"
  over whatever it had; opening a flow shows the editor that is coming, where the catalog
  stayed, disabled, until the flow arrived. Email Studio shows a placeholder under its tabs
  until it has been read; choosing a template shows the editor that is coming, and marks the
  template that was chosen (DECISIONS #290).
- **The Data screen shows what is coming while it loads** (spec 108, slice 3). The records list
  shows rows that are not there yet, the height of the rows that replace them, where it showed
  WordPress's spinner. A sort, a filter, a search or a page turn keeps the rows on screen,
  dimmed and out of reach, with the total above them; the search box asks when typing pauses,
  not for every letter. A record opens on the press, with a placeholder where its fields will
  be. The export history and the migration history show a placeholder, where each said "none
  yet" until its answer said otherwise (DECISIONS #289).
- **A button that is working shows the CoreX loader and cannot be pressed twice** (spec 108,
  slice 2, first part). A ring in the button's own colour, in place of its label, at the same
  width. On the Notifications screen every action has it: each notification's own, **Mark all
  as read** on the screen and in the header drawer, and the preference boxes, which now wait for
  one another. The four buttons that showed WordPress's striped "busy" (export, the Data
  confirmation, the import dry-run, the migration confirmation) show it too. In Email Studio
  and in Forms and flows, where every button on the screen was disabled together while any
  request was out, the one that was pressed shows it and the others wait. The Data screen's
  import, migrations, export history and record dialogs, Blog Pro, access requests, the
  Security save, Insights, the setup wizard and the captcha test have it too, and none of them
  changes its label to "Saving…" any more (DECISIONS #285, #287, #288).
- **Notifications show what is coming while they load** (spec 108, slice 1). The Notifications
  screen, its preferences and the header drawer show a placeholder in the shape of their content
  until the first answer, where each showed a sentence, and none shows "nothing here" before it
  has been told so. A filter, a view or a page turn keeps the list on screen, dimmed and out of
  reach, until its replacement arrives, where the list was removed for a line of text; the pager
  stays, and keeps the focus. A load that fails says so with **Try again**. Nothing moves for a
  person who asked for reduced motion. The pieces (`CorexLoadable`, `CorexSkeleton`) are shared,
  and the other admin screens are moved to them in later slices (DECISIONS #284).
- **A hosting package says what it needs and what it holds, and is one zip** (spec 107, slice
  1). `corex-release.json` gains the PHP and WordPress the release needs, the WordPress it was
  built with, every folder the release owns, and each folder's files, bytes and hash.
  `npm run build:dist -- --zip` writes `corex-release-<client>-<version>-<built>.zip` beside
  `dist/`. This is the ground for installing a release from the admin; nothing on a site reads
  it yet (DECISIONS #282).
- **The Submissions inbox has a trash** (spec 105, slice 1). A submission is moved to it from its
  pane or as a bulk action, after a confirmation that says how many, and the notice that follows
  offers **Undo**. **Trash**, beside **Inbox** above the filters, lists what was moved there with
  who moved it and when. A trashed submission is read and nothing else until it is restored, from
  its pane or in bulk, exactly as it was. Reported from a client's production site, where a test
  lead could not be taken out of the inbox. Each action is in the submission's own history and,
  once, in the activity stream, with none of what a visitor submitted.
- **A trashed submission is CoreX's to keep.** WordPress deletes a post from its trash for good
  after 30 days, and at once on a site set to skip the trash. A submission moved to the trash
  from the inbox is outside both.
- **The trash empties itself, on its own clock** (spec 105, slice 3). A trashed submission is
  deleted for good after a number of days: 30 unless the site sets another under Submission
  retention, and never when it sets 0. The daily clean-up does it, with everything a deletion by
  hand removes, and records it in the activity stream as the trash's own doing. The Trash view
  says how long it keeps a submission and shows each one's day.
- **WordPress's own trash clean-up no longer deletes a submission.** It deleted any trashed post
  30 days on, with nothing recorded and a file uploaded with a submission left on disk. A
  submission trashed WordPress's way is taken onto CoreX's clock, with the date WordPress had.
- **A submission deleted by anything takes what is tied to it**: a command, another plugin, or
  WordPress itself. Its uploaded files and the copies of its emails go with it.
- **A trashed submission can be deleted for good** (spec 105, slice 2), from its pane or as the
  trash's bulk action. The confirmation says how many, lists what goes with a submission, and
  keeps its action disabled until a box is ticked. What goes: the answers with any hidden
  fields, campaign data and consent record; notes and history; files uploaded with it, from
  disk; and, where Email Studio is installed, the records and captured copies of emails sent
  about it. A site can now answer a request to remove what somebody sent.
- **Deleting for good needs a permission of its own.** Administrators have it; anybody else gets
  it with the ability to run actions that cannot be undone, under Access & Abilities, or through
  the filter `corex_submission_delete_permanently`. Somebody who manages the inbox without it can
  restore from the trash and is told why they cannot delete.
- **A deletion is recorded once in the activity stream**: who, when, how many, of which forms.
  Nothing the submissions said. A submission whose uploaded file cannot be removed from disk is
  left in the trash and counted in the notice, and the rest of the selection is still deleted.
- **Turnstile and hCaptcha show their widget on a protected form** (spec 104, slice 4; closes
  #264), on a flow and on a form defined in code. It sits above the button; the form sends the
  token the widget gives; the provider's script loads only on a page with a protected form. A
  submission made before the visitor has passed is held in the browser with a message
  (DECISIONS #278).
- **A site draws a form its own way** (spec 104, slice 3; closes #248). Override `markup()` on
  the form's class. It is handed the form's parts (`attributes()`, `hidden()`, `status()`,
  `fieldAttributes()`, `error()`, `control()`, `label()`, `field()`, `submit()`) and returns the
  form's HTML. A form built from them validates, submits, shows each error where the site put it
  and is challenged, with no script of the site's own. A form that supplies no markup is the
  stock form, byte for byte what it was. The forms guide has the contract and a complete example
  (DECISIONS #277).
- **A form defined in code can ask for the site's challenge** (spec 104, slice 2; part of #264).
  Return `['captcha' => 'on']` from the form's `protection()`. With reCAPTCHA configured, the
  form carries a token field, its page loads the provider's script, and a submission is checked
  before any answer is judged. One that fails is answered `422` with `code: "challenge_failed"`,
  stores nothing and runs no listener. Off by default, so no existing form changes (DECISIONS
  #276).
- **A form defined in code says what it reads** (spec 104, slice 1; part of #248). Override
  `submitLabel()`, `successMessage()` and `errorMessage()` on the form's class. Each is empty by
  default, which is CoreX's own wording, so a form that states nothing reads "Send" and "Thank
  you — your message has been sent." as before. Stated wording is printed as text (DECISIONS
  #274).
- **An export can be a PDF** (spec 103, slice 6), from the Submissions inbox and from the Data
  screen. "PDF document (.pdf)" is a third choice under Format. The document is A4, set wide. It
  opens with what was exported, how many records, and who exported it and when. Every page is
  headed by the site's name and the export's title, and signed at the foot as CoreX's: the CoreX
  logo, "Exported with CoreX", the copyright line, and the page's number out of how many. The
  owner, of what "signed off with the identity" meant: "pdf exported should has the corex logo on
  it as it has the copyrights of the tool". The heading row repeats on each page. More than eight
  columns are set out one record at a time, a question beside its answer. Arabic is shaped and
  joined, a right-to-left site's page reads right to left, and a phone number, a date or an
  English answer inside it keeps its own order.
- **A PDF holds up to 500 records.** The dialog says so under the choice, and names the limit in
  place of starting when the choice holds more; the server refuses the same request. An export's
  file is written in one request. On the development machine five hundred rows took 6.6 seconds
  and 68MB, and a thousand took 17.3 seconds and 116MB.
- **The export's preview answers say which formats the server can write**: a `formats` key with
  `available` and `pdf_most_records`. PDF is offered only where the library and PHP's `gd` and
  `mbstring` are present.

### Changed

- **The retention panel's "Move to trash" is the inbox's trash** (spec 105, slice 4). Each
  submission it moves says so in its history, with who ran it; the activity stream has one
  entry for the run; and a person whose view of the inbox is limited moves only what they can
  see. It trashed the WordPress way before: nothing recorded, anybody's submissions, and on a
  site that sets `EMPTY_TRASH_DAYS` to 0 a deletion on the spot (DECISIONS #297).
- **A PDF is written with the fonts that are installed.** The PDF library stopped a document
  with "Cannot find TTF TrueType font file" at the first text in a script whose font file was
  missing. CoreX tells it which fonts are there, and it writes the rest in its default font.
- **The shared-host builder ships a few of the PDF library's fonts by default**, and
  `--pdf-fonts=all` ships them all. The owner's first client site is updated by a zip uploaded
  by hand, and the whole set took that zip from 27MB to 71MB.
- **The build and test toolchain is `@wordpress/scripts` 36** (was 34). It no longer ships Jest,
  so Jest, its jsdom environment, the WordPress preset and the Babel transform are this
  repository's own dev dependencies, and `npm run test:js` runs `wp-scripts test-unit-jest`. The
  built JavaScript is byte-identical to the last build on 34 (DECISIONS #272).
- **The Data screen has one export dialog** (spec 103, slice 7b), and it is the Submissions
  export's. "Export records" on the Records tab and the Export tab both open it: what to export
  with a count for each choice, the columns, the format, one action, the export's progress, and
  the file when it is ready. The Records tab had a WordPress modal that closed and said "The export
  was queued." The Export tab had a second form, with one scope, that said "Refresh history when
  the job completes." Neither handed over a file.
- **The Export tab's history reloads when an export was made.** Its "Refresh" button is gone.

### Security

- **The coming-soon page no longer prints WordPress's generator tag, RSD link, feed links or
  emoji loader.** A page that says the site is not ready also said which WordPress it runs and
  where its remote-editing endpoint is, and offered feeds whose addresses the mode redirects back
  to the page. They are left out for a request that is served the page; a visitor let through
  to the real site, and the site after launch, get WordPress's head as before. Reported from a
  production site.
- **The hosting package no longer puts each plugin's `README.md`, `composer.json` and
  `package.json` in the web root.** Anybody could fetch them and read what is installed and at
  which version. They are left out of CoreX's code and the site's; WordPress core's own are as
  WordPress ships them. Reported from a production site (DECISIONS #280).
- **With the login hidden, three well-known addresses handed the hidden address to anyone who
  asked.** Signed out, `/wp-signup.php`, `/wp-register.php` and `/wp-admin/customize.php` each
  answered with a redirect to the custom login address. On a single site the first two only
  forward a visitor to the registration URL, and the Customizer sends a signed-out visitor to the
  login before CoreX answers the request; every one of those URLs is rewritten to the custom
  address. `/wp-signup.php` now gets the same "not found" page as `/wp-login.php`, byte for byte;
  `/wp-register.php` answers as any `.php` file that was never there does on that server; and
  the third is answered like the rest of the admin area. On a network `/wp-signup.php` is the
  public sign-up page and is left alone. Reported from a production site; the other two were
  found by probing. In every release since v0.34.0, on a site with "Hide wp-login.php and
  wp-admin" on. Hiding is obscurity, and the failed-login throttling was not affected.

### Fixed

- **An answer with several choices reads as its choices on the Data screen.** A multi-select or
  a checkbox group is stored as a list, and a record's detail and its summary printed it as
  JSON: `["brand-identity","motion-graphics"]`. It reads `brand-identity, motion-graphics`, as
  the export already wrote it. An answer that was never given is blank, where it read `null`
  (DECISIONS #303).
- **The role matrix on CoreX → Access & Abilities can be saved** (#313). "Preview changes" was
  a button with nothing behind it: an ability could be set to Allow or Deny for a role and
  nothing sent it. It now shows each ability with what it is and what it would become, says
  why the safety policy refuses a change that would lock somebody out, and applies what was
  read. The reason a locked ability cannot be edited is said in words, where its code was
  printed (DECISIONS #302).
- **A failed action in an open submission says why in the pane** (#306). The reason was drawn
  above the list, which the open pane covers: the button stopped working and nothing was said.
  It is drawn in the pane, announced, and brought into view; above the list once the pane is
  closed.
- **A site's own form rule can be asked about a field left out of the request** (#323). An
  optional field that a hand-written request leaves out was skipped with every rule on it, so
  a rule about several fields ("a phone number or an email address") was never asked when all
  of them were missing. A rule that implements `RuleForAbsentValue` is asked, with `null`. No
  rule CoreX ships is of this kind, and no other rule is handed an absent value.
- **Creating a flow cleared nothing and threw** (#313). The "New flow" form was reset after its
  request through an event React had already let go of.
- **Moving a post in Blog Pro, or moderating a comment, blanked its editorial panel** (#313),
  which then said the post had no editorial record until the page was loaded again.
- **Running a template's health checks emptied "Recent test sends"** on Email Studio's
  overview (#313).
- **The setup wizard said nothing when a plan could not be read or applied** (#313). The plan
  step counted "0 pages", and "Apply plan" came back as if it had not been pressed. Both say
  what the site answered.
- **The Data screen no longer offers to delete a form submission.** The button was drawn
  because the source said it could delete, and pressing it was refused: the route needs a write
  adapter the source never had. A submission is removed in the inbox.
- **An inbox that could not be loaded said it was empty.** A first load that failed drew "No
  matching submissions" under its error. The error stands where the rows would be, once, with
  a way to ask again.
- **The inbox said "0 accessible submissions" before it had been answered.** Nothing is said
  of a count until there is one.
- **Switching to the trash showed the inbox's rows under the trash's headings** until the
  trash arrived, and the other way round. Each view is drawn as coming until it is answered.
- **A past export could be downloaded or deleted twice by pressing twice** in the Submissions
  export dialog.
- **The Newsletter, Bookings and Careers add-ons no longer run `dbDelta()` on every request.**
  Each created its table on `init`: every front-end, REST and admin request of a site with one
  of them loaded WordPress's admin files and asked the database to describe a table that was
  already there. Each now declares its table to the migration runner the foundation tables
  use. A table is created from an admin page or cron, by `wp corex migrate`, or when a network
  gets a new site, and only when the version stored for the site differs from the code's. On a
  network, deleting a site also removes the add-on's table, where the add-on is loaded in the
  request that deletes it. What the add-ons register on `init` (the post type, taxonomies,
  the Data screen's tables, the email templates) is unchanged (DECISIONS #299).
- **A file sent through a form is stored, on every site.** The attachment store called
  WordPress's `wp_handle_upload()`, which WordPress loads for an admin page and for nothing
  else. On a site where nothing else had loaded the admin's files, every submission that
  carried a file answered 500, "Request could not be processed." It worked where the
  Newsletter, Bookings or Careers add-on was active, because each creates its table on every
  request and loads the admin on the way. The store loads what it calls (DECISIONS #295).
- **A checkbox group on a form defined in code keeps the boxes that were ticked.** The route
  cleaned the answer as one line of text, which empties a list, so the field was stored empty
  whatever the visitor ticked. A flow's form kept them; a form class did not.
- **A choice field refuses an answer it never offered.** A `select`, `radio`, `multi-select` or
  `checkbox-group` declares its options and nothing compared the answer with them: a request
  written by hand could store any text as the visitor's choice. The answer is refused with the
  error `choice`, on forms defined in code and on flows (DECISIONS #292).
- **A form can be sent with its optional file left empty.** A browser posting a form as
  multipart sends a part for every file input, chosen or not. The empty one was treated as an
  upload and the whole submission was refused with "The file could not be stored." A required
  file left empty said the same; it says the field is required now.
- **A `pattern:` rule with a comma in it works.** `pattern:^\d{2,4}$` was cut at the comma into
  two halves, neither of them an expression, and the rule refused every answer.
- **The forms guide and two comments no longer say a field can add a file type.** A comment
  said a field's `mime:` widens what a form accepts, and another that `max_size:` raises the 10
  MB limit. Neither does: both only narrow. The guide now lists the six types a file field
  takes and documents `pattern:`, `mime:`, `max_size:` and `url`, which it did not mention.
- **Insights says when its last results, or its widgets, could not be loaded.** Both failed
  in silence: the cards went on reading "Not run yet", and the widgets were simply not there.
  The widgets offer **Try again**.
- **The setup wizard gives the plain form back when it cannot load.** A script that could not
  read the wizard's state gave up without a word.
- **A disabled button in the CoreX admin is the button, dimmed.** WordPress paints every
  disabled button a pale grey: a light box on the dark theme, on every screen that disables
  its buttons while it loads.
- **Email Studio on a site with no templates no longer takes the open form away on every
  save** to say "Loading Email Studio…". Whether the studio had been read was guessed from
  whether it had any templates.
- **Choosing an email template twice in a row** asked for both, and the slower answer was the
  one left in the editor. Templates are chosen one at a time.
- **A record's detail shows its fields.** "View" on the Data screen drew the whole record as
  one field named "Record", holding a line of JSON: the route answers `{ record }` and the
  screen read the answer itself as the record. The detail is also a CoreX dialog now; it was
  WordPress's own, unstyled, white on the dark theme.
- **The two totals above the records read "Fields" and "4", not "Fields4".** The label and the
  number were drawn on one line with nothing between them.
- **The Data screen says when its list of sources could not be loaded**, with a way to ask
  again. It said "No records yet." about a request that had failed.
- **A slower answer no longer replaces a newer one on the Data screen.** Two searches or two
  page turns in quick succession could leave the first one's rows on screen.
- **A Data dialog no longer vanishes while its change is being worked out.** New record, Edit
  record, Bulk edit and a record's Delete closed on the press and left nothing on screen until
  the confirmation appeared. Each stays, with its button working, until there is something to
  confirm.
- **Downloading an export or a rejection report twice by pressing twice.** Both sent, and
  saved, a second file. The button waits for the first.
- **On the Migrations tab, "Refresh" and "Preview rollback" could be pressed while another
  request was out**, and the confirm button showed "busy" whichever had been pressed.
- **Deciding two access requests quickly** handed the first one's buttons back before its
  answer. Decisions are taken one at a time.
- **The setup wizard's "Next" said nothing while it fetched the plan**, and asked again on a
  second press.
- **"Mark all as read" and a notification preference say when they failed.** Both swallowed a
  failed request: the button did nothing, or the box went back to what it was, with no word of
  why. The server's reason is shown beside them.
- **Two notification preferences changed quickly no longer undo one another.** Each change
  sends every category as it is on screen, so a second sent before the first had answered sent
  the first one back. The boxes wait for the change that is on its way.
- **A button that was both primary and destructive could not be read**: the error colour as
  text on the action colour as ground, red on brass. It keeps the primary's ink. Seen in a
  capture of the new delete confirmation; the Data screen's migration rollback has the same
  combination and was unreadable the same way.
- **Running Spec Kit in a client repository no longer changes a framework file** (#251, item 1).
  `/speckit-specify` wrote the feature it was working on into `.specify/feature.json`, which was
  tracked, and a hook rewrote a section of the root `CLAUDE.md`; `npm run verify:framework`
  reported both as drift, so a site's specs were written by hand. The state file is ignored and
  no longer in the tree, and the hook is off. A site's spec goes under the site by naming the
  directory: `/speckit-specify SPECIFY_FEATURE_DIRECTORY=sites/<client>/specs/<work-item>-<slug>`.
  A newly generated `AGENTS.md` says so (DECISIONS #279).
- **A reply sent from the Submissions inbox lost its line breaks.** The reply is typed in a
  plain text box and sent as HTML, and nothing turned a line break into markup: three paragraphs
  reached the recipient as one block. A blank line is a new paragraph now and a line break is a
  line break. Read from the code while specifying the reply editor (spec 106, slice 0).
- **Two protected forms that share a name each ask the provider for their own action.** The
  reCAPTCHA script looked the action up by the form's name; it reads it from the submitted form.
- **With the mail queue on, a send still waited for the mail server on a site without Action
  Scheduler** (#271). The `mail_queue` flag deferred a send only where Action Scheduler was
  installed, and CoreX does not ship it, so a form's response waited for both of its
  notification emails: three to four seconds on the site that reported it. WP-Cron takes the
  queue now where Action Scheduler is absent. The message is kept in an option of its own, a
  single cron event carries its id, and WordPress is asked to run due events as the request
  ends. Action Scheduler is still used wherever it is installed, and is what a site that sends
  to a long list wants (DECISIONS #273).
- **A mail queue dispatcher a site bound itself was never run.** The queue's hook acted only
  when the bound dispatcher was the Action Scheduler one. It calls `handle()` on whichever is
  bound.
- **A Data export of Form submissions left every answer's column empty**, in CSV and in Excel.
  The dialog offered a column for each answer (Email, Name, Message) and the file had the heading
  and nothing under it: a real one read `"2026-10-08 13:28",corex-inbox-e2e,"email:
  someone@example.com",,,`. The export read each cell from the Records table's row, which holds a
  date, a form and one summary. A source now hands an export its own rows, with a value under
  every field it declares.
- **A Data export of ticked Form submissions also lost the "Submission" column.** Ticked records
  were read as the detail view shows them, which has no summary. Ticked, filtered and "everything"
  are read the same way now.
- **Two answers whose keys differ only in capitals were offered as two columns with one key.**
  They are one column, holding whichever of the two a submission has.
- **A Data export stopped when a record arrived in the source while it was being written**, with
  "Bounded job counters are inconsistent." The last batch then held more than what was left to
  export, and the job refuses to count past its total. A batch is cut to what was counted when
  the export was asked for, as the Submissions export's has been. On a site that receives
  submissions while somebody exports all of them, that was every such export.
- **In the export dialog, a choice's name was smaller than the line describing it**: 13px,
  WordPress's size, above a line set to 14px. The dialog has its own text size. In the Submissions
  export since v0.43.2.

### Client impact

- **A site that patched `SubmissionsSource` so a list answer reads as a list can drop the
  patch.** The framework does it now, for the record's detail and the summary. Take the
  framework's file when the merge reports a conflict there.
- **`Corex\Config\Data\DataController` is removed.** It was bound in the container and
  registered no route since `DataManagementController` took the Data screen's routes over;
  nothing in CoreX called it. Code of your own that resolved it has to use the registered
  controller's routes under `corex/v1/data`.
- **A form rule of your own that looks at other fields** can implement
  `Corex\Forms\Validation\RuleForAbsentValue` in place of `Rule` to be asked when its optional
  field is left out of a request. Nothing changes for a rule that does not.
- **On a site that sets `EMPTY_TRASH_DAYS` to 0, the retention panel's "Move to trash" no
  longer deletes on the spot.** The submissions go to the inbox's Trash and are deleted for
  good after **Keep in the trash for days** (30 unless the site set another). A site that
  relied on the immediate deletion deletes them from the Trash view, or sets a short number of
  days.
- **Code of your own that trashed a submission through CoreX's reader has to change.**
  `WpSubmissionsReader::trash()` and `trashForRetention()` are gone, with their lines in
  `SubmissionsReader` and `SubmissionRetentionStore`; `SubmissionRetention::prune()` and
  `applyIds()` take the person's `SubmissionAccessScope` first. Use
  `SubmissionTrashService::trash()`. The `submissions` data source answers `delete: false`, and
  its `delete()` returns false.
- **A new admin screen, CoreX → Releases**, for whoever holds `corex_manage_releases`. It reads
  and receives; it installs nothing yet. On a network only a super administrator sees it, on
  the main site.
- **A package the site refuses is removed from it.** A zip in
  `wp-content/corex-releases/incoming/` that is read and refused (not a package, another
  client's, a PHP or WordPress the host does not have) is deleted, whether it was uploaded or
  put there by hand. The refusal says so. Keep your own copy of a package.
- **A site with Newsletter, Bookings or Careers: nothing to do where somebody opens wp-admin
  or cron runs.** The tables are already there. The first admin page or cron run after the
  update checks each once and stores three options, `corex_newsletter_schema_version`,
  `corex_bookings_schema_version` and `corex_careers_schema_version`, one per add-on that is
  active. Deploy steps that already run `wp corex migrate` do the same.
- **An add-on activated from the command line has no table until `wp corex migrate` runs, or
  until the first admin page or cron run.** Before this, any request created it. A provisioning
  script that activates Newsletter, Bookings or Careers with `wp plugin activate` and then
  writes to its table has to run `wp corex migrate` in between. The framework's own
  `scripts/setup-wordpress.ps1` and CI already do.
- **On a network, an add-on that is active on one site only is migrated by that site.** Its
  own admin pages and cron do it. From the command line use `wp corex migrate --url=<site>`:
  `--network` started from a site without the add-on does not know the add-on's table.
- **Code of your own that relied on WordPress's admin functions being loaded on the front end
  must load them.** On a site with one of these add-ons every request used to load
  `wp-admin/includes/`. It no longer does. A call to `get_plugins()`, `wp_handle_upload()`,
  `dbDelta()` and the like outside wp-admin needs its `require_once` first. The framework's own
  code was checked against every function WordPress defines there.
- **A table a site creates itself is not changed by this.** `Migrator::create()` works as it
  did. A site plugin that calls it from a hook pays the same price on every request that the
  add-ons did; guard the call with a version option of your own. Registering a component with
  `SchemaRegistry` from `Corex::onReady()` reaches `wp corex migrate` and a network's new
  sites, and not the check an admin page runs, which has finished by then.
- **A site that loads `wp-admin/includes/file.php` itself, to make a form's file upload work,
  can stop.** The framework loads it where it is needed. Leaving the workaround in place does
  no harm.
- **A new ability, `corex_manage_releases`.** Whoever manages the CoreX admin holds it. A role
  given only "Manage operations and security" does not: installing a release is not part of
  that. On a network it also needs a super administrator, on the main site.
- **New routes**: `GET corex/v1/releases`, `GET` and `POST corex/v1/releases/uploads/{hash}`,
  `POST …/uploads/{hash}/complete`, `POST corex/v1/releases/inspect`. A package they receive is
  kept in `wp-content/corex-releases/incoming/`, a new folder, closed to a web server. A backup
  that copies all of `wp-content` will copy it.
- **A form whose markup you wrote yourself must send the option values it declares.** A choice
  field's answer is compared with the keys of its `options`. The stock form and a flow's form
  print those keys, so nothing changes for them. A hand-written `select`, radio or checkbox
  group whose `value`s differ from the declared keys (a label where the key was meant, an
  "Other" the field does not declare) is refused with `choice` after this. Declare every value
  the markup can send, or declare no `options` on the field: a field without them is not
  compared.
- **A script of your own that reads a form's errors can meet a new one, `choice`.** The form's
  own messages carry a sentence for it: "Choose one of the options offered."

- **Nothing to do for the Notifications loading states.** No setting, route or stored value
  changes. A browser test of a client's own that waited for "Loading notifications…" or
  "Loading preferences…" to be hidden will still pass, for the wrong reason: the sentence is no
  longer drawn. Wait on `.corex-loadable[data-corex-state="ready"]`.
- **`npm run verify:dist` refuses a package that was changed after it was built.** A package
  measures its own folders now. A deploy step that edits `dist/` after `build:dist` (adding a
  file to a plugin, say) has to do it before, or build again.
- **A permanent delete cannot be undone, and takes files off the disk.** It is offered only in
  the trash and only after an acknowledged confirmation. Export files made earlier are not
  rewritten: they are named in the confirmation and expire after 30 days. Rows of the mail log
  are not tied to a submission and are not removed.
- **New route**: `DELETE corex/v1/submissions/{id}`, for a trashed submission, answered 403 for
  somebody who may not; `delete` among the trash's bulk actions, whose result gains `failures`.
  The list's answer gains `can_delete_permanently`.
- **New seams**: `Corex\Mail\SubmissionEmailRecords` (the email add-on binds its own; the
  default removes nothing) and `Corex\Email\Studio\EmailAttemptRemoval`. Constructors changed:
  `SubmissionAccessScope` takes `canDeletePermanently` last, and `SubmissionTrashService` takes a
  `SubmissionEmailRecords`.
- **Trashed submissions start being deleted.** After taking this, a submission that has been in
  the trash more than 30 days is deleted for good at the next daily clean-up, with its files.
  That includes submissions the retention panel moved to the trash before: they keep the date
  WordPress recorded. A site that wants to keep them sets **Keep in the trash for days** to 0, or
  restores them, before the clean-up runs. WordPress would have deleted the same submissions at
  the same age; the difference is that the files go too and it is recorded.
- **New option** `corex_trash_submissions_days`; the list's answer gains `trash_days`; a new
  store in the retention sweep, `submission_trash`. `RetentionController`,
  `SubmissionsInboxScreen` and `SubmissionQueryService` each take a `SubmissionTrashRetention`.
- **New routes**: `POST corex/v1/submissions/{id}/trash` and `…/{id}/restore`; `view=trash` on
  the list; `trash` and `restore` among the bulk actions. A change asked of a trashed submission
  is answered 409, "This submission is in the trash. Restore it to change it.", where it was 404.
- **A submission's record has five more fields**: `trashed`, `trashed_at`, `trashed_by`,
  `trashed_by_name`, `trashed_via`.
- **Constructors changed**, for code that builds these itself: `SubmissionBulkService` and
  `SubmissionControllerServices` each take a `SubmissionTrashService`.
- **The admin bundle and the inbox's stylesheet changed.** `build/` is git-ignored: rebuild
  `plugins/corex-config` after taking this.
- **A package built after this holds no `README.md`, `composer.json` or `package.json` under
  `wp-content/plugins`, `themes` or `packages`.** A site already on a host keeps the ones it
  has until they are deleted there: unpacking a new package over an old one removes nothing.
  `wp-content/vendor/` is unchanged and should be refused by the web server.
- **`.specify/feature.json` leaves the tree.** A client repository that takes this stops tracking
  it; a copy a session wrote stays on disk, ignored. If the merge reports it as changed on both
  sides, keep the deletion. The `/speckit-*` commands can then be used for a site's specs: see
  the entry under Fixed. An `AGENTS.md` generated earlier still says to write specs by hand and
  is the site's to correct.
- **A site with Turnstile or hCaptcha selected and keys saved starts challenging when it takes
  this**, and refuses a protected form's submission that carries no token. Until now such a site
  challenged nobody and refused nothing. Submit one protected form after updating: the widget was
  checked against each provider's own script on a test page, not on a site. reCAPTCHA is
  unchanged.
- **A hand-drawn form protected by Turnstile or hCaptcha needs `$parts->challenge()`** in its
  markup, before its button. It prints nothing for any other form, so it is safe to add always.
- **The provider test no longer answers `no_widget`**, and the admin no longer lists a
  `captcha.widget` gap. `FormChallengeContextFactory::driverPlacesNoWidget()` is gone.
- **A site with its own form renderer can replace it with `Form::markup()`.** A renderer that
  reproduced CoreX's attributes by hand keeps working; it is no longer needed, and it is what
  breaks when those attributes change.
- **`FormBlockRenderer`'s constructor takes two more optional arguments**, and `ProtectionStage`'s
  takes a `SubmissionChallenge`, for code that constructs either itself. Both are built by the
  container on a site that does not.
- **A site with `mail_queue` on and no Action Scheduler starts deferring its mail** when it takes
  this. A message leaves on the next WP-Cron run, not inside the request. A site that sets
  `DISABLE_WP_CRON` must run `wp-cron.php` from its own scheduler, or its mail waits; with the
  flag off nothing changes.
- **`Corex\Email\Queue\MailQueueDispatcher` has two more methods**, `name()` and `handle()`, and
  the constant `HOOK`. A site's own dispatcher has to add both methods. `toArray()` and
  `fromArray()` moved from `ActionSchedulerDispatcher` to `MailRequestPayload`.
- **A site that hides its login should take this**, and may treat its login address as known if
  the site has been public: anyone who asked for `/wp-signup.php` was told it. Choosing a new
  address on the Security screen after updating is the remedy.
- **`/wp-signup.php` and `/wp-register.php` answer 404 on a single site with the login hidden.**
  A link or a server rule that sent visitors to either has to point at the registration address
  WordPress gives (`wp_registration_url()`), which still works.
- **CoreX cannot hide `/wp-activate.php`, `/wp-admin/install.php` or `/wp-admin/upgrade.php`**:
  WordPress runs them without plugins. They do not name the custom address. A site that wants
  them answered differently needs a rule in its web server.
- **Building needs Node 22.22 or later** (or 24.15+); it was 20. `@wordpress/scripts` 36 declares
  it. Run `npm ci` after taking this: the lock file changes throughout. A client repository's own
  workflow already asks for Node 22.
- **A site whose own tests run through `wp-scripts test-unit-js` has two lines to change.** That
  command runs Vitest now, and `@wordpress/scripts/config/jest-unit.config.js` is no longer
  shipped. In the site's `package.json`, call `wp-scripts test-unit-jest`. In its Jest config,
  replace the `require()` of that file and the spread of it with what the root `jest.config.js`
  has: `preset: '@wordpress/jest-preset-default'` and a `transform` that names `babel-jest` with
  `@wordpress/babel-preset-default`. Both are installed at the repository root, where a site's
  config resolves them. A site that calls `jest` itself is not affected.
- **A new production dependency: `mpdf/mpdf` ^8.3** (GPL-2.0-only), with its own dependencies. Run
  `composer install` after taking this. It adds about 94MB to `vendor/`, 88MB of it fonts.
- **The shared-host package keeps the PDF library's fonts for Latin, Greek, Cyrillic, Hebrew and
  Arabic-script text, and leaves the rest out**: 33MB zipped and 117MB unpacked, measured on the
  framework alone, where every font made it 71MB and 191MB. A PDF from such a site prints text
  in any other script (Chinese, Japanese, Korean, Thai, the Indic scripts) as empty boxes; the
  workbook and the CSV hold it as it is. `npm run build:dist -- --pdf-fonts=all` keeps every
  font. `corex-release.json` says which was built, as `pdf_fonts`. A site installed with
  Composer has every font.
- **`PdfExportWriter` takes a third argument, `PdfFonts`**, for code that constructs it.
- **The shared-host builder removes from the packaged `vendor/` what a package may never hold**
  (`.github`, `tests`, `.git`, `node_modules` and the rest of its forbidden list). Composer
  installs a package as its author shipped it, mPDF ships a `.github`, and the package was
  refused for it. A production package that loads code from a directory named `tests` would lose
  it; none does today, and the verifier already refused such a package.
- **PDF needs PHP's `gd` and `mbstring`.** Without them CoreX works as before and does not offer
  PDF. mPDF keeps a cache of font data in `uploads/corex-private/exports/pdf-working/`, beside
  the exports and behind the same protection.
- **Signatures changed in `Corex\Config\Export`**, for code that builds exports itself:
  `ExportDocument` takes a third argument, the facts a document opens with; `ExportWriters` is
  constructed with the PDF writer and has `available()` and `describe()`;
  `SubmissionExportFiles` and `DataExportFiles` take the new document builders. Nothing changes
  for a site that only uses the screens.
- **A data source of your own that declares an export has to implement `ExportableDataSource`**
  (`Corex\Config\Data`), or the Data screen stops offering "Export records" for it. It was enough
  to implement `QueryableDataSource` and `FieldAwareDataSource`. Add `exportRows(DataQuery $query)`
  and `exportRowsOf(array $ids)`, each returning rows keyed by field key with a value under every
  key `fields()` declares. Where your fields are your table's columns, `exportRows()` can return
  `query()`. Managed tables and Form submissions need nothing: CoreX implements it for both.
- **A Form submissions export from CoreX Data made before this has empty answer columns.** Export
  again; the old file is not rewritten.
- **The Data screen's export looks and behaves differently**: a dialog titled "Export <model>",
  which waits and saves the file, where there was "Create export" and "Queue export". Anything
  that drives that screen by its labels has to follow.
- **The export dialog's styles moved** from `plugins/corex-config/assets/submissions-admin.css` to
  `plugins/corex-core/assets/css/corex-admin-shell.css`. The class names are unchanged.
- **`.corex-data__column-picker` and `.corex-data-models__columns` are no longer styled**: nothing
  CoreX draws uses them.
- **The Data explorer's `createExport` is gone**, with `admin/data/ExportDialog.js`. They are
  internal to the admin bundle.
- **The admin bundle changed.** `build/` is git-ignored: rebuild `plugins/corex-config` after
  taking this.

## [0.43.5] — 2026-10-08

One change on top of v0.43.4. The 500 that failed the browser job now and then was PHP refusing
a correct argument, and nothing in CoreX or in anything stored: the job now says what threw in
its own output and runs without PHP's JIT, which the runner had switched on unasked. Found while
ruling flows out, and fixed with it: one stored flow that cannot be read no longer empties every
list of flows, and storing a flow can no longer leave half of one.

For a site it is a patch, unless its own code builds a `FlowRepository`, calls
`FlowService::search()` or reads the text of the pipeline's log line. Client impact has those.

### Fixed

- **One stored flow that could not be read emptied every list of flows.** A flow is a post and
  three rows of post meta. A flow whose payload was missing, or held a date that would not parse,
  made `GET corex/v1/flows` answer 422 or 500 for all of them, and the Forms screen listed none.
  The form filter on Submissions and on Data, and the flow counts on Overview and Insights, read
  the same list and showed no flows without saying why. Such a flow is now left out, the others
  are listed, and PHP's error log names the record and what was wrong with it
  (`Stored flow record 31267 could not be read and was left out (...)`). A flow that points at a
  draft that was never stored is left out of the Forms list the same way.
- **Storing a flow could leave half of one.** The row a list selects a flow by was written first
  and the payload last, so a request that stopped between them left a flow no reader could build.
  The selecting row is written last. A write that fails stores nothing and the request is
  refused.
- **The log line for a 500 behind a CoreX REST route says what threw.** It was
  `Middleware pipeline error:` and the exception's message. It now carries the exception's class
  and the file and line as well.
- **The browser job prints what the server said, and serves the suite without PHP's JIT.** It
  prints the last 40 lines of PHP's error log and php-fpm's OPcache status in its own output on
  every run. Eight inbox specs failed on 2026-10-08 on a 500 whose cause was one line in an
  artifact. That line showed PHP refusing a correct argument against a type it could not name,
  and nothing wrong in CoreX or in anything stored (DECISIONS #268). The first status the job
  printed showed the runner's php-fpm running the tracing JIT, which nothing had asked for. The
  job now switches it off and checks that it is off. That the JIT caused the fault is not proved.

### Client impact

- **`GET corex/v1/flows` leaves out a flow it cannot read**, where it answered 422 or 500 and
  listed none. A site that has such a record sees its other flows again on the Forms screen and in
  the form filters. The record is still stored and its slug is still taken, so a new flow cannot
  use that slug. PHP's error log names the record's post id; to free the slug, delete that
  `corex_flow_record` post.
- **`GET corex/v1/flows/{id}` for such a flow answers 422 with "Stored flow record N could not be
  read."** It answered 422 with the reader's own message, or 500.
- **`FlowRepository` takes a `BootLogger` as its second constructor argument, and
  `FlowService::search()` is now `listing()`**, which returns each flow beside its current draft.
  Code that takes either from the container is unaffected. Code that builds the repository itself
  or calls `search()` has to change.
- **`WpFlowStore::create()` throws a `DomainException` when a row cannot be written.** It returned
  the post id of a record without that row.
- **Anything that matches the text `Middleware pipeline error: ` followed by a message** now finds
  the exception's class before the message and `(File.php:line)` after it.

## [0.43.4] — 2026-10-08

The shared-host `dist` package loads the framework, which it never did, and that is why this is
released today: a client's move to a host with no shell was waiting on a package that boots. A
package built by an earlier version has to be rebuilt, and its layout changed.

It also holds what had landed since v0.43.3: the export history with expiry and delete, the Data
export written as a readable CSV or Excel file kept on disk, mail leaving from the sender a
message names with its attachments, and WordPress's own notices drawn inside the CoreX shell. Like
the two releases before it, it carries a patch number and is more than a patch for a site: two
interfaces changed, exports already on a site start expiring, and a site that names a mail sender
starts sending from it. Read Client impact before taking it.

### Added

- **The export history says what each export was** (spec 103, slice 5). It was a date, a count
  and a link. Each entry now says what it covered (the ticked rows, the filters in words, or
  everything), its format, how many submissions, how large the file is, who made it and when, and
  what became of the file. The five newest are listed, and a link under them shows the rest.
- **An exported file expires.** It is kept for 30 days from the day it was made. The daily
  retention sweep then removes the file and leaves the entry, which says it expired. An export is
  a copy of people's answers on the server, and nothing removed one before.
- **An export can be deleted.** "Delete" on an entry asks first, removes the file and leaves the
  entry, which then says who deleted it and when. The activity log records it as
  `submission.export.deleted`. `DELETE corex/v1/submissions/exports/{id}` is the route.
- **The Data export writes an Excel workbook** (spec 103, slice 7a), for submissions and for every
  managed table. The screen has offered "XLSX" only where a source declared it, and no source
  CoreX ships did, so no site has ever been offered it. The workbook has the source's name on its
  sheet, the heading row kept in view, filtering on, and numbers and dates written as such.
- **The Data export can be asked how much it would export**, and can take its steps on request:
  `POST corex/v1/data/{source}/exports/preview` answers the count for the selected rows, the
  filters and everything; `POST corex/v1/data/{source}/exports/{id}/advance` takes one step now.
  The screens that use them come with slice 7b.

### Fixed

- **The shared-host `dist` package loads the framework.** It never did. `npm run build:dist`
  copied the checkout's `vendor/` to the package root, and every CoreX plugin looks for the
  autoloader in its own directory or two directories up, which in the package is
  `wp-content/vendor/`. No plugin found one, so all of them stayed dormant. A `vendor/` moved
  there by hand would not have helped: Composer's map names `addons/<name>/src/` and
  `packages/cli/src/`, and the package holds add-ons under `plugins/` and did not hold the CLI
  package at all. Reported from a real build of a client package on v0.43.3. The builder now has
  Composer generate the autoloader inside the package, at `wp-content/vendor/`, with the
  repository's namespace map translated to where the package puts each directory (DECISIONS #267).
- **`wp corex` exists in the package.** `packages/cli/` is packaged at `wp-content/packages/cli/`
  with its generator stubs.
- **No dev package is shipped into a web root.** The copied `vendor/` was whatever the checkout
  had, which on a working checkout includes PHPUnit, Pest and Mockery. The package's `vendor/` is
  now installed by Composer from `composer.lock` with `--no-dev`, inside `dist/`. The checkout's
  own `vendor/` is not read and not changed, so there is no longer a reason to run
  `composer install --no-dev` on a checkout before packaging.
- **The package no longer contains the development install's `.htaccess`.** It was copied from
  `wp/` as if it were WordPress core, although the deployment guide lists `.htaccess` among the
  files a deploy must never overwrite.
- **`npm run verify:dist` fails for a package that cannot load.** It reported "OK" for all of the
  above: it checked folders, forbidden names and the manifest. It now runs
  `scripts/shared-host-dist-probe.php` in a PHP process of its own, which includes the packaged
  core plugin as WordPress would and requires that it loaded the packaged autoloader, that one
  class from every packaged plugin, add-on and the CLI package loads from the package, and that
  nothing was loaded from outside it. It also fails on a `.htaccess` in the package root and on a
  `vendor/` installed with dev packages. CI builds the package for a generated client site and
  starts WordPress from it.
- **The cPanel guide no longer tells you to assemble the tree by hand.** Its `cp -r` commands
  produced the same package that could not load. It uses the builder and the verifier.
- **The export dialog printed `[object Object] to [object Object]`** for "Current filters" when
  the inbox was filtered by date. It read a date through a helper that answers the text together
  with its machine form, and printed the pair. In v0.43.2 and v0.43.3.
- **A download from "Recent exports" that failed said nothing.** It says so now.
- **An export whose file is no longer on the server is not offered for download.** It was listed
  with a "Download" that could only fail. It reads "No file to download."
- **A Data export wrote a list as the word "Array"**, with a PHP warning: every value was written
  as `(string) $value`. A value is now written as what its field is declared to be: a number as a
  number, a date and time as one, a switch as Yes or No, a list as its items.
- **A Data export's CSV opened as mojibake in a spreadsheet** for any text outside ASCII: it had no
  byte-order mark. It has one, and a choice of separator, from the writer the Submissions export
  uses.
- **A Data export of no records wrote a file with a heading row.** It is refused: "There is
  nothing to export."
- **The same Data export asked for twice in one second was one export.** Its hash is salted, as
  the Submissions export's has been since v0.43.2.
- **`scripts/setup-wordpress.ps1` installs the browser suite's fixtures, as two files said it
  did.** The docblock of `tests/e2e/fixtures/corex-e2e-client-guide.php` and a comment in
  `tests/e2e/admin-help-tab.spec.js` both said the script copied that fixture into
  `wp/wp-content/mu-plugins/`. The script had no such step, so on a development install "a guide
  registered by a client plugin still appears" failed until somebody copied the file by hand. The
  second fixture, `corex-e2e-core-notices.php`, said to copy it by hand. The script now copies
  every `tests/e2e/fixtures/corex-e2e-*.php` there, on every run, so a re-run refreshes a fixture
  that was edited. The browser job in `.github/workflows/ci.yml` copies the same pattern in one
  step where it named each file in a step of its own, so a fixture added to the directory reaches
  both. The two docblocks now say the same thing, and `CONTRIBUTING.md` and the header of
  `tests/e2e/playwright.config.js` say the script makes the copy.

  Two installs get no copy. `-Multisite` does not, because that install mirrors
  `.github/actions/provision-wordpress`, which installs no must-use plugin. A run that links a
  client site does not either, and prints the commands instead.
- **A message's sender and its attachments never reached the mail driver** (#150). A sender set
  with `MailRequest::$from` or `MessageBuilder::from()`, and files added with `attachments` or
  `attachMedia()`, were accepted, kept across the queue, and dropped on every send: the mail left
  from `mail.from.address` with nothing attached. `MailService::deliver()` rebuilds each message to
  remove invalid recipients, and rebuilt it from the seven fields the message had before either
  was added. In every release from v0.38.0, which announced both, to v0.43.3. What `wp_mail()` was
  handed on a real install, before and after: `From: Corex <the configured address>` and no
  files, then `From: Corex <noreply@example.com>` and the file. (DECISIONS #264)
- **A sender is inspected for header injection** beside the subject and the reply-to. It was not,
  which did not matter while it never arrived.
- **WordPress's update notice no longer sits above the CoreX admin.** While a core update is
  pending, WordPress prints "WordPress 7.1.3 is available! Please update now." before the page. On
  a CoreX screen that was a pale box in a band of its own above the shell, and every screen
  started 54px lower. It is now printed under the page header, in the content column, drawn like a
  CoreX alert in dark and in light, with its two links as they were. It is moved, not hidden: an
  administrator still sees it on every CoreX screen.
- **Every notice printed on `admin_notices` or `all_admin_notices` goes to the same place** on a
  CoreX screen, a plugin's and CoreX's own (the result of switching an add-on, the kit prompt).
  WordPress's script used to move these into the page header, between the title and its
  description, in WordPress's light colours in both appearances. They are stacked under the
  header, 12px apart, with the tone on the edge reading starts from and the dismiss button on the
  far side, in both directions.
  With nothing to show, the page is laid out as it was. Something printed on those hooks that is
  not a notice, Hello Dolly's line for one, is in the same place as a line of text. It used to
  float in the top corner beside the shell, and the whole shell was drawn narrower to make room
  for it.

It was not seen in CI because CI installs the latest WordPress, where no update is pending.
`tests/e2e/admin-core-notices.spec.js` asks for one: a fixture answers the update check for the
request, so WordPress prints its own notice whatever version the install runs.

- **`CONTRIBUTING.md` sent a contributor to a browser-test workflow deleted in 0.41.0.** "Browser
  verification" said the Playwright suite ran nightly and on demand from
  `.github/workflows/e2e.yml`, on wp-env, and that a pull request was gated by the unit suites
  only. It is the `e2e` job of `.github/workflows/ci.yml`: on every pull request, on a push to
  `main` or `develop` and nightly, required on `main`, with no on-demand trigger, against a
  WordPress the job provisions and serves with nginx and php-fpm. The section now says that, and
  that the job skips three tests by title, two of them the block-editor tests the section names.
- **The local run it described did not drive the site it started.** `npm run env:start` then
  `npm run test:e2e` starts wp-env and drives `http://corex.local`, the suite's default. The
  section now lists what a local run needs: a
  served install with the add-ons active, the built bundles, the `COREX_*` variables with their
  defaults, the content and users the CI job seeds, and every
  `tests/e2e/fixtures/corex-e2e-*.php` copied into `wp-content/mu-plugins/`. The copy is
  documented there once, for any install. The Docker entrypoint, `wp-env.json` and the Linux and
  macOS guides are unchanged and install no fixture; the section says so.
- **The comments in `tests/e2e/` that said the same things are corrected**: the header of
  `playwright.config.js` (the suite was to be "wired into CI behind a job that boots wp-env") and
  its list of why tests are excluded, and the headers of `smoke.spec.js`, `console.spec.js` and
  `global-setup.js`. Comments only.

### Client impact

- **A shared-host package has to be rebuilt, and its layout changed.** A `dist/` built by v0.43.3
  or earlier does not load CoreX on a host and should not be uploaded. Rebuild it after taking
  this: `npm ci && npm run build`, build the client theme, then
  `npm run build:dist -- --client=<client>` and `npm run verify:dist`. What moved:
  `vendor/` is at `wp-content/vendor/` and no longer in the package root; `wp-content/packages/cli/`
  is new; there is no `.htaccess`; `corex-release.json` has an `autoload` section naming the
  autoloader and every namespace the package loads.
- **Building a package needs `composer` on the `PATH` and, the first time, the network**, and
  verifying one needs `php`. The build stops if Composer cannot install. It no longer needs the
  checkout's `vendor/` and never changes it.
- **Do not run `composer install --no-dev` on a client checkout to prepare a package.** The guide
  said to. It strips the test tools from the working tree, and the builder no longer reads that
  directory.
- **If a package from an earlier version was ever uploaded, delete `vendor/` from the site root
  on the host.** Nothing reads it and it holds dev tools inside the web root.
- **The first upload to a new host brings no `.htaccess`.** On Apache or LiteSpeed, save
  Settings → Permalinks once so WordPress writes it, or create it by hand. An existing host keeps
  the one it has.
- **A root `composer.json` with `files`, `classmap` or `psr-0` autoloading, or a namespace mapped
  to several directories, stops `build:dist`** with a message naming it. Only `psr-4` entries are
  translated into the package. A `psr-4` entry for a directory that is not packaged is left out
  with a warning.
- **In the package the project root is `wp-content/`.** That is where CoreX would read an optional
  `.env`, and it is inside the web root: do not put one there on a shared host.
- **`azure-pipelines.yml` lost its `composer install --no-dev` step.** A client pipeline copied
  from it can drop the step too; with it the build still works.
- **Mail starts leaving from the address a message names, with the files it names.** Nothing in
  the framework sets either, so a site that never set one sees no change. A site whose code sets
  `from` on a `MailRequest`, or calls `MessageBuilder::from()` or `attachMedia()`, has been sending
  from `mail.from.address` with nothing attached since v0.38.0, and after this sends what it
  asked for. Before taking it, check that each address so named is one the site's relay may send
  from (in FluentSMTP, a configured connection for that address) and that its domain's SPF and
  DKIM cover it: until now the bug stood between a wrong address and the relay. Attached files
  count toward the provider's size limit.
- **A sender containing a line break or another control character is refused.** The message is
  not sent and is logged as `rejected`, as it already was for a subject or a reply-to.
- **A client that patched `addons/corex-email/src/MailService.php` to carry these two fields**
  takes the framework's file as it is and removes its patch and its baseline exception. A patch
  that added a comment above the constructor call conflicts with this one there.
- **Exports already on a site start expiring.** The first daily sweep after this is taken removes
  the file of every submissions export made more than 30 days ago, and the stored text of any made
  before v0.43.2. The entries stay. Somebody who needs an old export has to download it first.
- **`GET corex/v1/submissions/exports` answers more for each export**: `file_size`, `state`
  (`ready`, `expired`, `deleted` or `pending`), `expires_at`, `actor_name`, `removed_reason`,
  `removed_by`, `removed_by_name` and `removed_at`. Nothing was removed.
- **`…/exports/{id}/download` answers 404 for an export that expired or was deleted**, where it
  answered the file.
- **`SubmissionExportService::history()` and `::download()` moved** to the new
  `SubmissionExportHistory`, as `entries()` and `download()`. Code that called them on the service
  has to ask for the history.
- **`SubmissionExportStore` has two more methods**, `removeFile()` and `holdingFilesBefore()`, and
  `file()` answers null for a file that is not on disk. Code that implements the interface has to
  add them.
- **`SubmissionControllerServices` takes one more constructor argument.**
- **A Data export's file is on disk**, in `uploads/corex-private/exports/`, where it was a base64
  string in post meta. An export made before this is still downloaded from where it is.
- **A Data export's CSV begins with a byte-order mark** and is named
  `<site>-<source>-<date>.csv`, where it was `corex-<source>-<id>.csv`. Anything that reads the
  file by its name or expects its first byte to be the first heading has to be adjusted.
- **In a Data export, a switch reads "Yes" or "No"** where it read `1` or nothing, and a date and
  time reads `2026-10-07 09:30` where it read as it was stored.
- **"XLSX" appears as a format on the Data screen** for submissions and managed tables.
- **`DataExportStore` changed**: `saveArtifact()` is gone, `saveFile()` and `file()` are new.
  **`DataExportJobQueue` has a second method, `advance()`.** `DataExportArtifact` and
  `DataExportArtifactWriter` are removed. Code that implements or uses them has to follow.
- **`WpDataExportStore` and `WpDataExportJobQueue` take one more constructor argument each**, and
  `DataExportJobHandler` takes `DataExportFiles` where it took the writer.
- **Strings in the history are new** in the `corex` text domain.
- **The admin bundle changed.** `build/` is git-ignored: rebuild `plugins/corex-config` after
  taking this.
- **A notice your plugin prints on `admin_notices` is drawn inside the CoreX shell on CoreX
  screens.** It is a child of `.corex-admin__notices` and takes the shell's colours. A stylesheet
  of yours that reached it as `#wpbody-content > .notice` on a CoreX screen no longer matches it.
  Other admin screens are unchanged.
- **The shell has one more element**: `<div class="corex-admin__notices">` between
  `.corex-admin__header` and `.corex-admin__content`, always printed, and of no height while it is
  empty. A selector written as `.corex-admin__header + .corex-admin__content` no longer matches.
- **`corex_admin_notices` is a new filter**: markup to print in that region, read by
  `AdminPage::open()`.
- **The notice change asks nothing of a site on update**, and nothing to rebuild: the shell's
  stylesheet is not a built file.
- **Re-running `scripts/setup-wordpress.ps1` in a repository with a site under `sites/` copies no
  browser-test fixture.** A must-use plugin is active as soon as the file is there, and the
  client-guide fixture adds a guide named "Client plugin guide" to the Guides screen. To run the
  framework's browser suite against such an install, use the two commands the script prints at
  the end.
- **A new client repository gets the fixtures on its first run**, because the procedure runs the
  script before `wp corex make:site` and there is no site to recognise yet. They are
  `wp/wp-content/mu-plugins/corex-e2e-*.php`; delete them if that install is ever shown to
  anyone but a developer. The dist builder packages neither `tests/` nor the install's
  `wp-content`, so they reach no artifact.


## [0.43.3] — 2026-10-07

The submission detail pane, rebuilt, and three faults the first client site reported within hours
of taking v0.43.2. Like v0.43.2 it carries a patch number and is more than a patch for a site: the
pane's markup changed, opening a submission now marks it read, and a refused request to an admin
route has a different body. Read Client impact before taking it.

One of the three is the reason it is released today. Since v0.43.2 the framework's own integration
suite failed on every pull request of a client repository with one site, on a test the client does
not own. Nothing a site runs was wrong, and the check was red all the same.

### Changed

- **The submission detail pane is reorganised** (spec 103, slice 4). The owner, of the old one: "the
  right pane opened i feel that it is not well organized". It put the answers fourth, under their
  field keys, showed an owner as a type and a key, and drew three sections that said "No data
  recorded." It now reads from the top down:
  - a header with the sender's name, their email address and phone number as `mailto:` and `tel:`
    links, the form, the submission's number, when it arrived, its status and whether it is read;
  - the answers, each under the question the form asked, with the stored key as the fallback;
  - reply and team notes, each field with a visible label;
  - one triage group: the status, and a single "Assigned to" control listing the people who can
    manage submissions, and Unassigned;
  - the notification's result, when, and the reason;
  - hidden fields, campaign data and the consent record as one closed group, drawn only for the
    parts that hold something, and one line when none does;
  - the history, closed until opened, as sentences: "Status changed from New to In progress" where
    it read "status success".
- **Opening an unread submission marks it read**, and the pane's header offers "Mark unread". A
  submission could be marked read and never unread.
- **The pane is a dialog.** Focus moves into it, stays in it, Escape closes it, and focus goes back
  to the row it was opened from. It sits over the admin toolbar and is as tall as the window, on a
  phone as well. Changing a status or adding a note no longer blanks the pane while it reloads.
- **A notification nobody recorded reads "Not tracked"**, in the inbox and in the pane, where it
  read "Delivery unavailable". That is every submission of a form defined in code, and the old
  wording looked like a fault on every row. The pane says why nothing was recorded.
- **An answer is written in the direction of its own language.** An English answer in an Arabic
  admin had its full stop on the wrong side.

### Fixed

- **The submissions and flow routes say at the route who may call them.** All 15 routes under
  `corex/v1/submissions` and the 10 under `corex/v1/flows` that the admin uses were registered with
  `permission_callback => __return_true` and refused a caller inside the handler. Nobody could call
  them who should not: an anonymous request was answered 403. But `wp corex routes:list` printed
  every one as "public", and `wp corex api:docs` gave them no security requirement. Each now has a
  permission callback that asks the same question the handler asks. The handlers still ask, and
  still ask for a nonce on a change. `POST corex/v1/flows/{id}/submit`, which a visitor submits to,
  is public and still is. Reported from the first client site.
- **A file named `support.js` is refused only where a design export is**: at the repository root,
  under `design/`, or beside a `.dc.html`. `tests/repo-hygiene.test.js` refused it anywhere as "a
  design-export helper script", including under `sites/<client>/`, where it was a client's own
  Playwright helper and failed "Lint + JS unit tests" on two of its pull requests.
- **The framework's integration suite passes in a client's repository again.** Since v0.43.2 the
  generators write into the one client plugin under `sites/`, under its namespace.
  `CommandRegistrationTest` still asserted the namespace is `App`, so "Integration tests (real
  WordPress)" failed on every pull request of a client repository with exactly one site, on a file
  the client does not own. The test asserts `App` where there is no client plugin, and a valid
  namespace anywhere else. Nothing a site runs has changed.

### Client impact

- **The submission's REST payload has three new keys**: `questions` (the form's questions, in
  order, with their wording and type), `owner_name`, and `owners` (the people who can be assigned).
  Nothing was removed.
- **`PATCH corex/v1/submissions/{id}` accepts `mark_unread`.**
- **`SubmissionOwnerNames` has a second method, `people()`.** Code that implements the interface
  has to add it.
- **`SubmissionQueryService` takes two more constructor arguments**, both optional.
- **The pane's markup and class names changed**: `.corex-inbox__drawer` is now a `<dialog>` and
  what is inside it is `.corex-pane__*`. Site CSS written against `.corex-inbox__fields`,
  `.corex-inbox__timeline` or the drawer's sections no longer matches anything.
- **Opening a submission in the inbox now writes to it**: it is marked read, and its history gains
  a line. A team that used "unread" to mean "nobody has dealt with this" should use the status.
- **Strings in the pane are new** in the `corex` text domain. A site with its own translation of
  that domain shows them in English until they are translated.
- **The admin bundle changed.** `build/` is git-ignored: rebuild `plugins/corex-config` after
  taking this.
- **A caller refused by a submissions or flow route gets WordPress's error body**, `{ code,
  message, data: { status } }`, where it got CoreX's envelope with `ok: false`. The status is still
  403, the `code` is still `forbidden`, and the message is the same. CoreX's own admin reads either.
  Code of a client's that calls these routes without the right to and reads `ok` from the answer
  has to read the status.
- **A client repository with one site gets its "Integration tests (real WordPress)" check back.**
  It has been red since v0.43.2 for a reason the client could not fix. Nothing to do but take the
  release; an exception recorded for it in the meantime can be removed.
- **A client's test helper may be called `support.js` again**, anywhere outside the root and
  `design/`. A client that renamed one to get past the rule does not have to rename it back.

## [0.43.2] — 2026-10-07

What the first client site found in its first week, and the first half of a rebuilt Submissions
export. It carries a patch number and is more than a patch: it adds an Excel export, a command and
a contract, changes the shape of the exported file and two interfaces behind it, and changes what
`max:N` and `min:N` measure on a text field. Read Client impact before taking it.

Three fixes stop a site turning people away. Choosing Turnstile or hCaptcha rejected every
submission of every flow. Behind a proxy, a form counted every visitor as one client, so one could
use up the allowance for all. And a mistyped email address was rewritten into a different one and
accepted, in forms and in five add-on endpoints, one of which created accounts.

The Submissions inbox is the other half. Any cell of a row opens the submission. The export is a
file a person can read, as an Excel workbook or a CSV, from a dialog that says what it will export
and hands the file over without a refresh. The detail pane, the export history, PDF and the Data
export are not in this release.

### Added

- **`wp corex security trusted-proxies`** shows, sets and clears the proxies a site trusts to report a
  visitor's address. The setting existed, was read by login protection, and could be set only by
  posting to the REST route by hand: the Security screen has no field for it. An entry that is not an
  address or a CIDR range refuses the whole list (#247).
- **Submissions export as an Excel workbook** (spec 103). It is what the dialog offers first. The
  submitted time is a date and a numeric answer is a number, so both sort and filter. The heading
  row is bold and stays in view, filtering is already on, each column is as wide as what it holds,
  and each form is a sheet of its own, named for it. A phone number keeps its leading zero. Text
  that begins with `=` is text. A right-to-left site gets right-to-left sheets. CSV is still
  offered, with its separator (DECISIONS #256).
- **`phone:national`** accepts a phone number written with its country's trunk `0`, such as
  `010 1699 9700`, as well as everything `phone` accepts. `phone` alone stays international (E.164)
  and still refuses it. The browser applies the same rule (#249, DECISIONS #251).
- **`Corex\Http\ClientAddress`**, the one answer to "who is making this request" for anything that
  counts or limits per client. corex-core answers with the connection's address; corex-config
  replaces that with the address the trusted proxies report.

### Changed

- **The export dialog is rebuilt, and the file arrives without a refresh** (spec 103). It says what
  each choice covers before anything is exported: the rows ticked, the submissions matching the
  filters in force with those filters in words, or everything, each with its number of
  submissions. Columns are named in words and the ones that hold personal data are marked. One
  button, labelled with how many submissions it will export, and when the file is ready the
  browser saves it. A large export shows how far it has got. It used to queue the export, show
  nothing until "Refresh history" was pressed, and need a second click on "Download"
  (DECISIONS #255).
- **A submissions export is a file a person can read** (spec 103). It had one column per group of
  data, with the whole group encoded into one cell: a lead's five answers arrived as a single cell
  of punctuation. It now has one row per submission and one column per answer, headed by the
  question the form asked. Before the answers: ID, Submitted (in the site's timezone), Form, Status,
  Assigned to (a person's name), Read and Test. Campaign data, hidden metadata and the consent
  record have a column per value. Names in Arabic or with accents open correctly in a spreadsheet,
  and an export of several forms arrives as one file per form in an archive (DECISIONS #254).
- **Any cell of a Submissions row opens the submission** (spec 103). Only the submitter's name did;
  a click on the form, the status or the date did nothing. The row still has one control and one
  keyboard stop: its button now covers the row, and the checkbox sits above it. The row of the open
  submission is marked with a tint and a bar on its leading edge, and says so to assistive
  technology (DECISIONS #253).
- **The Operations mode panel is reorganised.** It said what the current mode does three or four
  times, drew two unmarked lists that read as one paragraph, laid its form out as a wrapping row
  with the button far from the confirmation that enables it, and asked for a confirmation of the
  mode the site was already in. Now: the current mode with one sentence and, under it, only the
  cautions that sentence does not make, drawn as notices. The change form is one column. A proposed
  mode has a heading, a short list of what changes for visitors and for people signed in, the
  reference notes behind "More about this mode", then the confirmation with the button directly
  under it. Selecting the mode a site has declared proposes nothing, and the form says so and asks
  for nothing (DECISIONS #247).

### Fixed

- **Choosing Turnstile or hCaptcha rejected every submission of every flow.** Both can be chosen in
  Settings and given keys, and "Test verification" answered that the keys were accepted. No widget
  for either is placed on a form and no token is sent, so the server refused each submission for
  lacking one, with "Submission protection rejected the request". A submission is no longer
  refused for lacking a token that nothing was placed to produce; the trap field still guards it,
  and it is recorded as not challenged. A token that does arrive is still verified. "Test
  verification" now says the keys are good and challenge nobody, the admin lists it as a gap, and
  the setting says which provider places a challenge today (DECISIONS #258).
- **The Submissions filters were four different heights.** Search was 50 pixels tall, the two
  selects 40, the owner field 47 and the dates 54, with 16, 12 and 2 pixels of inner padding,
  because each input type brought its own from WordPress. Every text control on the screen is now
  40 pixels with the same padding. "To" no longer drops onto a row by itself: the date range is one
  item, and the filters are laid out by the width of their own panel, not the window's. The
  heading's checkbox stood two pixels off the column under it.
- **Checkboxes and radios in the export dialog stood above their labels**, five pixels and two,
  lifted by a margin WordPress gives them for sitting in a line of text. The format section was
  twelve pixels further from the next than the others, an empty band sat above the buttons when
  there was nothing to say, the recent exports were 18 pixels tall with small targets, and one read
  "1 submissions". All measured, fixed, and now measured by the browser suite.
- **The export dialog had no styles.** Every CoreX admin style is scoped under `.corex-admin`, and
  the dialog was drawn by the WordPress modal at the end of the page, outside it. Its column
  choices were raw keys on one line, never translated. Dialogs on this screen are now the browser's
  own `<dialog>`, drawn where they are written, so the screen's styles and tokens reach them. The
  bulk-action confirmation moved with it.
- **An export waited for the site's scheduler**, which on a quiet site may not run for minutes. The
  dialog now asks the server to take the export forward a step at a time while it is open. The
  scheduler still finishes an export whose dialog was closed.
- **Two runs of one job could do the same batch twice.** Nothing stopped the scheduler and a second
  caller from each reading a job at the same point. A job now has a lock for the length of a step.
- **The same export made twice produced one file.** An export was found by a hash of who asked and
  what for, so a second identical request was given the first one's job and the older entry never
  got a file. Each export now has a hash of its own.
- **The right-hand side of the Submissions inbox was cut off and could not be reached.** With the
  WordPress menu and the CoreX menu both open, a 1280-pixel window leaves the inbox 816 pixels. The
  filter row needed 958, the inbox's one column grew to fit it, and a container above it clipped
  what was left: the "Received" column and the "To" date were off the edge with nothing to scroll.
  The filters now wrap by the space they are given, and the table scrolls inside its own frame
  when it is wider than that.
- **In a client repository, `wp corex make:*` wrote outside the client's plugin** (#251). With no
  `app.path` configured the generators wrote to `wp-content/corex-app` under `App\`, while the
  generated `AGENTS.md` said they wrote into the client plugin. In a repository with exactly one
  site under `sites/` they now write into that site's plugin, `sites/<client>/<slug>-site/src`,
  under its namespace (DECISIONS #252).
- **A generated site's README described a build pipeline the site did not have** (#251). The "Theme
  assets" section, with `assets/src/`, `npm run build` and the `Corex\Assets\*` calls, was written
  for every site. It is now written only with `--starter`, which is what generates those files.
- **A generated site's `AGENTS.md` told the client to follow Spec Kit, which writes to
  framework-owned paths** (#251). It now says to write the site's specs by hand, and why. Making
  the `/speckit-*` commands work in a client repository is still open.
- **Behind a proxy, a form counted every visitor as one client** (#247). The rate limit of a form and
  of a flow was keyed on `REMOTE_ADDR`, and so was the address sent to the captcha provider. Behind a
  proxy, a load balancer or a CDN that is the proxy: one allowance for the whole site, which one
  visitor could use up. Forms now ask for the client's address the way login protection does, so a
  site that has named its proxies gets one allowance per visitor. A site that has not is unchanged
  (DECISIONS #250).
- **`max:N` and `min:N` measured whatever the answer looked like** (#250). An answer that was all
  digits was compared as a number on any field, so `max:300` on a message refused the answer `2025`
  and `min:3` on a name accepted `12`. What a bound measures now follows the field: the number on a
  field that is a number, characters on every other. A field is a number when its type is `number`
  or `rating`, or when it declares `numeric`. The form's schema is where that is settled, so the
  server and the browser are handed the same rule (DECISIONS #249).
- **A site that only inherits its mode could not declare it from the screen.** Choosing the mode the
  site already follows was treated as a non-change and the button disabled, while the same screen
  told the operator to "declare a mode" and the store records that declaration as a change. The
  button is disabled only for a mode the site has declared.
- **A client repository inherited four things from the framework that did not fit it** (#239).
  Dependabot opened weekly pull requests against framework-owned lockfiles; CODEOWNERS asked the
  framework's reviewer to review the client's work; CodeQL failed on every push in a private
  repository; and the dependency advisory check failed on findings only a framework release can
  clear. Now `.github/repository-ownership.json` lists the first two under `clientMayRemove`, and
  `npm run verify:framework` reports a deleted one as `REMOVED` instead of drift. The advisory
  check runs in the framework's repository only, and CodeQL there or in a public client repository
  (DECISIONS #248).

- **A form could store, and reply to, an email address nobody typed.** An `email` field was passed
  through `sanitize_email()` before it was validated, and that function does not refuse an address,
  it removes what it does not accept: `sal,ma@example.com` became `salma@example.com`, passed the
  `email` rule, and the submission was stored under it. An answer with no address in it was emptied
  first, so a required field answered "required" where it meant "not an address", and an optional one
  was dropped without a word. Forms and flows now hand the rules what was typed: an address WordPress
  would leave alone is kept as it is, and anything else reaches the `email` rule as text and is
  refused by name (DECISIONS #245).
- **Five add-on endpoints did the same, and one of them created accounts.** Newsletter subscribe,
  the bookings call request, a careers application, account registration and profile update, and the
  Guides support request each cleaned the posted address and handed it to a service that then found
  it valid. Registering with `name,x@example.com` created an account for `namex@example.com`. Each
  now takes the address only when WordPress would store it exactly as typed, and otherwise passes
  nothing, which its service already refuses (DECISIONS #246).

### Client impact

What in this release can change how a client site behaves or builds, whether or not the merge conflicts.
Read this before taking the release.

- **A site with Turnstile or hCaptcha selected starts accepting flow submissions again**, guarded by
  the trap field and not by a challenge. It was accepting none. Only reCAPTCHA places a challenge
  on CoreX forms; choose it, or leave the trap field as the guard.
- **`POST corex/v1/captcha/test` answers `no_widget`, with status 400**, for Turnstile and hCaptcha
  keys the provider accepts, where it answered `ok`.
- **The export dialog now opens on Excel, not CSV.** Somebody who exports from the screen and
  feeds the file to something that reads CSV has to choose "CSV (.csv)" under File type. A request
  to the route that names no `format` is still a CSV.
- **In a CSV, a value that begins with `+`, `-`, `=` or `@` is shown with an apostrophe in front**
  when it is opened in a spreadsheet: `'+20 101 699 9700`. That is what stops a spreadsheet running
  it as a formula. An Excel workbook does not need it and does not have it.
- **New routes**: `POST corex/v1/submissions/exports/preview` answers how many submissions each
  scope would export and whether the person may export personal data; `POST
  corex/v1/submissions/exports/{id}/advance` takes one step of an export now and answers its state
  and progress.
- **`SubmissionExportJobQueue` has a second method, `advance()`.** Code that implements the
  interface has to add it.
- **Every bounded job takes a lock per step**, an option named `corex_job_running_<id>` that exists
  only while a step runs. A step that finds it held does nothing and leaves the job for the run
  that holds it; a lock older than two minutes is taken over.
- **Strings on the export dialog are new** in the `corex` text domain, and the old dialog's
  "Create export" and "Refresh history" are gone. A site with its own translation of that domain
  shows the new ones in English until they are translated.
- **The submissions export file has a different shape.** Anything that reads it by position or by
  its old headings (`identity`, `workflow`, `submitted_fields`, each holding JSON) has to be
  changed: the headings are now words and each value has a column. The file begins with a UTF-8
  byte-order mark and its lines end in CRLF.
- **An export of several forms is a `.zip`**, holding one `.csv` per form.
- **An export of nothing is refused** with "There is nothing to export", where it used to produce a
  file holding only headings.
- **On a host where PHP cannot write to `uploads/`**, an export is written to the system's
  temporary directory instead. It is still saved by the browser when it is ready; it cannot be
  downloaded again once the system has cleared its temporary files.
- **Exported files are written to `uploads/corex-private/exports/`**, the directory a web server is
  told not to serve, and are no longer kept in the database. A backup that takes the database and
  not the uploads directory no longer contains them. An export made before this release still
  downloads.
- **`POST corex/v1/submissions/exports` takes `format` and `separator`**, and `columns` as column
  names (`id`, `submitted`, `form`, `status`, `assigned_to`, `read`, `test`, `answers`,
  `answer:<key>`, `hidden_metadata`, `utm`, `consent_snapshot`, `notes`). The three group names it
  took before are still accepted and stand for the same data. The download answers `artifact` with
  `filename`, `content_type` and `base64`; `csv` is sent only for an export made before this
  release.
- **`SubmissionExportStore` changed**: `saveArtifact()` is gone, `saveFile()` and `file()` are new.
  `SubmissionExportCsvWriter` is removed. Code that implemented or called either has to follow.
- **Text in a Submissions row can no longer be selected by dragging.** The row is one control now.
  Open the submission to copy from it. A long sender address is cut with an ellipsis in the row
  and shown whole in the pane.
- **`wp corex make:*` writes somewhere new in a client repository with one site**: the client
  plugin's `src/`, not `wp-content/corex-app`. Files already generated into `corex-app` are not
  moved. A repository with `APP_PATH` set in its `.env`, with several sites, or with none is
  unchanged.
- **The files `make:site` already generated are not rewritten.** A site's own `README.md` and
  `AGENTS.md` are the client's; correct them by hand if they describe a pipeline the site lacks,
  or say that the generators write into the client plugin when they did not.
- **A form that asks a local audience for a phone number can stop refusing local numbers.** Change
  the field's rule from `phone` to `phone:national`. Nothing changes for a form that is left alone:
  `phone` accepts and refuses exactly what it did.
- **A site behind a proxy has one command to run**: `wp corex security trusted-proxies` with the
  address or range of every proxy between the visitor and WordPress, for example `127.0.0.1 ::1`
  for a tunnel on the same machine. Until it is run nothing changes: forms and login protection
  both go on counting the proxy as the client. *Security operations* says which addresses to list
  and what makes the answer wrong.
- **A site that already trusts proxies gets the change without doing anything.** Its form rate
  limits start counting per visitor on the first request after the update. Allowances in progress
  under the old key are not carried over.
- **`SubmitController`, `FlowSubmissionController` and `FormChallengeContextFactory` take a
  `Corex\Http\ClientAddress`.** Code that gets them from the container is unaffected. Code that
  constructs one by hand passes `new Corex\Http\RemoteAddress()` for the old behaviour.
- **A `max:N` or `min:N` on a field that is not a number now counts characters, always.** Check any
  form that bounds a quantity typed into a `text` field: without `numeric`, `max:10` there now
  accepts `99999`, which is five characters. Add `numeric` to the field's rules or give it the
  `number` type. Going the other way, a text field now accepts all-digit answers it used to refuse
  as too large, and refuses short all-digit answers it used to accept. A form that uses
  `max_length`/`min_length` for text and declares its numbers is unaffected.
- **A form's resolved schema names the rule that runs.** `max`/`min` on a field that is not a number
  appear as `max_length`/`min_length` in `FieldSchema::$rules` and in the schema the form block
  hands the browser. The error keys are unchanged: both still fail as `max` and `min`.
- **A client repository should delete two files after taking this release**:
  `git rm .github/dependabot.yml .github/CODEOWNERS`, then close any open Dependabot pull requests
  without merging them. *Updating CoreX in a client site* has the steps. `npm run verify:framework`
  then prints two `REMOVED` lines and passes. A later release that changes either file conflicts
  with the deletion once; keep it deleted.
- **Two checks stop running in a client repository.** "Validate dependency advisories" no longer
  runs there at all, and CodeQL no longer runs in a private one. Both show as skipped. A repository
  that requires either check in its branch protection has to stop requiring it.
- **`ModeDisclosure::describe()` returns fewer `consequences` and a new `reference` list.** The lines
  about how a mode works and how to leave it moved from the first to the second. Code that prints a
  mode's consequences prints both to say what it said before. `OperationsMode::cautions()` is new;
  `warnings()` returns what it always did.
- **Six strings in the `corex` text domain are new** on Operations & Security: "Current mode",
  "Switching to %s", "Declaring %s", "More about this mode", "Caution:" and the line shown when the
  selected mode is the one the site has declared. A site that ships its own translation of that domain shows them
  in English until they are translated.
- **A form or flow with an `email` field refuses addresses it used to rewrite.** A mistyped address
  such as `sal,ma@example.com` or `josé@example.com` now fails with the `email` error where it was
  accepted under a different address. A malformed address on a required field answers `email`, not
  `required`, so a site with its own message for either sees the other. An optional email field
  with a malformed address now fails validation; it used to be accepted with the field empty.
- **An `email` field with no `email` rule stores what was typed.** It used to store a cleaned
  address or nothing. Declare the rule on any field whose value is used as an address; the stock
  contact form does. CoreX's own senders check an address before using it.
- **Subscribe, call-request, application and registration requests refuse a mistyped address.** They
  answer 422 with the reason each already gave for an invalid address (`invalid_email` for an
  account, `invalid_fields` for an application), where they used to succeed under a different
  address. A front end that posts to these endpoints should show that answer by the email field.
- **A Guides support request with a mistyped reply address is sent without one**, and says "no
  address given", where it used to carry a different address.

## [0.43.1] — 2026-10-07

A patch release for what the first client site built on 0.43.0 found, and for thirteen dependency
advisories published since. One fix is a security fix: behind a trusted proxy, a visitor could
choose the address login protection counted its failures against. Four more correct things a
running site got wrong — a readiness check that could not pass, length rules that did not measure
length, a notification email that left out a form's fields, and a retention form that could end in
an error page. Nothing a site serves is rebuilt differently; what does change for a running site is
listed under Client impact, and the entry to read first there is the one about trusted proxies.

### Fixed

- **A retention action the form does not offer ended in WordPress's critical-error page.** The handler
  passed any posted action to the retention service, whose exception nothing caught. No submission was
  touched, but the operator got a crash. The handler now refuses the action and the screen says "That is
  not a valid retention action. Nothing was changed." (DECISIONS #239).
- **The "No default "admin" account" check could never pass.** It compared WordPress's answer with
  `null`, and WordPress answers `false` for a login nobody has, so the check warned on every site
  — including one with no such account — and each readiness evaluation published a blocker for it.
  It now passes when no user has that login.
- **A readiness blocker's title read as the opposite of the fault.** A check's label states the
  condition that passes, and the title was "<label> is not ready for production": "File editing
  disabled is not ready for production", "No default "admin" account is not ready for production".
  It is now "Readiness check not met: <label>".
- **`max_length` and `min_length` did not measure length when the answer was all digits.** They were
  registered as the same classes as `max` and `min`, which compare a numeric-looking answer as a
  number: a phone field declared `max_length:32` refused `01016999700` as too long, and `12` passed
  `min_length:3`. They are their own rules now and count characters, on the server and in the form
  runtime, which had no arm for either. The stock contact form had the fault under the other name —
  its message was `max:2000`, so a message of `2025` was refused — and uses `max_length` now
  (DECISIONS #241).
- **With CoreX Mail active, a code-defined form's notification left out its fields.** The default
  listener named the `contact-notification` template for every form, and a mailer that has
  templates renders the template in place of the body it is also given. That template prints a
  name, an email and a message, so a form with any other field was emailed without it, under the
  subject "New contact form submission". Only the `contact` form names that template now; every
  other form sends the generated table of all its fields (DECISIONS #243).

### Security

- **Behind a trusted proxy, a visitor could choose the address login protection counted against.**
  With trusted-proxy mode on, `ClientIpResolver` took the first address in `X-Forwarded-For` that
  was not a trusted proxy, reading from the left. A proxy appends the address it saw to whatever the
  client sent, so the leftmost entries are the client's own: sending a different invented address
  with each attempt kept every failure under a fresh address, and sending somebody else's put the
  failures against theirs. The resolver reads from the right now — the nearest hop that is not
  itself trusted — and stops at an entry that is not an address. A site with trusted-proxy mode off
  was not affected (DECISIONS #242).
- **Dependency advisories, a second October pass.** Thirteen advisories were published against a
  tree that had not moved, eleven of them on 2026-10-05 and 2026-10-06, and the gate failed on
  every pull request. Six are closed by taking patched releases (`source-map-js`, `compression`,
  `proxy-addr`, `shell-quote`, `sharp`, `smol-toml`). Two are closed by overrides: `lighthouse` 13
  replaces the six `@opentelemetry` instrumentation packages that were flagged and removes
  `extract-zip` from the tree, so its two exceptions are deleted; `postcss-selector-parser` is held
  at 7.1.6. Five have no release this tree can take and are bounded: four on `simple-git`, which
  `@wordpress/env` cannot yet use at the fixed major, and one on `sprintf-js`. All are in build,
  test and local development tooling; none is in a built asset (DECISIONS #244).

### Client impact

What in this release can change how a client site behaves or builds, whether or not the merge conflicts.
Read this before taking the release.

- **One string in the `corex` text domain is new**: "That is not a valid retention action. Nothing was
  changed.", on the Submissions screen. A site that ships its own translation of that domain shows it in
  English until it is translated.
- **A site with no user named `admin` loses one readiness blocker.** On Operations & Security the
  "No default "admin" account" check turns to a pass, the count of hardening warnings drops by one,
  and the notification about it resolves at the next readiness evaluation. A site that does have
  such a user keeps the warning.
- **One string in the `corex` text domain is replaced**: "%s is not ready for production" becomes
  "Readiness check not met: %s". An open readiness blocker takes the new title at the next readiness
  evaluation; a site that ships its own translation of that domain shows it in English until it is
  translated.
- **A form field with `max_length` or `min_length` accepts and refuses different answers.** An
  all-digit answer is measured by its number of characters, where it used to be compared as a
  number: digits inside the limit that were refused are accepted, and digits shorter than a minimum
  that were accepted are refused. The browser now checks both rules before submitting. `max` and
  `min` behave as before.
- **The stock `contact` form accepts a name or message made only of digits**, up to the same 120
  and 2000 characters.
- **With trusted-proxy mode on, every proxy between the visitor and WordPress has to be in the
  trusted ranges.** Login protection now takes the nearest hop that is not trusted as the client.
  Behind one listed proxy nothing changes for an honest visitor. Behind two, with only the nearer
  one listed — a CDN in front of a local reverse proxy, say — the CDN's address used to be skipped
  by accident and is now taken for the client, so every visitor through that CDN node shares one
  lockout count until the CDN's ranges are added. Lockouts already recorded stay keyed to the
  address they were recorded under.
- **With CoreX Mail active, the notification for a code-defined form other than `contact` looks
  different.** Its subject becomes `New "<slug>" form submission` and its body lists every
  submitted field, where it was the contact template's three rows. A site that edited the
  `contact-notification` template and relied on it for its other forms gives those forms an Email
  Studio route on `forms.<slug>.submitted`, which is tried before this default. The `contact` form,
  and any site without CoreX Mail, sees no change.
- **The dependency pass changes nothing a site serves.** Every built script and stylesheet is
  byte-identical to the ones built before it. For a client repository it is `package.json`, the two
  lockfiles and `docs-app/package.json`, all framework-owned: run `npm ci` after the merge.
- **`npm run env:start` carries four open `simple-git` advisories**, two rated critical, that
  `@wordpress/env` has no fixed release for. They concern what `simple-git` is given, which here is
  `wp-env.json`. A client repository that adds a git source to its own wp-env configuration should
  name only repositories it trusts.

## [0.43.0] — 2026-10-04

Two features for building a client's site on CoreX, and the fixes found along the way.
**Coming soon** is a fifth operations mode: visitors get a launch page the theme owns while the
site is built behind it, with a preview link for people who have no account. And a client
repository can now take framework releases by merging them, with a check that proves its framework
files are unmodified. Coming soon changes nothing until it is selected. What does change on a
running site is listed under Client impact; the one to read first is that submission retention
selects different records.

### Added

- **Coming soon is an operations mode** (spec 101). Spec 063 named it and spec 065 shipped without it;
  Maintenance mode could not stand in for it, because a 503 held for weeks tells a search engine the
  site is failing, and its page is CoreX's and not the client's.
  - While the mode is on, a signed-out visitor gets the coming-soon page at the home URL with a 200,
    and a temporary redirect to it from every other front-end address. Anybody signed in who can edit
    posts gets the real site. The admin, the login page, the REST API, AJAX and cron are never
    intercepted; `robots.txt` and the favicon are served normally; the sitemap lists the home URL only.
  - The page is a block template named `coming-soon`. CoreX registers a default that applies under
    any block theme, a theme's own `templates/coming-soon.html` replaces it, and a theme with no
    block templates gets a self-contained page.
  - A notice bar on every front-end page tells somebody served the real site that visitors are not,
    with a link to the page as a visitor sees it (`?corex_visitor_view=1`). In the admin it is a
    toolbar node.
  - **A preview link** shows the real site to somebody without an account: created, regenerated and
    revoked on Operations & Security, shown once, good for 14 days per browser, and removed when the
    site leaves the mode. Only a keyed hash is stored, and each action is in the history.
  - `wp corex mode get` and `wp corex mode set <mode> [--acknowledge] [--phrase=PRODUCTION]`, held to
    the same confirmations as the screen.
  - `wp corex make:site` generates `templates/coming-soon.html` in every client theme.
  - For a theme: the action `corex_coming_soon_enqueue_assets` and the body class `corex-coming-soon`,
    both only on that page. For client code: the filters `corex_coming_soon_bypass` and
    `corex_coming_soon_is_home`.
  - Documentation: *Coming soon mode*, in English and Arabic.
- **A client site the framework can be updated underneath** (spec 102). The framework tells a team to put
  a client site under `sites/<client>/`, and its own checks rejected exactly that. A client repository now
  passes them untouched, and can prove its framework files are unmodified.
  - `.github/repository-ownership.json` names the client-owned paths — `sites/**` and
    `.github/workflows/site-*.yml`. Everything else is the framework's, the repository root included.
  - `npm run verify:framework` compares every framework-owned path with the release recorded in
    `sites/<client>/corex-baseline.json`, and exits 1 on anything that differs without a recorded
    exception. `--record <release>` writes a new baseline. Git and Node only — nothing installed.
  - `wp corex make:site` generates the baseline record, `UPDATING-COREX.md`, and — for a site at
    `<repository>/sites/<client>` — the client's own CI workflow, `.github/workflows/site-<client>.yml`.
  - `wp corex make:site --starter` now ships a `phpunit.xml.dist` and test bootstrap, so its example test
    can be run.
  - `scripts/setup-wordpress.ps1` links every client plugin and theme under `sites/` into the local
    WordPress, without activating them.
  - A CI job, `client-site-layout`, generates a real starter site and runs every root check against it.
  - Documentation: *Updating CoreX in a client site*, in English and Arabic.

### Fixed

- **The mode form could apply a mode other than the one on screen.** After a submission came back for
  a missing confirmation, the form showed the proposed mode and its confirmation while the select
  underneath still held the site's current mode; a script moved it on load. Submitted before that
  script ran, or with no script, it applied the wrong mode. The proposed mode is now selected in the
  markup.
- The scaffold readiness check called any `{{` or `}}` in a generated file an unresolved placeholder,
  so no generated block template with a nested attribute could pass. It now uses the renderer's own
  definition of a placeholder.
- **Submission retention stopped reaching records once 500 had been anonymized or archived.** Each run
  was handed the newest 500 private submissions older than the window, whatever had already been done to
  them. Anonymizing and archiving leave a submission private, so the next run got the same 500, applied
  the action to them again — a second timeline event, a new update time — reported them as handled again,
  and never reached an older submission that still held personal data. A run now skips the submissions
  its action has nothing left to do for and takes the oldest first, and the Inbox count no longer
  includes anonymized submissions (DECISIONS #232).
- **Every WP-CLI request on a site with `WP_DEBUG` on logged "Translation loading for the `corex` domain
  was triggered too early".** The CLI and Media providers built their command definitions on
  `plugins_loaded`, and a definition translates its help text. The commands are now registered on
  `cli_init`, the hook WP-CLI fires on `init`. Command names, options and help text are unchanged
  (DECISIONS #235).
- **`wp corex make:site --path=<dir>` never worked.** `--path` is a WP-CLI global, taken as the WordPress
  install before any command sees its arguments, so the site directory never arrived. The README, the
  guides and the readiness report all documented that form. The site directory is now `--dir`.
- `tests/repo-hygiene.test.js` forbade `sites/` in every repository, including a client's own. The rule
  now applies to the framework's repository only.
- The root linters, Jest and `npm run format` swept `sites/`. They read the ownership file now.
- Jest's `<rootDir>` ignore patterns silently stopped applying on Windows in a checkout whose own path
  holds a dot-directory, which is every agent session worktree. The ownership-derived patterns are anchored
  in a way that survives it.
- **The retention form on the Submissions screen said "trash" whichever action ran.** Its confirmation box
  read "Confirm moving due submissions to the recoverable trash" and its result notice "N submissions moved
  to trash", for Archive and Anonymize as well — and anonymizing cannot be undone. The box now asks to
  confirm the selected action and says that anonymizing cannot be undone, and the notice says what the run
  did: archived, moved to trash, or anonymized (DECISIONS #233).
- **A retention run refused for want of confirmation was shown as a success.** Applying retention without
  ticking the confirmation box runs nothing, and the notice that says so — "Confirm the retention action
  before applying it" — carried the success tick. It is now a warning (DECISIONS #237).

### Changed

- On Operations & Security, the overview row "Maintenance: Off" is now "Public site", with three
  answers — open to visitors, the maintenance page, the coming-soon page — and the history is headed
  "Mode and preview link history".
- Scheduled CI runs and the documentation deploy run in the framework's repository only. A client
  repository inherits the workflows and no longer runs them. Pull-request and push runs are unchanged.

### Client impact

What in this release can change how a client site behaves or builds, whether or not the merge conflicts.
Read this before taking the release. *(This section is required from this release on — see
`CONTRIBUTING.md`.)*

- **No front-end or admin runtime behaviour changes from spec 102.** Everything it adds is tooling, the
  site generator, CI and documentation.
- **Coming soon mode changes nothing until somebody selects it.** A site that never enters the mode
  serves exactly what it served before.
- **`OperationsMode::all()` returns five values, not four.** Client code that enumerates the modes, or
  matches on them without a default, now meets `coming-soon`.
- **Rows in the `corex_operations_mode_log` option can be events.** A preview-link event is a row with
  an `event` key and no `from` or `to`. `OperationsModeStore::history()` still returns mode changes
  only; code that reads the option directly has to skip rows without `to`.
- **`wp corex make:site` writes one more file**, `templates/coming-soon.html`, in a new client theme.
  An existing client theme is not touched: it serves CoreX's default page until it adds that file.
- **Names CoreX now uses on the front end**: the query arguments `corex_preview` and
  `corex_visitor_view`, the cookie `corex_preview`, and the option `corex_preview_access`.
- **`OperationsModeController` and `OperationsSecurityScreen` take different constructor arguments.**
  Both are resolved by the container; only code that constructs them by hand is affected.
- **Submission retention selects different records.** On a site that has anonymized or archived
  submissions, the "currently due" count on the Submissions screen drops by the number already
  anonymized, and the next Anonymize or Move to trash run acts on submissions earlier runs never reached.
  Three things an operator may have relied on change: Move to trash no longer trashes an anonymized
  submission, Archive no longer touches an archived or anonymized one, and a run takes the oldest due
  submissions first instead of the newest. Nothing runs by itself — retention still acts only when
  someone confirms it on that screen.
- **Four files conflict once, if your repository edited them** to make the framework's checks accept
  `sites/`: `tests/repo-hygiene.test.js`, `.stylelintignore`, `eslint.config.js`, `jest.config.js`. Take
  the framework's version of each — the edits are no longer needed.
- **A client repository created before this release has no baseline record.** Adopt it at this update:
  *Updating CoreX in a client site → A client repository that predates this page*.
- **`wp corex make:site --path=<dir>` is now `--dir=<dir>`.** The old form never ran, so no working
  script can depend on it.
- **`scripts/setup-wordpress.ps1` activates the framework's plugins by name**, not with `--all`. A plugin
  you installed into `./wp` by hand is no longer switched on by the script. It also leaves a linked client
  theme active instead of switching back to the Corex theme.
- **Scheduled CI and the documentation deploy no longer run in your repository.**
- **Four strings in the `corex` text domain are new**, all on the Submissions screen's retention form: the
  confirmation label, and the result notices for an archive, an anonymization and a run whose link names
  no action. A site that ships its own translation of that domain shows them in English until they are
  translated. "N submissions moved to trash" is unchanged and keeps its translation.

## [0.42.1] — 2026-10-04

A patch release for one defect that reached production installs, and for a month of maintenance
behind it. On a running site one thing changes: seven WP-CLI commands that a production install
lost are back.

### Fixed

- **`composer install --no-dev` removed seven WP-CLI commands, `wp corex migrate` among them.** Not
  an error — absent, with `wp help corex` still listing the namespace. A production install is a
  `--no-dev` install, so a site deployed by the documented path could not run its own schema
  migration. `nikic/php-parser`, which `ClassDocReader` uses at runtime, was declared nowhere and
  arrived only through a dev dependency; it is now a production dependency. And command registration
  is a lazy map rather than a construction sequence, so a command that cannot be built fails on its
  own invocation instead of removing every command declared after it. `MediaServiceProvider` had
  the same shape and was converted. (Issue #201, DECISIONS #225)
- **Dependency advisories, in two passes.** September's cleared the backlog, including a critical
  `astro` finding (GHSA-26w7-cxv4-gfx2) in the documentation site. October's took every patched
  release that existed, across ten packages. The gate passes with three bounded exceptions —
  `extract-zip` twice and `braces` — none of which has a patched release to take. All three are in
  build and test tooling. (DECISIONS #226, #227)
- **The browser suite failed on pull requests that changed no runtime code.** WordPress's login
  page moves focus to the username field 200ms after it renders; when that landed while the
  sign-in helper was typing the password, the password went into the username field and the form
  would not submit. The helper now confirms each field holds its credential before submitting.
  (DECISIONS #228)
- `npm run lint:js`, `lint:css` and `test:js` reported on WordPress core, or never finished, on a
  machine with the local multisite install or an agent session worktree. They no longer walk
  `wp-ms/` or `.claude/worktrees/`, and Jest's module map no longer indexes generated copies.

### Changed

- **The dependency gate runs on every pull request**, not only on those that touch a manifest. An
  advisory is published against a tree that did not move, so the path filter meant the gate was
  consulted only by the pull requests least likely to be looking for it. (DECISIONS #224)
- `@wordpress/components` 38 → 41, `@wordpress/element` 8.6 → 8.8, `@wordpress/i18n` 6.27 → 6.29
  and `@playwright/test` 1.62 → 1.63. No workspace bundles `@wordpress/components`: the build reads
  it from the copy WordPress ships, so the npm package decides what Jest renders against and
  nothing a browser loads. (DECISIONS #229)
- The browser job in CI keeps the server's logs when it fails, in a file it proves it can write to
  on every run. A 500 from `GET corex/v1/flows` on 2026-10-04 could not be explained because
  nothing had kept them; its cause is still unknown. (DECISIONS #228)

## [0.42.0] — 2026-09-04

The release that began as "close the open pull requests" and became finding out that three things the
repository said about itself had stopped being true: `main` was green, the dependency gate passed, and
nothing was in flight. None of them held, and none of them had been written dishonestly — each was
true when written and quietly expired.

### Added

- **Multisite is implemented, not advertised.** `README.md` claimed support and
  `docs/en/06-cookbooks/multisite.md` gave a page of advice about it; across four plugins, twelve add-ons and
  a theme there were exactly three runtime references to Multisite, one of them a diagnostics row rendering
  the word "Yes". Spec 100 builds the runtime floor: a `Corex\Multisite` context layer, per-site schema
  migration driven by `wp_initialize_site` and `wpmu_drop_tables`, a network configuration layer, and
  activation-scope awareness throughout. Single-site installs are unaffected by construction — the
  `SingleSite*` contexts make no WordPress calls and register no `switch_blog` listener.
- `wp corex migrate [--network]` — migrates one site or every site in a network, in batches, continuing past
  a failing site and reporting per-site outcomes.
- `scripts/setup-wordpress.ps1 -Multisite` — builds the three-site network the multisite suite needs, in
  `./wp-ms`, mirroring what CI provisions.
- A multisite integration suite (`composer test:multisite`), run in CI as `integration-multisite`.
- A nightly CI run on `main`. CI installs WordPress with `--version=latest`, so a result depends on two
  inputs and only one of them is in git; WordPress 7.1 broke two browser specs and `main` looked green for
  three weeks because nothing re-ran. `main` can now go red without a commit — that is the design
  (DECISIONS #221).

### Fixed

- **Network-activating a CoreX add-on silently disabled it on every site in the network.** `Boot` read
  `active_plugins` and never `active_sitewide_plugins`, so the provider was dropped and the add-on registered
  no bindings, hooks, blocks or REST routes — with no notice, no error, and the Network Plugins screen still
  reporting it active. Every activation call site now goes through `PluginActivationInspector`.
- Site-scoped state leaking across `switch_to_blog()` — asset manifests, branding, the HR notification
  address, queued-job site context, and notification preferences off the main site.
- `docs/en/06-cookbooks/multisite.md` told operators to put a network-wide default in `.env` "and let a site
  override it with its own option". The precedence runs the other way and always did: `.env` sits above every
  option, so a site cannot override it. The page carried `last_verified: null`, which was the only accurate
  thing on it.
- Two browser specs that WordPress 7.1 broke, neither of which was a CoreX regression, and one sign-in race
  that was: `security-access.spec.js` toggles login protection for the whole site while other spec files run
  on other workers, and the shared sign-in helper only looked for the login endpoint once
  (DECISIONS #222).
- Dependency advisories across all three ecosystems — `js-yaml`, `nanoid`, `fast-uri`, `qs` and the
  `express` chain. The `fast-uri` override had been pinned at `^3.1.5`, the vulnerable floor itself.

### Changed

- **`.env` feature flags now resolve through `DotenvSource` rather than `getenv()`.** A flag set in `.env`
  was previously read by a different mechanism than every other setting; it now follows the documented
  precedence chain like everything else.
- **A network-activated add-on now boots.** Stated separately from the fix above because it is a behaviour
  change for any install that had network-activated an add-on and worked around it being inert.
- **Schema is no longer installed on every boot.** It used to be created unconditionally as corex-config
  booted. It is now registered with `SchemaRegistry` and applied by `SchemaSelfHeal` from **admin or cron
  only** — a `wp plugin list` must not write tables (FR-035) — by `wp_initialize_site` for a new site on a
  network, or explicitly by `wp corex migrate`.

  For a site activated through wp-admin nothing changes. **For a site activated entirely through WP-CLI the
  tables do not exist until the first admin request, a cron run, or `wp corex migrate`.** Provisioning that
  never loads wp-admin — CI, containers, scripted deploys — should call `wp corex migrate` after activating,
  which is what `.github/actions/provision-wordpress` and `scripts/setup-wordpress.ps1` now do.

## [0.41.0] — 2026-08-05

Eight specs, opened by three defect reports and one look at what the repository was claiming about
itself. The thread through them: **a claim nobody checks stops being true, and the checking is the
deliverable.**

### Removed

- **The WordPress contextual Help tab, from every CoreX admin screen.** Spec 084 had filled it with
  guides, reasoning that a panel on every admin screen was a surface standing empty. Fair reading,
  wrong surface: the panel belongs to wp-admin, and a CoreX screen is a full-bleed product built to
  hide wp-admin — so it opened *above* the shell and pushed the whole product down the page.
  Unregistered rather than hidden with CSS, on `admin_head` at `PHP_INT_MAX`, which is the last point
  that beats the render and the first that is later than every point at which help can be
  registered — including by core or by a plugin CoreX has never heard of. It lives in `corex-config`,
  so deactivating the optional Guides add-on cannot hand the tab back. (Spec 097, DECISIONS #216)
- **`.github/workflows/e2e.yml`**, which had failed every night for at least a week and could never
  have passed: no `COREX_BASE_URL`, no admin credentials, no seeded fixtures. `ci.yml`'s browser job
  supersedes it in every dimension and is required on `main`. A red that is always red carries no
  information. (Spec 099, DECISIONS #219)

### Fixed

- **Three CoreX admin surfaces overran their own shell, and `overflow: clip` hid it.** The two
  browser failures blocking this release read as unrelated — a click that "intercepts pointer events"
  for sixty seconds, and a boolean overflow assertion at one width. They were one mistake in three
  places: a CSS length written as a preference and read by the engine as a floor. The Forms catalog
  row carried 37rem of track minimums, so it was clipped out of existence and
  `document.elementFromPoint()` at the button's own centre returned the wrapper — **the control was
  not there**. Blog Pro's `auto-fit` grid could not drop to one column, and `.corex-select` could not
  fit a toolbar narrower than its own minimum. Fixed with `minmax(0, …)` and `min(Xrem, 100%)`;
  neither assertion was changed. (Spec 097, DECISIONS #217)
- **The Guides screen introduced itself as "Corex / Framework".** The breadcrumb map never learned the
  `guides` section, so the one screen somebody opens *because they are lost* had the wrong name on it.
  Found by widening the browser route matrix from twelve routes to all fourteen. (Spec 097)
- **Two high advisories**, both transitive, both closed by an override rather than an exception:
  `brace-expansion` below 5.0.9 (DoS bypassing the CVE-2026-14257 mitigation) and `fast-uri` below
  3.1.5 (host confusion via a backslash authority introducer).
- **A fixture the repository silently refused to track.** `.gitignore` carried `tests/e2e/fix*/` for
  spec 060's throwaway render output, and that glob swallowed `tests/e2e/fixtures/`. `git add` said
  nothing and the commit looked complete; CI found it.

### Added

- **`tests/repo-hygiene.test.js`** — nine checks, asserted against what git actually *tracks* rather
  than against the working tree. It fails on a tracked generated directory, archive, raw design
  export, editor artifact or key; on root Markdown outside the canonical set; on a prose version
  statement disagreeing with `package.json`; on a reworded sentence the release stamper anchors to;
  and on **any document announcing a release for which no tag exists**. That last one was not
  hypothetical. (Spec 098, DECISIONS #218)
- **`tests/e2e/admin-help-tab.spec.js`** — twelve browser tests asserting absence across all fourteen
  CoreX routes, in light and dark, LTR and RTL, at four widths and at 200% zoom, including that
  forcing core's own wrapper visible by script still reveals no panel, that native WordPress screens
  keep their Help tab, and that a **client-registered** guide still appears. Deliberately not skipped
  when its fixture is missing: a browser check that opts out when its fixture is absent reports green
  for the one condition it exists to catch.
- **`scripts/sync-project-status.mjs`** — the docs-site status page is now generated from
  `PROJECT-STATUS.md` and held to it by a test, instead of being a hand-written second copy that was
  62 lines against the source's 123.
- **`screenshot: 'only-on-failure'`** in the Playwright config. It costs nothing on a passing run, and
  its absence is why this release's two layout failures arrived as a boolean and a timeout with no
  picture of the screen.

### Changed

- **`PROGRESS.md`: 4,589 lines → 68.** Forty stacked `RESUME HERE` blocks, append-only, of which only
  the top was ever read. Each root document now answers exactly one question and none answers
  another's; `README.md` carries the table. `ROADMAP.md` gave up a foundation table three releases
  stale and ~190 lines narrating merged specs. `DECISIONS.md` was deliberately **not** trimmed — it is
  the one file whose value is cumulative. (Spec 098, DECISIONS #218)
- **The four `COREX-*.md` working documents moved to `docs/internal/`**, leaving the root to the
  canonical set. This required a PATCH amendment to the constitution (1.2.1 → 1.2.2), whose
  source-of-truth hierarchy named `COREX-FRAMEWORK.md` by its old path, and 29 live files repointed.
  `specs/`, `CHANGELOG.md` and `DECISIONS.md` were not rewritten: what they say was true when written.
- **`@wordpress/components` 37 → 38 and `@wordpress/scripts` 33 → 34**, plus `@wordpress/i18n`,
  `@wordpress/env`, `@playwright/test` and two GitHub Actions. Seven of eight open Dependabot pull
  requests consolidated into one. Both majors were tested against the build, Jest, both linters and
  the full Playwright suite in a real browser, because **a green advisory check proves an advisory is
  closed, not that the software still works**. (Spec 099, DECISIONS #220)
- **The precedence between the four instruction files** is stated once, in `AGENTS.md`, and referenced
  rather than restated by the others.

### Earlier in this release

Specs 092–096 merged before the work above and are part of v0.41.0:

- **The published docs site had 85 broken links, not the seven reported.** v0.40.0 gave `docs-app` a
  `base`; Astro rewrote what it owns and left every hand-written markdown link alone. Applied at build
  time rather than typed into 84 links, with a test asserting the **built** output. (Spec 092)
- **The support email was broken before it was unstyled** — a newline-joined plain-text body stamped
  `Content-Type: text/html` by Corex Mail's driver, arriving as one run-on paragraph. The rendering
  now follows the transport. (Spec 093)
- **The in-admin guide went from 4 guides to 16**, 40 topics and 14 screenshots — every CoreX admin
  screen, all 42 settings fields, and an orientation guide gated on `read` because a contributor with
  two capabilities is *more* lost than an administrator. (Specs 094, 096)
- **One fixture user per browser spec that signs in.** Two spec files sharing one editor tripped
  CoreX's own login lockout from the CI runner's single address, and the failure landed in whichever
  file ran second as "could not sign in", nowhere near the cause. The lockout policy is untouched:
  it is the product working. (Spec 095)

### Verification

Pest unit **1727** · integration **356** · Jest **442** across 54 suites · Playwright **144** locally,
**141** on a fresh install · docs site **922 pages** (54 authored + 868 generated class reference)
with links checked against the built output ·
dependency gate **PASS**, 0 findings and 0 exceptions across Composer, npm-root and npm-docs ·
`wp corex readiness 0.41.0` PASS · dist builds and verifies · `composer validate --strict`, both
linters and `git diff --check` clean.


## [0.40.0] — 2026-07-29

Every dependency advisory closed. The policy file that held **24 bounded exceptions** now holds none,
and `npm run verify:dependencies` passes across Composer, the root npm workspace and the docs site.

### Security

- **Root npm workspace: 64 advisories → 0.** Every vulnerable package was a *transitive* dependency
  whose parent pinned it below the patched version, which is why `npm audit fix` moved none of them.
  What npm proposed instead was a **downgrade** — `@wordpress/scripts@19.2.4` against an installed
  `^33.0.0`, and `@wordpress/env@11.8.0` against `^11.11.0` — and `CONTRIBUTING.md` forbids applying a
  suggested downgrade. The fix is npm `overrides`, which raises a transitive dependency without
  touching its parent: `brace-expansion`, `serialize-javascript`, `uuid`, `webpack-dev-server`,
  `@opentelemetry/core`, `markdown-it`, `linkify-it`, `adm-zip`, and a scoped
  `markdownlint-cli → minimatch` for one nested copy on an old v3 line. (DECISIONS #206)
- **Docs site npm workspace: 7 advisories → 0**, via the Astro 7 migration below.

### Changed

- **`docs-app` runs on `astro@7.1.5` and `@astrojs/starlight@0.41.5`**, building the same 286 pages
  with no configuration change. This had been recorded as blocked by a packaging question —
  regenerating `docs-app/package-lock.json` expands the `corex-framework "file:.."` workspace root
  into the docs tree, which was measured at taking npm-docs from 5 findings to 17. That was only ever
  true while the *root* tooling was dirty: with the root at zero there is nothing for the expansion to
  drag in. The two exception groups had been recorded as independent and were not.

### Fixed

- One override was **backed out**: raising `minimatch` to `^10.2.6` removes its CommonJS default
  export, which `eslint-plugin-jsx-a11y` calls — `lint:js` died with
  `TypeError: (0, _minimatch.default) is not a function`. The block build and the whole Jest suite
  passed with it in place; only the linter caught it. `minimatch` is instead raised only inside
  `markdownlint-cli`, where the vulnerable copy actually was, and stays on the v3 line its parent
  expects.

### Verification

Pest unit **1711** · integration **356** · Jest **431** · Playwright **120** · `verify:dependencies`
PASS with 0 findings and 0 exceptions · docs site 286 pages on Astro 7 · dist builds and verifies ·
all lints clean.


## [0.39.0] — 2026-07-29

Two specs. The first fixed five things an owner reported after using the admin; the second made the
repository describe itself accurately enough to be handed to somebody who has never seen it.

The thread through both: **four of the five reported defects sat behind code that reads correctly**,
and the documentation pass then found three false numbers in the very files written to argue that
this project's claims are checkable.

### Added

- **Contact support from the Guides screen.** A reader who did not find their answer can send a
  category, a message and their email to the site's support address. The address ships in
  `addons/corex-guides/config/guides.php` — one line — and is editable at *CoreX Settings → Guides*,
  which layers over the file. Delivery goes through Corex Mail when it is active and `wp_mail()` when
  it is not: a help form must not stop working because a site does not use the mail add-on.
  (DECISIONS #200)
- **`PROJECT-STATUS.md`** — every module as stable, partial or planned, and every known gap citing the
  file that records it: the 24 bounded dependency exceptions, the three excluded browser specs with
  their ruled-out causes, the 1px RTL overflow, Arabic typography proved for layout but not for type,
  GitHub Pages not enabled, and five of six CI checks not required in branch protection. Mirrored into
  the docs site **above** Getting Started, because somebody deciding whether to adopt a framework
  should meet its limits before its tutorial. (DECISIONS #203)
- **A `corex_submission` deep link** for the Submissions inbox, so an assignment notification opens
  the row it is about rather than an unfiltered list.

### Fixed

- **Notification call-to-actions never worked, in three independent ways at once.** The server
  serialized `label_key` while the card read `label`, so every authored label fell through to a
  hardcoded "Open" — and the JavaScript test covering it fed a payload shape the server has never
  sent. The `ability` gate documented since spec 072 was never enforced, so a viewer could be handed a
  link to a screen that would refuse them on arrival. And **seven of eight producers set no action at
  all**, writing the destination into their body text as prose. All eight now carry a real link, the
  title is a second route to it, and the server withholds an action the viewer may not use rather
  than trusting the client to hide it. (DECISIONS #197, #198)
- **Every snooze click answered HTTP 422.** The client posted `snoozed_until` — the name of the
  database column — while the route reads `until`, so `futureDate('')` returned null every time. A
  dead control that looked alive, on a route with no test.
- **Icon and pager buttons were invisible on the dark admin surface.** Only the `.components-button`
  variants were styled, so a Gutenberg `<Button>` with no variant kept its own `#1e1e1e` ink — the
  submissions detail close, its two Close buttons, and the inbox pager.
- **A blue focus ring appeared after every mouse click.** `.wp-core-ui .button:focus` is specificity
  (0,3,0) and fires on a mouse click; the CoreX rule meant to answer it sat inside `:where()` at
  (0,2,0) and never could. Answered explicitly per family, with the keyboard focus ring preserved —
  removing one without the other would trade a cosmetic complaint for a WCAG 2.4.7 failure.
  (DECISIONS #199)
- **The submission retention panel's eyebrow and title collided.** The markup emitted a bare `<div>`
  where the inbox header emits `<div class="corex-inbox__heading">`; the grid that fixes it already
  existed and simply never applied.
- **Plugin `Update URI` headers pointed at a repository that does not publish releases.** Four plugin
  headers, `composer.json` and `theme/style.css` named an organisation the release pipeline does not
  use. `Update URI` is how WordPress decides where an update comes from, so this was a functional
  defect shipping in every installed copy, not a documentation typo. (DECISIONS #202)
- **`wp corex version` did not stamp everything it promised to.** Its own docblock said the
  version-bearing files are stamped together "so none of them drifts from the release tag", while
  `package.json`, `README.md`, `ROADMAP.md` and both status pages were bumped by hand — which is how
  `ROADMAP.md` came to sit three releases behind a correct `README.md`. All five are stamped now, by
  patterns anchored to the sentence that declares the *current* version, so historical references
  ("released as v0.38.1") are left intact.

### Changed

- **`ROADMAP.md` describes the released version again**, with the real verification counts, specs
  086–088 recorded, and a stated rule for which file wins when it and `PROJECT-STATUS.md` disagree.
- **`README.md`** leads with current status and a link to `PROJECT-STATUS.md`, and explains what
  `specs/`, `DECISIONS.md` and `PROGRESS.md` are — so the working record reads as a method rather
  than as clutter.
- **`CONTRIBUTING.md`** documents the branch model and CI that actually exist. It had described a
  `develop` integration branch that does not exist, and a CI running one suite when it runs five.
- The notification drawer's close control meets the WCAG 2.2 AA target size and carries the body ink
  rather than a muted one, via a new `--corex-admin-touch-target` token.

### Known open

Listed rather than resolved, with sources, in `PROJECT-STATUS.md`: 24 bounded dependency exceptions
(6 high severity), three browser specs excluded from a fresh-install run, a one-pixel RTL overflow on
the access screen, and Arabic typography with layout proof but not type proof. Enabling GitHub Pages
and marking the remaining CI checks required in branch protection are repository settings, not code.

### Verification

Pest unit **1711** · integration **356** · Jest **431** · Playwright **120** · CodeQL and the
dependency-advisory gate green · docs site builds 286 pages.


## [0.38.1] — 2026-07-28

A patch release for one defect that is worse than the rest put together, plus three found alongside
it. All four were found by standing up a plugin that followed this project's own published
documentation, against the real site that reported the issues v0.38.0 closed.

**None of them was visible from the code.** Every one had passing tests around it.

### Fixed

- **A site plugin following the guides documentation could take the whole site down.** `Boot::app()`
  **throws** when Corex has not booted, and Corex boots on `plugins_loaded` at priority 10 — the same
  hook and priority as the site starter this framework generates. Which one WordPress runs first
  depends on the plugin's *directory name*, and the loser got a `RuntimeException` on every request.
  It could not be guarded against either: `app()` throws rather than returning null, so
  `Boot::app() === null` — the check a developer naturally writes — *is* the crash.
  `Boot::booted()`, a `corex_booted` action and `Corex::onReady()` remove the race rather than
  documenting it. (DECISIONS #195)
- **A required file field could never be submitted.** The runtime skipped file inputs when collecting
  values, so `required` saw nothing: the file was attached, the browser said it was missing, and no
  request ever left. Both halves had passing unit tests; only an end-to-end upload found it.
- **The `accept` attribute on a file field never applied.** It matched `mime:` against the declared
  rule *string*, and the schema resolver parses rules into structures long before the renderer sees
  them. Silent, because a file picker with no filter still works.
- **The Data list rendered a stored file as a bare integer** while the detail modal for the same
  column on the same table rendered it as a link. The paged-list path carried its own copy of the
  row-shaping loop and missed the attachment hydration.
- **Following a link to a stored file while signed out** reached `admin-post.php`'s generic
  invalid-action path — HTTP 400 and "Something went wrong" — instead of being told to sign in. The
  delivery route had no logged-out arm.

### Changed

- **Spec 079 is closed.** Its last two tasks shipped: the Data explorer, Submissions inbox and Access
  requests panel render failures through `CorexErrorState`, and the denied surface has a real
  acceptance matrix — 16 cells across 375px/1280px, LTR/RTL, light/dark and 100%/200% zoom, which
  **measures** horizontal overflow rather than photographing it. None overflows. (DECISIONS #196)


## [0.38.0] — 2026-07-28

Four specs, and the thread running through them is that a framework can describe a capability it
does not have. Spec 083 completed an error experience whose unifying half was never built. Spec 084
turned a planned documentation page into an add-on a client site extends. Spec 085 closed three
production reports — and found that two of the eleven items no longer needed work. Spec 081 built
file uploads, which the framework had documented and could not do.

**Verification changed the work in every one of them.** #150's correction to an earlier issue was
stale; #149's second defect had already been fixed; `Table::managed()` did not exist and the
integration suite refused to boot rather than accepting it. The recurring lesson is now recorded
three times: a reported defect is a hypothesis about a tree that has since moved.

### Added

- **Files, end to end.** A CoreX form can ask for a file, store it, show it and send it. Uploads land
  in a protected directory as private attachments and are readable only through a capability-checked
  route — the deny rules are defence in depth, not the guarantee, because `.htaccess` is a promise
  about server configuration the framework cannot verify. A `file` field type, `mime:` and
  `max_size:` rules that read the file rather than the browser's description of it, an attachment
  `DataField` that renders as an openable link, and attachments through to `wp_mail()`'s fifth
  argument, surviving the queue. (Spec 081, issue #138, DECISIONS #192–#194)
- **Corex Guides** — an add-on that ships CoreX's own in-admin user guides *and* the registry any
  site built on CoreX extends with guides for its own content types and flows. Registration is
  deferred to first read, because CoreX and a site plugin both boot on `plugins_loaded` at priority
  10 and the winner otherwise depends on the plugin's directory name. Guides gate on capability, and
  an inactive add-on contributes nothing by construction. Includes contextual Help tabs — a
  WordPress surface this repository had never used — and `wp corex make:guide`. (Spec 084,
  DECISIONS #189; supersedes spec 082)
- **A per-message sender.** `?string $from` threaded end to end, so a site with `info@`, `noreply@`
  and `contact@` properly configured can actually send from all three: SMTP relays route on the From
  address. Survives the queue, so an immediate and a queued message leave from the same mailbox.
  (Spec 085, issue #150)
- **A `phone` validation rule**, with a client mirror that matches the server exactly, plus the
  missing `url` client mirror. Formatting characters are stripped before the pattern runs, so
  `+20 101 699 9700` is not rejected for its spaces.

### Fixed

- **Every human-facing admin refusal is now a CoreX page.** Measured before the fix: nine of eleven
  admin addresses rendered WordPress's white box to a real subscriber, including CoreX's own Careers
  screen. Spec 079 shipped titled "Unified Admin Error and Access Request Experience" with the
  unifying half unbuilt, and nothing caught it because the only browser test touching a refusal
  visited the one URL that could not fail. (Spec 083, DECISIONS #187)
- **The Data record detail modal, which had never displayed a value for any source.**
  `useDataExplorer.detail()` unwrapped a `record` key the endpoint does not send. Spec 080 made it
  *harder* to see: the modal went from rendering em dashes, which reads as broken, to rendering
  "This record has no readable fields" — a sentence that reads as a true statement about the record.
  (Spec 085, issue #149, DECISIONS #190)
- **Silent data loss on every multi-value field.** A `<select multiple>` stored only its first
  selected value. Both halves of the fix ship together, because sending the real list alone blanks
  the field entirely — `sanitize_text_field()` returns `''` for an array. (Spec 085, issue #148,
  DECISIONS #191)
- **A validated CV that was thrown away.** `ApplicationService::apply()` took a fourth
  `int $cvAttachmentId = 0` parameter no caller supplied, so `cv_attachment` was `0` on every
  application ever submitted. The applications table was also created, migrated and never registered
  as managed, so the rows went somewhere no admin surface reads. (Spec 081, issue #138 item 8)
- **Client-side form validation was shadowed by the browser.** Rendered forms had no `novalidate`,
  so a `required` field produced the native bubble and never the runtime's schema-mirrored
  validation, its error markup or its `aria-invalid` handling. (Spec 085, issue #148)
- **Validation messages could not be translated.** They resolved through `wp.i18n`, which needs a
  built JS catalogue that nothing in this repository generates — so every message stayed English on
  a translated site and nothing reported why. They now render into the form and go through the
  site's existing `.mo`. (Spec 085, issue #148)
- **A stored URL an operator could see and not open**, in the Data detail and the Submissions
  drawer. Only absolute `http(s)` becomes a link; `javascript:` and `data:` stay inert text.
  (Spec 085, issue #149)
- **A denial that named the wrong capability.** The denied surface claimed `manage_options` on every
  screen, which is false on Notifications, Submissions, Data Models and every option page — and a
  unit test asserted the string was present, holding the falsehood in place. (Spec 083,
  DECISIONS #188)
- **A loading spinner that did not spin** on any theme not defining two non-standard custom
  properties: an unresolved `var()` inside a shorthand makes CSS discard the whole declaration.
  (Spec 085, issue #148)
- **Errors that stayed on screen while being corrected**, and `corex:form:error` firing on the
  server failure path but not the client one. (Spec 085, issue #148)

### Changed

- **`COREX-EMAIL-ADDON.md` describes what exists.** It documented `attach()`, `attachMedia()`,
  `attachGenerated()` and an `AttachmentResolver` while `WpMailDriver` called `wp_mail()` with four
  arguments and could not send a file at all. Two are now built; the other two are recorded as not
  implemented, with the reason, rather than quietly deleted. (Spec 081)
- **Spec 082 is superseded by 084.** A Markdown manual in a docs tree can express CoreX's own guide
  and can never express a client's, which ships with the client's plugin. (DECISIONS #189)


## [0.37.0] — 2026-07-28

Four specs about the same thing: telling the truth on screen. Spec 076 gave the admin one date and
time contract, 077 made the Operations & Security screen say what it will actually do before it does
it, 078 replaced a four-line cache command with a classified inventory that cannot delete a security
control, and 079 fixed an access request that succeeded without anyone being able to tell.

Each spec began by reproducing the defect on a running install. Three times that changed the work:
what looked like a bad error page in 079 was a *successful* request rendered as an operation
envelope; the "obvious" cache sweep in 078 would have reset brute-force protection; and a CoreX
address that did not exist was telling administrators they lacked access.

### Added

- **Access requests reach the administrators who decide them.** Pending requests are listed for real,
  naming who asked, for what, when and why, with working Approve and Deny. Previously
  `AccessRequestStore::pending()` had no production caller: the REST route and the screen both
  returned a hardcoded empty array, so a request was created, audited and notified — and no surface
  ever read the table, while the denied screen promised a review. (Spec 079, DECISIONS #177)
- **Cache & Performance**, reporting seven layers from real checks, with `wp corex cache:status`,
  `cache:doctor` and scoped `cache:clear`. Every entry is classified, and clearing walks declarations
  rather than matching patterns — a `DELETE … LIKE 'corex_%'` is not refactorable into the design.
  (Spec 078, DECISIONS #171–#173)
- **One admin date and time contract**, shared by PHP and JavaScript against a common fixture, with
  semantic `<time>` markup, the site timezone as the single source of truth, and relative times whose
  exact value is readable rather than hover-only. (Spec 076)
- **Mode disclosure on Operations & Security**: every operations mode says what changing to it will
  do, and the confirmation it requires, before it is applied. (Spec 077)

### Fixed

- **Requesting access no longer navigates the browser to a JSON document.** The form posted to
  `rest_url('corex/v1/access/requests')`; submitting it rendered `operation_id`, `state`,
  `affected_ids` and `audit_event_id`. The request *succeeded* — the person asking for help simply had
  no way to know. It now posts to an admin endpoint calling the same service, and the confirmation is
  read from stored state, so a refresh creates no second request and nothing can be faked in the URL.
  The REST route is unchanged and still answers JSON. (Spec 079, DECISIONS #174–#175)
- **A CoreX address with no screen behind it answered 403** and told the viewer — administrators
  included — that their role lacked `manage_options`, then offered a form to request access to a
  screen that does not exist. Now 404, with no capability sentence and no form. (Spec 079,
  DECISIONS #176)
- **`wp corex cache:clear` deleted one transient and reported success** for "Corex asset cache",
  under a name that implies all of them. (Spec 078)
- **A no-op operations-mode change reported "Saved".** It now says what happened. (Spec 077)
- **A login slug colliding with an existing page or route was accepted.** (Spec 077)
- **`lint:css` and `lint:js` now gate CI.** Their absence is how 44 stylelint errors entered
  unnoticed; the 38 outstanding ones are cleared and ESLint is scoped so the run terminates.

### Changed

- `wp_cache_flush()` is refused on sites with a persistent object cache, because it would delete the
  rate-limit counters and spent-captcha records that live there as transients. (DECISIONS #172)
- Dates across the admin now read as dates rather than as ISO strings or raw integers.

## [0.36.0] — 2026-07-27

Three specs about the same thing: making the admin do what it looks like it does. Spec 073 was a polish
and correctness pass, Spec 074 closed the gap between what the CoreX admin claimed and what it could
actually do, and Spec 075 turned Blog Pro from a read-only dashboard into a workspace you can act in.

No invented capability anywhere in the three. Several surfaces stop misreporting, three workspaces stop
being dead ends, and where a requirement appeared to need a new service or route, the constraint was
recorded instead — see DECISIONS #155–#162.

### Fixed

- **Blog Pro looked like a workspace and was a poster.** Its services, seven REST routes, and client
  state module were complete and tested; the screen used almost none of them. It rendered five
  read-only cards, called `useReducer` and threw the dispatch away — so the entire client state module
  was unreachable from the running app while its tests passed — and never called a single one of its
  own routes. It also computed analytics, editorial state, comments and sharing for whichever post
  sorted first and named that post nowhere, under a heading that read as a site-wide total. You can now
  choose the post (and link to it), move it through review with a note, and approve, spam, or trash the
  comments waiting on it (DECISIONS #161).
- **Reading a notification was treated as dealing with it.** "Requires attention" filtered on your own
  unread state, so opening a production-readiness blocker took it off the attention list while the
  blocker was still true. Whether something still needs somebody is now derived from the record's status
  and severity on the server, never from whether you have looked at it — and *read* and *resolved* are
  separate things with separate controls (DECISIONS #157).
- **A form registered in code was invisible to the framework.** Discovery read database flows only, so a
  form registered through `Corex\Forms\FormRegistry` reached the submission filters only if the site
  added a `corex_submission_filter_options` hook, and Forms & Flows never listed it at all. v0.35.1 made
  such forms *filterable once injected*; the framework now **finds** them. The filter still applies, after
  the merge, for anything the catalog cannot see.
- **Data → Import and Data → Migrations were permanent dead ends.** Every registered source declared
  `import_dry_run` and `migrations` false, so both tabs could only ever print "No registered model
  provides an import adapter." Managed tables can now declare writable fields, import aliases, validation
  and a migration path; `corex_subscribers` is the first to do so, with a real dry run → mapping →
  rejections → commit → audit path and preview → apply → history → rollback. A tab appears only when the
  actor may open it **and** an eligible source exists.
- **The Submission Inbox heading lines collided.** The eyebrow, title, and count fought each other with
  per-element margins that also collapsed differently once a translation wrapped a line. They are one
  stack with a token grid gap now, which cannot collapse.
- **The Data Models screen lost its icons.** It alone rendered an empty notification bell and dropped its
  brand mark and rail glyphs, because it echoed the shell through `wp_kses_post()`, whose allowed-tags list
  excludes `<svg>`. The CoreX admin chrome is already escaped at the point each dynamic value is interpolated,
  so filtering it again removed correct output rather than adding safety; the screen now echoes it directly,
  as every other CoreX screen does (DECISIONS #155).
- **Operations & Security showed two mode controls and a badge that could lie.** A client-side "mode preview"
  (target-mode selector, a *Type PRODUCTION* box, a maintenance checkbox) sat above the real, nonce- and
  capability-gated server form and applied nothing. The "Production readiness" badge read its blocker count
  from that preview, which reported zero for every mode but Production — so the header could say **Ready**
  while blockers were listed directly beneath it. The inert preview is gone, the server form is the only mode
  control, and the badge reads the readiness snapshot it was always describing (DECISIONS #156).
- **A submission's answers rendered as em dashes in the record detail modal.** The modal read fields off the
  top level of the record, but a submission nests every answer under `fields`, so the submitted content — the
  reason for opening the record — never appeared. The record is now authoritative over its own content
  (declared fields, then the nested pairs, then anything undeclared it still carries), and flat table records
  are unchanged.
- **The notification toolbar entry stated its count twice** ("Notifications, 7 unread 7"). The visible label
  is the plain word now, the count lives in the badge, and the counted phrasing stays on the accessible title.

### Added

- **Blog Pro tells you when it has nothing to tell you.** "No reading data yet" is now a different
  thing from a zero — a post nobody has opened and a post analytics has never seen called for opposite
  reactions and looked identical. Every panel names the post and the period it covers, and the
  editorial and comment states read as words instead of `ready_for_review` and `publish`.
- **"What this site can do" — a capability summary under the Data Models catalog.** Everything CoreX has
  registered and where it came from, what each model supports, which add-ons are running, which
  notification producers are wired, and anything selected but unfinished — a captcha provider with no
  keys, or a missing update endpoint — each linking to the screen that fixes it. Capability used to be
  discoverable only by walking into it. A fact carrying a credential-shaped key is dropped rather than
  redacted, because a redaction still tells a reader where to look (DECISIONS #160).
- **A notification says what it is, and what you can do about it.** The item now carries category,
  severity, source module, environment, when it last happened, how many times, and whether the condition
  is still live — with mark read, mark unread, snooze, dismiss, resolve, and its own primary action. It
  used to show a title, a body, and "Mark read". The header drawer and the screen share one component, so
  they can no longer tell different versions of the same record.
- **A state filter on the Add-ons screen.** Mutually exclusive, exhaustive All / Active / Inactive / Not
  installed buckets keyed on the same status that prints each card's badge, rendered as the shared CoreX tab
  strip with a real count on each tab, a distinct "no add-ons in this view" state, and a fallback to All for an
  unknown filter so a bad query string cannot render an empty grid that reads as "no add-ons".

### Changed

- **Blog Pro's share-click recorder and its unused analytics shaping were removed rather than wired
  up.** Recording a share click claims a *visitor* shared a post, and only the visitor-facing surface
  can honestly claim that; firing it from an admin screen would have written analytics nobody
  generated. The chart and top-posts shaping had no server sending it and never had. Both are gone
  with their tests — code that cannot be reached but whose tests pass reads as working software
  (DECISIONS #162).
- **The Notifications screen offers three views instead of eight.** Action needed · Updates · History,
  plus Preferences. Inbox, Requires attention, Assigned to me, Submissions, Security, and System are gone
  as tabs — category, severity, and assignment are refines that apply within whichever view you are in,
  which is what they always were. Snoozing moves an item to Updates rather than History, and it comes
  back on its own when the snooze elapses (DECISIONS #158).
- **A control you may not use is hidden rather than shown and refused.** "Mark resolved" appears only for
  actors holding the same ability the REST route enforces, so the interface cannot advertise a capability
  and then answer with a permission error (DECISIONS #159).
- **The Settings dropdowns and the Notifications severity filter are the approved CoreX control** rather than
  native `<select>` elements the OS draws its menu for (DECISIONS #141), and the severity filter shows
  translated labels instead of raw English keys.
- **Un-styled admin prose has a consistent baseline rhythm.** Zero-specificity `:where()` rules give
  paragraphs, headings, and lists a tokenized baseline margin that any component rule still overrides, so the
  same element is no longer spaced differently depending on the screen it appears on.

## [0.35.1] — 2026-07-22

A correction release. Three fixes, no new capability: a form filter that could not filter the forms a
developer registers in code, two rough edges on the login screen, and a release command that could not
reach the one file telling the documentation site which version it describes.

### Fixed

- **A form registered in code could be listed but not filtered**
  ([#114](https://github.com/MustafaShaaban/corex/issues/114)). The form filter on the
  Submissions Inbox and the Data explorer was built only from database flows, so a form registered through
  `FormRegistry` never appeared in it — and because the inbox matched `corex_flow_id`, which those
  submissions do not carry, it could not have been filtered even if it had. A site that registers its forms
  in code saw an empty dropdown above a list of submissions it could not narrow. Sites can now append their
  own entries through the `corex_submission_filter_options` filter, where `id => 0` means "this form has no
  flow row, match it by `corex_form_slug`", and both screens accept `slug:<form-slug>` alongside a numeric
  id. Injected entries are re-normalised rather than trusted: an entry with neither an id nor a slug cannot
  be matched by either screen, so it is dropped instead of rendering a row that filters to nothing. A
  filtered export honours a code-form selection too — it previously cast the value to an integer, quietly
  covering every form rather than the one that was asked for.
- **The login screen's remember-me row and language selector.** The checkbox sat flush against its label and
  tight under the password field; it is a spaced, vertically centred row now. Scoped deliberately through
  `#login form`, because WordPress sets `#login form p { margin-bottom: 0 }` — an ID selector that silently
  beat a class-only CoreX rule and dropped the bottom margin while letting the top one through. The language
  dropdown WordPress prints at the foot of the page (the control Polylang populates, when it is installed)
  had no rule at all and kept the browser's default chrome while every control above it followed the theme;
  it now matches the text inputs in height, border, radius and focus ring, and mirrors correctly in RTL. It
  stays a native `<select>` on purpose — a fourth boundary alongside the three in DECISIONS #141, since
  `wp-login.php` loads no admin bundle and `CorexSelect` does not exist there.
- **`wp corex version` now stamps the documentation site.** It covered 16 files and missed
  `docs-app/src/version.ts`, which declares its version in TypeScript rather than a plugin header or a
  `COREX_*_VERSION` constant, so neither existing pattern matched it. The failure was quiet — the release
  completes, every header is correct, and the docs site advertises the previous version with nothing to
  catch it. v0.35.0 shipped that way and was corrected by hand. The command stamps **17** files as of this
  release, and this is the first release stamped entirely by it.

## [0.35.0] — 2026-07-22

Spec 072 — the Notification Center and the Dashboard Command Center, plus the release where continuous
integration started telling the truth. CoreX can now say what needs your attention instead of leaving you to
find out by stumbling onto it. Alongside it, CI went from gating one test suite to four — and doing that
uncovered a set of defects nobody could have hit locally, including a build that could not run on Linux and a
setup script that could not complete on a fresh clone.

### Added

- **A Notification Center: CoreX can now tell you what needs your attention.** The framework already recorded
  what happened — activity, jobs, access grants, email attempts — but nothing said *this needs you*. A failed
  email, a submission assigned to you, a job that died or a readiness blocker left no signal you could act on;
  you found out by stumbling onto it. Notifications are recipient-aware and resolvable, deliberately not a
  second activity log: activity is the durable record of what happened, a notification is a targeted nudge for
  specific people. Eight producers feed it — new and assigned submissions, notification-email failure, Email
  Studio delivery failure, job failure, export ready, access request, login lockout, and readiness blockers —
  each publishing through one service rather than reaching into another module's tables. Repeat occurrences of
  the same condition merge into a single escalating item by dedup key instead of a hundred rows, a resolved
  condition reopens if it recurs, and one user dismissing a shared notification never resolves it for everyone
  else. Every read re-checks a single visibility predicate (`NotificationRecipient::canBeSeenBy`), so losing an
  ability stops you seeing what it granted; recipients are targetable by user, ability, assignment or category
  administrators, never by hard-coded WordPress roles.
- **Where it appears.** A keyboard-operable bell in the CoreX header on every screen, showing your real unread
  count and opening a focus-trapped drawer that returns focus where it came from; a full `CoreX →
  Notifications` screen with saved views (Inbox, Requires attention, Assigned to me, Submissions, Security,
  System, Updates, History) each a bounded server-side filter; an admin-toolbar entry off CoreX screens, which
  never appears at the same time as the header bell; and an *Attention Required* card on Overview beside Recent
  Activity. Access is governed by a new **Manage notifications** ability, which administrators inherit.
- **Per-category preferences, with a floor.** You can mute categories you do not want in-app, but security,
  system and operations are mandatory and cannot be switched off — enforced in the value object rather than by
  whatever happens to be stored, so a hand-edited record cannot silence them either. Preferences live in user
  meta rather than a managed table (DECISIONS #152).
- **The framework's first recurring job.** A daily WP-Cron retention sweep prunes notifications older than 90
  days, and only ones already resolved or expired — an unresolved condition is never pruned out from under you.
  Permanent audit evidence stays in Activity, not in unbounded notification history.
- **A Command Center on the WordPress dashboard.** Site operating state, your attention count and the readiness
  blocker count, each a navigation link into CoreX and never an action. It runs local checks only: rendering it
  makes no outbound HTTP request, which is asserted by a test rather than assumed. Two further widgets —
  *Attention* and a Development-only one — are opt-in under `CoreX → Settings → Dashboard`, are never registered
  for someone with no data to show, and the Development widget never appears outside Development.
- **`GET /corex/v1/notifications` and its two-tier gate.** Reading and acting on your own notifications needs a
  signed-in user and a REST nonce; resolving a shared condition additionally needs Manage notifications. The
  service re-checks visibility on every call, so one user can never touch another's.
- **Continuous integration now gates four suites instead of one.** Only the PHP unit tests ran before. CI now
  also runs the JS suite, the integration suite against a real WordPress it provisions itself (MySQL plus
  WordPress, wired the way `scripts/setup-wordpress.ps1` wires a developer machine), and the Playwright browser
  suite against that site served by nginx. Provisioning lives in one composite action shared by both WordPress
  jobs so the two environments cannot drift apart.

### Changed

- **Every pull request is checked, whatever its base.** The workflows filtered on `branches: [main, develop]`,
  so a stacked PR — one opened against another feature branch — ran no checks at all. GitHub renders "no checks"
  and "all checks passed" almost identically, so that read as green. Two PRs in this release had never been
  tested when they were queued for merge, and between them they carried eight real unit failures that had been
  recorded in the project's own notes as "pre-existing". They were not: `main` had none of them.

### Fixed

- **The admin bundle could not be built on Linux or any case-sensitive filesystem.** `src/admin/index.js`
  imported `../access/` and `../blog/` while the committed directories are `Access` and `Blog`. Windows and
  macOS resolve that; Linux does not. Since the built bundles are deliberately not committed — they are rebuilt
  from source — this meant no contributor on Linux, and no Linux build environment, could produce the admin
  JavaScript at all. It went unnoticed because the build had only ever run on Windows.
- **`scripts/setup-wordpress.ps1` could not complete on a fresh clone**, which is the one situation it exists
  for. It piped a here-string into `wp config create --extra-php`, and PowerShell 5.1 prepends a UTF-8 BOM when
  piping to a native command, so `wp-config.php` received an invisible character before its first `define(` and
  WordPress died on load three steps later, blaming WP-CLI. `wp config create` had exited 0, so the script's own
  guard saw nothing wrong. Existing installs never hit it because the script skips config creation when the file
  is already there. It also activated plugins in one alphabetical call, which fails because `corex-blocks` and
  `corex-config` require `corex-core` and WP-CLI activates in the order it is given, and it never checked an
  exit code — so a broken run and a healthy one looked the same. All three are fixed and verified by running the
  script end to end against an isolated install.
- **The integration suite no longer runs against no WordPress.** Its bootstrap required `./wp/wp-load.php`
  inside an existence check and simply carried on when it was missing — and `wp/` is not in the repository, so
  that is the state of a fresh clone. Tests that touched a core function died with a confusing undefined-function
  error, and any test that did not could still pass, making a green integration run that proved nothing. It now
  exits with a message saying what is missing and what to run instead.
- **Dependency advisories are back inside a bounded policy.** The audit had drifted to 49 findings with 25 of
  them unbounded, which failed the security gate on every pull request that touched a manifest. Compatible
  upgrades cleared 28 of them; the remainder are recorded as explicit, time-limited exceptions with their
  exposure, compensating control and upstream trigger, because the only fixes on offer were a downgrade of
  `@wordpress/scripts` or a major Astro migration that belongs in its own reviewed change.

- **A notification filter that was advertised and never applied.** `GET /notifications?status=read` was accepted
  at the REST boundary, validated against the status vocabulary, documented as a per-user status filter — and
  then ignored by every read, returning everything with a `200` and no indication the filter had done nothing.
  `NotificationStatus` likewise described itself as derived from the record plus the user's state row while
  nothing derived it, leaving each consumer to invent the precedence. There is now one derivation
  (`NotificationStatus::derive`) with the collisions pinned by tests — resolved outranks expired, which outranks
  a dismissal, then an unelapsed snooze, then read — the actor-scoped read applies it before pagination so the
  total and the page agree, and every item carries its derived status so nothing re-implements it. Two surfaces
  had been compensating for the gap: the drawer refetched unfiltered while its own mark-read removed items, so
  anything you read reappeared when you reopened it, and it disagreed with the bell beside it; and the unread
  count excluded only read and dismissed items while the list also excluded snoozed ones, so the badge could
  promise work the screen refused to show. Both now ask for the same derived status. "Mark all as read" was also
  marking snoozed items read, silently cancelling a reminder you had deliberately set.
- **Editing an email template no longer fails with "Something went wrong."** Two defects stacked. WordPress
  resolves a request's JSON body before its URL parameters, and the editor was posting the stored version's own
  `id` alongside the fields it edits — so a save aimed at one template looked up a *version* id as if it were a
  template, found nothing, and answered 404. Only templates that already had a saved revision could hit it,
  which is why it looked intermittent. The message never reached the screen because the client assumed
  `wp.apiFetch` resolves on an error status when core in fact rethrows the response, so every server error was
  replaced with a generic one. Both ends are fixed: route identity is now read from the path where nothing can
  shadow it (`Corex\Http\RouteParam`, applied across the Email Studio, Flows, Submissions and Data
  controllers), and the transport reads error responses instead of discarding them. Per-field validation
  messages the server was already sending now appear too.
- **A hidden `/wp-admin` renders the theme's 404 properly styled.** It was correctly routed but visually
  broken: `wp_common_block_scripts_and_styles()` returns early on `is_admin()`, so the response carried
  `theme.json` tokens and no block CSS at all — no per-block sheets, no `wp-block-library`, and
  `enqueue_block_assets` never fired. On a block theme whose `style.css` is metadata only, that is an unstyled
  page. Spec 069 documented this as unreachable; that is true of a different gate, while this one is hooked to
  `wp_enqueue_scripts` and runs long after the guard does. Measured on a real install: the hidden admin went
  from **46,587 bytes to 79,711**, against a genuine 404's **79,964** — visually identical, with computed
  typography, layout and header geometry matching exactly. It remains ~250 bytes apart rather than
  byte-identical, because `wp_should_load_separate_core_block_assets()` genuinely cannot be reached on an admin
  request, so this response gets the combined stylesheet where a front-end 404 gets separate ones
  (`Corex\Config\Security\LoginProtection\LoginRouteGuard`).
- **The site header no longer stretches edge to edge when its stylesheet loads as a file.** `.corex-header__inner`
  carried a `max-inline-size` rule with the same specificity as WordPress's constrained-layout rule, so which
  one won depended entirely on stylesheet order — inert on an ordinary page view, and wrong wherever the order
  inverts.

## [0.34.0] — 2026-07-20

Spec 069 — Admin correctness and login-hiding parity. A correction release. Login hiding now behaves the way the
reference plugin does instead of announcing itself, the Insights and Overview grids hold one coherent column
rhythm, and every selection control in the admin is the approved accessible component rather than a native
`<select>` whose dropdown the operating system draws and CSS cannot reach.

### Fixed

- **A hidden `/wp-admin` no longer announces itself.** With login hiding enabled, the endpoint returned the theme's
  404 — and printed `Function print_emoji_styles is deprecated since version 6.4.0!` into the body, which tells a
  scanner far more than the 404 conceals. WordPress unhooks that shim through a branch on `is_admin()`, and
  `WP_ADMIN` cannot be unset, so on a hidden admin request core inspected the wrong hook and the deprecated
  function ran. The shim is now moved to the hook core actually inspects, which both silences the notice and lets
  core enqueue the emoji styles a genuine 404 carries. Measured on a real install: a missing page returns
  **79,968 bytes**, the hidden `/wp-login.php` is **byte-identical**, and the hidden `/wp-admin` returns
  **46,587 bytes with no diagnostic**. The remaining difference is WordPress's per-block stylesheets, which no
  plugin can reach — `wp_should_load_separate_core_block_assets()` returns `false` on `is_admin()` before its own
  filter runs. Size comparison can therefore still reveal that the admin address is handled specially, but never
  where the login moved to (`Corex\Config\Security\LoginProtection\LoginRouteGuard`).
- **The dark-mode dropdown highlight, properly this time.** Two previous attempts tried to fix it in CSS. It has no
  CSS fix: the open menu of a native `<select>` is painted by the operating system, so no `option:hover` or
  `option:checked` rule reaches it. Every selection control in the admin is now `CorexSelect`, the in-DOM ARIA
  listbox the component inventory has listed as the approved Select since it was written. Unselected options sit
  in the muted tone and lift to full contrast on hover — the signal the design always carried in the text colour,
  which the previous implementation had moved onto a background barely distinguishable from the menu behind it.
- **Admin stylesheets were being served stale.** Three different cache-busting spellings had grown up across the
  screens, two of which never change when a stylesheet is edited — Insights sat on a hardcoded `1.1.0` through
  every restyle, so returning visitors kept the old sheet and each fix looked like it had not landed. All screen
  assets now version by file modification time (`Corex\Config\AdminUi\ScreenAsset`).
- **The Insights screen presented one grid.** The informational widgets were being placed inside a container that
  was itself a cell of the screen grid, so all five collapsed into a single narrow column beside the run cards.
  Cards and widgets are now siblings in one two-column grid, ordered by what needs attention rather than by the
  order they happen to be built in — an unconfigured integration used to sit above everything that had something
  to report.
- **The Overview held one column rhythm.** The status tiles used an automatic track count that changed with the
  viewport, so the row re-flowed to three or five uneven tiles at ordinary widths and drifted against the cards
  below. Fixed to the four tracks the approved design specifies. Cards in each row now fill their row rather than
  leaving a block of empty canvas beside a shorter neighbour.
- **The front-end form select was themed.** No rule anywhere targeted it, so it kept the browser's default chrome
  while every field beside it followed the theme. It now uses the theme's own colours and spacing, with the
  dropdown following the page's light or dark scheme.
- **Two long-standing test failures** that were time-dependent rather than real regressions: one seeded a page view
  at a fixed date and then asked for "the last 7 days"; the other assumed its fixtures would stay on the first
  page of results regardless of how much real activity the install had accumulated.

### Changed

- **One Data destination.** The standalone Data screen rendered the same explorer as the Data Models Records tab;
  it is retired and its address redirects there, with every tab now deep-linkable by URL.
- **Filter submissions and records by form name.** Both screens asked for an identifier nobody knows — a numeric
  flow ID in one, a typed slug in the other. Both now offer the real form names. Forms remains an optional add-on:
  when it is absent the filter simply does not appear.
- **Data models are an accordion**, so a long model list stays scannable.
- **Selection controls report the same accessibility role as the native control they replace**, so assistive
  technology sees no change. Block-editor controls are deliberately unchanged: they render in the WordPress editor
  sidebar, where the editor's own design language is the correct one.

## [0.33.0] — 2026-07-03

Spec 065 — Admin product completion. The required completion pass after Spec 063 (truthful surfaces) and Spec 064
(partial Overview fidelity): every admin surface now shows real data/state or an honest empty/error/unavailable
state — no safe feature left as a vague "future" placeholder. Company-site recommendations are paused; only
WooCommerce, advanced AAM / full capability-editor, and commercial/Pro/marketplace/licensing remain deferred. The
truthfulness invariant is unchanged — real behaviour or an honest state, never a fabricated one.

### Added

- **Operations Mode** — real, safe operating-mode switching (development / staging / production / maintenance),
  persisted, capability + nonce gated, with confirmation for production and maintenance, an Overview + Operations
  badge, a mode-change audit log, and mode-specific warnings. Maintenance mode shows an accessible 503 to anonymous
  visitors but **never locks out a signed-in administrator** and renames no WordPress core files
  (`Corex\Config\Operations\*`).
- **Submission retention** — a real retention window with a **real dry-run preview** of how many submissions are
  older than it, and a capability + nonce + confirmation-gated prune that moves records to trash (recoverable) —
  never a do-nothing setting, never a deletion without a preview (`Corex\Config\Retention\*`).
- **Data Models — CSV import dry-run + migration overview** — a real CSV import dry-run that validates an uploaded
  file against a model's columns and reports accepted/rejected rows + unknown columns while writing nothing, and a
  truthful migration overview from the real managed-table registry. Committing an import is gated with the exact
  reason (the read-only data sources expose no write adapter) (`Corex\Config\DataModels\DataImportValidator`,
  `DataModelsImportController`).
- **Access & Abilities baseline** — a new read-only screen with a real role × capability matrix (real WordPress
  roles × the capabilities CoreX actually checks), the current user's permissions, and the `manage_options`
  requirement per CoreX area. Advanced AAM / a full capability editor remains deferred (`Corex\Config\Access\*`).
- **Blog** — a designed reading experience across `single`, `archive`, and `index`: category + author/date meta,
  featured image, content, tags, a real `corex/social-share` bar, a `corex/newsletter-signup` CTA, and a "More from
  the blog" grid; the archive/home use a post-card grid with a real no-results empty state and pagination.

### Changed

- The Overview environment badge now reflects the declared operations mode (falling back to the WordPress
  environment type when undeclared).
- Docs corrected: ROADMAP §17 + PROGRESS + DECISIONS #112 reframe the Spec 063/064/065 milestones and remove all
  company-site next-step recommendations. Portfolio's exact next scope is recorded (planned after Blog).

## [0.32.1] — 2026-07-02

Spec 064 — Admin design fidelity. A corrective pass after an owner review of the v0.32.0 admin: the Overview was
visually unfaithful to the approved design, confusing, and full of unintended white space. No new features; the
truthfulness invariant is unchanged (real state or honest empty/gated — no fakes).

### Fixed

- **Overview rebuilt to the approved readiness grid** (`Corex Admin Overview.dc.html`): a single
  `Corex\Config\Overview\OverviewRenderer` + pure `OverviewModel` now render a dense two-column dashboard — stat
  tiles (posts/pages/submissions/add-ons), a Launch-readiness checklist (N of M) from real brand/kit/front-page/
  mail/captcha/hardening signals, an Analytics & Security panel with honest connected/not-connected chips, a real
  Data-sources summary, a Forms summary, and an honest empty Recent-activity state. This replaces the previously
  stacked site-status + control-panel + activity panels, **removes a duplicated submission read-out, and fixes the
  unintended white space** with a dense grid layout. Verified dark + light against a live install.
- **Admin rail navigation:** every registered CoreX screen (including the Spec-063 Forms, Submissions, Email Studio,
  Data Models, and Operations & Security screens) now has a distinct icon and a correct active state — no generic
  option-page fallback and no dead entry point.
- Fixed a double-encoded `&amp;` in two Overview `esc_html__()` strings ("Analytics & security", "Forms & Flows").

### Changed

- Extracted `Corex\Config\Security\HardeningFacts` so the Operations & Security screen and the Overview compute the
  WordPress hardening signal one way (DRY).
- Removed the superseded Overview panel renderers (`SiteStatusCardRenderer`, `SiteStatusCard`, `ControlPanelView`,
  `OnboardingChecklist`, `OnboardingStep`) and the pure `OverviewSummary`, now that the single `OverviewRenderer`
  produces the whole dashboard. The `tests/e2e/render-admin.mjs` harness now covers all six new admin screens.

## [0.32.0] — 2026-07-02

Spec 063 — New Design Gap Implementation. Closes the implementation-ready gaps from the "Corex Final Design
Gap-Closure" design package under one invariant: **every surface communicates its real state — no fabricated data,
integrations, Pro/marketplace/licensing behavior, and no dead entry points.** Where a design feature has no backing
in the framework it is surfaced as an honest, labelled future capability, never a fake.

### Added

- **Truthful CoreX Overview summary:** an "At a glance" strip built only from real signals — environment/mode badge
  (`wp_get_environment_type()`), add-on active/total, form submissions (honest "not available" when the source is
  off, never a fabricated zero), media delivery, a readiness pointer, and a documentation link
  (`Corex\Config\Overview\*`).
- **Forms & Flows admin screen** (`corex-forms`): a read-only inventory of the real code-defined forms
  (`FormRegistry`) and their fields/validation; the visual builder is labelled a future capability
  (`Corex\Config\Forms\*`).
- **Submissions Inbox** (`corex-submissions`): a business-friendly view over the real `corex_submission` records —
  list + a server-rendered detail view (`?submission=ID`) + a capability + nonce-gated CSV export; honest
  empty/not-found/permission states (`Corex\Config\Submissions\*`).
- **Data Models catalog** (`corex-data-models`): a schema catalog over the real `DataRegistry` sources (fields +
  record counts) + per-model CSV export. CSV import (with dry-run) and a pending-migrations view are honestly
  deferred — the data layer has no generic write path or migration-history tracker (`Corex\Config\DataModels\*`).
- **Operations & Security overview** (`corex-operations-security`): the real environment plus real WordPress
  hardening checks (HTTPS, `DISALLOW_FILE_EDIT`, debug-display hidden, no default "admin"). Operations-mode
  switching, login protection, and a capability editor are labelled future — CoreX never renames WordPress core
  files (`Corex\Config\Security\*`).
- **Email Studio** (`corex-email-studio`): a truthful overview of the transactional-email engine — gated on the
  optional CoreX Email add-on, the real registered templates (`TemplateRegistry::names()`, added), and an
  environment-derived delivery advisory (`Corex\Config\Email\*`).
- **`corex/social-share` block:** a privacy-friendly, permalink-aware Blog share bar. Links work without JavaScript;
  copy-link (Clipboard API) and native-share (Web Share API) are progressive enhancement. No share counts, no
  third-party scripts; accessible, RTL, reduced-motion aware.
- **`corex/newsletter-signup` block:** a double opt-in signup form wired to the real
  `corex/v1/newsletter/subscribe` REST route (CoreX Newsletter add-on). Gated on the add-on, required consent + an
  accessible honeypot, and the endpoint's truthful "check your email to confirm" outcome — no fabricated success.
- **Company section patterns:** `corex/section-services-grid`, `corex/section-process-steps`,
  `corex/section-logo-cloud`, and `corex/section-contact-info` — native FSE patterns (core blocks + `theme.json`
  tokens), neutral placeholder content, RTL-correct, auto-registered under the CoreX pattern category.
- **Docs:** a new docs-app page *Design gap surfaces (Spec 063)* documenting every new admin screen, block, and
  pattern; the design intake at `design/handoffs/063-new-design-gap-implementation.md`; and Spec 063 in
  `specs/063-new-design-gap-implementation/`.

### Notes

- All new admin screens are gated by the shared `AdminGuard` (capability + nonce for any write), load assets only on
  their own hook (Principle VI), convey status by text + tone (never colour alone), and support RTL, dark, and light.
- Optional add-ons (Media, Captcha, Email, Newsletter) are detected behind a seam and degrade to an honest
  "unavailable" state when inactive (Principle IX). Secrets remain write-only. WooCommerce stays dual-gated.
- Future-only areas (Blog Pro, Portfolio, WooCommerce, Pro/commercial, Auth, advanced AAM) remain deferred, not
  built.

## [0.31.0] — 2026-06-26

### Added

- **Curated CoreX font collection for the WordPress 7 Font Library (spec 062 Priority 2):**
  `Corex\Assets\FontCollection` registers the framework's self-hosted brand typefaces — Space Grotesk, JetBrains
  Mono, and IBM Plex Sans Arabic (all OFL) — as a **CoreX** collection in Appearance → Fonts, installable in one
  click via `wp_register_font_collection`. Optional editor tooling; the production path for client brand fonts
  stays source-controlled fonts in the client theme's `theme.json`.

### Changed

- **CoreX UI image blocks opt into optimized WebP delivery (spec 062 Priority 2):** the Hero, Gallery, and Team
  block renderers now pass their image through the `corex_media_optimize_image` seam, so when Corex Media is active
  and a *gated* WebP sibling exists they emit a `<picture>` (and the original `<img>` otherwise) — with **no hard
  dependency** on the add-on. `PictureRenderer` preserves the block's `class` + `loading`, and each block's styles
  set `picture { display: contents }` so the optional wrapper never changes layout.

## [0.30.0] — 2026-06-23

### Added

- **Pre-site asset & media hardening (spec 062):** the minimum-safe asset + media foundation for building a real
  company website.
  - **First-class asset helpers** — `Corex\Assets\Style` / `Script` / `Image` / `Picture` (facades over the
    `AssetManager`/`BuildManifest`, with an `AssetRegistry` for named theme/plugin/client bases). They resolve
    URL + cache-busting version (manifest-hashed when present), support deps/in_footer/defer|async/module/version
    and a sibling wp-scripts `*.asset.php`, render source-controlled `<img>`/`<picture>`, and **refuse a `.scss`**
    passed to an enqueue helper (SCSS is source only — the compiled CSS is enqueued).
  - **Generated client SCSS/JS/image pipeline** — `make:site --starter` now scaffolds
    `assets/src/{scss,js,images}/` → `assets/{css,js,images}/` with `styles`/`scripts`/`images`/`build` npm scripts
    (project-local `sass` + wp-scripts) and a `functions.php` that enqueues the compiled output through the CoreX
    asset helpers — never hardcoded paths.
  - **WebP activation gate** — a WebP is no longer served just because it exists: after conversion the derivative
    is measured and served only if it is present + valid, dimensions match, and it is smaller than the original by
    at least a configurable threshold (default 5%). The result is tracked per attachment (`_corex_webp` meta), and
    a WebP that came out larger is generated but quietly not served.
  - **WebP reset/cleanup** — `wp corex media reset-webp [--dry-run] [--all] [--attachment=<id>] [--limit=<n>]`
    deletes only tracked CoreX-generated derivatives (never originals, manually-uploaded WebP, or untracked files),
    clears the meta, and reports counts; deleting an attachment removes only its tracked derivative.
  - **Dist client-asset verification** — `verify:dist` flags a half-built client theme (SCSS/JS source present but
    no compiled `assets/css`/`assets/js`), so a deploy can't package an unbuilt theme.
  - Docs draw the line: `Corex\Assets\*` is for source-controlled theme/plugin/client assets, `Corex\Media\*` is
    for Media Library uploads.

## [0.29.0] — 2026-06-23

### Added

- **Team-safe company-site readiness (spec 061):** CoreX is now safe for a team (and AI agents) to build real
  client sites on.
  - **Role Gate** — every session classifies into one of four modes (CoreX Framework / Client Site / Deployment /
    Docs-Planning) that decide *where* it may edit, documented in root `AGENTS.md` / `CLAUDE.md` /
    `COREX-WORKING-GUIDE.md` §G, the team-workflow docs, copy/paste start prompts, and the generated client stubs.
    Rule hierarchy: Role Gate (where) → Spec Kit (what) → Guard Gate (safe to ship) → UI/UX ProMax (UI good
    enough). A standard SUMMARY/…/NEXT STEP handoff format is required of every response.
  - **Team source layout** — framework source stays in `plugins/`/`addons/`/`packages/`/`theme/`/root `specs/`/
    `docs/`/`docs-app/`; client source lives in `sites/<client>/` (`<client>-site` + `<client>-theme` +
    governance + specs/docs). `wp/wp-content/` and `dist/` are runtime/build output, never edited as source.
  - **Shared-host `dist` builder** — `npm run build:dist [-- --client=acme] [--dry-run]` assembles a flat,
    deployable WordPress tree in `dist/` from repo source (de-symlinked), excluding dev/runtime/secret paths, with
    a `corex-release.json` manifest; `npm run verify:dist` checks it. `dist/` is git-ignored, never committed.
  - **Azure Pipelines** (`azure-pipelines.yml`) — builds `dist/` + publishes the artifact, then an approval-gated,
    parameterised SFTP deploy stage (secrets only, production runtime files protected). GitHub Actions stays the
    PR/quality gate. Deployment docs + checklists under `docs/en/05-deployment/`.
  - **CoreX Media settings + regeneration** — a Media settings panel (enable WebP, quality, JPEG/PNG toggles, a
    live GD/Imagick/WebP/uploads-writable read-out; originals always preserved) with filter seams + sanitization;
    `wp corex media regenerate-webp [--dry-run] [--limit] [--attachment]` backfills WebP siblings (never deletes
    originals); a `corex_media_optimize_image` delivery seam blocks can opt into for `<picture>` output.
  - **`make:site` flat client layout** — generates `<slug>-site/` + `<slug>-theme/` directly under the output dir
    (so `--path=sites/acme` → `sites/acme/acme-site` + `acme-theme`), with header/footer/front-page override
    scaffolding (brand-via-tokens vs structure-in-client-theme) and, in `--starter`, a project-local image
    pipeline (`assets/src/images/` → built `.webp` via `npm run images`). Older nested sites keep working.

## [0.28.0] — 2026-06-22

### Added

- **CoreX admin design implementation landed (spec 060, milestone M6 — merged via PR #59):** the approved CoreX admin
  design is now applied end to end and render-verified (Playwright, dark + light) against the design captures:
  - **Real `wp-login.php`** carries the CoreX login design for logged-out users — branded mark/wordmark, ambient
    grid + glow, a separate SSO slot (truthfully disabled, "SSO is not configured yet.") above the form card with an
    "or" divider, leading user/lock field icons with the password reveal kept on the right, a brass sign-in button,
    and entrance/focus motion that respects `prefers-reduced-motion`. The login is dark-first; the saved CoreX
    appearance (System/Light/Dark) controls it for logged-out users. WordPress still owns all authentication.
  - **Every CoreX admin screen** (Overview, Settings, Add-ons, Data, Insights, Setup Wizard, and declarative option
    pages) uses the shared, full-bleed shell — the dark product surface fills the wp-admin content area with the
    six-item `COREX FRAMEWORK` rail; scoped to CoreX screens only, no global wp-admin restyle.
  - **Data explorer:** the Sources/Models rail drives the active source, a real per-day 14-day records chart (from
    submission timestamps, zero-filled), a derived field schema, search/source-filter/reset/export, row selection
    with a bulk delete (nonce-confirmed), an accessible record drawer (focus trap, Escape, focus return), and a
    designed table. Provider-/value-aware controls use an accessible custom listbox readable in dark mode.
  - **Settings tabs** (Brand → Mail → Forms → Captcha → Insights) with a live admin appearance setting, admin-logo
    preview, footer-text value, and an SSO-slot toggle. Asset CSS/JS is filemtime-versioned so edits bust the cache.
  - **Captcha settings are provider-specific** and reactive to the selected driver — **None** (disabled notice),
    **Honeypot** (no-key spam-trap, no keys shown), **reCAPTCHA** (site/secret keys + v3 score/action + Google
    references), **hCaptcha** (keys + hCaptcha references), and **Cloudflare Turnstile** (keys + Cloudflare
    references); each driver shows only its own fields, descriptions, and official links. Secrets stay write-only.

### Fixed

- **Render-verified CoreX admin visual fidelity (spec 060, milestone M6):** every CoreX admin surface was rendered
  (headless Chrome, authenticated, dark + light) and compared against the approved design captures, exposing defects
  the earlier source-only pass missed. Form inputs no longer render with WordPress's white field background and
  buttons no longer render in WordPress blue — controls (inputs, selects with a single RTL-aware chevron, textareas,
  primary/secondary and Gutenberg buttons) are now styled with specificity that wins over core wp-admin CSS, with a
  brass focus ring and dark input wells. Card and section headings take an explicit CoreX text colour (a contrast/WCAG
  fix on dark surfaces). The `--corex-admin-*` adapter (dark + light) was realigned to the approved tokens, the Data
  table gained monospace uppercase headers and themed pagination, and the login screen gained an ambient grid backdrop
  with a brass checkbox and a muted reveal control. Truthful-state, security, and markup contracts are unchanged.

### Added

- **Company-site readiness & onboarding:** a central docs URL resolver (`Corex\Config\Docs\DocsUrl`) so the
  Add-ons screen's "Documentation" links resolve to an absolute URL — the `docs.base_url` config key (filterable
  via `corex_docs_base_url`), else the framework's canonical GitHub docs source — and never resolve against the
  active client WordPress domain. Add-on **tier badges** (Recommended / Optional / Site kit / Requires
  WooCommerce) plus a "Where to start" note (the always-on foundation: corex-core/blocks/config/forms) make
  add-on choice clear without weakening the truthful state model. New onboarding docs: an end-to-end *Start your
  first company site* guide and a *Using AI agents safely* guide, named-local-site (WAMP) + safe-reset, add-on
  tiers, what-each-layer-owns (CoreX UI vs Company Kit vs parent theme vs generated client theme) + header/footer
  ownership, the WordPress 7 Font Library strategy, a flat-`dist/` deployment warning (never ship the symlinked
  `wp/`), a "Start here" README map, and docs-app-is-optional guidance. Neutral *Acme* placeholders throughout.

- **CoreX Admin Product Experience (spec 060, milestone M6):** the shared CoreX wp-admin now presents a truthful
  add-on/settings state model. `AddonStatus` + `AddonStatusResolver` resolve every add-on to one of seven honest
  states (not installed / inactive / feature off / dependency missing / WooCommerce missing / Pro required / active);
  the Add-ons screen renders each as an accessible labelled badge and offers enable/disable for installed add-ons
  only (no marketplace/install-from-admin). Settings sections reflect the same model — not-installed sections are
  hidden behind a notice, inactive sections are disabled, active-but-unconfigured sections prompt for configuration —
  with reCAPTCHA as the worked example, and **secret fields (captcha secret, API keys) are now write-only** (never
  rendered back; an empty submit preserves the stored secret). The admin styling consumes only the scoped
  `--corex-admin-*` adapter and loads only on CoreX admin screens — no global wp-admin restyle, no public-frontend
  branding. Docs: design-system → Admin experience.

- **Corrective full CoreX admin visual implementation (spec 060, milestone M6):** PR #58 is recorded as the
  truthful-state foundation, not the completed visual rollout. The corrective implementation applies the approved
  design across native WordPress login, Overview, Add-ons, Data, Settings, Setup Wizard, and Readiness/Insights. It
  adds the `COREX FRAMEWORK` grouping, shared page shell/headers, stat and add-on cards, settings sections, data
  tooling/states, readiness cards, setup progress, and visible permission-denied/empty/error/success/warning/
  disabled states. The layer is dark-first with a complete light mapping, responsive, RTL-first, keyboard/focus
  visible, reduced-motion aware, and allow-listed to CoreX admin/login assets only.

- **Company Site Kit v1 page coverage (spec 059, milestone M4):** the `corex-kit-company` `CompanyBlueprint` now
  provides the full v1 content-page set (Home, About, Services, Single Service, Work, Case Study, Industries, FAQ,
  Blog, Team, Testimonials, Locations, Contact, Privacy/Terms/Cookie, Maintenance), composed only from registered
  `corex/*` patterns + the M3 header/footer + core blocks (token-only, RTL, accessible). System surfaces stay on the
  universal templates. Demo content levels (`minimal`/`standard`/`full`) keep the same structure with varying depth;
  each page carries editable, plugin-compatible SEO starter metadata. Applied through the existing preview/apply
  provisioning with safe `reset`/`adopt`/`skip`/`conflict` handling. Section blocks with no dedicated pattern yet
  (services/team/case-study/locations grids) are the recorded M5 batch. Docs: guides → Company Site Kit v1.

- **Header, mobile navigation, mega menu, and footer system (spec 058, milestone M3):** reusable FSE template parts
  and block patterns — six header variants (`corex/header-*`), four mega menus (`corex/megamenu-*`, native
  `<details>` disclosures), and six footer variants (`corex/footer-*`) — built only from WordPress core blocks and
  the M2 brand tokens, registered under a new **CoreX** pattern category. The core navigation block supplies the
  accessible mobile overlay; a small buildless behavior script adds single-open mega menus, Escape/outside-click
  close with focus return, and a transparent→solid sticky-header state. Keyboard/focus/Escape/outside-click,
  WCAG 2.2 AA focus, RTL (logical properties), `prefers-reduced-motion` gating, and a no-JS fallback throughout.
  Assets load only where a CoreX header/footer renders (Principle VI); three layout-only `theme.json` custom tokens
  added, no new brand values. No builder, commerce logic, kit pages, or Pro scope. Docs: design-system → Navigation
  & footer.

- **CoreX brand tokens and logo system (spec 057, milestone M2):** canonical `theme.json` color/typography token
  vocabulary with accessible dark/editorial style variations and RTL/mixed-script typography; a four-file self-hosted
  font package (Space Grotesk, JetBrains Mono, IBM Plex Sans Arabic) with provenance, `font-display: swap`, and no
  unmeasured preload; the approved Core X logo package (five SVG variants + provenance manifest); a `brand.json`
  brand-override validator that enforces complete wholesale list replacement with one-release compatibility aliases;
  a scoped `--corex-admin-*` admin token adapter loaded only on CoreX admin screens; and updated design-system and
  branding documentation. Client brandability is preserved — CoreX product identity does not become a hardcoded
  client-site identity. Merged via PR #54.

## [0.27.0] — 2026-06-19

### Added

- **Exposure-aware dependency security (spec 056):** `npm run verify:dependencies` audits Composer, root npm, and
  docs-app npm together, validates exact expiring development-tool exceptions, fails closed on unavailable audit
  evidence, and is enforced by a weekly/on-demand/dependency-change GitHub Actions workflow. High or critical
  shipped-runtime/CI findings cannot be excepted; forced audit downgrades remain prohibited.
- **Stable client readiness (spec 055):** `wp corex readiness` now reports add-on runtime gating, release metadata,
  CI/security repo-file controls and environment-gated GitHub settings, `make:site` validation, deployment profiles,
  native-first component coverage, Free/Core vs Pro boundaries, and multi-agent workflow readiness with exact
  evidence and next actions.
- **Runtime add-on gating:** optional first-party providers are resolved before boot from shared provider metadata,
  activation state, dependency state, installed-file checks, feature flags, and external gates. Disabled or missing
  optional add-ons are excluded before they can register unsafe behavior; Woo remains gated by both Corex state and
  WooCommerce availability.
- **Client-site readiness checks:** generated minimal and starter `make:site` scaffolds are validated for isolated
  client plugin/theme folders, namespace and prefix separation, governance files, specs/docs placeholders, token
  strategy, and starter example files.
- **Deployment and component matrices:** deployment profiles distinguish local passable checks from environment-gated
  shared-host, Azure/container, Docker, and wp-env checks; company-site UI needs are classified by native Corex or
  WordPress mechanisms without starting the final Corex visual redesign.
- **Product boundary matrix:** adoption and trust basics stay Free/Core, while advanced newsletter, bookings,
  careers/ATS, Woo, email/media/data automation, white-label, starter-kit, Azure/DevOps, governance dashboard,
  multi-company identity, and client portal scope are Pro candidates.
- **Repo-owned security controls:** CODEOWNERS, Dependabot, and CodeQL workflow files are present. GitHub branch
  protection, the required CI context, Dependabot security updates, and secret scanning were verified before this
  release.

### Notes

- Release verification passed Composer validation, PHP lint across 392 files, 620 Pest tests with 2239 assertions,
  88 Jest tests across 16 suites, all workspace builds, the 39-page docs build, dependency-policy verification, and
  local WordPress readiness against the v0.26.1 baseline.
- Docker/wp-env, browser automation, and external deployment evidence remain explicitly environment-gated. They are
  not represented as passing release checks.

## [0.26.1] — 2026-06-15

### Fixed

- **Junctioned add-on block assets 403 in the editor (spec 040 gap):** add-ons loaded via Corex's Boot provider list
  rather than WordPress's `active_plugins` (e.g. `corex-careers`, `corex-kit-portfolio`) emitted malformed block
  asset URLs (`…/wp-content/plugins/C:/…/addons/…/style-index.css`) on a symlinked/junctioned dev or CI layout,
  because WordPress only learns a symlinked plugin's real location for plugins it activates itself. A new
  `Corex\Blocks\PluginRealpathRegistrar` replays `wp_register_plugin_realpath()` for every junctioned mount at boot,
  so `plugins_url()` resolves correctly for every add-on. Caught by the spec-052 console-error sweep on its first
  live run; the env-gated Playwright suite was also hardened (WP 7.0 inserter selector, native-validation-aware
  contact-form assertions, `storageState` auth, deterministic editor-ready waits). DECISIONS #90.

## [0.26.0] — 2026-06-14

Closeout + design language — reconciling the platform claims with the code (spec 053) and turning the thin DLS
catalog into a full, native-first Design Language System (spec 054).

### Added

- **make:site `--starter` slice (053):** `wp corex make:site --starter` scaffolds a runnable example slice
  (model → repository → service → controller-on-envelope → block → option → test + `REMOVE-EXAMPLE.md`) plus a
  starter block theme (`@wordpress/scripts` build, `Assets` helper); `--minimal` and the default omit it.
- **Data admin UI (053):** the `corex-config` Data screen now ships search, source/form filter, sortable headers,
  pagination, a CSV-export button, a detail drawer, and loading/error/empty states over the existing query/detail
  routes (built on pure `dataClient.js` helpers).
- **Captcha Test button (053):** `corex-captcha` ships `captcha-admin.js` wiring the Test button to
  `POST /captcha/test` with a classified, secret-safe result message; Insights "Run check" surfaces failures.
- **Foundations tokens (054):** `theme.json` gains the genuinely-missing `custom.motion` (duration + easing),
  `custom.focus` (width/color/offset), and `custom.z` (z-index scale) groups as runtime CSS custom properties.
- **`corex/modal` block (054):** the one justified new block — a native `<dialog>` with `aria-labelledby`,
  focus-trap, ESC/backdrop close and focus return; degrades without JS; token-only (consumes the focus + z tokens).
- **DLS block styles + skeleton (054):** `register_block_style` entries for card / section / striped-table /
  button-secondary / button-ghost / empty-state, plus a token-only `.corex-skeleton` loading utility.
- **Patterns + page templates (054):** section-header, content-split, stats, FAQ, and latest-news patterns
  (composing only real blocks, drift-tested) + `page-landing` / `page-contact` / `page-form` FSE templates.
- **Design-system documentation (054):** the `DesignSystemCatalog` expanded to the full six-category taxonomy with
  a `mechanism` field (drift-checked both directions), a published gap analysis, and a docs-app design-system
  section (foundations + a page per component with when-to-use / when-not-to-use + patterns + templates).

### Changed

- **Honest README + reconciled status (053):** the README was rewritten as a truthful entry point and stale
  PROGRESS / 045 / 049 completion checkboxes were corrected; a documentation-in-every-PR rule (§D.5) was added.

### Notes

- 563 Pest + 55 Jest green; docs build 268 pages. Guard Gate clean across both specs. DECISIONS #87–#88. The
  native-first finding (most candidate "components" are WordPress core blocks or Corex block styles, not new
  blocks) is the deliberate scope outcome. The modal's visual a11y sweep runs in the spec-052 E2E workflow.

## [0.25.0] — 2026-06-14

The "platform" release — the leap from a framework to a platform you build client sites on with a team + AI agents
(roadmap specs 043–052, all merged via PR/CI).

### Added

- **Response contract + frontend runtime (043):** `Corex\Http\ResponseEnvelope` + `EnvelopeResponder` and a
  buildless `window.Corex` runtime (api/forms/loading/notices); forms + Insights + Data migrated onto it.
- **Admin control panel (044):** per-domain status cards + an onboarding checklist; captcha config + a Test
  verification action; specific PageSpeed diagnostics (local-URL detection); rich add-on manifests; authorship.
- **Data management pro (045):** search / filter / sort / paginate, CSV export, a readable detail view, and a
  `SubmissionStore` storage seam.
- **REST resources & headless (046):** `wp corex make:api-resource`, `routes:list`, `api:docs` (OpenAPI), headless
  docs (nonce / application-password auth).
- **Asset manager & environments (047):** `AssetManager` url/path/version helpers with per-environment cache-busting
  (filemtime / manifest hash / version) + `assets:doctor` / `cache:clear`.
- **Media optimization (048):** an optional `corex-media` add-on — WebP on upload (original preserved) + an
  optimized `<picture>` helper (lazy / async / LCP / srcset) + an advisory image-support probe.
- **make:site client-site platform (049):** `wp corex make:site` scaffolds a correctly-namespaced client plugin +
  theme + governance (AGENTS/CLAUDE, the client-only edit boundary, one-feature-one-PR, AI/cache `.gitignore`).
- **Team ops & distribution (050):** `compliance:check` (enforces the client/framework boundary), `package:update`
  (the spec-034 release manifest), `docs:sync` / `docs:serve`, and Azure DevOps deployment docs.
- **Design Language System (051):** a drift-checked catalog (Components/Blocks/Patterns/Templates/Guidelines) in
  `corex-ui` + new `corex/alert` + `corex/badge` components.
- **Visual & E2E in CI (052):** a Playwright E2E workflow + a console-error sweep (the item-20 gate) + the
  browser-verification Definition of Done.

### Notes

- 544 Pest + 40 Jest green; Guard Gate clean across all ten specs. DECISIONS #77–#86. Browser/live behaviour runs in
  the new E2E workflow (nightly + on-demand) and locally via wp-env.

## [0.24.0] — 2026-06-13

Connectivity — making kit activation visible and transparent, from a user-driven deep review that found the
framework "felt disconnected" (enabling kits seemed to do nothing; submissions were hard to find).

### Added
- **Prompt-to-apply kit activation** (spec 042): enabling a kit add-on (Corex → Add-ons) now surfaces a
  dismissible prompt previewing exactly what applying would do (pages created / filled in / left unchanged, the
  front page, the modules) — **read-only** until you choose **Apply**, which runs the one shared apply path and
  shows a "what changed" summary. A corex-core `KitProvisioner` seam (with a `NullKitProvisioner` default) lets the
  Add-ons screen and dashboard drive activation without depending on a kit add-on (Principle IX).
- **Corex dashboard "Site status" card** (spec 042): shows which kits are applied, the live contact-submission
  count linked to **Corex → Data**, and the current front-page status — with an actionable empty state, degrading
  gracefully when the forms add-on or kit framework is inactive.
- **Block-assets health check** (spec 040): `BlockAssetsProbe` flags any registered `corex/*` block whose
  script/style URL embeds a filesystem path, in **Site Health** and `wp corex doctor`, so a misconfigured mount is
  diagnosed instead of showing as a blank editor panel.

### Fixed
- **Kit apply never leaves a blank front page** (spec 041): page seeding now classifies each declared page
  **create / adopt (populate an empty or placeholder page) / skip (existing user content)** instead of skipping
  any slug that already exists, and the front page is set whenever the declared home was created or adopted. A
  soft reset deletes pages the kit **created** but only **empties** a page it **adopted** (a pre-existing page the
  user owned is never deleted). Applying the Company kit creates the previously-missing About/Contact pages.

### Changed
- **Junction/symlink-safe block asset URLs** (spec 040): `DynamicBlockRegistrar` normalizes each discovered block
  directory back under `WP_PLUGIN_DIR` before `register_block_type` (pure `BlockPathResolver` + `PluginMountMap`),
  so editor/view/style URLs resolve correctly on any mount (Windows junction, POSIX symlink, realpath-resolved/CI).
  A no-op for the already-correct junction case (no regression). Preventive hardening.

## [0.23.1] — 2026-06-12

### Fixed
- **Boot regression** introduced in 0.23.0: `ConfigServiceProvider` failed to boot
  (`Cannot resolve [FieldSections]: it is not instantiable`) because the spec-039 `FieldSections` interface had no
  concrete binding, so the container could not autowire `SettingsForm` for the settings screen. Bind
  `FieldSections` → `SettingsRegistry`, and add a container-wiring regression test that exercises the autowire
  path the unit tests had bypassed.

## [0.23.0] — 2026-06-12

Admin extensibility — making custom data and custom settings pages first-class, from a deep-review follow-up.

### Added
- **Custom tables in the admin** (spec 038): mark any Corex-managed table **managed** (one `ManagedTable`
  declaration) and it appears in **Corex → Data** automatically — browsable, paginated, deletable — like a
  post-type list, with no admin code. The `$wpdb` reader is **prepared** (`%i`/`%d`) and **bounded** (`LIMIT`);
  opt-in, so Corex never enumerates arbitrary tables.
- **Easy option pages** (spec 039): declare an `OptionPage` (title, menu, capability, fields) + register it to get
  a real, secured admin settings screen — rendered by the existing settings controls and saved cap + per-page
  nonce gated, with no form/nonce/save code. Reuse is enabled by a `FieldSections` seam shared with the built-in
  settings. Scaffold one with **`wp corex make:option-page <Name>`**.

### Fixed
- The `wp-dataviews` "dependencies that are not registered" notice on the Data screen — the handle is now declared
  only when WordPress actually registers it (the React already falls back to a plain table).

### Versioning
- All framework plugin/theme headers + `COREX_*_VERSION` constants aligned to 0.23.0 (`wp corex version`).

## [0.22.0] — 2026-06-12

The second round of deep-review work (specs 033–037) plus release hygiene — finishing the initiative a user
review surfaced, and adding a user-requested insights dashboard.

### Added / Changed
- **Design system overhaul** (spec 033): a real `theme.json` design system — expanded palette + state colors, a
  full type + spacing scale, **shadow presets** + **radius tokens**, `styles.elements`, and an **Editorial**
  style variation. The card blocks gained depth (token-only).
- **Self-update + distribution** (spec 034): Corex updates through WordPress's own plugin-update flow (an
  `Update URI` + a configured manifest endpoint), **fail-safe** and never phoning home unless configured. A
  documented **safe-edit boundary**: updates replace framework files only — never `corex-app/`, `brand.json`,
  content, or data.
- **Block library v2** (spec 035): five new inline-edited, server-rendered blocks — **hero, cta, team, gallery,
  tabs** — with media-library images and a **no-JavaScript** CSS-only tabs widget. Enough to build a full
  landing page from Corex blocks.
- **Health, versioning, i18n & OSS hygiene** (spec 036): a **Site Health** integration + `wp corex doctor`
  (non-zero exit on critical); `wp corex version <semver>` stamps every framework header/constant in one step; a
  shared `corex` text domain + `composer i18n:pot`; and `LICENSE`, `CODE_OF_CONDUCT`, `SECURITY`, `.editorconfig`,
  and GitHub templates.
- **Insights dashboard** (spec 037): a **Corex → Insights** screen with two Run-on-demand cards — **Performance**
  (PageSpeed Insights / Lighthouse) and **Readiness** (agent-readiness signals + an optional Cloudflare scan) —
  scored, graded, cached, cap+nonce-gated, and gracefully degrading with no keys.

### Fixed
- Resolved a fatal (`FormsListController` resolved to the wrong namespace, breaking `rest_api_init`/the site
  editor) and made dynamic block registration **idempotent** (no more "already registered" notices on a
  double-firing discovery hook).

### Versioning
- All framework plugin/theme headers + `COREX_*_VERSION` constants are now aligned to the release (0.22.0),
  ending the `0.1.0` drift — stamped with the new `wp corex version` (spec 036).

## [0.21.0] — 2026-06-12

The first round of deep-review fixes (specs 029–032) — addressing real gaps a user review surfaced.

### Added / Changed
- **Inline-editable blocks** (spec 029): the component blocks (`stat`/`testimonial`/`pricing`/`accordion`) are
  now **edited inline on the canvas** (RichText) while staying dynamic; the `corex/form` block **picks a form
  from a dropdown** (the cap-gated `corex/v1/forms` route) instead of a typed slug.
- **Corex → Data admin** (spec 030): a `@wordpress/dataviews` screen to **view and delete form submissions**
  (and any registered custom-table source), via the cap-gated `corex/v1/data` REST. A `DataSource` abstraction
  lets custom tables plug in.
- **Kits build a real site** (spec 031): applying a kit now **creates its pages** (composed front page + About/
  Contact, etc.) idempotently and reversibly (tracked so `wp corex reset` removes exactly them).
- **Modern settings UX** (spec 032): the logo is set with a **media picker** (no URL typing), the captcha driver
  is a **dropdown**, and the configured **logo shows in the settings header**.

## [0.20.1] — 2026-06-12

### Fixed (documentation)
- Refreshed the **docs-app** product site for specs 025–028, which it had not yet reflected:
  - Regenerated the per-class internals reference (`wp corex docs:generate` → 231 pages) so it includes the
    reset CLI, add-on manager, the four new component blocks, `AdminGuard`, and the corrected
    `orderBy`/`orderByNumeric` signature.
  - **CLI guide**: documented `wp corex docs:generate` and `wp corex reset` (soft + gated full).
  - **Blocks guide**: listed the built-in `corex/*` library, including `stat`/`testimonial`/`pricing`/`accordion`.
  - **Configuration guide**: documented the Add-ons and Setup Wizard admin screens.
  - **Getting-started overview**: cross-links the in-repo Developer & Operations Handbook (`docs/`).

## [0.20.0] — 2026-06-12

### Added
- **Developer & Operations Handbook** (`docs/`, spec 028): an in-repo, GitHub-native Markdown handbook for
  setting up, dockerizing, deploying, and contributing to Corex — built spec-first across 12 phases and split
  by audience from the published `docs-app/` site (which keeps the product docs + the generated class
  reference; the handbook links to it, never duplicating).
  - **Getting started**: five OS guides (Windows WAMP/XAMPP, Linux, macOS, wp-env), grounded in the real setup
    script + `wp-env.json`.
  - **Docker**: a one-command dev stack (`docker-compose.yml` with nginx/php-fpm/MariaDB/redis/mailpit and a
    monorepo-mapping entrypoint) and a multi-stage production `Dockerfile`.
  - **Deployment recipes**: Azure App Service, Azure VM, AWS Elastic Beanstalk, AWS EC2+RDS, and cPanel — each
    covering provisioning, deploy-from-tag, HTTPS, secrets, backups, rollback, zero-downtime, and CI/CD, with a
    Mermaid topology diagram.
  - **Team workflow** (onboarding, git-flow-lite, Conventional Commits, the Spec Kit loop, quality gates),
    **cookbooks** (Woo detect-and-defer, multisite, headless, AI-agent flows, paid add-ons), **troubleshooting**,
    and **contributing**.
  - A **glossary**, a **translation-memory** of locked English terms, and an `en/` → `ar/` placeholder mirror
    for the future Arabic translation phase.
- Docker/CI config at the repo root (`docker-compose.yml`, `Dockerfile`, `docker/`, `.dockerignore`) — dev/deploy
  tooling only; no framework runtime dependency added.

## [0.19.0] — 2026-06-11

The forward specs 025–027, each built spec-first via the full Spec Kit flow, tested, guarded, verified on
real WordPress, and merged via its own PR (CI green).

### Added
- **`wp corex reset`** (spec 025): return a Corex site to a clean state. **Soft** mode deactivates Corex
  add-ons, clears `corex_*` options + feature flags, and removes the wizard-seeded demo — touching only
  Corex's footprint. **Full** mode (`--hard`) wipes the DB to a fresh Corex starter, gated behind a typed
  `--yes-i-mean-it` safeguard (+ WP-CLI confirm) so it never auto-runs. `--dry-run` previews either mode.
  Pure `ResetPlanner` + fail-closed `ResetGate`; the wipe lives only in `ResetExecutor`.
- **Corex Add-ons screen** (spec 026): a "Corex → Add-ons" admin screen (in `corex-config`) to enable/disable
  each add-on — toggling its plugin and feature flag together — with dependency awareness (refuse + explain,
  no silent cascade). Pure `AddonRegistry` + `AddonManager`; gated by the shared `AdminGuard`.
- **New `corex/*` component blocks** (spec 027): `corex/stat`, `corex/testimonial`, `corex/pricing`, and
  `corex/accordion` — server-rendered, token-only, RTL, accessible (the accordion uses native `<details>`,
  no JS). Auto-discovered with no engine change.

## [0.18.0] — 2026-06-11

The "Finish Corex" initiative — brought into full spec-first compliance (retrospective specs 018–024)
and remediated (P1–P6), merged via PR #1 with CI green.

### Added
- **Front-end build pipeline** (spec 018): `@wordpress/scripts` across npm workspaces; every `corex/*`
  dynamic block now has editor-side registration (`registerBlockType` + `ServerSideRender` +
  InspectorControls), compiled token-only styles + auto RTL, and a "Corex" inserter category.
- **CLI** `wp corex make:block` + `wp corex docs:generate` (spec 019): a one-name dynamic-block
  scaffolder and an AST-based (no class loading) per-class internals reference generator.
- **Shared form validation + flexible builder** (spec 020): one PHP schema is the source of truth —
  exported to the block, mirrored by `validation.js`, re-validated server-side (authoritative); a
  per-type `FieldRenderer` (SRP) renders every input type accessibly + token-only with whitelisted attrs.
- **QueryBuilder complex queries + feature flags** (spec 021): `orWhere`/`whereMeta`/`whereBetween`/
  `whereTax`/`whereDate`/`search`/`orderByNumeric`/`paginate` (pure, capped, value-bound) and a
  feature-flag layer (`config/features.php` + `FeatureFlags` + `Config::enabled()`).
- **Documentation web app** (spec 022): Astro + Starlight under `docs-app/` — getting-started, guides,
  architecture, FAQ, troubleshooting + the generated reference, client-side Pagefind search, RTL-ready.
- **Portfolio + WooCommerce site kits** (spec 023): `corex-kit-portfolio` (`corex_project` CPT +
  `corex/projects` block + FSE templates) and a gated, HPOS-safe `corex-kit-woo`; company-kit manifest
  drift-protection.
- **Deferred tail** (spec 024): gated mail queue (Action Scheduler, lazy worker), read-only WP 7.0
  Abilities, and a setup wizard (pure planner + admin-gated screen + `BlueprintActivator`).
- **Tests**: a block-`index.js` Jest test + a root `jest.config.js` scoping JS tests to Corex; an
  environment-gated Playwright E2E smoke (`tests/e2e/`).

### Changed
- `QueryBuilder::orderBy` no longer takes a boolean flag — use the new `orderByNumeric()` (clean-code P3).
- Admin-menu screens (`AdminDashboard`, `SetupWizardScreen`) route their cap + nonce check through the
  shared `Corex\Security\Admin\AdminGuard` instead of hand-rolling it (Principle VII scope, P5).
- `SetupWizardScreen` slimmed to render + gate, delegating side effects to `BlueprintActivator` (SRP).

### Fixed
- Mail-queue worker registers lazily, fixing an early-boot regression that loaded the `corex` textdomain
  too soon (zero-notice boot).

### Governance
- Constitution **v1.2.1** — Principle VII scope clarification (admin screens → `AdminGuard`).
- Retrospective specs **018–024** restore spec-first compliance (Principle X); DECISIONS #56–#58.

## [0.17.0] — 2026-06-10

### Added
- **Admin Dashboard / Settings** (`corex-config`, spec 017): a top-level Corex admin menu + a
  server-rendered settings screen (brand/mail/forms/captcha) that persists to the options the Config
  engine reads. (The React/DataViews UI is the deferred upgrade — needs a Node build + browser.)
- **Corex Brand Identity + Admin Branding** (`corex-config`, spec 016): Corex's SVG logo (navy + cyan)
  + login/footer admin branding, configurable, separate from client branding.
- **Call Request** (`corex-bookings`, spec 015): request-a-call flow → custom table + leader/visitor mail.
- **Careers** (`corex-careers`, spec 014): job CPT + taxonomies, `corex/jobs` block, secure application
  flow (CV validated, stored, notified) + a status pipeline.
- **Newsletter / Subscriptions** (`corex-newsletter`, spec 013): topic subscriptions, double opt-in
  (signed tokens), unsubscribe/suppression, GDPR consent, on-publish trigger.
- **Captcha + Secure uploads** (`corex-captcha` + core, spec 012): a fail-closed captcha driver system
  (honeypot/reCAPTCHA/Turnstile/hCaptcha) + a path-safe upload validator.
- **Custom Tables + TableRepository** (core, spec 011): a schema builder + `dbDelta` migrator + typed
  `TableRepository` (casts), the foundation for subscribers/applications/bookings.
- **Company Website Kit** (`corex-kit-company` + theme, spec 010): universal FSE templates + a Blueprint
  manifest composing the Corex blocks/patterns.
- **Corex UI block library** (`corex-ui`, spec 009): server-rendered `corex/*` blocks + token-only section
  patterns under a "Corex" category + a UI manifest.

> Spans v0.9.0–v0.17.0 (one tagged release per spec). The full per-spec history is in `PROGRESS.md` /
> `DECISIONS.md`. Tags: v0.9.0 (UI) · v0.10.0 (Kit) · v0.11.0 (Tables) · v0.12.0 (Captcha/Uploads) ·
> v0.13.0 (Newsletter) · v0.14.0 (Careers) · v0.15.0 (Call) · v0.16.0 (Branding) · v0.17.0 (Admin).
> Plus hotfixes v0.8.1 / v0.9.1 (cross-platform autoload casing, caught by CI).

## [0.8.0] — 2026-06-09

### Added
- **Corex Mail (MVP)** (new `corex-email` add-on, spec 008): a one-line `Mail` API; code-registered
  templates with whitelisted, escaped `{{ path }}` merge variables wrapped in a brand layout (from
  `theme.json`/`brand.json`, RTL-aware); a security gate (header-injection guard + recipient
  validation); fixed/role/dynamic recipient resolution; a `MailDriver` abstraction with a default
  `WpMailDriver` (`wp_mail`, from-identity from Config); and a queryable `corex_email_log` audit (CPT).
- **Mail seam** in corex-core (`Corex\Mail\Mailer` + `MailRequest`): a transport-neutral interface so
  modules send email without depending on a concrete engine (detect-and-defer via the container).

### Changed
- Forms (`SendEmailListener`) now delivers the contact notification through Corex Mail when active
  (templated + logged), falling back to `wp_mail` otherwise — no hard dependency either way.

## [0.7.0] — 2026-06-09

### Added
- **Forms engine** (new `corex-forms` plugin, spec 007): code-defined form schemas, a pure
  headless validator (bail-per-field; `required`/`email`/`max`/`min`/`numeric` returning i18n
  message keys) and schema resolver, a secured REST submit lifecycle
  (`POST corex/v1/forms/{slug}` → nonce → form-shaped sanitize → throttle → honeypot →
  validate → dispatch), store + email listeners (a non-public `corex_submission` CPT via the
  data layer; `wp_mail` to a configurable recipient), an example contact form, and the
  accessible, token-only `corex/form` FSE block with conditional assets.
- **Event seam** in corex-core (`Corex\Events`): `ListenerProvider` + `EventDispatcher` —
  ordered, once-each, best-effort dispatch — reusable by future modules (Corex Mail).

### Changed
- `Http\Middleware\Response::reject()` gained an optional payload argument so a rejection can
  carry a structured body (e.g. per-field validation errors). Backward compatible.

## [0.6.0] — 2026-06-08

### Added
- **Foundation** (specs 001–006): the self-booting engine — PSR-11 container, service-provider
  lifecycle, layered Config, declarative hooks, controller auto-discovery (spec 001); the data
  layer — read-only Models, repositories, ACF-optional field driver, capped QueryBuilder, eager
  loading (spec 002); `wp corex make:*` CLI generators (spec 003); the block engine — convention
  discovery, conditional assets, container-resolved render, Block-Bindings connectors (spec 004);
  the declarative middleware pipeline — `nonce`/`auth`/`throttle`/`sanitize` + `SecurityModule`
  (spec 005); the theme token source + `brand.json` runtime override resolver + style variations
  (spec 006).

[0.8.0]: https://github.com/MustafaShaaban/corex/releases/tag/v0.8.0
[0.7.0]: https://github.com/MustafaShaaban/corex/releases/tag/v0.7.0
[0.6.0]: https://github.com/MustafaShaaban/corex/releases/tag/v0.6.0
