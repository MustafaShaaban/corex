---
title: Getting started
description: Get Corex running on your machine — one guide per operating system.
audience: setup
stability: stable
last_verified: null
---

# Getting started

Local setup for a developer with **zero** prior Corex experience. Pick your operating system — each guide
introduces every tool it needs and ends with a booting site.

## Guides

| Guide | For | When to choose it |
|---|---|---|
| [Windows + WAMP](./windows-wamp.md) | Windows + WAMP | You run WAMP; one script does the whole bootstrap. |
| [Windows + XAMPP](./windows-xampp.md) | Windows + XAMPP | You run XAMPP; same script, XAMPP paths. |
| [Linux (Ubuntu / Debian)](./linux.md) | native Linux | apt-based stack; manual WP-CLI flow + symlinks. |
| [macOS](./macos.md) | native macOS | Homebrew stack; shares the Linux WP-CLI flow. |
| [wp-env (Docker)](./wp-env.md) | any OS, zero install | You have Docker + Node and want one command — best for core framework work. |

Each follows the getting-started shape in
[`contracts/page-contract.md`](../../../specs/028-developer-handbook/contracts/page-contract.md): tool intros,
command → expected output, the monorepo → `wp-content/` mapping (junctions on Windows, symlinks on Linux/macOS,
auto-mapped by Docker), and a boot verification (`wp theme list` shows `corex`; under wp-env it shows `theme`,
the folder's name).

> **Not sure which?** If you already run WAMP or XAMPP, use that. If you want the least setup and have Docker,
> use [wp-env](./wp-env.md). For the full add-on set with native performance, use
> [Linux](./linux.md) / [macOS](./macos.md) / [WAMP](./windows-wamp.md). wp-env starts WordPress with the
> CoreX plugins mapped, but CoreX itself does not start there yet (see the note at the top of its guide), so
> choose a native setup to work on the framework today.

## Verification status (D12)

| Guide | Verified |
|---|---|
| [Windows + WAMP](./windows-wamp.md) | ✅ **2026-06-12** — run against the project's live WAMP environment (`wp theme list`/`wp plugin list` confirmed; `composer test` 295 green). |
| [Windows + XAMPP](./windows-xampp.md) | ⏳ authored; not yet run on a clean XAMPP machine. |
| [Linux](./linux.md) · [macOS](./macos.md) | ⏳ authored; not yet run on a clean Linux/macOS machine. |
| [wp-env (Docker)](./wp-env.md) | ⚠️ **2026-12-06**: run against Docker 28.0.1 on Windows 11. WordPress trunk starts on ports 8888 and 8889 with the three plugins listed as active; CoreX stays dormant, because the root autoloader is not mapped (the note at the top of the guide). |

> The unverified guides reuse the **same** WP-CLI flow and the real `scripts/setup-wordpress.ps1`, so their
> commands are accurate; the ⏳ marks a clean-machine run, not a doubt about the steps.

## After setup

- Learn how the team works: [Team workflow](../04-team-workflow/).
- Deploy it: [Deployment](../05-deployment/).
- Learn the framework + look up classes: the **docs-app** site
  ([what lives where](../../README.md#what-lives-where)).
