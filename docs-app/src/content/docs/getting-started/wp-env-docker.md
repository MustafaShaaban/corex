---
title: wp-env / Docker
description: Run Corex in a throwaway containerised WordPress with @wordpress/env.
---

For a disposable, reproducible WordPress, use [`@wordpress/env`](https://developer.wordpress.org/block-editor/reference-guides/packages/packages-env/)
(Docker). The repo already ships a `.wp-env.json` mapping the theme, the four framework plugins and the
root Composer autoloader they load their classes from.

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

## Install PHP dependencies, build assets, activate the theme

```bash
npx wp-env run cli --env-cwd=wp-content composer install   # writes the repo's vendor/ (or run composer install on the host)
npm run build                                              # compile blocks (SCSS + JS)
npx wp-env run cli wp theme activate corex
npx wp-env run cli wp corex doctor                         # WP-CLI and wp corex inside the container
```

Until `vendor/autoload.php` exists the CoreX plugins are active and do nothing, and `wp corex` is not a
registered command.

:::note
The default admin for wp-env is `admin` / `password` at `http://localhost:8888/wp-admin/`.
wp-env activates the four mapped plugins itself and leaves the theme inactive, also after
`npx wp-env reset`. The add-ons are not activated in this environment.
:::
