---
title: Operations modes
description: The six modes of a CoreX site, what each does to visitors, forms, email and search engines, and how to change one from the screen or the command line.
---

A CoreX site is in one mode at a time. The mode decides who sees the site, whether forms accept anything, where email
goes and whether search engines are kept out. Change it in **CoreX → Operations & Security → Environment & Maintenance**.

## What each mode does

| Mode | Visitors get | Forms | Email | Search engines |
|---|---|---|---|---|
| **Development** | The site | Accepted | Kept in Email Studio, nothing is sent | Kept out |
| **Staging** | The site | Accepted | Kept, unless live delivery is on with a provider | Kept out |
| **Production** | The site | Accepted | Sent | Follow **Settings → Reading** |
| **Coming soon** | [The launch page](/guides/coming-soon/), with a 200 | Accepted | Sent | See only the launch page |
| **Forms paused** | The site, with a message in place of each form | Refused with a 503 | Sent | Follow **Settings → Reading** |
| **Maintenance** | The maintenance page, with a 503 | Refused with a 503 | Sent | Told to come back later |

The screen shows the same answers for your own site before you apply a change. Without CoreX Mail there is nowhere to
keep an email, so Development and Staging refuse it and record the refusal in the activity log.

"Forms" means every public submission CoreX takes: forms, flows, newsletter sign-ups, bookings, job applications and
account registration. Administrators can still submit one to test it.

:::caution[Staging and Development are not private]
Anybody with the address can open the site. The modes keep search engines out, not people.
:::

## When the environment is locked

`APP_ENV` in `.env`, the network or the `corex_app_env` option can fix the site's environment. The screen then names what
locks it, and offers only that environment's mode, Coming soon, Forms paused and Maintenance. Email and search engines
follow the locked environment in all of them. A live site with `APP_ENV=staging` left in `.env` keeps its email and
stays out of search results.

With nothing locked and no mode chosen, CoreX follows WordPress's environment type.

## Change the mode

| To choose | You confirm with |
|---|---|
| Development, Staging | Nothing |
| Coming soon, Forms paused, Maintenance | A tick |
| Production, when every blocking check passes | The word `PRODUCTION` |
| Production, while a check blocks it | The words `GO LIVE ANYWAY`, which are recorded with the checks you skipped |

The same rules hold on the command line:

```bash
wp corex mode get
wp corex mode set staging
wp corex mode set maintenance --acknowledge --user=<login>
wp corex mode set production --phrase=PRODUCTION --user=<login>
```

Without the confirmation nothing changes, and the command exits with status 1. Setting the mode the site is already in
exits with status 0. A change is kept in the mode history with the name of the person who made it, and the page-cache plugins CoreX
knows are asked to clear their pages.

## What visitors read

**Messages for visitors**, under the mode cards, holds the text of the maintenance page and of the notice in place of a
paused form, one for each language of the site. **Back by** is optional: visitors read when the site will be back, and
`Retry-After` follows it. Saving a message does not change the mode, so write it ahead of time.

A readable `wp-content/maintenance.php` replaces CoreX's maintenance page.

## Close your own routes too

A REST route of yours that takes public submissions closes in Forms paused and Maintenance when it says so:

```php
register_rest_route('acme/v1', '/quotes', [
    'methods'             => 'POST',
    'callback'            => $callback,
    'permission_callback' => '__return_true',
    \Corex\Http\PublicSubmission::MARKER => true,
]);
```

A refused request gets a 503, with the code `forms_paused` or `site_in_maintenance` and the message visitors read. The
marker closes the route in those two modes and nothing else: check and limit what it accepts yourself.

## Before going live

HTTPS, hidden debug output and search indexing matter only on a live site, so Development and Staging list them under
**Before going live** and do not count them as warnings. Going live checks everything, in every mode. See
[the launch checklist](/guides/security/#launch-checklist).
