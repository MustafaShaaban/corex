---
title: Local setup — wp-env (Docker)
description: Run Corex with wp-env — a one-command WordPress in Docker, no local PHP or database.
audience: setup
stability: stable
last_verified: 2026-12-06   # steps 2 to 5 and the everyday commands, run against Docker 28.0.1 on Windows 11 (DECISIONS #736)
---

# Local setup — wp-env (Docker)

This is the **zero-install** option: `wp-env` runs WordPress in Docker for you, mapping the Corex source in
automatically from the committed [`.wp-env.json`](../../../.wp-env.json). You do not install PHP, a database, or
WordPress yourself — only Docker and Node.

> **Scope note (be aware):** `.wp-env.json` maps and activates the four framework plugins (`corex-core`,
> `corex-blocks`, `corex-config`, `corex-forms`) and maps the **theme** as `corex`. CoreX loads its classes from
> the autoloader in the repository's root `vendor/` folder, so the file also maps `vendor/`, `composer.json`,
> `composer.lock`, `packages/cli` and `addons/` under `wp-content/`, at the paths they have in the repository.
> The optional add-ons (`corex-ui`, `corex-email`, the kits, …) are **not** activated: their folder is there so
> that their classes resolve, and WordPress does not list them as plugins. For the full add-on set, use one of
> the native setups ([WAMP](./windows-wamp.md) / [Linux](./linux.md) / [macOS](./macos.md)).

## Before you start — prerequisites

### Docker

**Docker** runs the WordPress stack in containers so you do not install PHP/MySQL on your machine.

- **Windows / macOS:** install **Docker Desktop** from <https://www.docker.com/products/docker-desktop/> and
  start it.
- **Linux:** install Docker Engine — <https://docs.docker.com/engine/install/> — then
  `sudo usermod -aG docker $USER` and re-log in.

Verify the daemon is running:

```bash
docker --version && docker ps
```

```text
Docker version 25.0.3, build ...
CONTAINER ID   IMAGE   COMMAND   CREATED   STATUS   PORTS   NAMES
```

### Node.js + npm

**Node.js** provides `npx`, which runs `wp-env`. Install Node.js 22.22.2 or later from <https://nodejs.org/>: it is what
the repository's `package.json` asks for, and `@wordpress/env` 12, the release CoreX installs, requires 22.13 or
later itself.

```bash
node --version && npm --version
```

```text
v22.22.2
10.9.7
```

## Step 1: Get the code and install dependencies

```bash
git clone https://github.com/MustafaShaaban/corex.git
cd corex
npm install
```

```text
added 1400 packages in 45s
```

> `npm install` brings in `@wordpress/env`; the repo's `package.json` exposes it as `npm run env:start` /
> `npm run env:stop`.

## Step 2: Start the environment

```bash
npm run env:start
```

```text
> corex-framework@<version> env:start
> wp-env start

...
WordPress development site started at http://localhost:8888
MySQL is listening on port <port>
WordPress test site started at http://localhost:8889
MySQL for automated testing is listening on port <port>

 ✔ Done! (in 178s 670ms)
```

The first run clones WordPress trunk (`WordPress/WordPress#master`), builds the images and configures them
(PHP 8.3, `WP_DEBUG` on) per `.wp-env.json`: it took 3 minutes when measured, and a later start about one.
`@wordpress/env` 12 also prints a deprecation warning about the tests environment before it starts; both sites
still start.

If the output says wp-env "could not find a .wp-env.json configuration file", you are not in the repository's
root: wp-env reads the file from the directory it is run in, and without it starts a WordPress with nothing of
CoreX mapped.

The start creates an empty `vendor/` folder in the repository if there is none. Step 3 fills it.

## Step 3: Install the PHP dependencies

CoreX's plugins load their classes from `vendor/autoload.php` in the repository's root. Until that file exists
they are active and do nothing, and `wp corex` is not a registered command. Composer is in the container, so
you can write `vendor/` without PHP on your machine:

```bash
npx wp-env run cli --env-cwd=wp-content composer install
```

```text
...
Generating optimized autoload files
```

It took a minute and a half when measured. The folder it writes is the repository's own `vendor/`, so it stays
when the environment is stopped or destroyed. If you have PHP 8.3 and Composer on your machine, `composer install`
in the repository's root, run before the start, does the same.

## Step 4: Build the block assets

The blocks ship as source; compile them once (re-run after editing block JS/SCSS):

```bash
npm run build
```

```text
webpack compiled successfully
```

## Step 5: Activate the theme and verify it boots

`wp-env` runs WP-CLI inside the container via `npx wp-env run cli wp …`. It activates the mapped plugins itself
and leaves the theme inactive, so activate it once:

```bash
npx wp-env run cli wp theme activate corex
```

```text
Success: Switched to 'Corex' theme.
```

```bash
npx wp-env run cli wp plugin list --status=active --field=name
```

```text
corex-blocks
corex-config
corex-core
corex-forms
```

```bash
npx wp-env run cli wp corex doctor
```

```text
status	check	detail
GOOD	PHP version	PHP 8.3.37 meets the Corex minimum (8.3).
GOOD	WordPress version	WordPress 7.3-alpha-65943 meets the Corex minimum (7.0).
...
GOOD	Block assets	All Corex block scripts and styles resolve correctly.
Warning: Health check passed with recommendations.
```

The WordPress version is trunk's on the day you start it, so yours is later. If the answer is
`Error: 'corex' is not a registered wp command.`, `vendor/autoload.php` is missing: run step 3.

Open **http://localhost:8888** (site) and **http://localhost:8888/wp-admin/**: the wp-env default admin is
`admin` / `password`. CoreX's screens are under **COREX FRAMEWORK** in the admin menu.

## Everyday commands

```bash
npm run env:start          # start (or resume) the environment
npm run env:stop           # stop the containers
npx wp-env reset all       # reset both databases to a fresh install
npx wp-env run cli wp ...  # run any WP-CLI / wp corex command inside the container
npx wp-env destroy         # remove the environment entirely: containers, volumes, images and local files
```

`reset` replaces `clean`, which `@wordpress/env` 12 still accepts and reports as deprecated. After a reset the
plugins are active again and the theme is not: repeat `wp theme activate corex`. `destroy` asks before it removes
anything; `--force` skips the question.

## Where to next

- The full custom **Docker dev stack** (php-fpm + nginx + MariaDB + redis + mailpit), if you need more than
  wp-env provides: [Deployment → Docker](../05-deployment/).
- [Team workflow](../04-team-workflow/) · the **docs-app** site for the framework reference.

## See also

- [`.wp-env.json`](../../../.wp-env.json): the mapping this guide uses ·
  [wp-env docs](https://developer.wordpress.org/block-editor/reference-guides/packages/packages-env/) ·
  [Glossary](../../_glossary.md)
