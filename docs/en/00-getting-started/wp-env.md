---
title: Local setup — wp-env (Docker)
description: Run Corex with wp-env — a one-command WordPress in Docker, no local PHP or database.
audience: setup
stability: stable
last_verified: 2026-12-06   # steps 2 to 4 and the everyday commands, run against Docker 28.0.1 on Windows 11 (DECISIONS #735)
---

# Local setup — wp-env (Docker)

This is the **zero-install** option: `wp-env` runs WordPress in Docker for you, mapping the Corex source in
automatically from the committed [`.wp-env.json`](../../../.wp-env.json). You do not install PHP, a database, or
WordPress yourself — only Docker and Node.

> **Scope note (be aware):** `.wp-env.json` maps the **theme** and the three framework plugins
> (`corex-core`, `corex-blocks`, `corex-config`). The optional add-ons (`corex-ui`, `corex-email`, the kits,
> …) are **not** mapped here — wp-env is ideal for core framework work. To run the full add-on set, add their
> paths to `.wp-env.json` `plugins`, or use one of the native setups
> ([WAMP](./windows-wamp.md) / [Linux](./linux.md) / [macOS](./macos.md)).

> **CoreX itself does not start here yet (measured 2026-12-06).** WordPress starts and lists the three plugins
> as active, but each of them loads CoreX's classes from the autoloader in the repository's root `vendor/`
> folder, and `.wp-env.json` does not map that folder into the container. The plugins find no autoloader and do
> nothing: CoreX's bootstrap class is never loaded and `wp corex` is not a registered command. Until that is
> fixed ([`PROGRESS.md`](../../../PROGRESS.md), "Open, and not hidden"), use a native setup to work on CoreX.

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

## Step 1 — Get the code and install dependencies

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

## Step 2 — Start the environment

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

## Step 3 — Build the block assets

The blocks ship as source; compile them once (re-run after editing block JS/SCSS):

```bash
npm run build
```

```text
webpack compiled successfully
```

## Step 4 — Verify it boots

`wp-env` runs WP-CLI inside the container via `npx wp-env run cli wp …`:

```bash
npx wp-env run cli wp core version
```

```text
7.3-alpha-65943
```

The number is WordPress trunk's on the day you start it, so yours is later.

```bash
npx wp-env run cli wp plugin list --status=active --field=name
```

```text
corex-blocks
corex-config
corex-core
```

wp-env maps the theme under its folder's name, `theme`, and does not activate it. Activate it once:

```bash
npx wp-env run cli wp theme activate theme
```

```text
Success: Switched to 'Corex' theme.
```

The three plugins are active and, as the note at the top of this page says, dormant: `npx wp-env run cli wp corex`
answers `Error: 'corex' is not a registered wp command.` in this environment.

Open **http://localhost:8888** (site) and **http://localhost:8888/wp-admin/** — the wp-env default admin is
`admin` / `password`.

## Everyday commands

```bash
npm run env:start          # start (or resume) the environment
npm run env:stop           # stop the containers
npx wp-env reset all       # reset both databases to a fresh install
npx wp-env run cli wp ...  # run any WP-CLI command inside the container
npx wp-env destroy         # remove the environment entirely: containers, volumes, images and local files
```

`reset` replaces `clean`, which `@wordpress/env` 12 still accepts and reports as deprecated. `destroy` asks before
it removes anything; `--force` skips the question.

## Where to next

- The full custom **Docker dev stack** (php-fpm + nginx + MariaDB + redis + mailpit), if you need more than
  wp-env provides: [Deployment → Docker](../05-deployment/).
- [Team workflow](../04-team-workflow/) · the **docs-app** site for the framework reference.

## See also

- [`.wp-env.json`](../../../.wp-env.json): the mapping this guide uses ·
  [wp-env docs](https://developer.wordpress.org/block-editor/reference-guides/packages/packages-env/) ·
  [Glossary](../../_glossary.md)
