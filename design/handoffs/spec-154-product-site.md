# Spec 154: CoreX's product site, one landing page

Approved design-to-engineering handoff for [spec 154](../../specs/154-product-site/spec.md). The page is built from the
[visitor kit](visitor-kit.md) and adds the five pieces of section 3. It is built in the site's own repository, not here.

## Approval evidence

- Drawn in Claude Design, private to the owner: <https://claude.ai/artifact/4gmUfjHo3xDarXgXhNvXZR>, on 4 pages: English
  and Arabic at 1280, phone and tablet, then motion, states and the shared picture.
- Approved by the owner as drawn on 2026-12-22 ("Approve all three", DECISIONS #772).
- The site's repository is private and separate, on the owner's word of 2026-12-23. The page is public either way.

The words of every section, in both languages, and the styles of the new pieces are copied into that repository from the
drawing's source. This file holds the structure, the measures and the rules.

## 1. The page, in order

| # | Section | Ground | Kit parts | Heading |
|---|---|---|---|---|
| 1 | Header | page | SiteHeader, ghost and strong buttons, small | none |
| 2 | Hero | dark band | Hero, centred; hero panel; facts line | Build client sites on a structured WordPress |
| 3 | What you get | page | FeaturesGrid, 3 across, icon tiles | The parts every client site needs |
| 4 | How it works | quiet grey | request path | Every request takes the same path |
| 5 | Updates | page | two owner cards, standalone link | Take a release and keep your work |
| 6 | Spec first | quiet grey | ContentSplit, file list | Write it down, then build it |
| 7 | For your client | page | ContentSplit, checklist, media | One inbox for every form |
| 8 | Two directions | quiet grey | two Cards | Arabic and English from one block |
| 9 | Where it stands | page | FeaturesGrid, Badge | What works today, and what is still open |
| 10 | Start | quiet grey | ProcessSteps, code panel | From an empty folder to a client site |
| 11 | Questions | page | Accordion, boxed, the first one open | Before you try it |
| 12 | Get started | brass band, tight | CallToAction | Start your next client site |
| 13 | Footer | page, with a line | SiteFooter | none |

- Header links: What you get, How it works, Updates, Questions, Documentation. Then the other language, by its own name,
  and "Get started". From 782px down they are in the menu, and the button is the menu's last row.
- "Get started" is the same words and the same address in the header, the hero, the menu and the brass band.
- The hero's second button is "See the code on GitHub". The brass band is the only one on the page.
- The facts line: the release, the licence, WordPress 7.0+, PHP 8.3+. They come from one place (FR-051).

## 2. What must be read again when it is built

The drawing was made at v0.48.1. These are claims, so each is checked against the release the page names (FR-050):

- The three lists of "Where it stands", against `PROJECT-STATUS.md`.
- The commands and the tools of "Start", run on a clean machine (SC-004).
- `ContactForm.php` in the hero, against the guide "Create a form".
- The picture of the inbox. The drawing holds a placeholder there. The picture is taken from an install with invented data
  once the redesigned inbox is built, in both themes and both languages (FR-012).

## 3. New pieces

Values are the kit's tokens. Sizes written out here are the drawing's.

### 3.1 Code panel

Left to right in both languages. A bar 44px high with the file's name, then the code, 13px on 1.6 (11.5px on a phone).
Raised band ground, a hairline edge, 16px corners. Keywords use the band's link colour, and comments its soft ink. A long line
scrolls inside the panel, which takes the keyboard's focus and has the file's name.

"Copy" is in the bar of the commands only. After a press it says "Copied" for two seconds and announces it. If the browser
refuses it says "Select and copy" and selects the text. With scripts off it is not there.

### 3.2 The hero's panel

One panel, two halves: the definition at 1.15 parts and "The form your visitor sees" at 1 part, on the large shadow. At 768px
and below the form is under the code. The form is a picture: hidden from assistive technology, with no control in it. It
ends with "The browser and the server check the same rules".

### 3.3 The request path

An ordered list of five: Request, Checks, Controller, Service, Repository, each with one sentence. A 2px brass line joins
16px dots. In a row at 1280. At 768px and below it runs down the start side.

### 3.4 The file list

`specs/`, `AGENTS.md`, `PROGRESS.md`, `DECISIONS.md`, each with one line, between hairlines. The name's column is 192px. On a
phone the line goes under the name.

### 3.5 The two owner cards

"Yours", with the accent badge: the site's three folders. "Ours", with the plain badge: the framework's. Paths stay left to
right, and sit at the start side in Arabic.

## 4. Motion

| Piece | When | What | Length |
|---|---|---|---|
| Hero | Once, when the page opens | Each field's five lines are marked while the field rises 8px into place; the button and the note come last | 3s |
| Request path | Once, when half of it is in view | The brass runs through the five steps in the reading direction | 2s |

The hero's panel has its full height from the first paint, so nothing under it moves. Reduced motion, scripts off and print
show the last frame. A hidden tab waits.

## 5. Phone and tablet

Side space is 20px at 375. Sections have 64px above and below there. Every link and button is 44px high. Main buttons are full
width. Cards, the two halves of a split and the two directions go under one another. At 768 the menu replaces the links.

## 6. Shared picture

1200 by 630, in each page's language: the dark band, the lockup, the page's heading at 76px and the address. No picture of a
screen and no version.

## Arabic, accessibility, measurement

- The Arabic is a draft until a native reader has read it (FR-031). Commands, file names and versions stay left to right.
- "Skip to content" is the first stop of the keyboard. One `h1`; each section has an `h2`. Questions are `details`.
- Built, each section is measured against the boards at 375, 768 and 1280, light and dark, in both directions, then recorded
  once for the owner.
