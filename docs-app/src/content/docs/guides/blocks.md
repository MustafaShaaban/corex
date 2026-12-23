---
title: Create a block (CLI)
description: Scaffold a complete, registered, working dynamic block with one command.
---

Every Corex block is **dynamic**: its markup is produced server-side by a PHP renderer. How
the editor draws it follows one rule (DECISIONS #656):

- **A static block is edited in place.** Its editor draws the same elements as the page, and
  its text is typed on the canvas. Its `parity.json` proves it: two tests draw the block in
  the editor and on the page and compare both trees with it.
- **A block that shows records keeps a server render.** A list of posts, a trail or a form
  previews its server render with `<ServerSideRender>`, inside the block's wrapper and inert.

Every `block.json` says which, in `corex.editor`: `in-place`, `records`, `none` (a block with no
editor, such as the assistant) or `pending` (a framework block whose turn has not come; only the
blocks on the gate's waiting list may say so). For the framework's own blocks, a test fails a
block that breaks its rule. One command scaffolds either of the first two shapes.

## Scaffold

```bash
wp corex make:block TeamMember --path=wp             # edited in place
wp corex make:block LatestNews --records --path=wp   # shows records
```

This writes, under your app's `Blocks/` directory:

```
Blocks/
  team-member/
    block.json     # apiVersion 3, category "corex", editorScript + style wired,
                   #   a title attribute, the anchor and a top and bottom
                   #   margin supported,
                   #   corex.renderer → App\Blocks\TeamMemberRenderer,
                   #   corex.editor → in-place (records with --records)
    index.js       # registerBlockType; the title typed on the canvas with RichText
                   #   (--records: <ServerSideRender> inside <Disabled>)
    parity.json    # the tree the editor and the page both draw (not with --records)
    style.scss     # theme.json tokens and logical properties only
  TeamMemberRenderer.php   # implements Corex\Blocks\BlockRenderer
```

The slug (`team-member`), title, block name (`<prefix>/team-member`), CSS class, and
renderer FQCN are all derived from the name.

## Build

```bash
npm run build       # compile index.js + style.scss → build/blocks/
# or: npm run start (watch mode)
```

After building, the block registers with an editor script and renders server-side. The
PHP renderer is where you produce escaped markup. It prints one root element; what an editor
sets on the block (its anchor, an extra class) is added to that root for you:

```php
final class TeamMemberRenderer implements BlockRenderer
{
    public function render(array $attributes, string $content, object $block): string
    {
        $title = trim((string) ($attributes['title'] ?? ''));

        if ($title === '') {
            return '';
        }

        return sprintf(
            '<div class="%1$s"><p class="%1$s__title">%2$s</p></div>',
            esc_attr('corex-team-member'),
            wp_kses_post($title)
        );
    }
}
```

When you add an element to the renderer, draw it in `index.js` too and add it to
`parity.json`. The framework's parity tests cover the framework's blocks only (they search
`plugins/` and `addons/`). A block `make:block` writes into your app or client plugin is checked
by a test of your own that calls `@corex/build-tools/parity`:

```js
const {
	blockIn,
	editorParityProblem,
	gateFailures,
	installStandIns,
} = require( '@corex/build-tools/parity' );

installStandIns( jest );

test( 'the team member block meets the editor standard', () => {
	const folder = `${ __dirname }/../src/Blocks/team-member`;

	expect( gateFailures( blockIn( folder ) ) ).toEqual( [] );
	expect( editorParityProblem( folder ) ).toBe( '' );
} );
```

## Why a build is required

A dynamic block still needs editor-side `registerBlockType()` or WordPress shows
*"Your site doesn't include support for this block."* The `index.js` provides it; the
build compiles it (and an auto-generated RTL stylesheet). See
[Troubleshooting](/troubleshooting/) if the editor still complains.

## The built-in `corex/*` library

The `corex-ui` add-on ships a set of ready-made dynamic blocks under the **Corex** inserter
category — all server-rendered, token-only, and RTL-correct:

| Block | Renders |
|---|---|
| `corex/posts` | Retired (see [Lists of records](#lists-of-records)): recent posts as accessible linked cards (bounded count) |
| `corex/breadcrumbs` | An accessible breadcrumb trail |
| `corex/copyright` | The current year + site name |
| `corex/stat` | A single statistic: value, label, optional description. The value can count up when a visitor scrolls to it |
| `corex/testimonial` | A quote with attribution (`<figure>`/`<blockquote>`/`<figcaption>`) |
| `corex/pricing` | A pricing card — plan, price, features, optional CTA |
| `corex/accordion` | Questions that open to show their answers, each an accordion item whose answer holds any blocks; native `<details>`, no JavaScript |
| `corex/hero` | A page hero: eyebrow, heading, subheadline, one or two actions, and a picture or a silent video behind the text or beside it |
| `corex/cta` | A call-to-action banner — heading, supporting line, button |
| `corex/team` | A responsive grid of team members — photo, name, role, bio |
| `corex/gallery` | A responsive image gallery from the media library, with captions |
| `corex/tabs` | Tabs that each hold any blocks: a tab list on wide screens, an accordion or tabs on phones, every panel in order without JavaScript |
| `corex/carousel` | A row of your own slides, which hold any blocks, of posts from the site or of pictures, one to six in view, moved by swipe, keyboard, arrows and dots; every slide in reach without JavaScript |
| `corex/modal` | A button that opens a dialog holding any blocks; without JavaScript the content is in the page |
| `corex/drawer` | A button that opens a panel on one side of the window, holding any blocks; without JavaScript the content is in the page |

Together these are enough to build a full landing page — **hero → stats → team → gallery → cta** —
entirely from Corex blocks, with no theme code. (A "stats grid" is just several `corex/stat` blocks
inside a columns/grid container.)

## Lists of records

A list of posts, projects or any other post type is WordPress's own **Query Loop**: its card patterns, its pagination
and its "No results" content. CoreX adds one thing to it, in the inserter as **Chosen records**.

**Chosen records** lists the records you pick by hand, in the order you set. In the block's settings, choose the post
type, search by title, then use the buttons beside each record to move it up, move it down or remove it. The canvas
shows what the page will show.

- Only published records without a password are listed, for every visitor and for you. When a chosen record is
  unpublished, protected by a password or deleted, the page leaves it out and the panel names it and says why.
- With nothing chosen, the page shows the loop's "No results" content, never the latest posts.
- A list holds up to 100 records and shows them all: it has no pages, and sticky posts and the page's own query do not
  change it.
- "Change design" keeps the records. The new design is a pattern, so WordPress shows the list's settings again after
  "Edit pattern". An existing Query Loop becomes one of chosen records from its own settings and
  keeps its post type.

A plug-in can change what such a list shows. The filter gets the ids, the post type and the block (`null` when the
editor asks over REST):

```php
add_filter( 'corex_chosen_records', function ( array $ids, string $post_type, ?object $block ): array {
	return array_diff( $ids, my_hidden_ids() );
}, 10, 3 );
```

The ids it returns pass the same checks as an editor's own choice, so it cannot list a draft.

A pattern can fix the post type of its list: give its Query Loop `"namespace":"corex/chosen-records"` and, in `query`,
`"corexChosen":[]` and `"corexLockPostType":true`.

`corex/posts` and the portfolio kit's `corex/projects` are **retired**. They are not in the inserter any more, and a page
saved with one shows what it always showed. In the editor, press **Replace with a Query Loop** in the block's toolbar to
turn it into a Query Loop with the same records, count and look. Nothing changes until you press it.

## Inline editing (modern, in-canvas)

The component blocks (`stat`/`testimonial`/`pricing`/`hero`/`cta`/`team`/`gallery`) are edited **inline on the canvas**: you type the heading, quote, price, or panel text
directly into the block like a modern page builder (not only in the right sidebar). They stay
**dynamic**: the text lives in block attributes, `save` returns `null`, and the PHP renderer
produces the markup from those attributes (so the editor and the front end share one source of
truth). Rich text (bold, italic, links) is preserved safely with `wp_kses_post`. Repeatable lists
(pricing features, team members, gallery images) are added and removed as inline rows.

A **stat** can count up (spec 149): turn on **Count up** in its side panel. It is off by default. The value then counts from
zero, in 1.2 seconds, when a visitor scrolls to it. A figure already on screen when the page opens stands still, and so does
every figure for a visitor who asks for less motion, with scripts off and in print. Only a number counts, with a sign or a
short unit if you like: `120+`, `1,300+`, `99.9%`, `$2.5M`, `٩٩٫٩٪`. Anything else, such as "24/7" or "Over 120 projects",
is shown as you typed it. A number drawn by a gradient counts in its text colour, and has its gradient again at the end. To count a figure that is already on screen when the page opens, such as one at the top of the page,
turn on **Also when the page opens**, which appears under **Count up**. A visitor may see the final value for a moment before
that count, a little longer on a slow connection. The editor always shows the final value; look at the page to see the count. A theme sets the time,
the easing and the share in view with the tokens `settings.custom.countUp.duration`, `easing` and `threshold`. A site's own
block can count too: see "Figures that count up" in `addons/corex-ui/README.md`.

### Blocks that move in

Most blocks have a **Reveal** panel in the side panel (spec 149): WordPress's Group, Cover, Columns, Media and Text, Image, Gallery
and Query Loop, and CoreX's own. It is off by default. Choose **Fade** or **Fade and rise**, and the block moves into its place
once, when a visitor scrolls to it. The editor always shows it in its place; look at the page to see it move.

- **Inner blocks one after another** moves the blocks inside, or the cards of a Query Loop, each as the visitor reaches it. Those in
  one row go a moment after each other.
- **Also when the page opens** moves a block that is already on screen. Use it for the top of a page. A picture behind or beside
  the words stays still.

A block inside another can have a movement too. They never move together: the inner one waits until the outer one is in its place.

A block shows at once for a visitor who asks for less motion, with scripts off and in print. The panel is not there inside a carousel,
a modal or a drawer. A theme sets the distance, the time and the rest with the tokens `settings.custom.reveal.*`; a developer adds
the panel to a site's own block with the filter `corex_reveal_blocks`. See "Blocks that reveal" in `addons/corex-ui/README.md`.

### The hero

The hero has more to set in the side panel (spec 136):

- **Layout.** Centered puts the picture behind the text. **Split** puts it beside the text, in a 4 by 3 frame, and
  under it where two columns do not fit (under 928px). Give a Split hero the wide or full width.
- **Text position**, Center or Start, when the layout is Centered.
- **Second action**: an outline button or a text link. Each action is drawn only when its words and its address are
  both set.
- **Scrim**: a dark layer between the picture and the text, Light (75%), Medium (82%) or Strong (90%). Under one
  the hero takes the colours of the dark band. With CoreX's own colours the text, the button's edge and the focus ring
  then hold WCAG AA contrast whatever the picture is. A brand with band colours of its own checks them over a white
  picture, Light first: a link colour that passes under Medium can fail under Light. With no scrim the editor warns that the text may not be readable.
- **Background video**: a WebM file, an MP4 file or both, from the media library.

With none of these set a hero is drawn as it always was.

A picture chosen from the media library is printed with its width, its height and its sizes, so a phone can be
sent a smaller file. Where Corex Media serves a WebP, every screen is sent that file, which is made in the full size
only. The page's first hero with a picture loads it at once with a high priority; later ones are lazy. One set by its
address alone, as in a pattern, still works.

A **background video** plays over the hero's picture, behind the text or in Split's frame. The picture is its poster:
the page is printed with it and the visitor sees it first, so choose a frame of the video. With no picture no video is
drawn, and the editor says so. The video is silent, repeats, and has a **Pause** button in the corner, last in the
hero's keyboard order. It is asked for once the page has loaded and the hero is in view, and never:

- under reduced motion;
- when the visitor's browser saves data, or calls the connection `slow-2g`, `2g` or `3g`. A browser that says nothing
  of the connection, such as Safari or Firefox, is sent the video;
- with scripts off.

The poster then stays, with no button; so it does when the file cannot play. The script and the style of the video load
only on a page with such a hero, and the video is not counted as the page's largest paint. Out of view, in a closed
dialog, a hidden tab or a slide that is not shown, the video waits, and it plays on after unless the visitor pressed
Pause. One format is enough; with both, WebM is tried first. Keep the file small: every visitor who sees it downloads
it. A hero with a video behind its text keeps room under its content for the button: the button's height, and your
theme's spacing step `40` under it and over it, or step `80` where that is more. With CoreX's own spacing it is 96px. A
bottom padding set on the block replaces that room, so set no less.

The hero has a **slot** for a site's own block, such as a rotating headline: what it holds stands in place of the
headline and the text, between the eyebrow and the actions, in every layout and under the scrim. No block can go there
until the site names it:

```php
add_filter( 'register_block_type_args', function ( array $args, string $name ): array {
	if ( 'corex/hero' === $name ) {
		$args['allowed_blocks'] = [ 'acme/scenes' ];
	}

	return $args;
}, 10, 2 );
```

The filter runs when the block is registered, so add it before `init`. The block takes the scrim's colours through the
theme's own tokens; one that sets colours of its own is the site's to check.

The accordion holds blocks instead (spec 136). Each question is a **Corex Accordion item** inside
it: you type the question where it stands, and its answer holds any blocks, such as paragraphs,
lists, images and buttons. Add an item with the accordion's appender, and move or remove one as any
block. In the editor every item is drawn open, so its answer stays in reach, and pressing or typing
in a question does not close it. The accordion's settings, in the side panel: **Open one at a time**
(off by default), which gives the items one `name`, so opening a question closes the open one, with
or without scripts; and **Question heading level** (none by default, or 2 to 6), which makes each
question a heading of that level for the page outline. A question with no answer, or only an empty
paragraph, opens to nothing on the page, and an item with no question is not printed. An accordion
saved before it held blocks as a list of questions and answers still prints them, and becomes
accordion items the first time it is opened in the editor; one saved in the older text shape (one
`Question | Answer` per line) prints nothing until it is opened in the editor, which migrates it.

An item can be **Open when the page loads** (spec 136 slice 10a), a setting of the item, off by default. It
works with or without scripts, and you see it on the page, not in the editor. In an accordion that opens
one at a time, only the first item set to it opens. Such an accordion can also **Always keep one open** (off
by default, shown once **Open one at a time** is on): the first item opens with the page unless another is set
to, and pressing the open question leaves it open, by mouse, touch or keyboard. A screen reader hears that
question as expanded and unavailable. This needs a small script, loaded only on a page that has such an
accordion; without scripts one item still starts open, and a visitor can close it. The script reads the page
once, as it loads: a visitor can also close the open item of an accordion added later. A link to something
inside a closed answer opens that answer, as it does in any accordion. A page prints on paper as it stands:
the open answers, and the questions of the closed ones.

An item can show a **Picture** beside its question (spec 136 slice 10b), chosen from the media library in the item's
side panel; an item has none until you add one. It is a small square at the start of the question, cut from the middle of
the picture, and it stays when the item opens. A press on it opens the item, as anywhere on the line. Leave **Picture
description** empty when the picture is decoration, which it is in most cases: a screen reader then passes over it. Fill it
only when the picture says something the question does not, because the words are read as part of the question. A
picture deleted from the media library is not shown, and the side panel says so. A theme sets its size, corners and space in
`settings.custom.accordion` (`pictureSize`, `pictureRadius`, `pictureGap`).

The tabs hold blocks too (spec 136 slice 6a). Each tab is a **Corex Tab** inside them: you type its
label where it stands, and its panel holds any blocks, such as cards, a pricing group, a table, a form
or an accordion. Add a tab with the tabs' appender, and move or remove one as any block. Each tab has
an address: a link to the page that ends in `#pricing` opens the tab whose address is `pricing`. The
address is made from the label while the tab is new, keeps the letters of any language (an Arabic
label gives an Arabic address), and is kept when the label changes later; it is shown, and can be
written, in the tab's side panel (**Tab address**). Two tabs with the same address get a number added
on the page (`pricing-2`). On the page the tabs are a tab list at and above the theme's navigation
breakpoint (782px in the CoreX theme), or a width of their own that a client theme sets in `theme.json` as
`settings.custom.tabs.breakpoint` (a number of `px`, at least `600px`; it suits a site whose long menu folds
early, since its tabs need less room): the arrow keys move between tabs (reversed right to left), Home
and End go to the first and the last, and choosing a tab changes the address without a step in the
browser's history. Below the breakpoint they are an accordion, one section open at a time. With
scripts off every panel is shown under its label, in order. While the page still waits for the tabs' script,
only the tab that will open takes room, so what stands below does not move when the script arrives. If it has not come
five seconds after the page opened, every panel is back under its label, and a script that comes later still moves the page.
Firefox does not wait: there the page moves when the script arrives. A tab with no label is shown in the editor
so it can be filled, and is not printed.

The first tab is the one that opens. To open another, turn on **Open when the page loads** in that tab's side
panel (spec 136 slice 11a). It is off by default, and turning it on for one tab turns it off for the others of the
same block. On a phone the same tab is the open section, and tabs that advance start from it. An address that ends in
another tab's address, or in the anchor of something inside one, still opens that one. A copy of the tab, or one moved in
from another block, keeps its setting: when two are set, the first opens, until you turn it off for one of them. The
editor shows every panel, so look at the page to see it.

To keep the tabs as tabs on a phone, set **On a phone** in the tabs' side panel to **Tabs** (spec 136 slice
11b). It is **Accordion** unless you change it. A phone is any screen narrower than the breakpoint. The tabs
then stand on one line that a visitor swipes, with the same keys as on a wide screen. The line fades at an
end while there are more tabs that way, a long label goes on to a second or third line, and the chosen tab
is brought into view with a part of its neighbour. The editor shows every tab under its label at any width,
so look at the page to see it. A client theme can change the fade and the most a label takes with the tokens
`settings.custom.tabs.phoneFade` (`0px` turns it off) and `phoneLabelMax`.

Tabs that hold blocks can advance by themselves (spec 136 slice 6b): turn on **Advance by itself** in
the tabs' side panel, and set the seconds each tab stays, from 4 to 60. It is off by default. A **Pause**
button then stands in the row of tabs. Pause stops the tabs until **Play** is pressed, and so does a
visitor who chooses a tab or follows a link to one; the pointer or the keyboard focus inside the block
(in an embedded player too), or a hidden page, only holds them while it lasts, and tabs in a closed
accordion item wait until it opens. Advancing does not change the address. The tabs never
advance, and show no button, for a visitor who asked for less motion, below the breakpoint, or with
scripts off.

When there are more tabs than fit, the row scrolls to the chosen one and shows a part of the next. Tabs
set to full width, or on a background, keep 24px of room at their edges; a padding you set replaces it.

Tabs saved before they held blocks keep printing exactly as
before, a CSS-only radio/label pattern that loads no script, until an editor presses **Convert** in the
notice the editor shows above them: each tab then becomes a Corex Tab holding its text as a paragraph.
Saving the page for another reason leaves them as they were.

The carousel holds blocks as well (spec 136 slice 7). Each slide is a **Corex Slide** inside it, and
holds any blocks, such as a testimonial, an image, a logo, columns or text. The editor draws the
slides one after another in the same row as the page: the arrows and the dots under it go to a slide,
and **Add slide** in the carousel's toolbar puts one at the end; move or remove a slide as any block.
Nothing moves by itself in the editor. The carousel's settings are described below; **Accessible label** is
the name a screen reader gives it. A slide with
nothing in it is shown in the editor so it can be filled, and is not printed or counted. A carousel
inside a slide has its own slides, controls and settings: each moves its own row, never the one
around it or the page. The marked dot is the first slide in view. A carousel saved before slides held
blocks prints its slides as before, and each becomes a Corex Slide holding its text as a paragraph the
first time the page is opened in the editor.

A new carousel asks **What goes in this carousel?** (spec 149 slice 2). It takes one of three: **My own
slides** puts in two Corex Slides, **Posts from the site** a Query Loop and **Pictures** a Gallery. To
change it, undo, or delete what it holds, and it asks again. If a paste leaves a second one in it, the page
shows the first and the side panel says so.

- **Posts from the site**, a Query Loop: each record is a slide, drawn by the blocks of the loop's Post
  Template. Choose its records as in any Query Loop, or by hand with **Chosen records**. The number of slides
  is the loop's number of items; sticky posts are added to it, as WordPress does. The loop's own columns do not apply:
  **Slides per view** does. A heading, page links or any block beside the Post Template stays where it is,
  outside the row, and page links open their page with a full load. With no records the loop's "No results"
  shows, with no arrows or dots.
- **Pictures**, a Gallery: each image is a slide and keeps its alternative text, caption, link and
  **Expand on click**. The gallery's columns do not apply; **Crop images to fit** does. The gallery's caption stands under the row.

In every carousel, the pictures of the slides in view and of the next one load as WordPress decides, and
those further along load as they come near, with their space kept.

A carousel's settings (spec 149 slice 3), in the side panel:

- **Size the slides by**: **How many are in view**, 1 to 6, or **One width**, with as many in view as fit. With **Fit the
  screen**, on for a new carousel, a tablet shows at most four and a phone at most two, and a phone shows one slide and part of
  the next for a carousel of two to four. Turn it off to set a tablet's and a phone's number yourself, under **On a
  tablet and a phone**. **Stack the first slides on a phone** shows that many under each other there, and no others.
- **Advance by itself**: goes to the next slide after a few seconds, 5 unless you set others and never fewer than 4, and from the
  last back to the first. The page shows a **Pause** button. Pause, an arrow, a dot or a swipe stops it until the visitor presses
  **Play**; the pointer or the keyboard on the slides only holds it. It never moves for a visitor who asked for less motion.
- **Where the current slide stands**: at the start, or in the middle.
- **Opening slide**: the slide the page opens on. The order stays.
- **Show the arrows**, **Where the arrows stand** (under the slides or at the sides) and **Show the dots**. There is a dot for
  each place the row can stop. A touch screen shows no arrows.
- **Loop**: the arrows go round. Without it, the arrow at an end is dimmed.
- **Fade the edges**: at the start, the end or both, only where more slides are hidden that way. A phone fades at the end only.

A carousel whose slides all fit shows no controls and does not move. One saved before these settings keeps its look until you change
one of them. Two things about it are new: larger arrows and dots, and the Pause button if it advances by itself.

The modal holds blocks too (spec 136 slice 8a): text, an image, a list, a form, a video. The editor draws
the button and, under it, the open panel, and you type the button's label, the title and the content where
they stand. On the page the panel opens from the button and closes on its close button, on Escape and on a
press outside it, and the focus goes back to the button. When there is more in it than fits the window, the
content scrolls and the title and the close button stay in view.

The drawer is the same block in another place (spec 136 slice 8b): a panel as tall as the window, on one side of
it, with a strip of the page beside it on a phone. **Slide from**, in the side panel, chooses the side. The end,
the default, is the right of a page in English and the left of a page in Arabic; the start is the other. What
follows here of a modal holds for a drawer too.

Closing a modal stops what plays in it. A video or a sound is paused; an embedded player starts from its
beginning the next time the modal opens. CoreX knows a player by WordPress embedding it as a video, by a
permission only a player asks for (`encrypted-media` or `picture-in-picture` in the frame's `allow`), or by
its address (YouTube, Vimeo, Spotify, SoundCloud and others). A frame that asks for the `camera` or the
`microphone` is a call and never a player. Any other frame, such as a map, a captcha, a
payment or a booking, is left as it is, so nothing a person did in it is lost. If a player of another kind
keeps playing, add `picture-in-picture` to its frame's `allow`.

A modal or a drawer inside another opens over it, and closing the outer one closes both. A modal saved before it held
blocks shows its text as before, and the text becomes blocks the first time the page is opened in the
editor. What a visitor never saw of it, such as a script, is not brought over, and in a text of
paragraphs or lists the ids and the inline styles are not kept.

Image blocks (`hero`/`team`/`gallery`) pick from the **media library** (no pasted
URLs), storing `{id, url, alt}` and rendering real `<img>` with alt text + lazy loading.

The **form** block lets you **pick a form from a dropdown** of the registered forms (no more
typing a slug); the list comes from the cap-gated `corex/v1/forms` route.

Each block is a pure `BlockRenderer` — see its generated page in the **Reference**.
