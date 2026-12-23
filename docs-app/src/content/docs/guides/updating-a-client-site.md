---
title: Update CoreX in a client site
description: Create a client repository from a CoreX release, and take each later release without losing any of the client's own work.
---

A client site is built in its own repository: a copy of the CoreX framework with the client's site
beside it. It takes each new CoreX release by **merging** it. Examples use the neutral **Acme**
placeholder and the release tag `v1.2.3`.

## Who owns what

| Owner | Paths |
|---|---|
| **Client** | `sites/**` and `.github/workflows/site-*.yml` |
| **Framework** | Everything else, the repository root included |

The client-owned patterns are listed in `.github/repository-ownership.json`; the framework is
everything not on that list.

:::tip[The rule that keeps an update conflict-free]
Client work never edits a framework-owned path. No framework release ships a file under `sites/`,
so a merge cannot overwrite your site — the only way to get a conflict is to have changed something
the framework also changes. That includes the root `README.md`, `PROGRESS.md`, `DECISIONS.md` and
`CHANGELOG.md`: the client's own are in `sites/acme/`.
:::

## Create the client repository

```bash
git clone --branch v1.2.3 https://github.com/MustafaShaaban/corex.git acme
cd acme
git switch -c main
git remote rename origin upstream
git remote set-url --push upstream DISABLED_DO_NOT_PUSH_TO_COREX
git remote add origin git@github.com:your-account/acme.git
git rm -q .github/dependabot.yml .github/CODEOWNERS
git commit -q -m "Remove the framework's Dependabot and CODEOWNERS files"
git push -u origin main
```

`upstream` is now the framework, fetch-only: a push to it fails instead of reaching the framework.

Remove those two files before the first push. Left in place, Dependabot opens weekly pull requests
against the framework's lockfiles, which a client must never merge, and CODEOWNERS asks the
framework's reviewer to review the client's work.

A repository that uses no coding assistant may also remove `.claude/`, `.agents/`, `.specify/`,
`CLAUDE.md` and `AGENTS.md`. An update may [bring some back](#when-the-merge-conflicts). A client may delete no
other framework file (`clientMayRemove` in `.github/repository-ownership.json` lists them all). The
check reports each as `REMOVED` and passes; editing one is still drift.

In the new repository the framework's CI runs on every push and pull request. The scheduled runs,
the documentation deploy and the dependency advisory check do not run there, and CodeQL runs only
when the repository is public.

Install it, create the local WordPress ([WAMP / Apache + WP-CLI](/getting-started/wamp-apache/)),
then generate the site from the repository root:

```bash
composer install && npm ci && npm run build
wp corex make:site Acme --dir=sites/acme --path=wp
```

`--dir` is where the site goes; `--path` is WP-CLI's own option for the WordPress install. Because
the site is at `sites/acme`, the command also writes:

| File | What it is |
|---|---|
| `sites/acme/corex-baseline.json` | The framework release and commit this site is on. |
| `sites/acme/UPDATING-COREX.md` | The update procedure as a checklist, with your paths. |
| `.github/workflows/site-acme.yml` | The client's own CI. No framework release ships a file with this name. |

Confirm the starting point and commit:

```bash
npm run verify:framework
git add sites .github/workflows/site-acme.yml
git commit -m "Add the Acme site"
```

```text
framework	PASS	0 drifted	0 accepted exceptions	baseline v1.2.3 <commit>
```

## Check before you push

```bash
npm run verify:framework
```

It compares every framework-owned path with the commit recorded in `corex-baseline.json`,
uncommitted changes and untracked files included. Anything that differs is listed:

```text
DRIFT	README.md
framework	FAIL	1 drifted	0 accepted exceptions	baseline v1.2.3 <commit>
```

Undo the change, or move what you needed into `sites/acme/`. The generated workflow runs the same
check on every pull request, plus a clean install and build of the client's packages and the
client's own tests.

## Take a release

1. **Start clean, on a new branch**, and confirm `npm run verify:framework` passes.
2. **Read the _Client impact_ section** of `CHANGELOG.md` for every release between the one you are
   on and the one you are taking. A clean merge does not mean nothing your site depends on changed.
   For a commit of `main`, read the parts under `[Unreleased]` too.
3. **Copy the database**, before the merge. Where WordPress is linked to the repository, the new code is live as
   soon as the merge ends: tables change on the next admin page or scheduled run, and a daily run may delete old
   records for good. The file holds personal data, so keep it outside the repository.

   ```bash
   wp db export ../before-corex-v1.2.4.sql --path=wp
   ```

4. **Merge it.**

   ```bash
   git fetch upstream --tags
   git merge v1.2.4
   ```

   A commit of `main` works in place of a tag, here and for `--record`, by its full 40-character id. Fetch it with
   `git fetch --no-tags upstream main`.

5. **Install and build** the framework, then the client's packages.

   ```bash
   composer install && npm ci && npm run build
   ```

   In `sites/acme/acme-site` and `sites/acme/acme-theme`, wherever there is a `package.json`, run
   `npm ci` (or `npm install`) and `npm run build`.

6. **Apply any database change.**

   ```bash
   wp corex migrate --path=wp
   ```

7. **Record the new baseline, then check against it.**

   ```bash
   npm run verify:framework -- --record v1.2.4
   npm run verify:framework
   ```

   ```text
   RECORDED	sites/acme/corex-baseline.json	v1.2.4	<commit>
   framework	PASS	0 drifted	0 accepted exceptions	baseline v1.2.4 <commit>
   ```

   Record first. Before that the check still compares with the old release and reports the update
   itself as drift.

8. **Check the client theme** with `npm run verify:client-theme`, and add each `MISSING` entry it names. A theme that
   repeats values CoreX changed, such as the status colours or the Arabic font faces, keeps the old ones until you edit it;
   no check reports that.
9. **Run the framework's suites and the client's**, compare the public pages with how they were,
   and open a pull request. `corex-baseline.json` is often the only file under `sites/` that changes.

## The admin menu's new names and groups

The release that brings CoreX's new admin frame renames screens and regroups the menu. Tell the people who use the
site.

| Group | Screen | Was |
|---|---|---|
| (no group) | Overview | Overview |
| Work | Inbox | Submissions |
| Work | Forms & Flows | Forms & Flows |
| Work | Email | Email Studio |
| Work | Data | Data |
| Work | Blog | Blog Pro |
| Work | Assistant | Assistant |
| Insights | Performance | Insights |
| Insights | Notifications | Notifications |
| Site | Security & mode | Operations & Security |
| Site | Updates | Releases |
| Site | Setup | Setup Wizard |
| Account | Add-ons | Add-ons |
| Account | Access | Access & Abilities |
| Account | Settings | Settings |
| Account | Guides | Guides |

- Page addresses, abilities and settings are unchanged, so bookmarks and role grants keep working. Four abilities are shown
  by a new name: Manage email (was Manage Email Studio), Manage the blog (Manage Blog Pro), Manage security and mode
  (Manage operations and security) and Install updates (Install releases).
- The notification bell moved to the bar at the top of each CoreX screen. What your code adds with
  `corex_admin_header_actions` now stands at the end of the heading's row.
- Each person now sets dark or light for themselves, in the bar at the top of a CoreX screen or at the foot of the CoreX
  menu on a phone. The setting under Settings, General and appearance is for whoever has not chosen, and your site keeps it.
- Code that draws CoreX's frame takes `AdminPage` from the container. One made with `new AdminPage()` has no bell, mode
  or unread counts.
- A page you added with `add_submenu_page('corex-settings', ...)` appears under **More**, unless you place it with the
  [`corex_admin_screens` filter](/guides/option-pages/#where-a-page-stands-in-the-corex-menu).

## When the merge conflicts

A conflict in a framework-owned path means it was edited in this repository. Take the framework's
version — during a merge, `--theirs` is the release being merged:

```bash
git checkout --theirs -- README.md
git add README.md
git commit
```

If a release changes `.github/dependabot.yml` or `.github/CODEOWNERS` and this repository deleted
it, git reports a modify/delete conflict. Keep it deleted: `git rm` the file and commit.

Where the assistant files were left out, run this after every merge, once any other conflict is resolved. It
settles a conflict on one of them, and removes one the release added, which comes back with no conflict:

```bash
git rm -rf --ignore-unmatch .claude .agents .specify CLAUDE.md AGENTS.md
git commit
```

## When a framework defect blocks the client

Report it in the framework's repository and take the fix by update. If the client cannot wait,
patch the file and record it under `exceptions` in `corex-baseline.json`, with the `path`, a
`reason` and the `upstream` issue. The check then reports it as an `EXCEPTION` instead of failing,
and fails it as `STALE` once a release contains the fix — at which point delete the exception.

## See also

- [Build a client site](/guides/client-site/) — what `make:site` generates.
- [Updates & distribution](/guides/updates/) — the in-admin updater, for a deployed WordPress with
  no repository behind it.
- [Deploy & distribute](/guides/deployment/) — building what is deployed.
