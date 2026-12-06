---
title: wp-env / Docker
description: Run Corex in a throwaway containerised WordPress with @wordpress/env.
---

For a disposable, reproducible WordPress, use [`@wordpress/env`](https://developer.wordpress.org/block-editor/reference-guides/packages/packages-env/)
(Docker). The repo already ships a `.wp-env.json` mapping the theme and the three framework plugins.

:::caution
CoreX itself does not start in this environment yet (measured 2026-12-06). The three plugins are listed as
active, but the autoloader in the repository's root `vendor/` folder is not mapped into the container, so they
load no CoreX class, and `wp corex` is not a registered command. Use the
[WAMP / Apache](/getting-started/wamp-apache/) path to work on CoreX until this is fixed.
:::

## Prerequisites

- Docker Desktop running
- Node.js 22.22.2 or later, and `npm install` done at the repo root (`@wordpress/env` is a dev dependency)

## Start / stop

```bash
npm run env:start    # boots WordPress trunk at http://localhost:8888 (admin/password); a tests site at :8889
npm run env:stop
```

`wp-env` mounts the mapped plugins/theme from `.wp-env.json`, so your source edits are live
in the container.

## Build assets + run WP-CLI

```bash
npm run build                          # compile blocks (SCSS + JS)
npx wp-env run cli wp plugin list      # WP-CLI inside the container
```

:::note
The default admin for wp-env is `admin` / `password` at `http://localhost:8888/wp-admin/`.
wp-env activates the three mapped plugins itself. It maps the theme under its folder's name and leaves it
inactive: activate it with `npx wp-env run cli wp theme activate theme`.
:::
