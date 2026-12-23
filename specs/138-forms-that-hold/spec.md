# Feature Specification: Forms that hold: files, conditions, steps, cached pages, routing by an answer

**Feature Branch**: `spec/138-forms-that-hold` (the spec), then one branch per slice

**Created**: 2026-12-23

**Status**: Draft

**Input**: The Blackstone gap programme (DECISIONS #651), wave `v0.52.0` (DECISIONS #701). Gaps G-024 to G-030 and G-064 to
G-068. Planning workspace stories US-VIS-05 (the form's look), US-VIS-06 (a refused file or captcha), US-FLW-08 (the record of a consent, its first criterion), US-FLW-09 (conditions)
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
- The newsletter signup, the account block and the assistant send with their own `fetch` and a printed nonce, not with `Corex.api`.
- `RoutingTab` sends an answer to a person, a team or a role. `RoutedRecipients` knows no plain address.
- Only the two form routes pass the `throttle` middleware. Newsletter, bookings, careers and the account routes do not; the assistant's route
  has a limiter of its own.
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
2. **Given** a signed-in person on a tab open since yesterday, or on a cached page printed for a visitor, **Then** the same.
3. **Given** a person whose session was ended elsewhere while the browser kept its cookie, **Then** the same as in 1.
4. **Given** the fresh nonce is refused too, **Then** the visitor reads what to do, and every answer stays.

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

1. **Given** a rule "When Topic is A price, send to sales@example.com", **Then** the email to "Routed owner" goes there and the history says so.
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
  text stands at the right, by a rule for all three fields that are typed left to right (phone, web address, email), so they line up with the others.
- **FR-002**: The rules of a field MUST be edited one rule a line, and never split at a comma. A rule with commas reads back as
  it was saved. Rules saved before this keep their meaning and are not written again by opening the editor.

### On a cached page (G-027)

- **FR-003**: When a request of the CoreX runtime is answered 403 because of its nonce, by WordPress (`rest_cookie_invalid_nonce`) or by
  `NonceMiddleware`, the runtime MUST fetch a fresh one and send the request again, once. The newsletter signup (`view.js`), the account
  block (`account.js`) and the assistant (`chat.js`, and `handoff.js`, which posts to the form route) use their own `fetch` today: they MUST use the same helper. The helper
  is one small file that the runtime and the assistant both load, so no page loads the runtime only because the assistant is on. `NonceMiddleware`'s refusal gets
  a reason of its own, `reason: "stale_nonce"` beside the answer's code, never inside `details`, which holds field errors. The codes of today (`forbidden`,
  `flow_submission_failed`, the assistant's `expired`) stay. The fresh nonce is kept for the page's later requests.
- **FR-003a**: The runtime MUST ask a new route, `POST corex/v1/nonce`, when it retries, never by how the page was printed: a signed-in
  person can read a cached page that was printed for a visitor. The route checks the sign-in cookie. Without a valid one it answers with a visitor's nonce;
  with one it answers only "signed in" and the address of WordPress's own `admin-ajax.php?action=rest-nonce`, which the helper asks next. A visitor's nonce is made in
  that request with the current user 0 and the cookie left as it is, so it also holds for a person whose session ended while the cookie stayed. A test MUST show
  that the route never gives a nonce that a signed-in request would accept.
- **FR-003e**: That request MUST go by plain `fetch` with same-origin credentials and no `X-WP-Nonce`: with the old one on it WordPress refuses this route too. The
  helper takes the address from the request it repeats, up to `corex/v1/`, so nothing new is printed on a page (SC-004) and plain permalinks work.
- **FR-003f**: The answer has no-store headers, and no other site may read it. WordPress adds `Access-Control-Allow-Origin` with credentials to every REST answer
  (`rest_send_cors_headers`): the route MUST take both off its own. A test over HTTP with another site's `Origin` shows neither.
- **FR-003c**: The retry MUST work on both ways the runtime sends: its own `fetch`, and `wp.apiFetch` where that is loaded, whose middleware puts the old
  nonce back unless it is given the new one. A test covers each.
- **FR-003b**: When the second request is refused too, the visitor reads "This page has been open for a long time. Copy your
  message, reload the page and send it again." and every answer stays.
- **FR-003d**: A page older than the 24 hours in which an earlier version of a flow still counts (DECISIONS #470) is judged by the live version. When
  that refuses a field that the sent version did not have, or when, at any age, the live version asks for a protection that the page's version lacked, the answer MUST say so with a reason of its own, `reason: "form_changed"`, and the visitor reads "This form has changed. Copy
  your message and reload the page.", never an error on a field that is not there.
- **FR-004**: The routes, the parameters and the answers of today stay as they are, so a client's own script is not touched. A new reason is an
  extra field of an answer, never a changed one.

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
  number at the end. Labels, messages and descriptions follow. A content rendered twice in one request (an excerpt, a feed for a plugin) may leave the
  visible copy with a number; nothing of CoreX depends on the id of a copy.
- **FR-014**: A consent field MUST be able to link words of its label to the privacy policy: the editor picks the words and the page,
  WordPress's privacy page first. It opens in a new tab, and says so, because a half-filled form would be lost.
- **FR-014a**: A field of the type Consent MUST always keep a record: the sentence of its label, its help text, the address of the link, the answer and the time.
  Today a record is kept only when the field's personal data class is "consent", and the builder makes each field with none. Submissions stored before are not
  altered (US-FLW-08).
- **FR-015**: The messages "this is required" and "this is not valid" MUST be editable per field. An empty setting prints
  CoreX's translated words.

### Files in a flow (G-024)

- **FR-020**: A flow's route MUST accept the files of its file fields: one class, shared with code forms, reads the parts, the
  same rules judge the bytes, the same store keeps them, and the same capability opens them. A field's largest size and types are set in the
  builder, never above the server's own limit, which the builder shows. A form with a file MUST be sent whole on both ways of FR-003c: today
  `wp.apiFetch` would turn it into an empty object.
- **FR-021**: A file that is refused MUST say which file and why, as US-VIS-06 words it: "brief.exe is not an accepted file. Choose a PDF or DOCX
  file.", "brief.pdf is 12 MB. The limit is 5 MB." The runtime says it before sending, and the server judges again.
- **FR-022**: A file MUST be written at the storage stage, after every rule, the trap field and the captcha have passed, and removed when that stage or a
  full flow refuses. So a bot leaves no file behind. A stored file goes with its submission, as code forms' files do.
- **FR-023**: A refused captcha in a flow MUST say what code forms say, "We could not verify your submission. Please try again.", and after a second
  refusal on the same page also whom to write to, when the site has a contact address (US-VIS-06). Today a flow says "Submission protection rejected the
  request."

### Cards, first values, shortcuts (G-066, G-067)

- **FR-030**: An option MUST be able to hold a second line and an icon, both optional. The icons are the design system's signs, kept as one named set in
  `corex-core` that PHP can print; none exists there today, so slice 7b adds it. A theme can add its own by a filter, and only known drawing elements are printed. A radio or a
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
  focus. A flow that leads to a page still does. A failure says "Your message was not sent", why, and what to do; every answer stays. While it is sending the button reads "Sending..." with a turning sign and a second press does nothing. With reduced motion nothing
  moves.
- **FR-054**: Cards, shortcuts and steps MUST be usable in every theme: with the look they are as drawn, without it they have a plain layout that
  sets no colour.
- **FR-055**: No size, colour, radius or gap MUST be fixed: each is a token `settings.custom.form.*` with the default named in
  `design/handoffs/spec-138-forms.md`, as spec 149 FR-080 to FR-087 have it.

### Where the answer goes (G-068, G-029)

- **FR-060**: A route by an answer MUST be able to lead to a mailbox: an address with a name ("Sales desk"). It is a target of a new kind, `mailbox`; the
  kind `email` that spec 122 retired (FR-016) may still stand in saved flows and MUST stay without effect, so no published flow begins to mail anyone.
- **FR-060a**: A mailbox decides where the email to "Routed owner" goes, and nothing else. It names no person, so the inbox goes on along today's chain (the
  fallback, then the flow's owner), and the history says "Sent to Sales desk". It gives no access, and its address is never printed on the page. A flow with a mailbox and no email
  to "Routed owner" cannot be published, and the editor says why.
- **FR-061**: A flow MUST have the setting "Keep where the visitor came from", off by default. With it the runtime sends the five
  `utm_*` values of the page's own address, the page without its query, the site that led there (its host only) and the language. A code form asks for it in its
  class, and its route then keeps the same values; today it drops them. A flow's route goes on accepting them from a client's own script, as today. Nothing is kept in the
  browser from page to page: that waits for consent (spec 145). The retention rule of submissions covers these values.
- **FR-062**: A site setting, off by default, MUST push `{ event: 'corex_form_sent', form: '<slug>' }` to `dataLayer` after a
  form was stored. It never holds an answer.
- **FR-063**: A built-in flow action "Send to a web address" MUST post the fields that the editor ticked, none by default, as JSON to an `https` address, through
  WordPress's safe request (no private addresses, no redirect to one). It is signed (HMAC-SHA256 over the time and the body), and the
  signing key is kept as the other keys are, never in the flow, its versions or an export. The ticked fields are kept in the flow (FR-090). The address is often a secret itself, so it is
  kept with the key and the editor sees its host only.
- **FR-063a**: It MUST run after the visitor was answered, as a scheduled event that carries the number of the submission and nothing else, reads the answers when it runs, and tries again
  twice. A submission that was deleted or made anonymous meanwhile is not sent. Each result is in the submission's history,
  without the answers. A test submission says that it is one.

### Protection (G-025, G-030, what is left of G-026)

- **FR-070**: Every route that a signed-out visitor can write through MUST pass a limit by route and visitor, by the declared `throttle` middleware. Newsletter, bookings, careers and the four
  account routes have none today (login has its lockout, when login protection is on); their hand-written checks move into the pipeline and are not copied. The assistant's route has its own limiter
  and keeps it. The limit by default: sign-in 20 in ten minutes, the other six 10 in ten minutes, forms and flows 60 a minute as today; a filter changes each. Today `throttle:<name>` ignores its
  name, so the declaration learns to carry the two numbers.
- **FR-070a**: A route that sends an email to a typed address MUST also be limited by that address (three an hour by
  default): newsletter, the account's reset, a booking request, a job application, and a flow or a code form with a confirmation to the submitter, by the field that the confirmation goes to. Over the limit the
  submission is stored and only the confirmation is left out. No answer tells which limit was met. The count is taken in one step, not read and then written as `ThrottleMiddleware` does today: in the persistent object cache where the
  site has one (`wp_cache_add`, `wp_cache_incr`), otherwise in one row of the options table with a single `INSERT ... ON DUPLICATE KEY UPDATE`, which the daily run clears. A test sends several requests at once over HTTP and no
  more than the limit pass. The limit by visitor uses the same count.
- **FR-070b**: A test MUST list every CoreX route with a method other than GET that a signed-out request passes, and fail on one without a limit, `throttle` or a named one of its own. Two are
  exempt by name, because they store and send nothing: `corex/v1/nonce` and `blog/share-click`. The routes for any signed-in person (profile, sessions, access requests, notifications)
  are listed in the same test and are outside FR-070.
- **FR-071**: The newsletter, bookings, careers and account routes MUST NOT begin to ask for a nonce. For a signed-out visitor it proves nothing, and a client's own script that posts without
  one would stop working. WordPress already treats a signed-in request without a nonce as signed out. The routes that ask for one today go on asking (#659 holds: a form never depends on the
  nonce that was printed). This changes nothing that the routes do today. Principle VII says "nonces enforced" without naming a signed-out visitor's route: slice 3 MUST bring that as a clarification of the constitution itself,
  a PATCH with its line in DECISIONS, for the owner to accept, and merges only after it. A spec does not read the constitution anew.
- **FR-072**: reCAPTCHA MUST load when a visitor first touches a protected form (focus, press or key), and at the latest when it is sent, never with the page. The
  scripts of Turnstile and hCaptcha load without blocking the page. An event before loading can hold it back; spec 145 uses it. Slice 12 compares the scores of both ways on the test site before
  it is merged, since a script that loads late has seen less; the threshold does not change by itself.
- **FR-073**: A helper and a block pattern MUST print the notice that Google asks for when its badge is hidden.
- **FR-074**: The trap field, a rate limit and a time check MUST always be on for flows and code forms, captcha or not. The time check: the page carries its signed time; a form sent
  less than two seconds after it is refused, a form without it passes, because clients send with their own scripts: it stops simple bots, no more. The runtime waits those seconds, so no person meets it.
- **FR-075**: The captcha's settings MUST list the code forms that ask for no protection, by name. They stay as they are.
- **FR-076**: The readiness check MUST warn while forms exist that send email and production mail is still held. The submission itself is already
  safe (DECISIONS #476).

### Without scripts (the last of G-028)

- **FR-080**: A form sent with scripts off MUST be stored. It posts to its own page, and the server runs it through the same pipeline as the route: the pause and Maintenance, the cleaning by the form's shape, the
  limits of FR-070, the trap field, the time check, the rules, the conditions and the store. The controllers' shared part becomes one service, so there is one list of guards and not two.
- **FR-080a**: When it is stored, the visitor is led (303) to the page with `?corex-sent=<form>`, which prints the form's message; when it is refused, the page is printed with the answers and
  the errors. Both MUST be kept by no cache (no-store and `DONOTCACHEPAGE`), and neither address holds an answer. A stale nonce there means only that the request counts as signed out. A form whose captcha needs a
  script says so in place of its button.

### Everywhere

- **FR-090**: A new setting MUST be absent from a flow's configuration until it is used, so no checksum changes and a flow published before is
  served as before. Settings of a field stand on the field; settings of the flow stand in one new member of `FlowConfiguration`, `settings`, left out of the checksum's input while empty.
- **FR-091**: All words MUST be translatable, all layout logical, and each slice checked by keyboard and with a screen reader's tree.

## Key Entities

- **Option**: a value and words, and now a second line and an icon.
- **Condition**: a field, a comparison, a value; a field has All or Any of them.
- **Mailbox**: a name and an address in a flow's routing.

## Success Criteria *(mandatory)*

- **SC-001**: A form on a page older than its nonce is stored on the first press, in Chromium, Firefox and WebKit.
- **SC-002**: With a nonce that WordPress accepts a form makes one request, as today.
- **SC-003**: The table of conditions gives the same answer in PHP and in JavaScript for every case.
- **SC-004**: With no theme support and no new setting, a page with one form is byte for byte today's, except `dir="ltr"` on an email, the signed time, the field that
  FR-080 needs, the script tag of the small helper (FR-003), and the captcha's script tags. A second copy of a form also has ids of its own (FR-013).
- **SC-005**: A page with a protected form asks Google for nothing before the form is touched.
- **SC-006**: No route of CoreX that a signed-out visitor can write through is without a rate limit, but for the two that FR-070b names.
- **SC-007**: 138-D1 holds at 320, 375 and 1280px, light and dark, left to right and right to left: no sideways scroll, text at 4.5 to 1,
  targets of 44px.

## Design first

| Design | What is drawn | Slices that build it |
|---|---|---|
| 138-D1 | The form wide, dark, on a phone and in Arabic; cards; shortcuts; the states of a field and a card; errors and their box; steps; sending, sent and not sent; four choices | 6, 7b, 9b |

Drawn 2026-12-23 and recorded in `design/handoffs/spec-138-forms.md`. **The owner approved it the same day, as drawn, all four
choices** (DECISIONS #806), so no slice waits on a drawing. The builder's new controls use the
admin's own parts (spec 133), so they have no drawing here.

## Client impact

- Nothing changes on a form until its theme or an editor asks, except: an email is typed left to right (FR-001), a stale page works
  (FR-003), a form sent within two seconds waits (FR-074), and reCAPTCHA's badge comes with the first touch (FR-072). The changelog names all four.
- Words that every site can meet without asking for the look, for translators: FR-003b, FR-003d, FR-021, FR-023, FR-070 and FR-080.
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
| 0 | This spec, DECISIONS #800 to #804 and #806, the gap rows, the handoff | | | X | nothing |
| 1 | The two small bugs | FR-001, FR-002 | 0 | VIII | nothing |
| 2 | A fresh nonce on a cached page, and a form that changed | FR-003 to FR-004 with FR-003a to FR-003f | 0 | VII | nothing |
| 3 | Rate limits on public routes, the time check | FR-070 to FR-071 with FR-070a and FR-070b, FR-074 | 0 | VII | nothing |
| 4 | What a field can say | FR-010 to FR-015 with FR-014a, FR-090 | 1 | VIII | nothing |
| 5 | Files in a flow, and a refused captcha in words | FR-020 to FR-023 | 2 | III, VII | nothing |
| 6 | The look | FR-050 to FR-053, FR-055 | 4 | I, V, VI, VIII | the design system on `main` |
| 7a | First value from the address | FR-031 | 4 | VII | nothing |
| 7b | Cards and shortcuts | FR-030, FR-030a, FR-032, FR-054 | 6, 7a | V, VIII | slice 6 |
| 8 | Conditions | FR-040 to FR-042 with FR-041a | 4 | III, VII | nothing |
| 9a | Steps all open, with a number before each heading | FR-043 (its first two ways) | 8 | V, VIII | slice 8 |
| 9b | Steps one at a time | FR-043 to FR-045, FR-054 | 6, 9a | V, VIII | slices 6 and 9a |
| 10 | A mailbox by an answer | FR-060, FR-060a | 0 | III, VII | nothing |
| 11 | Campaign facts, `dataLayer`, the webhook | FR-061 to FR-063a | 2, 4 | VII, IX | nothing |
| 12 | Captcha on first touch, its notice, the lists and the mail warning | FR-072, FR-073, FR-075, FR-076 | 2 | VI, VII | nothing |
| 13 | Without scripts | FR-080, FR-080a | 3, 5, 8 | VII, VIII | slices 3, 5 and 8 |

FR-091 holds in every slice.
