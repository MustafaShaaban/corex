# Article Parts Handoff (spec 150, design 150-D2)

**Status:** Approved

**Approved:** 2026-12-23, by the owner, as drawn: shown the choices and the boards of designs 149-D4, 150-D1 and 150-D2, and asked "Do
you approve the three CoreX drawings as drawn (filters, floating bar, contents list and author), or which numbers should
change?", the owner answered "Yes, all as drawn" (DECISIONS #805).

**Drawn:** 2026-12-22

**Design source:** a Design on the CoreX design system in Claude Design, private to the owner:
https://claude.ai/artifact/RQJQkLkUCw7wA6TS36tPeZ#page-n2. The boards stay on the owner's private canvas; the repository
keeps no design-tool export.

**Engineering target:** `specs/150-page-parts/spec.md`, slices 4 and 5 (FR-040 to FR-053). Gap G-017 of the Blackstone gap
programme; DECISIONS #761 and #762.

## Scope

Five boards: the list beside the text with the author box after it, the phone with the list closed, open in the dark theme
and open in Arabic, and the choices drawn both ways.

- **The contents list** is made from the article's own headings. Beside the text it is a thin line with a 3px brass mark (`lineMark`) at
  the heading being read, which is also darker and bolder.
- **On a phone** it is one closed line, 48px tall (`foldedHeight`), above the text. It opens in place; its links are 44px tall.
- **The author box** is a quiet grey box: a round 64px picture (`pictureSize`), the name, the job title, a short text and the links. What an
  author does not have is left out.

## What the owner chose: as drawn

| | As drawn | The other way |
|---|---|---|
| 1. The look of the list | a thin line with a brass mark | a card with a border |
| 2. Minutes left | not shown until a site turns it on | shown on every site, under the title |
| 3. The author | a quiet grey box | no box, only a line above |

## Already approved, and not drawn again

The line under an article's title (picture, name, date, reading time) and the related cards: `visitor-kit.md`,
BlogPostPage and BlogList.

## Measured

In Chromium, Firefox and WebKit, at 320 and 375px for the phone boards and 1280px for the others: no sideways scroll, no
text outside its box, lowest contrast 5.6 to 1. The author's links are 28px tall, above the 24px WCAG 2.2 asks. Not checked:
a real phone, a screen reader, the Arabic words by a native reader.
