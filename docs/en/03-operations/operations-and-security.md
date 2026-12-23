# Security & mode

`CoreX → Security & mode` is where you say how this site should behave, see whether it is fit
to be live, and control who can reach the login.

It has six sections. They are ordinary links, so each has its own address: you can bookmark one,
send someone a link straight to it, and use Back and Forward normally. They work with JavaScript
turned off.

| Section | What it answers |
|---|---|
| **Overview** | Is this site live? Can the public see it? Is anything blocking it? Anything locked out? |
| **Environment & Maintenance** | What mode is this site in, and how do I change it safely? |
| **Login Protection** | Where is the login, and who is currently shut out? |
| **Hardening** | What has WordPress got wrong, and what should I fix? |
| **Activity** | What has happened recently? |
| **Cache & Performance** | Which caches does this site have, and can I clear them? |

## WordPress environment and CoreX Operations Mode are different things

This is the distinction the screen exists to keep clear, and it is easy to conflate.

**The WordPress environment type** is declared by your hosting or by `WP_ENVIRONMENT_TYPE` in
`wp-config.php`. It is `local`, `development`, `staging` or `production`. CoreX reads it and never
writes it.

**The CoreX Operations Mode** is what *you* have told CoreX about how this site should behave. It
drives CoreX's own safety warnings, readiness checks and maintenance behaviour.

They are usually the same, and they do not have to be. A site whose host reports `production` can
legitimately be in CoreX maintenance mode while you work on it. When they differ, the Overview says
so plainly — because reading one and assuming the other is how someone ends up surprised.

> **Changing the CoreX mode does not change your hosting environment**, your PHP configuration, your
> database, or your deployment. It changes what CoreX does and what it warns you about. Nothing on
> this screen can alter `WP_ENVIRONMENT_TYPE`.

If you have never declared a mode, CoreX follows the WordPress environment type and says it is doing
so. That is not a conflict, and it is not warned about. WordPress's `local` counts as Development.
Applying the mode the site already follows needs no confirmation: visitors see no difference, and the
site then keeps that mode even if WordPress's environment type changes.

## The mode decides where mail goes

Since spec 113 one answer says whether this is a development, staging or production site, and every
screen and every email follows it. In this order:

1. `APP_ENV` in the site's `.env` file, a value the network locks, or the `corex_app_env` option.
   Each of these **locks** the mode: the mode card says what locks it, and only that environment's
   mode, Coming soon, Forms paused and Maintenance can be chosen. Change it where it is set. Coming
   soon, Forms paused and Maintenance stay in force under any lock: they change only what visitors
   see or can send.

> **Before updating a live site**, check that its `.env`, if it has one, does not say
> `APP_ENV=local`, `development` or `staging` (`.env.example` ships `APP_ENV=local`): a site set so
> keeps its mail.
2. The mode you choose here.
3. WordPress's environment type: `local` and `development` are Development, `staging` is Staging,
   anything else is Production.

| Mode | What happens to mail |
|---|---|
| **Development** | Every email is captured: kept in `CoreX → Email → Delivery logs`, named by what sent it, and nobody receives it. |
| **Staging** | Captured, unless live delivery is on with a provider CoreX Mail sends through; then sent for real. |
| **Production, Coming soon, Forms paused, Maintenance** | Sent exactly as before. |

Captured mail includes WordPress's own emails (a password reset, a new user) and other plugins'
mail. The Email screen's Overview has a switch, **Capture only CoreX mail**, that lets those through
while CoreX's own mail stays captured. Without CoreX Mail active there is nowhere to keep a
captured email, so on a development or staging site it is not sent either: each one is recorded in
the activity log with its recipients, subject and what sent it.

A form's **Run marked test** holds every email it would send, on every site, production included:
the test's result lists each one with a link to it on the Email screen. Captured and held emails are
deleted 30 days after they were kept, and with their test submission when it is deleted for good.

The records of sent email are deleted for good after 180 days: the mail log, which holds full
addresses and subjects, and Email Studio's delivery records, which hold a masked address, the
subject and the outcome. One daily WordPress cron event, `corex_email_capture_retention`, does this
and the 30 days above. It works for about 20 seconds a day, so a site with a large backlog finishes
over several days, and a site whose cron does not run deletes nothing. It runs only while CoreX Mail
is on: switched off, the records already kept stay until it is on again.

Every tab of the Email screen says, at the top, what happens to mail on this site, and names any kind of
email that does not follow it: on a production site with no provider, Email Studio's own sends are
refused while form notifications and the rest are still sent.

## Changing the mode

Each mode is a card with its name, what it means in a few words, and one sentence. The mode in force carries
"Current mode". A card you cannot choose says why inside it: something locks the site's environment, or your
account needs the ability "Run dangerous actions" (Production, Forms paused and Maintenance).

Under the cards, a table says what the mode does to four things: email, form submissions, search engines and
analytics. Choose another mode and the table compares now with after, and marks what would change. Nothing changes
until you apply. The email row is the mail gate's own answer, and the search engines row follows
**Settings > Reading** in Production and Forms paused. When an answer cannot be read, its row says
"Could not check".

Then the form asks for the confirmation *that* mode needs, and no other:

| Mode | What it asks for |
|---|---|
| **Development**, **Staging** | Nothing. |
| **Coming soon** | A tick: visitors will see the coming-soon page instead of the site. |
| **Forms paused** | A tick: every form will refuse visitors. |
| **Maintenance** | A tick: visitors will see the maintenance page instead of the site. |
| **Production**, when nothing blocks going live | The word `PRODUCTION`, typed. |
| **Production**, when a check blocks going live | The words `GO LIVE ANYWAY`, typed, under a list of the checks that block it, each with a link to its fix. |

**Apply mode** waits for the confirmation and says beside it what is missing. The checks are read again when you
apply: if one began to block after you opened the page, the site does not go live and the page names the new check.

When a change is saved, a message says the mode the site is now in. When a page-cache plugin CoreX knows is active,
it also says whether that plugin was asked to clear its pages.

Choosing the mode the site is already in does nothing, and the form says so. Nothing is written and nothing is added
to the history: the mode history is a record of *changes*, and it stays one. The history says who made each change
and when. A launch reads "Went live", or "Went live with 2 blockers overridden" with the names of the checks that
were skipped, and an override is also written to the activity log.

With JavaScript turned off every card can be chosen and every confirmation is on the page. Applying without the one
the mode needs changes nothing: the form comes back with that mode selected and says what is missing.

### What maintenance mode actually does

- Visitors who are not signed in get the maintenance page with a **503** status and a `Retry-After`
  header, so search engines treat it as temporary. What it says is yours to write: see
  [What visitors read while something is closed](#what-visitors-read-while-something-is-closed).
- Public form submissions are closed: CoreX forms, flows, newsletter sign-ups, booking requests,
  job applications and account registration answer **503** with a `site_in_maintenance` message,
  before anything is stored or mailed. Sign-in and password reset through the account block stay
  open. WordPress's own comment form is not closed; it follows the site's discussion settings.
- Signed-in administrators keep using the site normally, and can still submit a form to test it.
- Apart from those submissions, the REST API, AJAX, cron and `wp-admin` are **never** intercepted,
  so scheduled work and integrations keep running.
- A REST route of your own that takes public submissions closes with them when it declares
  `Corex\Http\PublicSubmission::MARKER => true` in its `register_rest_route()` arguments. It also
  closes in **Forms paused**, which keeps the site open and refuses every such route with **503**,
  the code `forms_paused` and the message visitors read in place of a form.
- To come back: change the mode here. If you cannot reach this screen, the recovery command in the
  Login Protection section works from the command line.

### What visitors read while something is closed

Under the mode cards, **Messages for visitors** holds two texts: one for the maintenance page and one for the
notice that stands in place of every form in **Forms paused**. Write them ahead of time: saving a message does not
change the mode.

- There is one field for each language of the site, the main one first. A message can have up to 300 characters
  and shows as plain text with your line breaks. An empty field shows CoreX's own words.
- **Back by** is a date and a time in the site's time zone. Visitors read "Back by" with that date and time. Once it
  has passed they read that the work is taking longer than planned, and the card says so too. Leave both empty to
  show no time. Turning a mode on clears its time when that time has already passed, on this screen, in the Setup
  screen and with `wp corex mode set`.
- A message that is too long, or a new time in the past, saves nothing. The form comes back with everything you
  typed and says what to correct.
- Saving writes only what you changed. If somebody else changed the same message or time while you had the page open,
  nothing is saved: the form keeps your words and shows theirs, and saving again replaces theirs. If the site's
  languages changed meanwhile, a message whose language is gone comes back as text to copy.
- The browser asks before you leave the page with something unsaved, also when you apply a mode.
- Saving clears the page caches CoreX knows when the message belongs to the mode in force, and the activity log
  records which part changed, never the text.

The maintenance page shows the site's name, every language's message and, when the brand has one, its email address.
CoreX's own words appear in a language only when WordPress has that language installed and CoreX has a translation for
it. Without both, a second language shows your message alone, or nothing when its field is empty.

A paused form shows one message, in the language of the page it is on. A refused submission answers in the language of
the request that sent it, which can differ on a site with several languages. When that language has no message, both
show CoreX's own words, not another language's message.

A page cache can keep a paused notice as it was, so it may still show **Back by** after the time has passed, until the
cached page expires or is cleared.

`Retry-After` follows the same time in both modes: the seconds left until **Back by** (at least 60), 600 once it has
passed, and 3600 when there is none.

**Preview the maintenance page** opens the page as a visitor would get it, in any mode, for people who can manage
operations. It shows what is saved. Anybody else who opens that address gets the site as usual.

#### A maintenance page of your own

A readable `wp-content/maintenance.php` replaces CoreX's page. CoreX sends the **503**, the `Retry-After` and the
no-cache headers, then runs that file, which can change them. The card then offers no message or time for the
maintenance page. The ones saved before are kept for the day the file goes, and used nowhere until then: neither in
`Retry-After` nor in the answer to a refused submission.

### What Coming soon mode does

- Visitors get the coming-soon page at the home URL with a **200**, and a temporary redirect to it
  from every other address.
- Anybody signed in who can edit posts keeps using the real site, and is told on every page that
  visitors are not seeing it.
- A preview link can show the real site to somebody without an account.
- The REST API, AJAX, cron, the login page and `wp-admin` are **never** intercepted.

It has a page of its own: [Coming soon mode](coming-soon.md).

## Production readiness: the launch checklist

There is one launch checklist. The Overview, every tab of this screen, the readiness notifications,
the CoreX widget on the WordPress Dashboard and the Setup screen's launch step all read it, so a check
has the same state everywhere at the same moment. On a live site the counts agree too: "4 of 14 done" on the
Overview is "4 of 14 ready" here. In Development and Staging the Overview counts fewer, as below.

It has two groups:

| Group | Checks | Can it block going live? |
|---|---|---|
| **Security and hosting** | HTTPS, file editing disabled, debug output hidden, no default `admin` account, search indexing allowed, authentication salts configured, trusted proxies name only your proxies | Yes: a failing one **Blocks going live** |
| **Site and content** | Brand set (company name and admin logo), Kit applied (only while a kit add-on is active), Front page (a static front page, or a theme with its own front-page template), Privacy page published, Terms page published (chosen in Settings → Brand), Test email sent (a test from Email Studio the mail transport accepted in the last 90 days), Login protection on (failed sign-ins are limited; hiding the login or the admin alone does not count) | No: these say **Pending** and advise |

Each check says its state in a word beside an icon: **Ready** (on the Overview, **Done**), **Pending**,
**Blocks going live** (on the Overview, **Blocked**), or **Could not check** when its facts could not be
read; that one is never counted as done and never blocks. Without Corex Mail, the test email check
says **Needs Corex Mail** and is left out of the count. Every check that is not ready links to where it
is fixed.

### In Development and Staging

Three of the checks matter only on a live site: HTTPS, debug output hidden, and search indexing allowed. While the
site is in Development or Staging they are listed under **Before going live**, each with its state and what it needs:

| Place | In Development and Staging | In every other mode |
|---|---|---|
| **Hardening** tab | The other four checks and their count, then "Before going live" with no count | All seven checks and their count |
| Overview, **Launch checklist** | A "Before going live" group, left out of the card's count and bar | What is left to do, all counted; the first five are shown and the rest open under them |
| Overview tab, **Hardening warnings** | Counts the four, and notes "2 more to settle before going live, not counted now" | Counts all seven |
| Performance, **AI and agent readiness** | Missing HTTPS reads "Not yet, needed before going live" and is not in the score | Missing HTTPS lowers the score |
| Performance, **SEO & indexing readiness** | "Kept out by Staging for now", or "Discouraged (Settings › Reading)"; neither is a warning | A discouraged site is a warning |
| Notifications | None for these three | One for each check that starts to fail |

**Production readiness**, the Environment tab's checklist, the Dashboard widget and the Setup screen always count
everything, because they are what going live asks. Going live checks the same things and blocks on the same things
in every mode.

A Performance result is the last run's, so run it again after changing the mode.

Staging and Development keep search engines out by themselves, so the search check is **Ready** there while
**Settings → Reading** allows them. When that setting discourages them, the check is not ready in any mode, because it
would still keep them out after the site goes live.

### Going live anyway

You can go live while a check still blocks it by typing `GO LIVE ANYWAY`. That is an override: it is
recorded in the history and the activity log with your name and the checks that were skipped. `PRODUCTION`
is enough only when nothing blocks. The Setup screen's launch step offers the same **Go live**, through
this screen's own mode form, so it asks for the same phrase and writes the same history row.

## Login Protection

The **Login Protection** tab has three switches. Each acts on its own:

- **Hide `wp-login.php`**: people sign in only at your own address.
- **Hide the admin from visitors who are not signed in**: a signed-out visit to `wp-admin` answers "not found". The
  addresses that forms and plugins use keep working.
- **Limit failed sign-ins**: too many wrong passwords lock that username from that network for a while. This is what
  stops guessing; hiding an address only makes it harder to find.

With `wp-login.php` hidden and the admin not, a signed-out visit to `wp-admin` is sent to your login address, so the
address is not private. Hide the admin as well to keep it private.

The card at the top, "How sign-in is protected now", reads what is saved, never what is typed in the form. The page
says "You have unsaved changes." until you save, and warns you to bookmark the address before a save hides
`wp-login.php`.

The overview's "Login protection" row says the same in one word:

| Word | When |
|---|---|
| On | Failed sign-ins are limited, whether or not an address is hidden. |
| Partly on | An address is hidden and failed sign-ins are not limited. |
| Off | All three switches are off. |
| Recovery on | The recovery line is in `wp-config.php`. |
| Could not check | The settings could not be read. |

### Sign-in limits

| Setting | Range |
|---|---|
| Failed attempts | 1 to 50 |
| Counted within, minutes | 1 to 1,440 |
| Locked for, minutes | 1 to 10,080 |
| Keep records, days | 1 to 365 |

A length set from the command line that is not a whole number of minutes, such as 30 seconds, is shown under an empty
field. Leave the field empty to keep it. A save sends only what you changed; when a value is refused, nothing is saved
and each problem is listed with a link to its field.

### The login address

**The address shown is the address in force**, read from what is saved — not from what is currently
typed into the form. Those differ while you are editing, and showing the unsaved one is how somebody
bookmarks a URL that does not exist yet.

A login address is refused if it:

- is empty, the wrong shape, or one of the paths WordPress reserves (`wp-admin`, `wp-login`,
  `login`, `admin`, feeds, and others);
- **is already used by a published page**, or by anything else on the site that routes that
  address — a post type archive, a category base, another plugin's endpoint.

That second group matters more than it sounds. `about` is a perfectly valid slug and one of the most
common page slugs there is. Without the check, the login and that page would compete for the same
URL, and you would not find out until somebody tried to sign in.

If a value has to be adjusted before it can be used, CoreX tells you the address that is actually
in force and explains the change. It never shows you what you typed as though it were live. Type another
address, or save any change: a save stores the address in force in place of the one that cannot be used.

### Recovery

The Recovery panel gives two ways back in: a line to add to `wp-config.php`, and a command to run on the server. Both
are instructions with a Copy button. They run outside the admin, because they are for when you cannot get to it. Write
them down before you hide an address.

## Lockouts

Each lockout is **Locked out**, **Ended** or **Released**, with the account it stopped, or "Unknown username" when what
was typed belongs to no account, and when it ends. The codes beside them are fingerprints: they tell usernames and
networks apart and cannot be read back.

**Release** ends one lockout at once. **Release all active lockouts** asks first, then ends every one; it changes no
setting. A lockout that ended while the page was open is reported as already ended, and the table is redrawn.

While failed sign-ins are not limited, nobody is blocked. A lockout that has not ended then reads **Not applied**,
the count reads "None applied", and **Release all active lockouts** is not shown. Each such lockout keeps its own
**Release**, because it applies again if the limit is turned on before it ends.

[Security](security.md#releasing-a-lockout) has the routes behind the two buttons.

## Dates

Every date on this screen uses the shared CoreX date contract — the site's timezone, your language,
and a form a person can read. See [Dates and times in the CoreX admin](dates-and-times.md).
