# Corex UI

The Corex UI block library: server-rendered `corex/*` dynamic blocks plus a curated set of
token-only, accessible, RTL section patterns under a single **Corex** inserter category. Designs
are composed of these units. Optional add-on; requires `corex-core` and the `corex-blocks` engine.

> Dynamic blocks are server-rendered (spec-004 engine) with editor registration + compiled token-only
> styles via the `@wordpress/scripts` build pipeline (spec 018); content sections are block patterns.
> Run `npm run build` to compile each block's editor script + `style-index.css` (+ RTL).

## Dynamic blocks

| Block | Renders |
|---|---|
| `corex/posts` | Retired for WordPress's Query Loop (spec 149): not in the inserter, a saved one still prints recent posts as linked cards (`count`, 1 to 12; empty state). "Replace with a Query Loop" in its toolbar writes the same list as a Query Loop with the class `corex-posts`, which this block's stylesheet draws |
| `corex/breadcrumbs` | An accessible `nav` breadcrumb trail to the current page |
| `corex/copyright` | The current year + site name (footer line) |
| `corex/stat` | A single statistic: `value`, `label`, optional `description`. "Count up" (`countUp`, off by default) counts the value from zero when a visitor scrolls to it, and "Also when the page opens" (`countUpAlways`, off by default) counts one already on screen too; see [Figures that count up](#figures-that-count-up) |
| `corex/testimonial` | A quote with attribution — accessible `figure`/`blockquote`/`figcaption` (`quote`/`author`/`role`) |
| `corex/pricing` | A pricing card — `plan`, `price`, `period`, `features` (one per line), optional CTA |
| `corex/accordion` | Questions that open to show their answers: it holds `corex/accordion-item` blocks, each a question typed in place and an answer that holds any blocks. Native `<details>`, no JS but for the setting below that says so. Settings: "Open one at a time" (`oneOpen`, the `name` of `<details>`, off by default); with it, "Always keep one open" (`keepOneOpen`, off by default): the first item opens with the page unless another is set to, and one view script, loaded only there, refuses the press that would close the open question and marks that question `aria-disabled` (with scripts off a visitor can close it); and the questions' heading level (none by default). An item can be "Open when the page loads" (`openByDefault`, off by default, the `open` attribute of `<details>`; where one opens at a time, only the first printed item that asks) (spec 136 slice 10a, DECISIONS #830). An item can have a picture beside its question (`picture`, `{id, url}`, and `pictureAlt`, none by default); see [A picture beside a question](#a-picture-beside-a-question) (spec 136 slice 10b, DECISIONS #831). An accordion saved with its `items` attribute (the spec-029 list) is drawn from it until it is opened in the editor, which migrates it; the older text shape (one `Question | Answer` per line) prints nothing until then (spec 136 slice 5, DECISIONS #683) |
| `corex/hero` | A page hero: `eyebrow`/`title`/`subtitle`, a gated CTA and a gated second action (`secondStyle` `outline` or `link`), an optional `image` behind the text or beside it (`layout` `split`), text at the `start` (`textAlign`), a `scrim` over the image (`light`, `medium`, `strong`), a silent background video over the image, which is then its poster (`videoWebm`, `videoMp4`), with a Pause button, and a slot for the blocks a site names in `allowed_blocks` |
| `corex/cta` | A call-to-action banner — `title`/`text` + a gated button |
| `corex/team` | A responsive grid of `members[]` — media-library photo, `name`/`role`/`bio`; nameless skipped |
| `corex/gallery` | A responsive CSS grid of `images[]` from the media library, alt text + optional captions |
| `corex/tabs` | Tabs that hold `corex/tab` blocks, each a label typed in place, an address fragment (made from the label while the tab is new, kept after, editable; the `id` of its panel, with a number added when another tab on the page already printed it) and a panel that holds any blocks. Every panel is printed under its label, so with scripts off all show in order; one view script makes them a WAI-ARIA tab list at and above the theme's `tabs.breakpoint` token (without one, its `nav.breakpoint`) and an accordion, one section open, below it, or tabs there too ("On a phone", `phone` `tabs`; see [Tabs on a phone](#tabs-on-a-phone)). A tab can be "Open when the page loads" (`openByDefault` on `corex/tab`, off by default): it opens in place of the first, unless the address names another; turning it on for one tab turns it off for the block's others, and where saved content has several, the first printed opens (spec 136 slice 11a, DECISIONS #832). "Advance by itself" (`advance`, off by default; `seconds`, 5, kept from 4 to 60) moves to the next tab after that many seconds, with the kit's Pause and Play button (`src/Blocks/shared/play-pause.js`, for any block that moves) in the row; never under reduced motion, below the breakpoint or with scripts off (spec 136 slice 6b, design D-1). Tabs saved with `tabs[]` (the spec-029 list) print exactly their old CSS-only radio markup and load no script until an editor presses "Convert" (spec 136 slice 6a, DECISIONS #748) |
| `corex/modal` | A button (`triggerLabel`) and a native `<dialog>` (focus trap, Escape, backdrop) that holds any blocks under its `title`, all typed in place. Closing it pauses its video and audio and resets an embedded player; a captcha, a map or a payment frame is left alone (`src/Blocks/shared/players.js`). With scripts off the panel is in the page. Its parts are shared with every dialog block: `DialogMarkup`, and `dialog.js`, `dialog-edit.js`, `dialog-content.js` and `_dialog-panel.scss` in `src/Blocks/shared`. A modal saved with its `content` attribute prints it until it is opened in the editor, which migrates it, less what `wp_kses_post` always left out (`old-text.js`, for the accordion and the carousel too) (spec 054; spec 136 slice 8a, design D-2) |
| `corex/drawer` | A button and a panel on one side of the window, as tall as it, that holds any blocks: the modal's parts, attributes and behaviour, with a `side`, `end` (the default: the right, and the left in Arabic) or `start`, chosen in the side panel. A drawer saved with its `content` attribute is drawn and migrated as a modal is (spec 068; spec 136 slice 8b, design D-2) |
| `corex/carousel` | The one slider primitive: a scroll-snap row that holds `corex/slide` blocks, each holding any blocks (a slide whose blocks draw nothing is not printed), or in their place one Query Loop, each record a slide, or one Gallery, each image a slide (`CarouselSources`, spec 149 slice 2). Images past the slide after those in view load lazily and keep their space. Its sizes on each screen, position, controls, fade and advancing by itself, its tokens and its classes: see [Carousel](#carousel). Swipeable and keyboard-scrollable with **no JS**; RTL-correct; a carousel inside a slide has its own slides and controls. A carousel saved with its `slides` attribute prints the same markup from it until it is opened in the editor, which migrates it (spec 068; spec 136 slice 7) |

Each is server-rendered, escaped, and token-styled; its CSS loads only where the block renders
(declared in `block.json`). The component blocks (`stat`/`testimonial`/`pricing` plus the
spec-035 set `hero`/`cta`/`team`/`gallery`) are **edited inline on the canvas** (RichText) while
staying dynamic — the renderer reads the attributes and renders rich text safely with `wp_kses_post`;
repeatable lists (pricing features, team members, gallery images) are inline rows. The accordion, the
tabs, the carousel, the modal and the drawer hold blocks instead (spec 136).
Image blocks pick from the **media library** (storing `{id, url, alt}`, rendering real `<img>` with alt +
lazy loading). The
`corex/form` block **selects a form from a dropdown** (the cap-gated `corex/v1/forms` route), not a typed slug.
(Specs 029, 035.)

### A picture beside a question

An accordion item can show one picture of the media library at the start of its question, closed and open (spec 136
slice 10b, design D-4). It is a square, filled by the middle of the picture. WordPress prints it from its attachment,
lazy, with a `sizes` for the size it is drawn at; one deleted from the library prints nothing, and the item's panel says
so. It is decoration (`alt=""`) unless the editor describes it. An item with none prints the same markup as before, and an
accordion saved in the old shape has none.

| Token (`settings.custom.accordion`) | Default | What it sets |
|---|---|---|
| `pictureSize` | `3rem` | The side of the square. The browser is told it before any style, so write a length or a `clamp()`: with a container unit or a `var()` the square is drawn at that size and its file is chosen for `3rem`. Not a percentage, which makes no square |
| `pictureRadius` | the `sm` radius | Its corners |
| `pictureGap` | the `30` space | The space before the question. Write the unit: `0px`, not `0` |

A class or a block style can set `--corex-accordion-picture-size`, `--corex-accordion-picture-radius` and
`--corex-accordion-picture-gap` on one accordion; the file is still chosen for the theme's `pictureSize`.

The picture's class is `corex-accordion__picture`, on an item of the class `corex-accordion__item`. A theme that wants it
on closed items only hides it with the item's `open` attribute:

```css
.corex-accordion__item[open] > .corex-accordion__summary > .corex-accordion__picture { display: none; }
```

A hidden picture that has a description takes those words out of the question's name while the item is open.

### Tabs before their script

Until the view script runs, only the tab it will open takes room, under its row of labels, or among the accordion's rows below the
breakpoint, so the page does not move when the script arrives (spec 136, FR-034a). `src/Blocks/tabs/waiting.scss`, built as
`view.css`, does it, and `TabsWaiting` loads it only where tabs that hold blocks are drawn, at the theme's own breakpoint. One line of
inline script marks the tab the address names.

- **The page waits five seconds, once, from when it opens.** One animation on the page's root says so (`--corex-wait: on`), and
  every rule asks for it. When it ends none of them is left: the page is the one of scripts off, tabs inside tabs included.
  The view script ends the wait as soon as the tabs are drawn, so tabs added to the page later do not wait.
- **A script that comes after the five seconds moves the page twice:** when every panel comes back, and when it arrives.
- **Some browsers do not wait,** and jump when the script arrives, as before: those without style queries, and Firefox, which
  keeps a style query's rules after the animation that turned them on is over (measured in Firefox 155).
- **A site can turn it off** with an animation of its own on `html`. Pausing or lengthening every animation does not make the wait
  last: the line of inline script ends it too.
- **Without the view script, an address that names something below the tabs** is reached at once, and then pushed down as the panels come back.
- **No rule may keep the tabs' size from depending on what they hold** (`contain`, `container-type`): in a flex column, a
  float or a table cell they would be 0 px wide.
- **The row is drawn from the theme's tokens.** A theme that gives `corex-tabs__label` another height in CSS, or `phoneLabelMax` another
  container unit than `75cqi`, may see the page move by the difference.

### Tabs on a phone

Below the breakpoint, tabs whose "On a phone" is **Tabs** (`phone`, `accordion` by default) stay a tab
list, on one line that a person swipes (spec 136 slice 11b, design D-5). The view script marks the block
`is-phone-tabs` there, and builds two elements a theme can draw its own way:

| Class | What it is |
|---|---|
| `corex-tabs__scroll` | The box that scrolls. It holds the hairline, which stays still, and the room of the focus ring. On the wide page it has no box of its own |
| `corex-tabs__list` | The line that holds the tabs: as wide as they are, and never narrower than the box. Its ground, border, radius and shadow move with the tabs |

| Token (`settings.custom.tabs`) | Default | What it sets |
|---|---|---|
| `breakpoint` | none | The width from which tabs are the wide page's, when it is not the menu's: a whole or decimal number of `px`, and `600px` when it is less. Without one, or with one that cannot be read, tabs change at `settings.custom.nav.breakpoint` (then `782px`). It covers the accordion, tabs kept on a phone and tabs that advance |
| `phoneFade` | `2rem` | How far the line fades at an end that has more tabs. `0px` turns the fade off (write the unit) |
| `phoneLabelMax` | `75cqi` | The most a label takes before it wraps: three quarters of the box. Use a container unit or a length; a percentage would be of the line |

A class or a block style can set `--corex-tabs-phone-fade` and `--corex-tabs-phone-label-max` on one block. A theme that
gives the line its own look writes it for the phone only, and takes the box's hairline away:

```css
.corex-tabs.is-phone-tabs .corex-tabs__scroll { background-image: none; }
.corex-tabs.is-phone-tabs .corex-tabs__list { background: var(--wp--preset--color--surface-alt); border-radius: 999px; }
```

The box cuts what reaches past it, so a tall shadow needs more room: raise the box's `padding-block` and take the same
off its `margin-block`. Without the setting none of this is on the page.

### Carousel

What an editor can set (spec 149 slice 3, design 149-D1): how many slides show on a desktop, a tablet and a phone, or one
width for each; how many a phone stacks; where the current slide stands and which one the page opens on; arrows and dots, and
the arrows at the sides; a loop; a fade at the row's ends; and advancing by itself, every 5 seconds or as set, never under 4.

- **Saved before these settings,** a carousel prints the same bytes and keeps its look, but its arrows are 44px and its dots
  24px wide, and one that advances has a Pause button. The first setting an editor changes makes it a new one, with the class
  `corex-carousel--kit`.
- **Advancing** goes back to the first slide after the last. Pause, an arrow, a dot or a swipe stops it until Play. The pointer or the
  keyboard's focus on the slides, a player in use or heard there, an open dialog and a hidden tab hold it. The focus a tap leaves
  does not, and a video without sound does not. Under reduced motion it never moves and has no button.
- **A fade** shows only on a side where slides are hidden, and on a phone at the end only. What takes the focus is scrolled clear of
  it, and of an arrow a theme lays over the slides. With a fade at the start the current slide stands that much further in.
- **Arrows at the sides** go under the row where the carousel is narrower than 16rem (large text on a phone, a narrow column), the
  ones a theme lays over the slides too. A parent may take its width from what it holds: the carousel keeps the width it has with its
  arrows under the row.
- **On a phone, a parent that takes its width from what it holds** (a Group in a Row, say) can be wider than the window, wherever the
  arrows stand, and more so with large text. Give such a parent a width.
- **In a carousel at most 23.5rem wide used with a mouse,** the dots of arrows at the sides stand at the start of their line, not in its middle.
- **What is `position: fixed` in a slide** is placed from the carousel, not from the window.
- **With scripts off** the row scrolls by swipe, wheel and keyboard, and shows no control and no fade.

| Token (`settings.custom.carousel`) | Default | What it sets |
|---|---|---|
| `gap` | spacing 40 | The space between two slides |
| `peek` | `2.5rem` | The part of the next slide a phone shows |
| `fadeSize` | `min(6rem, 10vw)` | How far a fade reaches in: a length, no percentage |
| `arrowSize`, `arrowIconSize` | `2.75rem`, `1.25rem` | The arrows and their icons. Keep an arrow at 44px or more |
| `arrowColor`, `arrowBackground` | `ink`, `surface-raised` | An arrow |
| `arrowBackgroundHover`, `arrowBackgroundActive` | `surface-alt`, `surface-strong` | Under the pointer, and pressed |
| `arrowBorder`, `arrowRadius` | `1px solid` in `border`, the `full` radius | Its edge |
| `arrowInset` | spacing 30 | From an arrow at the side to the slides. A negative length lays it over them: the theme answers for its contrast there |
| `arrowGap` | spacing 20 | Between the two arrows, and between Pause and an arrow, where `pauseInsetInline` comes on top |
| `arrowColorDisabled`, `arrowBackgroundDisabled`, `arrowBorderColorDisabled` | `border`, `transparent`, `surface-strong` | An arrow with no more slides its way |
| `dotSize`, `dotSizeCurrent` | `0.5rem`, `1.25rem` | A dot's mark, and the width of the current one's |
| `dotTarget`, `dotGap` | `1.5rem`, `0` | What is pressed, 24px or more, and the space between two |
| `dotColor`, `dotColorCurrent`, `dotRadius` | `border`, `accent`, the `full` radius | The marks |
| `controlsGap`, `controlsOffset` | spacing 30, spacing 40 | Between the dots and the buttons, and between the slides and the controls |
| `pauseSize`, `pauseColor`, `pauseBackground`, `pauseRadius` | `3rem`, `ink`, `surface-raised`, the `md` radius | The Pause button |
| `pauseBackgroundActive`, `pauseBorderColorActive` | `surface-strong`, `ink` | Pause while it is pressed |
| `pauseInsetBlock`, `pauseInsetInline` | `0`, spacing 20 | The space over it, and after it where an arrow follows |
| `slideDuration`, `slideEasing` | `320ms`, `cubic-bezier(0.2, 0, 0, 1)` | How the row moves to a slide: a time of at most 4.5 seconds, and any CSS easing |
| `tabletWidth`, `desktopWidth` | `782px`, `1200px` | Where a tablet and a desktop start. In `theme.json` only, in px |

A class or a block style can set each, but for the last two, on one carousel, as `--corex-carousel-<name>` (`--corex-carousel-arrow-size`). On
the dark and the brass band the controls take the band's colours in place of the tokens'; a class still wins. Two more are for a class only: `--corex-carousel-arrow-edge-hover`
and `--corex-carousel-dot-color-hover`, an arrow's edge and a dot under the pointer, `ink` both.

A theme may style these classes, which stay: `corex-carousel__row` (around a loop's or a gallery's row), `corex-carousel__viewport` (what
scrolls), `corex-carousel__fade` (the same element, where it fades), `corex-carousel__slide`, `corex-carousel__controls`,
`corex-carousel__line` (the dots and Pause, with the arrows at the sides), `corex-carousel__buttons`, `corex-carousel__arrow`,
`corex-carousel__arrow--prev`, `corex-carousel__arrow--next`, `corex-carousel__dots`, `corex-carousel__dot` and `corex-carousel__pause`. A dot's
mark is its `::before`. The script puts `is-current` and `is-in-view` on slides, and on the carousel `is-still` where every slide fits, and
`has-more-before` and `has-more-after` where slides are hidden; the slide the page opens on has `is-opening`. Style a slide by these, never by
`:first-child` or `:nth-child()`: a slide's place in the row may not always be its number.

### Figures that count up

A figure is printed with its final value. One script, `src/Blocks/shared/count-up.js`, counts to it from zero, once, when
half of it has come into view (spec 149 slice 5, design 149-D3). `corex/stat` uses it when "Count up" is on. A site's own
block can use it too, with two names that stay the same:

- the script's handle, `corex-count-up`. Name it in your `block.json`, and WordPress loads it only where the block is;
- the attribute `data-corex-count-up`, on the element that holds the value and nothing else.

```json
{
    "$schema": "https://schemas.wp.org/trunk/block.json",
    "apiVersion": 3,
    "name": "acme/figure",
    "title": "Figure",
    "viewScript": "corex-count-up",
    "render": "file:./render.php"
}
```

What `render.php` prints, with the final value in it:

```html
<p class="acme-figure"><span class="acme-figure__value" data-corex-count-up>1,300+</span> projects</p>
```

Without `block.json`, call `wp_enqueue_script( 'corex-count-up' )` where you print the attribute. With corex-ui off the handle
is not there, and the page shows its values. The script reads the page once, as it loads: a figure added later is shown as
it is.

**What counts:** one number, with a sign beside it, or a unit of at most three letters after it: `120+`, `1,300+`,
`99.9%`, `$2.5M`, `-5` (which starts at `0`), `50 km²`, and the same in Arabic-Indic or Persian digits. The number keeps
its decimals, its grouping and its digits. The value may hold markup, but the number itself has to be in one piece: `<strong>120</strong>+` counts.
Anything else is shown as written: `Over 120 projects`, `24/7`, `2024-2026`, `007`, `#1`, `EGP 5M`, a zero. So is a point
or a comma before exactly three digits where the page's language does not group thousands with it: `1.300` counts to a thousand
and more on a German page, and does not count on an English one. A value that takes two lines does not count
either; its lines are read as the page opens, in the font it has then. Four figures side by side at the content width can wrap a longer value: give them a wide row.

**A value drawn by a gradient** (`background-clip: text` with `-webkit-text-fill-color: transparent`) counts in its own `color`, and
has its gradient again as the count ends. So give it a `color` you want to see: with `color: transparent`, or a colour that covers a tenth or less, it stands at its value. The
gradient is away while the figure waits at zero and while it counts, because a browser can cut it out with the final value even when that
is see-through. A border and any background that is not cut out by the text stay, and a theme's `transition: all` does not
show on the way. Put the gradient on the element with the attribute, inside it, or around it with nothing else in it: where one gradient draws other words
too, as in a whole sentence, those would lose it with the figure, so the figure stands at its value. So does one whose gradient cannot be taken away: it is `!important` in
the element's `style` or in a cascade layer (`@layer`) of the theme's, or the browser is Safari before 16.4. The other figures of the page count.

**Also when the page opens.** A figure on screen as the page opens stands at its value, and does not count. "Also when the page
opens" (`countUpAlways`, shown while "Count up" is on, off by default) makes such a figure of `corex/stat` count too. In a block
of your own the attribute takes one word for it, `always`; any other word is as none. Its whole `render.php`:

```php
<?php wp_script_add_data( 'corex-count-up', 'group', 0 ); ?>
<p class="acme-figure"><span class="acme-figure__value" data-corex-count-up="always">1,300+</span> projects</p>
```

- It counts once, as the script starts, whatever share of it is on screen. One out of view then is as any other, and counts
  when half of it has come into view.
- The visitor sees the final value first: for a frame or so when the script is there in time, and longer on a slow network. The
  value is never hidden before the script runs, so a script that does not load hides nothing.
- The first line of the example shortens that time, and `corex/stat` does the same: the script is still deferred, but loads from
  the head. It needs a block theme, whose blocks are drawn before the head; in any other theme the script stays at the end of
  the page. On Chrome's "Slow 4G" the value of a short page was seen for 0.3 seconds with the script at the end of the page,
  and for one or two frames with it in the head; on a long page, for 0.72 and 0.56 seconds (each the median of five loads of a test page).
- A page opened in a tab behind another keeps its values, and counts when a visitor comes to it.

**What a visitor gets:** the value at once, with no count, for a figure in view as the page opens (without `always`), under
reduced motion, with scripts off and in print. The value never leaves the page's text, so a screen reader, a copy and a search find it
during the count, and nothing around the figure moves. The number counts in the value's own digits. With
`font-variant-numeric: tabular-nums` they have one width, so the number stands still as it counts; `corex/stat` has it, and a figure of your own can. Without it, or
in a font with no such digits, nothing around the figure moves either, but the running number changes width and can be wider than the value. It then grows as its text would by
itself: a centred one by half at each side, another from the side it is aligned to. The theme's Arabic face has no such
digits for Arabic-Indic: at 64px `٥٠٬٠٠٠+` is 162px wide and its widest running number 234px, so 36px past the value at each
side. Near the edge of the page, or of a box that clips, the number moves aside, and it does not make the page scroll
sideways. In WebKit 26 a right-to-left page can still scroll sideways while such a number counts; in WebKit 27.2 it does not.

| Token (`settings.custom.countUp`) | Default | What it sets |
|---|---|---|
| `duration` | `1200ms` | How long a count takes, in `ms` or `s`. `0s` turns every count off. Never over 4.5 seconds, whatever is set |
| `easing` | `cubic-bezier(0.2, 0, 0, 1)` | Any CSS easing |
| `threshold` | `0.5` | The share of the figure in view that starts it, from 0 to 1 |

A class or a block style sets `--corex-count-up-duration`, `--corex-count-up-easing` and `--corex-count-up-threshold` on the
block's root, or on the element with the attribute. A value the script cannot read, such as a `calc()`, is the default.

### Blocks that reveal

A block can move into its place, once, as a visitor scrolls to it (spec 149 slice 6, design 149-D3). An editor sets it in the
side panel, under **Reveal**: "Fade", or "Fade and rise". It is on WordPress's Group, Cover, Columns, Media and Text, Image,
Gallery and Query Loop and on every CoreX block but a slide and a mega menu item, and it is off until it is set. Two settings
come with it:

- **Inner blocks one after another**: the block stands still and each of its direct inner blocks moves in as it comes up itself. Those
  that come up together, such as a row of cards, go 80ms apart, and none waits over 400ms. In a Query Loop its cards do. An inner block with a reveal of its own keeps that. An inner block that prints
  several elements, such as a synced pattern, moves its first.
- **Also when the page opens**: a block already on screen moves in too. Without it such a block stands still. It is not on an
  image or a gallery, and of a Cover, a Media and Text and a hero only the words move. In a block that has it, it does nothing on
  the blocks inside: only the outer one moves as the page opens. It works in a block theme, where WordPress
  puts the sheet in the page's head; in any other theme such a block stands still.

Inside a carousel, a modal or a drawer the setting is not offered, and a saved one does nothing. The movement does not show in the editor.

**One level moves at a time.** In a block that waits or moves, a block with a reveal of its own stands in its place at full strength, so
words are never fainter or lower than one block makes them. Once the outer block is in its place, each block in it that the visitor has
yet to reach waits for its own turn: a tall section that reveals still has cards that reveal further down.

**A block is never lost.** The page is printed with every block in its place, and only the script holds one back, when it is
below the window as the page opens, or as the block around it comes to its place. It is shown at once when the focus or the address goes to something in it, when a visitor
jumps past it, in print, under reduced motion, with scripts off, and when the script fails. It starts no lower than there is room for
in what cuts it off (`overflow: hidden`, a Cover) or scrolls it, so with no room under it a rise only fades. If the page changes and a
block is cut off after all, the next scroll shows it. In a closed tab or accordion answer a block waits, and fades in when it is opened.

- While a block waits or moves, something `position: fixed` inside it stands by the block and not by the window, and in a block that starts
  at a strength of 0 it cannot be seen until the block is reached. Put a chat button or a sticky call to action outside such a block.
  `position: sticky` is not changed, and at the end nothing of the movement is left on the block.
- Where the page's body scrolls and not the window (`html { overflow: hidden }` with a body that has a height), a block a visitor jumped past
  is not shown at once: it moves in when the visitor comes back to it.

**The setting** is the attribute `corexReveal`, kept in the block's comment and never in its HTML, so a page stays valid with
corex-ui off: `{"effect":"rise","inner":true,"open":true}`, with `fade` or `rise`. A site changes which blocks have it with the filter `corex_reveal_blocks`:

```php
add_filter( 'corex_reveal_blocks', static fn ( array $blocks ): array => [ ...$blocks, 'acme/card' ] );
```

Add the filter before `init`, when blocks are registered. The page has `data-corex-reveal` on the block's first tag, with the words of
its setting (`fade` or `rise`, then `inner`, then `open`), and `data-corex-reveal-turn` on each inner block that takes a turn, with
how many come before it. The sheet (2.6 KB) and the script (5.8 KB) load only on a page with such a block.

| Token (`settings.custom.reveal`) | Default | What it sets |
|---|---|---|
| `distance` | spacing 40 (`1.5rem`) | How far down a rise starts, a CSS length of 0 or more and no percentage. Less where the page, or what cuts the block off, ends sooner |
| `opacityStart` | `0.9` | The strength a block starts at, from 0 to 1. As the page opens it is never under 0.3 |
| `duration` | `500ms` | How long a block moves, in `ms` or `s`. `0s` turns every reveal off |
| `easing` | `cubic-bezier(0.2, 0, 0, 1)` | Any CSS easing |
| `stagger` | `80ms` | The time between two inner blocks that come up together |
| `staggerMax` | `400ms` | The most an inner block waits |
| `threshold` | `0.15` | How far a block has to be up before it moves: this share of the window's height, or this share of the block in view, whichever is first |

No block takes over 4.5 seconds, its wait counted, whatever is set: on scroll and as the page opens. A class or a block style sets one of them for a
block, as `--corex-reveal-distance`, `--corex-reveal-opacity-start` and so on, on the block itself. A value the script cannot read is
the default.

**Choosing `opacityStart`.** A visitor can stop scrolling with the top of a block showing at the foot of the screen, before it moves.
At 0.9 CoreX's text still has 4.5:1 there. A start above 0 and below what holds 4.5:1 leaves weak text that a reader can rest
on. Pick 0, or a value whose contrast you have checked.

## Block styles (spec 054)

Appearance-only variants registered via `register_block_style()` (no new blocks) on core blocks, in one
token-only stylesheet that loads with the block: **Card** / **Section** / **Empty state** (`core/group`),
**Striped** (`core/table`), **Secondary** / **Ghost** (`core/button`). Plus a `.corex-skeleton` loading
utility. See the [gap analysis](../../docs-app/src/content/docs/design-system/gap-analysis.md) for why these are
styles, not blocks.

## Section patterns

Under the **Corex** inserter category: **hero, features, call-to-action, testimonial, contact**, plus the spec-054
**section-header, content-split, stats, FAQ, latest-news**. The contact pattern composes the `corex/form` contact
block (spec 007); stats/FAQ compose `corex/stat`/`corex/accordion`, the FAQ with three
questions as accordion items; news is a Query Loop of the three newest posts. Every pattern is styled
only with `theme.json` presets (color slugs + `var:preset` spacing), uses logical CSS (RTL-correct), is
translation-ready, and is intentionally **neutral** — a client brand restyles it via `brand.json` with no markup
edits.

## Design Language System

`Corex\Ui\DesignSystemCatalog` enumerates the full six-category taxonomy (Foundations, Components, Blocks,
Patterns, Templates, Guidelines) with a `mechanism` per entry, **drift-checked** against the real registered
`corex/*` blocks. Full documentation: the docs-app [Design System section](../../docs-app/src/content/docs/design-system/).

`Corex\Ui\ApprovedComponentInventory` (spec 068) records the approved **Blocks & Components** design inventory —
33 content / 8 WooCommerce / 13 admin / 23 core-UI items — each with its design status and the real delivery
`resolution` that ships it (a `corex/*` block, block style, pattern, admin/runtime stylesheet selector, or an
allowed deferral). A reconciliation test proves every non-deferred item points at an artifact that exists, so
no component can be claimed that the framework does not ship. The admin `.corex-toast` (transient save
confirmation) and `.corex-tooltip` (accessible supplemental affordance) primitives ship token-only in the
corex-core admin shell.

## Manifest

`UiManifest::describe()` enumerates the dynamic blocks (read from their `block.json` files, so it
cannot drift) and the section patterns with their category — for kits/tooling (spec 010) to discover
and compose.

## Tests

```bash
composer test   # headless: dynamic-block renders, token-only assertion, manifest
```

> Block/pattern **registration** and token-only/accessibility structure are covered headlessly.
> The **editor/visual** validity of the pattern markup should be confirmed in a browser.
