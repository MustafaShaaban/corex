# The header's stylesheets and scripts: why each rule is there

The header's files are served as they are written, because the theme has no build step. So they hold no comments,
and the reasons a later change must not lose are here, by selector or function. Change a rule, and change its line
here with it. The method is DECISIONS #704's.

## The files

`corex-navigation.css` and `corex-navigation.js` hold what every CoreX header and footer needs. The rest is in parts,
each loaded after the main file on a page whose markup holds what it is for (`Corex\Theme\NavigationParts`).

| Part | Files | Loads when the markup holds |
|---|---|---|
| `corex-navigation-saved` | css, js | `corex-header__topbar`, `corex-header__search-toggle`, `-icon`, `-form`, `-field` or `-panel`, `corex-mega` or `corex-mega__*`, `data-corex-search-toggle` |
| `corex-navigation-sticky` | css, js | `corex-header--transparent` or `corex-header--sticky` |
| `corex-navigation-search` | css, js | a Search block with the class `corex-header__search` and the button-only form |
| `corex-navigation-utility` | css | a class that starts with `corex-header__utility` |
| `corex-navigation-phone-menu` | css | `corex-mobile-menu` or `corex-mobile-menu__*` |

- **The order matters.** A part's rule often has the same specificity as a main rule it overrides (the sticky
  header's ground, the top bar's focus ring), so the later one wins. Each part names the main file as its dependency.
- **A child theme that ships its own `corex-navigation.css` or `.js`** wrote it when that file was the whole of it, so
  no part of the parent's is added to it. The stylesheet and the script are judged apart. A part the child ships
  itself loads.
- **Where WordPress loads every block's style at once** (the editor's canvas, a site that turned on-demand block
  styles off), every part's stylesheet loads too: there is no markup to ask yet.

## Every header and footer: `corex-navigation.css`

- **The whole file** names no width. Every rule that depends on the window's width is in
  `corex-navigation-collapse.css`, at the theme's navigation breakpoint (FR-003, DECISIONS #692).
- **`.corex-header { max-inline-size }`**: the header never makes the page scroll sideways. It is not on
  `.corex-header__inner` on purpose. Core sizes that element with `.is-layout-constrained > :where(...)`, which has the
  same specificity, so stylesheet order alone decides. On a normal page core's rule prints later and wins. Where this
  file loads as a `<link>` (core turns on-demand styles off whenever `is_admin()` is true, the hidden `/wp-admin` 404
  among them) the order turns round and the header stretched edge to edge. The inner element cannot leave a parent
  capped at 100%.
- **`.corex-header .wp-block-site-logo`**: the brand keeps its logo's width, and the menu wraps instead.
- **`.corex-header a:focus-visible` and the rest of the ring**: focus is seen, and not by colour alone (WCAG 2.2 AA).
- **`.corex-header :target`**: a target must not hide behind a sticky header.
- **`.corex-header__actions, .corex-header__search { max-inline-size }`**: a search field is as wide as it asks to be,
  and so is the row that holds it, which on the narrowest phone is wider than the header inside its gutter. Both are
  capped: with only one, the other still carries the field past the edge.
- **`.corex-header__actions > .wp-block-template-part:not(:has(*))`**: an actions part with no call to action leaves no
  gap. WordPress prints a part's wrapper even when the part prints nothing.
- **The opened menu's surface and ink**: the theme's, in light and dark, unless the site chose the menu's own colours.
- **The open and close buttons**: 44px targets.
- **`.corex-footer__columns`** only spaces the columns: core's columns stack by themselves.

## Every header: `corex-navigation.js`

- **`onGroupClick`** keeps one group open at a time in an opened phone menu, WordPress's or the theme's (FR-025).
  WordPress opens its sub-menus and the mega item's script its panel, so the other group is closed through its own
  toggle: each script keeps its state, and this works with the CoreX UI add-on off. It listens in the capture phase,
  while the toggle still says closed. A group that holds the clicked toggle stays open.
- **`extend( { init, destroy } )`** is how a part joins. A part that arrives after the start is started at once, so it
  does not matter whether the page was ready before it. The parts share the main script's `init( root )` and
  `destroy()`.

## Headers saved earlier: `corex-navigation-saved`

- **`.corex-header__topbar`** is the band the utility row replaced (FR-037). A saved header still holds it.
- **`.corex-header__topbar a:focus-visible`** rings in primary: brass is 2.65:1 on the bar's surface in light, under 3:1.
- **`.corex-header__search-toggle`** is hidden in the markup and shown by the script, and the panel is in view in the
  markup and closed by the script. With no JavaScript a visitor has a plain inline search form and never a dead button.
- **`.corex-header__search-form`** and **`.corex-mega__panel`** are drawn for a phone: a form in the flow, an accordion
  with no hover and no positioning. From the breakpoint up they are dropdowns, in `corex-navigation-collapse.css`.
- **`.corex-mega > summary`** hides the marker and stays focusable: the summary is the trigger.
- **The script** adds to `<details>` only what it lacks: opening one panel closes the others, and Escape or a click
  outside closes the open one. Escape returns focus to the summary, or to the search toggle.

## A header that sticks or is transparent: `corex-navigation-sticky`

- **`data-corex-header-state="top|scrolled"`** is all the script changes. What the state looks like, its transition and
  reduced motion are the stylesheet's, so the script needs no motion check. The listener is passive and measures once
  a frame.
- **`scrollDistance`** reads `--wp--custom--header--scroll-distance` in pixels only. A missing value, another unit, a
  negative number or anything else is 8 (FR-043, FR-046, FR-047).
- **`.corex-header--transparent`** lies over a hero and resolves to a solid ground a visitor can read on.

## The bar's Search block: `corex-navigation-search`

- **The button-only form** (FR-039, step 3): closed it is a ghost icon button; open, the field lies over the end of
  the menu, from the button toward the inline start, with the button inside it, so nothing in the bar moves.
- **No transition on the field**: it is drawn at its width at once, so it is measured as it will stay. Nothing in the
  bar moves, so there is no motion to reduce.
- **`.corex-header__search--flip`**: where the field would leave the window (the button starts a wrapped row),
  `keepSearchInWindow` opens it toward the inline end instead. WordPress's own script opens and closes it.
- **`onSearchFocus` waits up to ten frames**: WordPress focuses the field before it shows it, and a hidden field cannot
  be measured.

## The utility row: `corex-navigation-utility`

- **`.corex-header__utility`** (FR-037, `header-system.css.txt` section 2): the quiet band above the bar, one control
  tall with a thin line under it, the utility menu at the inline start and the language switcher at the inline end.
- **`nav.corex-header__utility-list`** is pulled back by its links' own inline padding, so their text starts on the
  content edge. WordPress puts the block's class on the list inside too, so the selector names the `nav`.
- **`a[href^="tel:"] { direction: ltr }`**: a phone number reads left to right in Arabic too.
- **The hover ground** is one step stronger than elsewhere, or it would not show on the quiet band.
- **`.corex-header__utility + .corex-header__main`**: the row sits on the bar, with no block gap between them.
- **`.corex-header__utility:not(:has(a, button))`**: a row with no link and no button takes no room.

## The phone menu: `corex-navigation-phone-menu` (FR-023, FR-025)

- **`.corex-mobile-menu__head`** and **`.is-menu-open`**: the brand and the close button stay at the top while a long
  menu scrolls. WordPress's opened container is the element that scrolls, and the head takes its ground so rows pass
  under it.
- **The close button** is at the head's end, with or without a logo before it.
- **`.corex-mobile-menu__nav`** is the menu's width and not its widest open row's. A row that kept the width an open
  group lent it would shrink under the finger when that group closes on losing focus, and the tap would miss.
- **Each row** is at least 48px and the menu's width, its label wrapping: a short link is a row to tap, not a word.
- **`:root:is(:lang(ar), ...)`**: the heading face is Latin only, so an Arabic page's rows take the Arabic face.
- **`.has-child`**: a WordPress sub-menu is a group, a row whose chevron turns, with its links under it only while its
  toggle says open.
- **The chevrons**, WordPress's and the mega item's, are both drawn pointing down. Closed, a group's points forward.
- **`.corex-mobile-menu .corex-header__utility-list`** (FR-036): the same utility list, as quiet rows one under another,
  each as tall as the menu's own.
