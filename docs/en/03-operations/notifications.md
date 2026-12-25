# Notifications and the Command Center

The CoreX Notification Center collects the things that need someone's attention — a new form submission, a failed
email, a background job that failed, an access request, a login lockout, a readiness blocker — and surfaces them
consistently across the admin. Every read is scoped to the current user: you only ever see what you are allowed to see.

## Where notifications appear

- **The bell** — on every CoreX screen, the bar at the top shows a bell with your real unread count (capped
  visually at `99+`, with the true count in its accessible label). It is keyboard operable and opens a drawer.
- **The drawer** — opens from the bell: a modal dialog listing your notifications as the same items the full
  screen shows, minus the management controls — a glance keeps each record's own primary action and
  *Mark all as read*. It traps focus while open, closes on `Escape`, and returns focus to the bell.
- **The Notifications screen** (`CoreX → Notifications`) — the full center: the three views below, severity and
  category filters, an *assigned to me* toggle, pagination, and a Preferences tab.
- **The admin-toolbar entry** — on non-CoreX screens (and the front end), the WordPress toolbar carries a
  *Notifications* entry with your unread count. It never appears at the same time as the CoreX bell — on a CoreX
  screen the bell owns that surface.
- **The Overview** has no notifications card of its own. Its *Needs you* card lists what is waiting now, read when the
  page opens, whether or not a notification was raised for it.
- **The Dashboard Command Center** — a widget on the WordPress dashboard (see below).

Access to the full Notifications screen requires the **Manage notifications** ability
(`corex_manage_notifications`). Administrators hold it automatically; grant it to others through
`CoreX → Access`.

### Views

Three views, one per state a condition can be in. Each is a bounded server-side filter — the screen never
fetches everything and narrows it in the browser.

| View | Shows |
| --- | --- |
| **Action needed** | Conditions that are live and ask something of you: a demanding severity (critical, error, warning, action) or a record carrying its own primary action. |
| **Updates** | Live, but asks nothing of you — the informational stream — plus anything you have snoozed. |
| **History** | Over: resolved, dismissed, or expired. The archive, not the audit log; permanent evidence lives in Activity. |
| **Preferences** | Your per-category toggles (see below). |

**Which view an item lands in never depends on whether you have read it.** That is the distinction the whole
screen turns on: reading is something you did, not something that happened to the condition. A readiness
blocker you have opened and not fixed stays in **Action needed**.

Category, severity, and *assigned to me* are **filters**, applied within whichever view you are in — not
views of their own. Assignment means notifications that name you personally (the assignee of a submission, or
a message addressed to you); things you can see because you hold an ability are not "yours".

Three more distinctions are easy to miss and worth stating plainly:

- **Read is yours; resolved is everyone's.** Marking something read changes only your copy. Resolving a
  condition ends it for every recipient, and needs **Manage notifications** — so the *Mark resolved* control
  is hidden entirely from anyone without it, rather than shown and refused.
- **Dismissed is not resolved.** Hiding a shared notification hides it for you alone — it never resolves the
  underlying condition for anyone else.
- **Snoozed is "not now", not "done".** A snoozed item moves to **Updates**, not History, and returns to
  **Action needed** on its own when the snooze elapses.

### What one notification tells you

Each item states what happened and, beneath it, everything the record already knows: its severity, the module
it came from, the environment, when it last occurred, how many times, whether the condition is still live, and
whether you have read it. Its controls are *Mark read* / *Mark unread*, *Snooze for a day*, *Dismiss*,
*Mark resolved*, and the record's own primary action — with anything you may not do left out rather than
disabled. The header drawer renders the same item with the management controls dropped, so the drawer and the
screen cannot tell you different things about the same record.

### Going where a notification points

A notification that is about somewhere carries the address. The **title is a link** and there is a button
beside it; both go to the same place. A new submission opens the inbox already filtered to that form, an
assignment opens the submission itself, a failed job opens Security & mode. The card as a whole is
deliberately *not* the click target — it holds Mark read, Snooze and Dismiss, and controls nested inside a link
behave badly for both a pointer and a screen reader.

**A link you are not offered is a link you could not have used.** Where an action names an ability, the server
withholds the whole action from anyone who does not hold it, rather than sending it and trusting the screen to
hide it — so a notification never hands you a door that will be shut when you reach it. The same applies to
which tab it lands in: a record is filed under **Action needed** for a link only when that link is one you can
actually follow.

Not every notification has one. An export whose kind CoreX cannot place is announced without a link, because a
link to the wrong screen is worse than the sentence that already says the file is ready.

## What produces notifications

Producers turn framework events into notifications. Each is **dependency-aware** — a producer whose module is not
present simply produces nothing. The shipped producers are:

| Source | Notification | Goes to |
| --- | --- | --- |
| New form submission | `submission.new` (merged per form) | Submissions managers |
| Submission notification email failed | `submission.email_failed` | Submissions managers |
| Submission assigned to a person | `submission.assigned` | The assignee |
| Access request filed | `access.request` | Access managers |
| Access granted by approval ended at its expiry | `access.grant.expired` | The person, and the administrator who approved it |
| Background job failed | `job.failed` | Operations managers |
| Export finished | `export.ready` | The person who ran it |
| Sign-in lockout triggered | `security.lockout` (merged per account, or per username fingerprint when the username is no account's; never by the typed username or the address) | Operations managers |
| Email Studio delivery failed | `email.delivery_failed` (merged per provider) | Email managers |
| The site's own email design, brand filter or template could not be used | `email.design_failed` (merged per design) | Email managers |
| Readiness blocker appears / clears | `readiness.blocker` | Operations managers |

Repeats merge into one growing notification (an occurrence count) rather than a flood. What a repeat does to a copy you
have read or dismissed depends on what is repeated:

- **An event that happens again is unread again for everyone.** Another submission of the same form, another failed
  email or another lockout returns to **Action needed** and counts on the bell, also for a person who read or
  dismissed the earlier one.
- **A condition that is only said again changes nothing for you.** A readiness blocker that is still not met, an email
  design that still cannot be used, or a site that is still not set up to send email stays read or dismissed until it
  is resolved, and its count does not grow. The same holds when a submission is assigned again to the person who
  already has it.

A snooze holds in both cases: the notification returns when its time is over. Dismissing a snoozed notification ends
the snooze.

CoreX resolves a readiness blocker when its check passes. It does not resolve the two email conditions: somebody with
**Manage notifications** does, with *Mark resolved*, once the design is mended or a provider is set up. Do that before
dismissing it, since a dismissed notification no longer offers the control: left dismissed and unresolved, it does not
tell you if the same thing breaks again later.

A readiness blocker is raised once, when the check starts to fail, and resolved when it passes. Opening the screens
that show the launch checklist does not raise it again or add to its count; it is raised again only if the check
fails again later. Any notification whose problem ended and came back is new again for everyone, also for a person who
read or dismissed the earlier one; a snooze still holds until its time.

In Development and Staging the checks that matter only on a live site (HTTPS, debug output hidden, search indexing
allowed) raise no notification, and one raised earlier is resolved and moves to History.
Leaving these modes raises it again if the check is still not met. The change is made the next time a screen that
shows the checklist is opened, such as Security & mode, which a mode change returns to.

Unread **Export finished** and **Background job failed** notifications of the same kind of job are shown as one item,
"3 exports finished", with the time of the latest and each member listed with its own link. The bell
counts the group once, and marking it read, dismissing it or resolving it applies to every member. Grouping
is a way of showing: each notification is still stored and kept on its own. A notification that asks for a decision
(an access request, an assignment, a failed email to a person, a readiness blocker) is never grouped.

### New submissions, for both kinds of form

`submission.new` is raised when a submission is **stored**, whether the form was built in Forms & Flows or
registered in code (`Corex\Forms\Form`). A form whose listeners do not store raises nothing: there is nothing in the
inbox to be told of.

- **One item per form.** The key is `submission.new:<form slug>`, and each further submission of that form adds to
  the item's count and makes it unread again. A notification a site publishes itself under the same key adds to the
  same item.
- **The form is named** as the Inbox's form filter names it, and the item's link opens the inbox on that
  form's rows.
- **`submission.email_failed`** (key `submission.email_failure:<form slug>`) is raised when the form's own
  notification email was tried and did not go. For a form registered in code that is known only if the listener that
  sent the email says so. CoreX's `SendEmailListener` does. A listener of your own that sends while the request runs
  does it with one line, shown in the forms guide under "A stored submission is announced". An email sent after the
  request, from a queue, raises no notification when it fails.

## REST API

All routes live under `corex/v1/notifications` and return the standard `{ ok, message, data }` envelope. Reads
require you to be signed in; mutations additionally require a REST nonce; resolving a shared condition requires
**Manage notifications**.

- `GET /notifications` — your bounded, filtered list. Filters: `page`, `per_page`, `view`, `category`,
  `severity`, `source_module`, `status`, `assigned_to_me`, `unread_only`. Unknown filter values are dropped
  rather than guessed at, and `per_page` is clamped.
  - `view` is one of `action_needed`, `updates`, `history`, or omitted for any. It is derived from the
    record's status and severity, **not** from whether you have read it, and each returned item carries its
    own membership as `user_state.view`.
  - `status` is your **derived per-user status** — one of `unread`, `read`, `snoozed`, `dismissed`,
    `resolved`, `expired` — resolved from the shared record plus your own state, in that order of precedence
    (a resolved condition reads as `resolved` however you left your copy). Each returned item also carries it
    as `user_state.status`, so a client never has to re-derive it.
  - `assigned_to_me=1` narrows to notifications that name you personally, not ones you can see through an
    ability.
  - `unread_only=1` is **not** the same as `status=unread`: it means the *condition* is unresolved, which
    includes items you have already read. Prefer `status=unread` when you mean your own unread items.
- `GET /notifications/count` — your unread count.
- `GET /notifications/{id}` — one notification, or `404` if it is not yours to see.
- `POST /notifications/{id}/read` · `/unread` · `/dismiss` · `/snooze` — per-user state.
- `POST /notifications/read-all` — mark everything you can see as read.
- `POST /notifications/{id}/resolve` — resolve the underlying condition (Manage notifications).
- `GET` / `POST /notifications/preferences` — read and save your category preferences.

## Preferences

On the Notifications screen, the **Preferences** tab lists every category with an in-app toggle. Mute the categories
you do not want to see in-app. The mandatory categories — **security**, **system**, and **operations** — can never be
muted; they render disabled and are always shown, because you must not be able to hide something you need to see. The
server enforces this too, so a saved preference can never suppress a mandatory category.

Preferences are stored per user in user meta (`corex_notification_preferences`) — not a custom table.

## Retention and privacy

Notifications are pruned automatically by a **daily** background job (the framework's first recurring job, on
WP-Cron). Only **resolved** conditions and **expired** notifications older than the retention window (90 days) are
removed; an unresolved condition persists however old it is, because it still needs attention. Notification records
are secret-free by construction — a token, credential, or key in metadata is rejected when the notification is
created — and diagnostic detail that carries no such guarantee (a raw job error, for example) is kept off the
notification and left on the owning screen.

## The Dashboard Command Center

The **CoreX Command Center** widget on the WordPress dashboard (visible to administrators) is a server-rendered
summary of three things, each a navigation-only link into CoreX — never an action:

- **Site state** — the current operating mode.
- **Attention** — your unread notification count.
- **Readiness** — the launch checklist's "N of M ready", what still blocks going live, and each check that is not
  ready, by name and in words, linked to its fix.

It runs only local checks: rendering the widget never makes an outbound network request.

## Optional Dashboard widgets

The Command Center appears for everyone with CoreX visibility. Everything else is off until you ask for it.
Turn the optional widgets on under **CoreX → Settings → Brand & appearance**, on the WordPress dashboard card:

| Widget | Setting | Shows | Appears when |
| --- | --- | --- | --- |
| **CoreX Attention** | What needs attention | Your unread CoreX notifications, newest first (up to five) | You have at least one unread notification |
| **CoreX Development** | Development | The operating mode and its warnings | The site is in **Development** |

Four conditions must all hold before an optional widget is added to your dashboard:

1. **It is switched on** in Settings. An unchecked box and a setting that was never saved mean the same
   thing — off.
2. **You hold the ability it declares** — `corex_manage_notifications` for Attention,
   `corex_manage_operations` for Development. Administrators inherit both.
3. **You have something to see.** A widget with no data for you is not registered at all, rather than
   added and left empty.
4. **The mode allows it.** The Development widget appears only in Development — not in Staging, which is a
   rehearsal for production and should look like one, and not in Maintenance.

Both widgets read the same services as their full CoreX screens, make no remote calls, and offer links
only — no widget switches a mode, deletes, approves, or migrates anything. Because they are ordinary
dashboard widgets, WordPress's own **Screen Options** can still hide one per user.

## For developers: adding a producer

A producer is any class implementing `Corex\Notifications\NotificationProducer`:

1. Define a domain event in your module implementing `Corex\Events\Event`.
2. Dispatch it from your module's service through the injected `Corex\Events\EventDispatcher`.
3. Write a producer whose `register()` listens for that event and publishes a `Notification` through
   `Corex\Notifications\NotificationService`, and whose `isAvailable()` returns `class_exists(YourEvent::class)`.
4. Add it in `ConfigServiceProvider::registerNotificationProducers()`.

Publish a notification with `Notification::create(...)`, choosing a category, a severity, a recipient
(`NotificationRecipient::forUser`/`forUsers`/`forAbility`), and a **dedup key**: reuse one key for something that
recurs so occurrences merge, or a unique key per distinct item. Publishing a key again makes its notification unread
again for everyone, which is right for an event. If your producer publishes the same open problem each time it looks,
pass `isCondition: true`: it is then not counted again, and what each person did with it holds until you call
`NotificationService::resolve()`. A notification whose `expiresAt` has passed stays expired when its key is published
again, so leave the expiry out of one that recurs.

`publish()` never throws. A notification that could not be stored is written to the PHP error log and comes back with no
id, so your event's own work goes on.

Put a mail-failure notification in the `email` category so the channel policy can keep it off email: never email an
email failure.
