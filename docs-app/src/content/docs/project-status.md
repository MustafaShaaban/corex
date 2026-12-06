---
title: Project status
description: What works, what is partial, and what is not built — with the file that records each one.
---

:::note[One source]
This page is generated from [`PROJECT-STATUS.md`](https://github.com/MustafaShaaban/corex/blob/main/PROJECT-STATUS.md) in the repository
root, which is the canonical copy. Edit that file; this one is rebuilt from it.
:::

**Version 0.48.1** · updated 2026-10-14

This page exists so you do not have to read the git history to find out what you are adopting.
Everything below is traceable to something in this repository — a spec, a policy file, a test
exclusion, a source directory. Nothing here is stated from memory, and the sources are named so you
can check any line of it.

Three statuses, and they mean specific things:

| | Meaning |
|---|---|
| **Stable** | Built, tested, and used. Its contract is not expected to change. |
| **Partial** | Real and working, with a named gap. The gap is stated, not implied. |
| **Planned** | Not built. Listed so you can tell "we chose not to yet" from "we forgot". |

One thing worth knowing about how this list is written. The failure this project keeps catching in
itself is **a framework describing a capability it does not have**: an upload validator whose
docblock referenced a store nobody had written, a mail add-on documenting `attach()` against a driver
that took four arguments, a notification action whose label the client could never render. Each was
found by comparing a claim to the code, and each is closed. This page is written to be checkable for
the same reason — so the next such gap is found by a reader, not by a customer.

---

## Foundation

| Module | Status | Notes |
|---|---|---|
| `corex-core` | **Stable** | Container (PSR-11), layered config (`.env` → options → defaults), routing, middleware, security, cache, jobs, notifications, mail seams, admin shell. |
| `corex-config` | **Stable** | The admin product: settings, data models, submissions inbox, access, operations, notifications, insights, blog tools. Operations has five modes; Coming soon serves a launch page the theme owns, with a preview link for people without an account (spec 101). A submission can be moved to a trash, restored and deleted for good (spec 105, four of six slices). Exports are CSV, Excel or PDF (spec 103). A reply from the inbox is written in an editor, previewed as the email it will be, and kept on its submission (spec 106, slices 1 to 4 of seven; a reply being written is not kept as a draft yet). On the Data screen several models are exported in one go, and a column that holds personal data is exported only by a person who holds "Export personal data" (spec 109, two of six slices; importing and moving several models are not built). The role matrix can be previewed and applied. A release package is installed from the Releases screen on a site that runs CoreX, step by step, with the recovery link given first; the site can go back to the release before, and the screen shows what happened (spec 107). **Not verified on its target:** it has not been run on a shared host. |
| `corex-forms` | **Stable** | Schema, validation, flow builder, submission pipeline, routing, delivery. A form defined in code takes a file, which is stored out of public reach and opened from its submission in the inbox (spec 081); the form's notification email does not carry the file and prints the number it is stored under. A form defined in code states its wording, can be drawn with a site's own markup, and is challenged by reCAPTCHA, Turnstile or hCaptcha (spec 104); the two widget providers were not submitted through on a real site. |
| `corex-blocks` | **Stable** | Server-rendered blocks with the shared provider/renderer split. |
| `theme/` | **Stable** | FSE block theme. Presentation only — deactivating it breaks presentation, never data. |
| `packages/cli` | **Stable** | `wp corex make:*` generators, `version`, `docs:generate`, release packaging. `make:site` generates what a client repository needs to take framework updates; `npm run verify:framework` checks it (spec 102). |

## Add-ons

| Add-on | Status | What is missing |
|---|---|---|
| `corex-email` (Corex Mail) | **Stable** | Templates, routes, queue, attempt log, Email Studio. A reply leaves in a standard design with a plain-text version beside it, and a site gives its emails its own colours, logo and footer, or its own template, from its own code (spec 106). Live delivery is fail-closed by default — that is deliberate, not a gap. |
| `corex-guides` | **Stable** | Extendable guide registry + support contact (specs 084, 087). |
| `corex-media` | **Stable** | WebP pipeline behind an activation gate that only serves the converted file when it passes. |
| `corex-captcha` | **Stable** | Honeypot, reCAPTCHA, Turnstile, hCaptcha. |
| `corex-ui` | **Stable** | Modal, drawer, tabs, accordion and layout blocks. The modal and the drawer have a browser test of their own (`tests/e2e/block-dialogs.spec.js`); no screen reader was listened to. |
| `corex-assistant` | **Partial** | A chat that answers from the site through free AI tiers in turn, with a callback form in the chat (spec 129). Unit, integration and browser tests; not yet run on a live site. |
| `corex-careers` | **Stable** | Job posts, applications, CV upload through the protected store (spec 081). |
| `corex-profile` | **Partial** | Registration, an auth gateway and session listing (`src/Account`, `src/Session`). The full profile system is explicitly deferred — `ROADMAP.md` §15. |
| `corex-newsletter` | **Partial** | Signed-token subscribe/confirm, a subscriber store, and a notifier that mails the list on publish (`src/Subscriber`, `src/Subscription`). No campaign composer, no scheduling, no segmentation. |
| `corex-bookings` | **Partial** | Call-request capture, routing to a leader directory, and mail (`src/CallRequest*`). No calendar, availability or rescheduling. |
| `corex-kit-company` | **Partial** | The most complete kit: setup wizard, page coverage, demo levels, SEO. `ROADMAP.md` M4 records the remaining section blocks and `make:site` token inheritance as open. |
| `corex-kit-portfolio` | **Partial** | Project post type and two blocks. Not the page coverage M4 defines — `ROADMAP.md` M8. |
| `corex-kit-woo` | **Planned** | Four files: a blueprint, a gate and a provider. It reserves the seam; it is not a store kit. `ROADMAP.md` M9, waiting on Woo design and stable gating. |

## Known open items

Each of these is recorded somewhere in the repository already. The source is the point — you can
verify every one.

### Three browser specs are excluded from a fresh-install run

Two block-editor specs trade a failure between them: whichever opens the editor *first* fails to see
the inserter, demonstrated in both directions. A trace rules out console errors, failed requests,
`php -S` versus nginx, worker starvation and the welcome-guide modal; timeouts from 30s to 150s all
failed, and 150s destabilised neighbouring specs. A third, the flow-builder spec, times out
mid-interaction and — unlike the editor pair — has **not** been shown to be environmental, so it may
be a real slow path.

The editor itself works; `smoke.spec.js` clicks that inserter successfully whenever it is not first.
These are real coverage gaps, diagnosed down to "needs fresh eyes".
*Source: `tests/e2e/playwright.config.js`, `CANNOT_RUN_ON_A_FRESH_INSTALL`.*

### Arabic typography has layout proof, not type proof

The RTL acceptance matrix forces `dir="rtl"` onto English strings, so it proves the layout holds and
proves nothing about Arabic typography. Bidi artifacts visible in those cells belong to the fixture,
not the product. Since spec 121 CoreX ships an Arabic catalogue and an Arabic proof runs every screen
in real Arabic, but the catalogue was drafted by machine and its review by a native Arabic speaker is
still owed; until that review is recorded, this item stays.
*Source: `specs/079-admin-errors-access-request/evidence/after/acceptance-matrix.md`, DECISIONS #196,
#466, #467; `specs/121-tokens-and-type/arabic-review.md`.*

### Development installs may hold leaked test fixtures

`AccessRequestFormTest` used to create a subscriber per test and never delete it. Fixed in spec 091,
but an install that ran the suite before that still holds them — 311 on the one where this was found.
Each carries a pending access request, and the denied surface renders its *pending* state when one
exists, so enough of them make `access-request.spec.js` find a confirmation where it expects a form.

Repository state is correct; this is only about installs that predate the fix:

```bash
wp user list --field=user_login | grep '^corex-079-requester-' | xargs -r -n1 wp user delete --yes
```

The browser suite also left submissions: every inbox seed and contact-form test added rows that the
inbox, Data, Insights and Settings counts then showed. From spec 116 a run removes the submissions it
made and fails if it leaves one without a test's marker. What earlier runs left is removed with
`wp eval-file scripts/clean-test-residue.php`, which lists first and asks, and refuses a production
site.

*Source: `specs/091-rtl-overflow-and-fixture-leak/` and `specs/116-quality-checks/`.*

### The Docker environment starts WordPress, and CoreX does not start in it

`npm run env:start` starts WordPress trunk in Docker from `.wp-env.json`, with the theme and the three
framework plugins mapped and the plugins listed as active. Measured on 2026-12-06: CoreX stays dormant
there. Each plugin loads CoreX's classes from the autoloader in the repository's root `vendor/` folder,
the configuration does not map that folder into the container, and a plugin that finds no autoloader
does nothing, by design. CoreX's bootstrap class is not loaded in the container and `wp corex` is not a
registered command. The theme is mapped under its folder's name, `theme`, and is not activated.

The native setups (WAMP, XAMPP, Linux, macOS) are not affected, and neither is CI, which installs
WordPress with WP-CLI and does not use wp-env. A trial that mapped `vendor`, `packages`, `addons` and
`plugins/corex-forms` under `wp-content/` started CoreX with `wp corex doctor` passing; it is not
committed, because where Composer runs and which add-ons the environment maps are still to decide.

*Source: `DECISIONS.md` #735; `docs/en/00-getting-started/wp-env.md`.*

## Closed, and worth knowing were closed

Two entries stood under *Known open items* in v0.39.0 and no longer do. They are kept, briefly,
because "was this ever a problem, and how was it dealt with" is a fair question to ask of a project
you are evaluating.

### Dependency advisories: one bounded exception

`npm run verify:dependencies` reports **PASS** across Composer, the root npm workspace and the
docs-site npm workspace as of 2026-12-06: zero findings in Composer and the docs site, and in the
root, **one finding covered by one exception**. Three more left the list when GitHub withdrew their
advisories: `sprintf-js` (GHSA-hp3w-g68c-fv3c) on 2026-10-22, `braces` (GHSA-vfj7-8cjw-p6xm) on
2026-10-23 and `deepmerge` (GHSA-gcqx-w48m-w2h4) on 2026-11-16. Ten advisories published since 2026-10-23 (twelve findings) were closed on 2026-10-25 with patched releases
inside the ranges their parents already accept (`body-parser`, `fast-uri`, `serialize-javascript` and `zod`
in the root; `undici` and `zod` in the docs site), with no exception added. Seven more published from 2026-09-18 to 2026-11-09 failed the gate from
2026-11-09: six were closed on 2026-11-10 with `overrides` (`qs`, `glob` 14, `minimatch` 11 and
`isomorphic-git`), and `deepmerge`, which had no fixed release, was a fifth exception (DECISIONS #514) until its
advisory was withdrawn. Thirteen more, published from 2026-12-01 to 2026-12-04 (fourteen findings), failed the gate
from 2026-12-01 together with the `simple-git` exceptions, whose review date had passed. On 2026-12-06 thirteen
findings were closed with patched releases (`cross-spawn`, `minimatch`, `glob` 14, `terser`,
`http-proxy-middleware`, `fast-xml-parser` and `ws`, the last with an override for the copy `@php-wasm/node`
pins), `glob` 7 became an exception, and the `simple-git` four were renewed (DECISIONS #732). Later the same
day the four were removed for good: `@wordpress/env` moved from 11.16.0 to 12.3.0, which depends on
`simple-git` 4, and the tree no longer holds `simple-git` 3 (DECISIONS #734).
That date matters. An advisory is
published by somebody else against a tree that did not move, so this is a measurement, not a
property — on 2026-10-06, with nothing changed here, the gate failed on thirteen advisories, eleven of them
published on 2026-10-05 or 2026-10-06.

The one that is left has no release this tree can take:

| Package | Advisory | Why it cannot be closed |
|---|---|---|
| `glob` 7.2.3 | GHSA-c6wh-w8c3-cv3g (moderate) | The only patched release is 14.0.6 and the 7.x line is unsupported. `npm-packlist` 3, which `@wordpress/scripts` requires, calls glob 7's callback form. It never passes the `ignore` option the defect is in, and only `wp-scripts plugin-zip` loads it, which CoreX does not run. Review by 2027-02-28. |

**The four `simple-git` exceptions are gone, with the release they were for.** Two were rated critical
(GHSA-x6jw-m9v5-85vh, GHSA-v5rq-49vh-5v5c) and two high (GHSA-g4wm-2vf7-vfgr, GHSA-858h-whjf-mvg5), and
all four are fixed in `simple-git` 4 only. `@wordpress/env` 11 called `simple-git` 3 as a function, so
an override to 4 broke `wp-env start` (tried on 2026-10-07). `@wordpress/env` 12 depends on `simple-git`
`^4.0.2`, and the tree now holds 4.2.0 with `@simple-git/argv-parser` 3.1.0. No CI job runs wp-env, so
the move was measured by hand against Docker on 2026-12-06, on 11.16.0 and again on 12.3.0. Both times
`wp-env start --config wp-env.json` cloned `WordPress/WordPress#master`, activated the three mapped
CoreX plugins and answered on ports 8888 and 8889, `start --update` fetched the source again, and
`wp-env stop` left no container running; the plugin and theme lists were the same on both versions.

That measurement also settled an older doubt, and not in CoreX's favour: `npm run env:start` passed no
`--config`, wp-env looks for `.wp-env.json`, and the committed file was `wp-env.json`. On both versions
it warned that it found no configuration and started a WordPress with nothing of CoreX mapped. The file
is renamed `.wp-env.json` (DECISIONS #735), and the script was measured again the same day: no such
warning, WordPress trunk on ports 8888 and 8889, the three plugins listed as active. What that run found
next is under *Known open items*: CoreX itself does not start under wp-env.

The two `extract-zip` exceptions are gone, with the package. `lighthouse` is overridden to 13,
which brings `puppeteer-core` 25 and `@puppeteer/browsers` 3.x, and that unpacks without
`extract-zip`. Nothing here runs that chain — the browser suite drives `@playwright/test`
directly — so the override was checked for what can be checked: the tree installs, and the one
package that depends on `lighthouse` loads against it. `@wordpress/scripts` 36 installs the same
versions by itself, and the override goes when that toolchain upgrade (ESLint 10, stylelint 17) is
done.

Every exception names its dependency path, compensating control, review date and upstream removal
trigger in `.github/dependency-security-policy.json`.

**This section has been wrong twice by standing still.** It said "none open" for a month while the
gate failed on `main`, and after that was corrected it went on saying "one bounded exception"
while the policy file held three. Both were true when written. The gate has run on every pull
request and weekly on `main` since DECISIONS #224, and is **not a required check**, so a red result
on `main` blocks nothing and is only seen by whoever looks. (DECISIONS #224, #226, #227)

This was 24 bounded exceptions as recently as v0.39.0. Closing them needed `overrides` rather than
`npm audit fix`: every vulnerable package was a *transitive* one whose parent pinned it below the
patched version, and what npm proposed instead was a **downgrade** of `@wordpress/scripts` from 33 to
19 — which `CONTRIBUTING.md` forbids. The docs-site half was recorded as blocked by a lockfile
question that turned out to depend on the root being clean, so fixing the root unblocked it and the
Astro 7 migration landed with it. (Spec 089, DECISIONS #206)

### Branch protection

All six checks that run on every pull request are **required** on `main`: the PHP unit suite, the
JavaScript suite, integration against a provisioned WordPress, Playwright, and both CodeQL contexts.
Force-pushes and branch deletion are blocked.

Two things are deliberately *not* set, and the reasons matter more than the settings:

- **`dependency-security` is not required.** It runs on every pull request, but it depends on a
  third-party advisory service, and a required check that an outage can fail blocks every merge
  until somebody re-runs it. Requiring it is deferred until it can survive that (DECISIONS #224).
- **Reviews are not required and admins are not enforced.** This is a single-maintainer repository;
  both would lock the maintainer out of their own `main` rather than add a reviewer.

## Deliberately not built

These are decisions, not omissions. `ROADMAP.md` §15 records them, and §16 makes the rule explicit:
roadmap presence does not authorize implementation.

Front-office editor workspace · header builder · mega-menu builder · full client portal · full
auth/profile system · Pro licensing UI · animation in wp-admin · advanced WooCommerce internals.

## What is next

`ROADMAP.md` is the durable plan; this is the summary.

- **M3 / M4** — navigation, template parts and the complete company-page contract. The substantive
  product direction, and the only items that would be *feature* specs rather than remediation.
- **M5** — component batches, built when a kit proves it needs them rather than all at once.
- **M8 / M9** — portfolio and WooCommerce kit completion.
- **Capability Inspector / System Map** — every provider, seam, job and integration with live health.
  Spec 074 added a bounded version to the Models screen; the full map is its natural successor and is
  deliberately not in 074's scope.

Nothing here is authorized by appearing here. That is `ROADMAP.md` §16, and it is the rule this
project has kept to.

---

This page answers one question — *what works today*. `ROADMAP.md` answers what is planned,
`CHANGELOG.md` what changed, `PROGRESS.md` where to resume, and `DECISIONS.md` why. `README.md`
carries the table of which is which.
