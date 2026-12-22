# Feature Specification: CoreX's product site, one landing page

**Feature Branch**: `spec/154-product-site` (the spec). The site is built in its own repository (FR-001)

**Created**: 2026-12-22

**Status**: The drawing was approved by the owner on 2026-12-22, as drawn (DECISIONS #772). Built after spec 124's slices
8 to 11, in its own repository, which waits for the owner's word on whether it is private or public

**Input**: DECISIONS #620, step 3 of ROADMAP §13 "Public hosts": `corex.mustafashaaban.com` is CoreX's product site,
built with CoreX. The planning workspace's story US-DOC-04 asked for a landing page inside the docs site; #620 gave it
its own host, and the story's other criteria are used here.

**Design source**: a Design on the CoreX design system in Claude Design, private to the owner:
https://claude.ai/artifact/4gmUfjHo3xDarXgXhNvXZR. It uses the approved visitor kit
(`design/handoffs/visitor-kit.md`). After approval the hand-off goes in `design/handoffs/`, as for every design.

## Why this spec exists

Someone who hears of CoreX has two places to look: the repository and the documentation. Both serve a person who has
already decided to try it. Neither says in a minute what CoreX is, who it is for and what works today.

The page is for **agencies and freelance developers who build client sites on WordPress**. A site owner who arrives
finds the section about the inbox.

### What was measured (`main` at `6940db66`, 2026-12-22)

- **A site cannot live in this repository.** `.github/repository-ownership.json` gives `sites/**` to the client, and
  `docs-app/src/content/docs/guides/updating-a-client-site.md` promises that no framework release ships a file under
  `sites/`. `sites/corex-site/` committed here would reach every client by their next merge. So #620's folder name
  stands, inside a repository of its own (FR-001).
- **The theme does not follow the visitor's dark setting.** Dark is a style variation (`theme/styles/dark.json`), and
  no theme file has `prefers-color-scheme`. The site needs both themes, so its child theme adds it (FR-021).
- **Two languages have a seam, not a feature.** `Corex\Blocks\Languages\LanguageSource` can be bound by a site;
  CoreX ships only `WordPressLanguageSource`, which reads WordPress alone (FR-030).
- **CoreX prints no share picture and no structured data on a page** (no `og:image` or `application/ld+json` in the
  plugins, add-ons or theme). `hreflang` is on the language switcher's links only, not in the page's head. The site
  adds its own (FR-040).
- **The code in the hero is real.** `ContactForm.php` on the page has the shape of
  `plugins/corex-forms/src/Forms/ContactForm.php` and of the guide "Create a form".
- **The last release is v0.48.1.** The page's list of what is ready is `PROJECT-STATUS.md` on that date.

## The page

One page in two languages, in this order. The words are in the drawing, in English and Arabic.

| # | Section | What it says |
|---|---|---|
| 1 | Header | Four links down the page, the documentation, the other language, Get started |
| 2 | Hero | "Build client sites on a structured WordPress", one definition beside the form it makes, and four facts |
| 3 | What you get | Six cards: the client site, forms, tokens, email, security on the route, the launch check |
| 4 | How it works | The five steps of a request |
| 5 | Updates | What is the client's and what is CoreX's |
| 6 | Spec first | The files a site starts with, read by people and by coding agents |
| 7 | The inbox | What the client's own team gets, with a picture |
| 8 | Two directions | One block in English and in Arabic |
| 9 | Where it stands | Ready, partly built, planned; and that CoreX is before 1.0 |
| 10 | Start | Four steps and the commands |
| 11 | Questions | Five |
| 12 | Get started, footer | The one brass band, then the links |

**Not on the page:** a price, a plan, a sign-in, a marketplace, a customer's name or quotation, a count of users, a
newsletter form, or a contact form.

## User scenarios

### User Story 1: a developer decides whether to try CoreX (P1)

**Independent test:** open `/` at 1280px and at 375px with scripts off, and read it to the end.

1. **Given** a developer who has not heard of CoreX, **when** the page opens, **then** the first screen says what it
   is and who it is for, and offers Get started.
2. **Given** any of the page's Get started buttons, **when** it is pressed, **then** the documentation's
   getting-started page opens. The words are the same each time.
3. **Given** the section "Where it stands", **when** it is compared with `PROJECT-STATUS.md` of the release the page
   names, **then** no part is shown as further along than the file says.
4. **Given** the commands in "Start", **when** they are run in order on a clean machine that has the tools the page
   lists, **then** a client site exists.

### User Story 2: an Arabic reader reads the same page (P1)

**Independent test:** open `/ar/`, and compare its sections with `/`.

1. **Given** `/ar/`, **when** it opens, **then** `<html>` has `lang="ar"` and `dir="rtl"`, every section of `/` is
   there in Arabic, and code stays left to right.
2. **Given** either page, **when** the other language is chosen in the header, the phone menu or the footer, **then**
   the same page opens in that language.
3. **Given** the Arabic page is about to go public, **then** a person who reads Arabic has read it.

### User Story 3: motion explains and never interrupts (P2)

**Independent test:** record the hero and the request path, with and without reduced motion.

1. **Given** the page opens, **then** the hero plays once in 3 seconds: each field's five lines are marked as the field
   appears. Nothing below the panel moves.
2. **Given** half of the request path is in view, **then** the line runs through its five steps once in 2 seconds, in
   the reading direction.
3. **Given** reduced motion, scripts off, or print, **then** both show their last frame and nothing moves.
4. **Given** the tab is hidden while one plays, **then** it waits and goes on when the tab is back.

### User Story 4: the owner changes a fact in one place (P2)

**Independent test:** change the release in the site's settings and look for the old one on both pages.

1. **Given** a new CoreX release, **when** its number is changed once, **then** the hero and the commands on both pages
   show it.

## Requirements

### Where it lives

- **FR-001** The site is a client site like any other: its own repository, made from a CoreX release as "Update CoreX
  in a client site" says, with `sites/corex-site/` made by `wp corex make:site`. Nothing of it is committed to this
  repository.
- **FR-002** It changes no framework file. What the page needs and CoreX lacks is a CoreX change with its own spec, or
  the site's own code. Known today: the code panel and the request path (site blocks), dark by the visitor's setting,
  the second language, and the tags of FR-040.
- **FR-003** It is served by the owner's server on its own WordPress, in Coming soon mode until the owner has seen it
  there. It goes live after the staging host of spec 131.

### Design

- **FR-010** The page is built from the visitor kit's components with CoreX's tokens. The new pieces are the ones in
  the drawing: the code panel, the hero's panel, the request path, the file list, the two owner cards.
- **FR-011** The logo is the approved set in `plugins/corex-config/assets/brand/`, not redrawn, and its link is named
  "CoreX home".
- **FR-012** The picture of the inbox is taken from an install with invented data, in both themes and both languages.
  It holds no real name, address or client. It is retaken when that screen's design changes.
- **FR-020** The page works at 375, 768 and 1280px with no sideways scrolling of the page. A long command scrolls
  inside its own panel.
- **FR-021** Light and dark follow the visitor's device. The dark values are the parent theme's, read from
  `theme/styles/dark.json`, not copied by hand.
- **FR-022** WCAG 2.2 AA: one `h1`, text at 4.5:1 or better, a skip link, visible focus, and targets of 44px on a
  phone. The hero's drawn form is a picture of a form: it is hidden from assistive technology and holds no control.
- **FR-023** The Copy button says "Copied" for two seconds and announces it. If the browser refuses, it says "Select
  and copy" and selects the text. With scripts off there is no button.

### Languages

- **FR-030** `/` is English and `/ar/` is Arabic, two pages of one WordPress, with no translation plugin. The site
  binds its own `LanguageSource`, so CoreX's language switcher lists both.
- **FR-031** The Arabic is written as Arabic and read by a native reader before it is public.

### Found and shared

- **FR-040** Each page has its own title, description and canonical address, `hreflang` links in its head to both languages,
  the share picture in its language (drawn), and structured data for the software and the questions that says only what the
  page shows.
- **FR-041** The questions and answers are in the page's HTML, in `details`, so they are read with scripts off.
- **FR-042** In Coming soon mode the site asks search engines to stay away.

### True and light

- **FR-050** Every claim names its source in the site's spec folder: a file, a guide or a command, checked for the
  release the page names. A claim with no source leaves the page.
- **FR-051** The release, the licence, the WordPress and PHP versions and the outside links are kept in one place and
  printed from it.
- **FR-052** No request leaves the site's own host: no outside font, script, counter or picture.
- **FR-053** The motion is CSS with a small script loaded on this page alone.

## Success criteria

- **SC-001** Five developers who have not seen CoreX each say, after one minute on the page, what it is and who it is
  for. Fewer than four right means the hero is rewritten.
- **SC-002** On a mid-range phone profile: largest contentful paint under 2.5 seconds, layout shift under 0.05, and no
  more than 150 KB of CSS and script over the wire.
- **SC-003** Axe finds nothing on either page, in either theme.
- **SC-004** The commands of "Start" are run on a clean machine for every release the page names.

## Slices

Each is one pull request in the site's repository. None starts before the owner approves the drawing.

1. **The site and its frame:** the repository, `make:site`, tokens, dark by the visitor's setting, header, phone menu,
   footer, both languages (FR-001 to FR-003, FR-011, FR-021, FR-030).
2. **The page's words and still sections:** everything but motion, with the claims list (FR-010, FR-012, FR-020 to
   FR-023, FR-031, FR-041, FR-050 to FR-052).
3. **Motion:** the hero and the request path (FR-053, User Story 3).
4. **Found and shared, then open:** FR-040, FR-042, the measurements of SC-002 and SC-003, and the change from Coming
   soon to Production by the owner.

## What it waits for

- **The owner's approval** of the drawing and this spec.
- **A new repository**, which the owner creates or tells a session to create.
- **The staging host** (spec 131), which waits on the owner's server details.
- **The admin's approved screens**, for slice 2's picture alone. Slice 1 needs none of them.

## Questions for the owner

1. **The drawing:** approve it, or say what to change.
2. **The site's repository:** private or public? Recommended: private, as the client sites are. The page is public
   either way.
