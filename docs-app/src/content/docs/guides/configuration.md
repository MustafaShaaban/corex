---
title: Settings & feature flags
description: The layered Config engine, the admin settings UI, and feature flags.
---

## Layered config

`Config::get()` resolves a dot-notation key across three layers, first match wins:
**`.env`** (project root) → **WordPress options** → **shipped defaults** (`config/*.php`).

:::caution[What the project root is]
It is the directory two levels above the real location of the `corex-core` plugin, and the
`.env` is read from nowhere else. Where the plugin is **linked** into WordPress (a
development checkout, a release directory on a server) that is the repository, outside
the web root. Where it is **copied** into `wp-content/plugins/` (the shared-host package)
that is `wp-content/`, inside the web root: do not create a `.env` there, set options
instead. Environment variables of the server are not read. The deployment guide has the
detail: `docs/en/05-deployment/secrets-backups-zero-downtime.md`.
:::

```php
use Corex\Support\Facades\Config;

Config::get('app.name');             // 'Corex' from defaults
Config::get('forms.email.recipient', '');
```

A dot key maps to an option `corex_<key_with_underscores>` and an env var
`KEY_WITH_UNDERSCORES` (`app.name` → option `corex_app_name`, env `APP_NAME`). Shipped
namespaces: `app`, `query`, `security`, `theme`, `features`, `updates`.

## The settings UI

`corex-config` registers a top-level **CoreX** admin menu with a server-rendered settings
screen. It persists each field to the `corex_*` option the Config option layer reads, so a
saved setting flows into the framework with no extra wiring.

Settings has six pages, each saved on its own:

| Page | Address (`section=`) | What it holds |
|---|---|---|
| **Brand & appearance** | `general` | Your company, the main button, the CoreX admin's logo and appearance, the two WordPress dashboard panels |
| **Email & forms** | `email` | Who emails come from, replies, how an email looks, spam protection, questions from Guides |
| **Media** | `media` | WebP copies of images, for new uploads and for the library |
| **Performance checks** | `insights` | The PageSpeed Insights and Cloudflare keys |
| **Data retention** | `retention` | How long submissions are kept, and what CoreX keeps for how long |
| **Advanced** | `advanced` | Facts about the site, to copy into a support request |

An address of an earlier version still works: `section=captcha`, `section=guides` and every
`corex_tab=` value open the page that holds those settings now, at their card.

Two companion screens sit under the same **CoreX** menu (all share the `AdminGuard`
capability + nonce check):

- **Add-ons** — enable/disable each Corex add-on (its plugin **and** its feature flag,
  together), dependency-aware (it refuses a toggle that would break a dependency, e.g.
  disabling `corex-ui` while a kit needs it).
- **Setup** — pick a starter kit and apply it: it enables the kit’s flags, activates its modules,
  and **creates the kit’s pages** (a composed front page + About/Contact, etc.) idempotently. The seeded
  pages are tracked so `wp corex reset` removes exactly them.
- **Data** — a DataViews table of your form **submissions** (and any registered Corex custom-table source),
  with sorting, pagination, and delete. Served by the cap-gated `corex/v1/data` REST routes. **Custom tables
  appear automatically**: mark a Corex-managed table *managed* (register a `ManagedTable` with the
  `ManagedTables` registry) and it shows up here like a post-type list — no admin code, opt-in, with prepared +
  bounded queries (spec 038).
- **Performance** — performance (PageSpeed/Lighthouse) + agent-readiness cards with a Run button (see
  [Performance](./insights.md)).

## Feature flags

`features.*` flags gate optional or edition behaviour through the same layered engine:

```php
Config::enabled('mail_queue');   // false until enabled
// or inject the service:
$flags = $container->make(\Corex\Support\Config\FeatureFlags::class);
$flags->enabled('pro');
$flags->all();                    // ['pro' => false, 'mail_queue' => false, …]
```

Only a truthy value (`1` `true` `on` `yes`) enables a flag. Flip one per-site by an option
(`corex_features_<flag>`) or env (`FEATURES_<FLAG>`) — no code change. Registered flags
live in `config/features.php`: `pro`, `mail_queue`, `dataviews_admin`, `woocommerce_kit`.

:::tip[Free vs Pro]
The Free/Pro split rides on `features.pro` — Free builds leave it off; Pro distributions
enable it. One codebase, gated by a flag.
:::

## The control panel

Each page groups its settings into cards, with the card's name beside its fields. The bar at
the bottom counts the changes that are not saved; **Discard** puts them back, and leaving the
page with some asks first. A value that is not valid is refused by name and what was saved
before is kept, while the other fields are saved.

A card that belongs to an add-on follows it. While the add-on is off, the card says so, is
read-only and links to **Add-ons**; when it is not installed the card is not there. A value
set in the site's `.env` file or by the network is shown, says where it is set, and cannot be
edited here.

## Captcha

Under **CoreX → Settings → Email & forms → Spam protection**, pick a provider (none / honeypot / reCAPTCHA v3 / Turnstile / hCaptcha). Key-based drivers show a
**site key** and a write-only **secret**, plus a score threshold and action for reCAPTCHA v3.
reCAPTCHA v3 shows a visitor nothing; Turnstile and hCaptcha show their widget above a protected
form's button. Once a
provider and both of its keys are saved, a **Test verification** button (added by the Corex Captcha
add-on, under the secret field) asks the provider about the secret key and says the answer in words,
in a region a screen reader announces: it works, the key is wrong, a key is missing, or the provider
cannot be reached. The site key is checked when the widget loads for a visitor. Until both keys are
saved the button is not offered, and the field says what is needed. The secret is used only in the
outbound probe and **never** appears in a response or on screen.

The Performance screen similarly has a per-provider **Run check** button. A PageSpeed run that could not complete
(a local address, a quota, a refused key, no answer) says **Could not run** with the reason and a
**Retry** button, and has no score or grade.
