# Feature Specification: Forms that hold: files, conditions, steps, cached pages, routing by an answer

**Feature Branch**: `spec/138-forms-that-hold` (the spec), then one branch per slice

**Created**: 2026-12-23

**Status**: Draft

**Input**: The Blackstone gap programme (DECISIONS #651), wave `v0.52.0` (DECISIONS #701). Gaps G-024 to G-030 and G-064 to
G-068. Planning workspace stories US-VIS-05 (the form's look), US-VIS-06 (a refused file or captcha), US-FLW-09 (conditions)
and US-FLW-10 (steps), whose criteria are used here. Decisions #800 to #804.

## Why this spec exists

A form built in Forms & Flows is the place where a site earns its keep, and today it lets a visitor down in ways nobody sees: it
fails on a page that was cached for a day, it drops a file, it sends the first option of a list nobody chose, and it cannot ask
a question only when it applies.

### What was read (`main` at `4bf944fa`, 2026-12-23)

- `FlowBlockRenderer` prints a nonce into the page. When it is too old, WordPress itself answers 403 `rest_cookie_invalid_nonce`,
  for a signed-out visitor too, before CoreX's `NonceMiddleware` runs. The captcha, the rate limit and the store all come
  later, so a request sent again with a fresh nonce repeats nothing.
- `FlowSubmissionController` reads no file parts. A required file can never pass and an optional one is dropped. Code forms do read
  them (`SubmitController::uploads()`), and the runtime already sends `FormData` for any form with a file.
- `FlowSubmissionController` accepts and stores `utm_*`, `page_url`, `referrer` and `locale`, but no script sends them, so nothing
  is kept.
- `FlowSchemaFactory::options()` drops an option with an empty value, so a list has no "Choose" line and a browser sends its first
  option. Its result has no attributes, so a flow's field cannot carry an autofill purpose.
- `FieldRenderer::inputAffordances()` gives a phone and an address of a site `dir="ltr"`, and an email none.
- `ValidationTab.js` joins and splits the rules at each comma, so `required_if:type,company` breaks into two rules when the
  text is edited.
- A field's `visibility` is printed and read by nothing. A `step` field prints a heading only.
- `corex/form` has only `source`, `formSlug`, `flowId` and `flowSlug`. The words of the button and the heading exist on
  `corex/flow`.
- Two copies of a form on one page repeat every id (`corex-<slug>-<name>`).
- `RoutingTab` sends an answer to a person, a team or a role. `RoutedRecipients` knows no plain address.
- Only the two form routes pass the `throttle` middleware. Newsletter, bookings, careers and the account routes do not.
- `FlowConfiguration::checksum()` covers the whole configuration, so a new key that is written when it is not used would change the
  checksum of every published version.

### Decisions this spec settles

- **#800 A stale nonce is replaced, once, by the runtime**, and a public write route needs a rate limit, not a nonce.
- **#801 The form's look is asked for by the active theme itself**, and everything new is absent until an editor uses it.
- **#802 Conditions and steps are judged on both sides**, and a flow with step fields stays one page until its setting is on.
- **#803 A first value from the address is a choice the form already offers, never text.**
- **#804 A mailbox is a place to send to, not a person who handles**, and campaign facts, `dataLayer` and the webhook are each off
  until someone turns them on.

## What is CoreX's and what is the site's

| Feature | Where |
|---|---|
| Fields, conditions, steps, cards, first values, routing, files, the look and its tokens | CoreX, `corex-forms` and the runtime of `corex-core` |
| The nonce that is fetched again, the rate limit of public routes | CoreX, `corex-core` |
| Captcha loading and the notice Google asks for | CoreX, `corex-captcha` |
| The questions, the words, the mailboxes, a theme's values | the site |
| Asking for consent before a script loads | spec 145 |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A form works on a page that was cached for days (Priority: P1)

**Independent Test**: print a page, let its nonce grow old (`nonce_life` set to seconds), send the form.

1. **Given** a page older than its nonce, **When** a signed-out visitor sends the form, **Then** the submission is stored once and the
   visitor sees the usual answer.
2. **Given** a signed-in person on a tab open since yesterday, **Then** the same.
3. **Given** the fresh nonce is refused too, **Then** the visitor reads what to do, and every answer stays.

### User Story 2 - The visitor is asked only what applies, in parts (Priority: P1)

**Independent Test**: a flow with three steps, where "Company name" shows only for "A company".

1. **Given** "A person" is chosen, **Then** "Work email" reads "Email", in the form and in the email that the team gets.
2. **Given** "A person" is chosen, **Then** "Company name" is not shown, not required, not sent, and an answer forged for it is ignored.
3. **Given** step 2 of 3, **When** "Next" is pressed with a wrong answer, **Then** the step stays and says what is wrong; "Back" keeps
   every answer.
4. **Given** the server refuses an answer of step 1, **Then** step 1 opens with its message.
5. **Given** scripts are off, **Then** all questions show in one form, and the server judges the conditions by what was sent.

### User Story 3 - The visitor sees what to choose, what is wrong and what happened (Priority: P1)

1. **Given** options drawn as cards, **When** a screen reader reads one, **Then** it hears the answer as its name and the second line as its
   description.
2. **Given** a required list, **When** nobody chose, **Then** it says so and nothing is sent.
3. **Given** two wrong answers in a site with the CoreX look, **Then** a box above the button names both, each name leads to its
   answer, and the box has the focus.
4. **Given** a page opened with `?topic=price`, **Then** "A price" is chosen; with `?topic=anything-else`, nothing is.

### User Story 4 - The answer reaches the right people (Priority: P1)

1. **Given** a rule "When Topic is A price, send to sales@example.com", **Then** the email goes there and the inbox says so.
2. **Given** a brief of 3 MB in a flow's file field, **Then** it is stored as a code form's file is, and the inbox shows it.
3. **Given** a webhook that does not answer, **Then** the visitor sees the usual answer, and the submission says that it failed.

### User Story 5 - The editor writes it without a developer (Priority: P2)

1. **Given** the block `corex/form` with a flow, **Then** the editor can type the button's words and hide the heading.
2. **Given** a consent field, **Then** the editor picks the words that lead to the privacy policy.
3. **Given** a condition on a field that was deleted, **Then** the flow cannot be published and the editor says which field.

### Edge Cases

- **A nonce that is old and a file of 10 MB**: the browser sends it twice, once refused. SC-002 counts requests, not bytes.
- **The same flow twice on a page**: the first keeps today's ids, the second gets its own (FR-013).
- **A condition on a condition**: a field that is hidden has no answer, so whatever depends on it is judged as empty. A circle is refused
  when the flow is published.
- **A step whose fields are all hidden**: skipped, and "Step 2 of 3" counts the steps that this visitor will see.
- **An option renamed in its words**: conditions, routes and first values hold its value, not its words.
- **An address parameter that WordPress uses itself** (`p`, `name`, `s`): the editor refuses it.
- **A form of a client that posts by its own script**: gets the answers of today (FR-004, FR-050).
- **Right to left**: an email is typed left to right, a check stands at the end of the field, "Next" at the end of the row.

## Requirements *(mandatory)*

### Two small bugs, first (G-065 c and e)

- **FR-001**: An email field MUST be printed with `dir="ltr"`, as a phone is, for every form. On a page written from right to left its
  text stays at the start of the line, so it lines up with the other fields.
- **FR-002**: The rules of a field MUST be edited one rule a line, and never split at a comma. A rule with commas reads back as
  it was saved. Rules saved before this keep their meaning and are not written again by opening the editor.

### On a cached page (G-027)

- **FR-003**: When a request of the CoreX runtime is answered 403 because of its nonce, by WordPress (`rest_cookie_invalid_nonce`) or by
  `NonceMiddleware`, the runtime MUST fetch a fresh one and send the request again, once. It does it for every request that it
  sends (`Corex.api`), so newsletter, bookings, careers and account forms gain it too. `NonceMiddleware`'s refusal gets a code of its own,
  so it is not mistaken for another 403.
- **FR-003a**: A signed-out page gets it from a new route, `GET corex/v1/nonce`, which answers with no-store headers and nothing else.
  A signed-in page gets it from WordPress's own `admin-ajax.php?action=rest-nonce`. A test MUST show that a page of another site
  cannot read either.
- **FR-003b**: When the second request is refused too, the visitor reads "This page has been open for a long time. Copy your
  message, reload the page and send it again." and every answer stays.
- **FR-004**: The routes, the parameters and the answers of today stay as they are, so a client's own script is not touched.

### What a field can say (G-064, G-065, part of G-028)

- **FR-010**: A flow MUST have settings for the words of its button and for its heading, and the block `corex/form` MUST have "Show the
  heading" (on by default), a heading and the words of the button. The block's words win over the flow's, and the flow's over
  CoreX's ("Submit", the flow's name). When the heading is hidden, the form's name is still said to a screen reader.
- **FR-011**: A list (`select`) MUST have a setting for its first line, such as "Choose a topic". It is an option with an empty value, so
  `required` fails on it. A field made after this has "Choose one"; a field saved before has none until an editor types it, and the
  editor says why it should.
- **FR-012**: A field MUST have a setting "What this is for", with the purposes of WCAG 2.2, 1.3.5 in plain words (name, given name,
  family name, organisation, job title, postal address, country and the rest), printed as `autocomplete`. Phone and email
  keep today's. The builder proposes one from the type of the field and never sets it by itself on a saved field.
- **FR-013**: Each printed form MUST have ids of its own. The first copy of a form keeps today's; each further copy on the page gets a
  number at the end. Labels, messages and descriptions follow.
- **FR-014**: A consent field MUST be able to link words of its label to the privacy policy: the editor picks the words and the page,
  WordPress's privacy page first. It opens in a new tab, and says so, because a half-filled form would be lost. The record of the consent
  keeps the sentence and the address as they were on that day.
- **FR-015**: The messages "this is required" and "this is not valid" MUST be editable per field. An empty setting prints
  CoreX's translated words.

### Files in a flow (G-024)

- **FR-020**: A flow's route MUST accept the files of its file fields by the path that code forms use: one class reads the parts, the
  same rules judge the bytes, the same store keeps them, and the same capability opens them. A field's largest size and types are set in the
  builder, never above the server's own limit, which the builder shows.
- **FR-021**: A file that is refused MUST say which file and why, as US-VIS-06 words it: "brief.exe is not an accepted file. Choose a PDF or DOCX
  file.", "brief.pdf is 12 MB. The limit is 5 MB." The runtime says it before sending, and the server judges again.
- **FR-022**: Nothing MUST be stored when another answer is refused, and a stored file goes with its submission, as code forms' files do.

### Cards, first values, shortcuts (G-066, G-067)

- **FR-030**: An option MUST be able to hold a second line and an icon of the design system's set, both optional. A radio or a
  checkbox group MUST have the setting "Show as": a list (today's, the default) or cards. An option that uses neither is saved as today.
- **FR-030a**: A card is a real radio or checkbox in its label, and the whole card can be pressed. The input's name is the answer and its
  description is the second line. The group is a `fieldset` with its `legend`. Columns follow the space, never a fixed count.
- **FR-031**: A choice field MUST have the setting "First value from the address": the name of a parameter. The runtime reads it in the browser, so one
  cached page serves every address. It sets the field only when the value is one that the field offers, and only when the
  visitor has not answered. It is never offered for a text field: a link from elsewhere could then write in the form in the site's name.
- **FR-032**: A choice field MUST have the setting "Shortcuts": up to four of its options as short buttons after a few words of the
  editor's. A press sets the field and says so by `aria-pressed`. They show only when the script runs.

### Conditions and steps (G-028)

- **FR-040**: A field MUST have the setting "Show this field": always, or only when All or Any of its conditions hold. A condition is a
  field, picked by its label, with "is", "is not", "contains" or "is filled", and a value, picked from the options where there are some. It is saved by the field's uuid and
  the option's value, so a renamed label breaks nothing.
- **FR-041**: One set of rules MUST judge conditions in the browser and on the server, and one table of cases MUST test both. A hidden field is
  out of the tab order, is not required, is not sent, and the server drops an answer sent for it before any rule runs.
- **FR-042**: The flow MUST NOT be published while a condition points at a field that is gone, at a later step, or in a circle. The editor names
  the field.
- **FR-041a**: A field MUST be able to have other words for its label when a condition holds, such as "Email" in place of "Work email" when "A
  person" is chosen. The first condition that holds decides. The inbox, the emails and the messages use the words that this visitor
  read, worked out by the same rules on the server. With scripts off the label is the field's own.
- **FR-043**: A flow with step fields MUST have the setting "Steps": all open with their headings (today's, the default), all open with a
  number before each heading, or one at a time. With the first two there is no "Step 2 of 3", no bar and no "Next". A step
  whose fields are all hidden has no heading and no number, and the numbers close up. For one at a time, a field before the first step belongs to a first step, whose name the editor is asked for.
- **FR-044**: One at a time, the visitor sees one step, "Step 2 of 3", and its name as a heading. "Next" judges this step only. "Back" keeps the answers.
  The focus goes to the heading of the new step. Enter in a field does what "Next" does. An error from the server opens the first step that holds one.
- **FR-045**: The state of the steps MUST NOT be written to the address or kept in the browser: answers are personal, and a shared
  computer keeps them.

### The look, and what the visitor is told (US-VIS-05)

- **FR-050**: The look of drawing 138-D1 MUST be printed only when the active theme asks for it with
  `add_theme_support('corex-form-look')`. CoreX's own theme asks for itself and not for a child: a child theme says it in its own
  code. A theme generated after this has the line. Without it, the markup, classes, words and scripts of a form are those of today, byte for byte; a
  test holds a recorded copy.
- **FR-051**: With it: hover, a focus ring of 2px or more, a sign on a right answer that the visitor typed and left (138-D1, choice 2), an error with a colour, a sign
  and words, and messages as wide as the form. The sign on a right answer can be turned off by the theme
  (`add_theme_support('corex-form-look', ['valid_sign' => false])`) and by a flow or a code form, whose setting wins over the theme's.
- **FR-052**: With it, sending with errors shows a titled box above the button that names each wrong answer as a link to its field. The box
  takes the focus, follows each correction, and goes with the last one. In steps it lists the errors of the open step.
- **FR-053**: With it, a sent form gives its place to a panel with the flow's own message and "Send another message" (138-D1, choice 4), which has the
  focus. A flow that leads to a page still does. A failure says "Your message was not sent", why, and what to do; every answer stays.
- **FR-054**: Cards, shortcuts and steps MUST be usable in every theme: with the look they are as drawn, without it they have a plain layout that
  sets no colour.
- **FR-055**: No size, colour, radius or gap MUST be fixed: each is a token `settings.custom.form.*` with the default named in
  `design/handoffs/spec-138-forms.md`, as spec 149 FR-080 to FR-087 have it.

### Where the answer goes (G-068, G-029)

- **FR-060**: A route by an answer MUST be able to lead to a mailbox: an address with a name ("Sales desk"). "Routed owner" then sends there. The
  submission stays without a person in the inbox, and its history says "Sent to Sales desk". A mailbox gives no access to
  anything, and the address is never printed on the page.
- **FR-061**: A flow and a code form MUST have the setting "Keep where the visitor came from", off by default. With it the runtime sends the five
  `utm_*` values of the page's own address, the page without its query, the site that led there and the language. Nothing is kept in the
  browser from page to page: that waits for consent (spec 145). The retention rule of submissions covers these values.
- **FR-062**: A site setting, off by default, MUST push `{ event: 'corex_form_sent', form: '<slug>' }` to `dataLayer` after a
  form was stored. It never holds an answer.
- **FR-063**: A built-in flow action "Send to a web address" MUST post the fields that the editor ticked, none by default, as JSON to an `https` address, through
  WordPress's safe request (no private addresses, no redirect to one). It is signed (HMAC-SHA256 over the time and the body), and the
  signing key is kept as the other keys are, never in the flow, its versions or an export.
- **FR-063a**: It MUST run after the visitor was answered, as a scheduled event, and try again twice. Each result is in the submission's history,
  without the answers. A test submission says that it is one.

### Protection (G-025, G-030, what is left of G-026)

- **FR-070**: Every public write route MUST pass the rate limit, keyed by route and visitor: newsletter, bookings, careers, the four account
  routes and the assistant's. A route that sends an email to a typed address MUST also be limited by that address (three an hour by
  default), and its answer never tells which limit was met. A test lists every route of CoreX that writes without a capability, and fails on one without a limit.
- **FR-071**: These routes MUST NOT begin to ask for a nonce. For a signed-out visitor it proves nothing, and a client's own script that posts without
  one would stop working. WordPress already treats a signed-in request without a nonce as signed out.
- **FR-072**: reCAPTCHA MUST load when a visitor first touches a protected form (focus, press or key), and at the latest when it is sent, never with the page. The
  scripts of Turnstile and hCaptcha load without blocking the page. An event before loading can hold it back; spec 145 uses it.
- **FR-073**: A helper and a block pattern MUST print the notice that Google asks for when its badge is hidden.
- **FR-074**: The trap field, a rate limit and a time check MUST always be on for flows and code forms, captcha or not. The time check: the page carries its signed time; a form sent
  less than two seconds after it is refused, a form without it passes. The runtime waits those seconds, so no person meets it.
- **FR-075**: The captcha's settings MUST list the code forms that ask for no protection, by name. They stay as they are.
- **FR-076**: The readiness check MUST warn while forms exist that send email and production mail is still held. The submission itself is already
  safe (DECISIONS #476).

### Without scripts (the last of G-028)

- **FR-080**: A form sent with scripts off MUST be stored. It posts to its own page; the server runs the same service, then leads to the page again, with the
  message, or prints the form with the answers and the errors. A form whose captcha needs a script says so in place of its button.

### Everywhere

- **FR-090**: A new setting MUST be absent from a flow's configuration until it is used, so no checksum changes and a flow published before is
  served as before.
- **FR-091**: All words MUST be translatable, all layout logical, and each slice checked by keyboard and with a screen reader's tree.

## Key Entities

- **Option**: a value and words, and now a second line and an icon.
- **Condition**: a field, a comparison, a value; a field has All or Any of them.
- **Mailbox**: a name and an address in a flow's routing.

## Success Criteria *(mandatory)*

- **SC-001**: A form on a page older than its nonce is stored on the first press, in Chromium, Firefox and WebKit.
- **SC-002**: With a fresh nonce a form makes one request, as today.
- **SC-003**: The table of conditions gives the same answer in PHP and in JavaScript for every case.
- **SC-004**: With no theme support and no new setting, a page with a form is byte for byte today's, except `dir="ltr"` on an email and the signed time.
- **SC-005**: A page with a protected form asks Google for nothing before the form is touched.
- **SC-006**: No public write route of CoreX is without a rate limit.
- **SC-007**: 138-D1 holds at 320, 375 and 1280px, light and dark, left to right and right to left: no sideways scroll, text at 4.5 to 1,
  targets of 44px.

## Design first

| Design | What is drawn | Slices that wait |
|---|---|---|
| 138-D1 | The form wide, dark, on a phone and in Arabic; cards; shortcuts; the states of a field and a card; errors and their box; steps; sending, sent and not sent; four choices | 6, 7b, 9 |

Drawn 2026-12-23 and recorded in `design/handoffs/spec-138-forms.md`. **It waits for the owner's approval.** The builder's new controls use the
admin's own parts (spec 133), so they have no drawing here.

## Client impact

- Nothing changes on a form until its theme or an editor asks, except: an email is typed left to right (FR-001), a stale page works
  (FR-003), a form sent within two seconds waits (FR-074), and reCAPTCHA's badge comes with the first touch (FR-072). The changelog names all four.
- A site on CoreX's own theme, without a child, gets the look (the owner's decision VIS-D1). Its new words are listed for translators.
- A public route can answer 429 where it never did (FR-070).

## Out of scope

- Asking for consent, and keeping campaign values from page to page: spec 145.
- Toggle, file drop area, prefix and suffix (US-VIS-07): kept for a later spec. The kit has their parts.
- Choosing rules from a list in place of typing them (US-FLW-05), a payment field, saving a half-filled form.
- The heading of the newsletter signup: spec 140 (G-060).

## Slices

One pull request each, test first, merged into `main` on green. All for `v0.52.0`, except slice 1, which can go in the next patch.

| Slice | What | Requirements | Waits on | Principles | Rests on |
|---|---|---|---|---|---|
| 0 | This spec, DECISIONS #800 to #804, the gap rows, the handoff | | | X | nothing |
| 1 | The two small bugs | FR-001, FR-002 | 0 | VIII | nothing |
| 2 | A fresh nonce on a cached page | FR-003 to FR-004 | 0 | VII | nothing |
| 3 | Rate limits on public routes, the time check | FR-070, FR-071, FR-074 | 0 | VII | nothing |
| 4 | What a field can say | FR-010 to FR-015, FR-090 | 1 | VIII | nothing |
| 5 | Files in a flow | FR-020 to FR-022 | 0 | III, VII | nothing |
| 6 | The look | FR-050 to FR-053, FR-055 | 138-D1, 4 | I, V, VI, VIII | the design system on `main` |
| 7a | First value from the address | FR-031 | 4 | VII | nothing |
| 7b | Cards and shortcuts | FR-030, FR-032, FR-054 | 138-D1, 6, 7a | V, VIII | slice 6 |
| 8 | Conditions | FR-040 to FR-042 with FR-041a | 4 | III, VII | nothing |
| 9 | Steps | FR-043 to FR-045, FR-054 | 138-D1, 6, 8 | V, VIII | slices 6 and 8 |
| 10 | A mailbox by an answer | FR-060 | 0 | III, VII | nothing |
| 11 | Campaign facts, `dataLayer`, the webhook | FR-061 to FR-063 | 2 | VII, IX | nothing |
| 12 | Captcha on first touch, its notice, the lists and the mail warning | FR-072, FR-073, FR-075, FR-076 | 2 | VI, VII | nothing |
| 13 | Without scripts | FR-080 | 5, 8 | VII, VIII | slices 5 and 8 |

FR-091 holds in every slice.
