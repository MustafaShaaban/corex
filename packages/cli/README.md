# Corex CLI (`wp corex make:*`)

Stub-based generators that remove repetitive file creation. The generator **engine**
(render + write) is pure PHP and headless-testable; the **WP-CLI layer**
(`MakeCommand`, `CliServiceProvider`) is the only part that touches `WP_CLI` and is
registered only when WP-CLI is present — on `cli_init`, the hook WP-CLI fires on `init` for
adding commands — Principle IX.

## Requirements

WP-CLI, with the Corex plugins active. Target the install with `--path` when WP-CLI
isn't run from the WordPress root:

```bash
wp corex make:model Invoice --path=wp
```

## Where generated files go

Targets resolve from the Config engine (`config/app.php`, overridable by options or
`.env`):

| Config key | Default | Used for |
|---|---|---|
| `app.path` | `''` → falls back to `WP_CONTENT_DIR/corex-app` | base dir for generated files |
| `app.namespace` | `App` | namespace of generated classes |
| `app.prefix` | `corex` | post-type prefix, block name prefix, text domain |

## Commands

### Single-class generators

| Command | Creates | Path |
|---|---|---|
| `wp corex make:model <Name>` | a read-only `Corex\Models\Model` subclass | `<base>/Models/<Name>.php` |
| `wp corex make:repository <Name>` | a repository class | `<base>/Repositories/<Name>Repository.php` |
| `wp corex make:controller <Name>` | a thin controller | `<base>/Controllers/<Name>Controller.php` |
| `wp corex make:service <Name>` | a service class | `<base>/Services/<Name>Service.php` |

`<base>`, the namespace and the prefix are chosen in this order:

1. `app.path`, `app.namespace` and `app.prefix` when `app.path` is set: `APP_PATH`, `APP_NAMESPACE` and
   `APP_PREFIX` in the repository's `.env`.
2. The client plugin, in a repository with exactly one site under `sites/`: `sites/<client>/<slug>-site/src`,
   the namespace of its service provider, and the plugin's slug as the prefix.
3. `wp-content/corex-app`, under `App\` with the prefix `corex`.

The name is normalized to a valid class identifier and the conventional suffix is
applied once (`make:repository Invoice` and `make:repository InvoiceRepository` both
produce `InvoiceRepository`). Existing files are **skipped** unless `--force` is
passed.

```bash
wp corex make:model Invoice
wp corex make:repository Invoice          # → InvoiceRepository
wp corex make:service Billing --force     # overwrite if it exists
```

### `make:block`: a complete dynamic block

```bash
wp corex make:block TeamMember             # a static block, edited in place
wp corex make:block LatestNews --records   # a block that shows records
```

Scaffolds a **complete, registered, working dynamic block** in the shape the build
pipeline expects (see `packages/build-tools/README.md`), by the rule of DECISIONS #656:

- **By default, a static block edited in place.** Its editor draws the same elements as
  its renderer prints on the page, and its title is typed on the canvas; it never
  imports the server render. It comes with its `parity.json`, which the parity tests
  compare the editor's tree and the page's with, and declares `"editor": "in-place"`.
- **With `--records`, a block that shows records it does not hold** (a list, a trail, a
  form). Its editor previews the server render inside the block's wrapper, inert, and
  it declares `"editor": "records"`. It has no `parity.json`.

```
<base>/Blocks/
  team-member/
    block.json     # apiVersion 3, category "corex", editorScript + style wired,
                   #   a `title` attribute, supports html: false, anchor and a
                   #   top and bottom margin,
                   #   corex.renderer → App\Blocks\TeamMemberRenderer,
                   #   corex.editor → in-place (records with --records)
    index.js       # registerBlockType; useBlockProps + RichText for the title
                   #   (--records: <ServerSideRender> inside <Disabled>)
    parity.json    # the tree both draw (not with --records)
    style.scss     # theme.json tokens and logical properties only
  TeamMemberRenderer.php   # implements Corex\Blocks\BlockRenderer: one root element
```

The renderer prints one root element with the block's class and never calls
`get_block_wrapper_attributes()`: the block registrar merges what an editor set on the
block (its anchor, an extra class) into that root. Every string a person reads goes
through the translation functions with the configured text domain.

**Who checks it.** The framework's own tests (the gate, `tests/block-editor-kinds.test.js`,
the two parity tests, and the spacing and colour gate: `tests/block-spacing-colour.test.js`
for padding, colour and the style sheets, `tests/Integration/Blocks/SpacingColourTest.php`
for the margin on every `corex/*` block WordPress has registered) cover the framework's
blocks: the JavaScript ones search `plugins/` and `addons/` only. `make:block` writes to
the app's folder (`WP_CONTENT_DIR/corex-app` by default, or the client plugin in a
client repository), so an app or client block is checked by its own test, calling
`@corex/build-tools/parity`: `gateFailures( blockIn( folder ) )` for the gate's rules (a
kind is declared, an in-place block has its `parity.json` and no server render, a records
block has one), and `editorParityProblem( folder )` for the parity comparison
(`packages/build-tools/README.md`).

The renderer PHP lives **beside** the block folder in one `Blocks/` directory (the
corex-ui convention) — a single dir name also avoids a `blocks/`-vs-`Blocks/`
collision on case-insensitive filesystems. The name is given in PascalCase; the slug
(`team-member`), title (`Team Member`), block name (`<prefix>/team-member`), CSS
class (`<prefix>-team-member`), and renderer FQCN are all derived from it.

After scaffolding, compile the assets:

```bash
npm run build        # or: npm run start  (watch mode)
```

Existing blocks are **skipped** unless `--force` is passed.

In a client site (rule 2 above) the block goes into the site plugin, `sites/<client>/<slug>-site/src/Blocks/`,
named `<slug>-site/<block>` and translated in the plugin's text domain. The plugin's provider registers every
folder under `src/Blocks` that has a `block.json`, so the block is registered as soon as it is built, with
`npm install && npm run build` in `sites/<client>/<slug>-site/`.

### `make:site` — scaffold a client site

```bash
wp corex make:site Acme                  # lean: plugin + theme + governance
wp corex make:site Acme --starter        # + a runnable example slice + starter-theme assets
```

Generates a complete **client site** under `--dir` (default: the current directory + the slug):
a site **plugin** (`acme-site/`, namespace `AcmeSite\`) and **theme** (`acme-theme/`) with the client's own
prefixes (REST `acme/v1`, CSS `--acme-`, options `acme_`, all distinct from Corex), plus governance
docs (`AGENTS.md`, `CLAUDE.md`, `README.md`, `PROGRESS.md`, `DECISIONS.md`, `.gitignore`, `specs/`, `docs/`).

The plugin requires `corex-core` (`Requires Plugins: corex-core`), loads its namespace from `src/`, and boots
its service provider through `Corex::onReady`, once, whichever of the two plugins WordPress loads first; with
`corex-core` inactive it does nothing. The provider is the site's own class: it is handed CoreX's container, binds
the site's services in `register()`, and in `boot()` registers the site's blocks on `init` through `corex-blocks`'
`Corex\Blocks\BlockFolder` (from `build/blocks` once built, from `src/Blocks` before). The plugin's
`package.json` builds `src/Blocks` to `build/blocks` with its own `@wordpress/scripts`, at the framework's range;
a site with no block builds too. `--starter` uses the same plugin file and the same block route.

The theme is a **child of the CoreX theme**. It gets three files (`--starter` adds its asset build): `style.css` (`Template: corex`), `theme.json`
(every preset list of the CoreX theme's, its `settings.custom` and its `settings.layout`, with CoreX's values,
read from the CoreX theme's own `theme.json` at generation) and `templates/coming-soon.html`. Its templates,
header and footer parts and style variations are the CoreX theme's until the client theme ships a file of the
same name, and its patterns until the client theme ships one with the same `Slug:`. The CoreX theme's `theme.json` is looked for in `theme/` of the repository, then in the
installed theme `corex`; when neither can be read, nothing is generated and both paths are named.
`--plugin-only` does not need it. A list kept in the client theme's `theme.json` must keep every CoreX entry:
`npm run verify:client-theme` checks it. See the
[client-site workflow](../../docs/en/04-team-workflow/client-site-workflow.md).

| Flag | Effect |
|---|---|
| `--starter` | also emit a runnable example (model → repository → service → controller-on-envelope → block → option page → test) + a starter-theme asset setup (`@wordpress/scripts` build, dev source maps, minified prod, hashed `*.asset.php`, an `Assets` url/path/version helper) + a `REMOVE-EXAMPLE.md` guide |
| `--minimal` | force the lean scaffold (no example) — same as the default |
| `--plugin-only` / `--theme-only` | generate just one side |
| `--force` | regenerate (otherwise an existing site is skipped). A theme that already has a `style.css` keeps its `style.css` and `theme.json`, and the command says so: an existing theme is never converted to a child or given new tokens |
| `--dir=<dir>` | the site root. Not `--path`: WP-CLI takes that for itself, as the WordPress install |

A name normalizing to `corex` (or empty) is refused, so a client site can never collide with the framework.
Edit only the generated client plugin/theme — never the Corex framework. See the
[client-site guide](../../docs-app/src/content/docs/guides/client-site.md).

### `reset` — return a Corex site to a clean state

```bash
wp corex reset                                   # SOFT reset (default)
wp corex reset --dry-run                          # preview the soft reset (no changes)
wp corex reset --hard --dry-run                   # preview the full reset (no wipe)
wp corex reset --hard                              # REFUSED — missing --yes-i-mean-it
wp corex reset --hard --yes-i-mean-it --yes       # FULL reset → fresh Corex starter
```

Two modes:

- **Soft** (default): deactivates every Corex **add-on** (the framework plugins
  `corex-core`/`corex-blocks`/`corex-forms`/`corex-config` and the theme stay active),
  deletes every `corex_*` option + feature flag, and removes the wizard-seeded demo Home
  page (reverting the front-page settings). It touches **only** Corex's own footprint —
  non-Corex content is never modified.
- **Full / hard** (`--hard`): wipes the database and restores a **fresh Corex starter** —
  a clean WordPress with only the Corex theme active and no add-ons, options, flags, or
  demo content. **This is destructive and irreversible**, so it is gated: it refuses
  unless you pass the typed safeguard `--yes-i-mean-it` (in addition to WP-CLI's `--yes`).
  A new admin password is generated and printed.

`--dry-run` prints the ordered plan for either mode and changes nothing. The decision
logic (the plan + the safety gate) is the pure, unit-tested `Corex\Cli\Reset\ResetPlanner`
+ `ResetGate`; only `ResetExecutor` touches WordPress.

### `security reset-login` — recover protected login access

```bash
wp corex security reset-login
```

Turns every CoreX login switch off and releases active lockouts, so an owner can sign in again at the standard
WordPress login URL. It is intentionally narrow:

- turns off all three login switches: hide `wp-login.php`, hide the admin from visitors who are not signed in, and
  limit failed sign-ins (`hide_wp_login`, `hide_admin`, `limit_attempts`), and writes the previous release's
  `enabled` and `block_default_endpoints` off too, so an older CoreX reads them off as well;
- puts the custom login address back to `corex-login`, so turning protection on again does not walk back into an
  address that locked the owner out;
- keeps every other login-protection setting (limits, trusted proxies, retention);
- releases active lockouts through the login-attempt store; the failed attempts before the release stay recorded but
  no longer count, so one more mistyped password afterwards does not lock the person out again;
- prints the restored `wp-login.php` URL and whether `COREX_LOGIN_UNGUARD` is active;
- never changes users, roles, passwords, content, or WordPress core files.

Use it when a custom login address, a hidden login or admin, or an active lockout blocks owner access.

**Without a command line**, add this line to `wp-config.php` with the host's file manager, above the line that says
"That's all, stop editing":

```php
define( 'COREX_LOGIN_UNGUARD', true );
```

While it is there, `wp-login.php` and the admin's redirect to sign in answer whatever the switches say, and the
custom address keeps working. Nothing is saved: remove the line once you are in, and the switches apply again. It
does not end a lockout; a lockout ends when its length has passed, or when this command releases it.

### `security trusted-proxies` — say which proxies report a visitor's address

```bash
wp corex security trusted-proxies                    # print the list
wp corex security trusted-proxies 127.0.0.1 ::1      # replace it
wp corex security trusted-proxies --clear            # trust no proxy
```

Behind a proxy, a load balancer or a CDN, a request connects from the proxy. Naming the proxy here is
what lets login protection and form rate limits count the visitor instead. Each argument is an address
or a CIDR range; one that is neither, or a `/0` range that would trust every address (`0.0.0.0/0`,
`::/0`), refuses the whole list and saves nothing. It writes
`trusted_proxy_mode` and `trusted_proxy_ranges` in the login-protection settings and leaves the rest.
[Security operations](../../docs/en/03-operations/security.md#behind-a-proxy-a-load-balancer-or-a-cdn)
says which addresses to list.

### `mode` — read and change the operations mode (spec 101)

```bash
wp corex mode get                                  # the mode, and whether it was declared or inherited
wp corex mode get --porcelain                      # the mode and nothing else, for a script
wp corex mode set staging                          # a mode that needs no confirmation
wp corex mode set coming-soon --acknowledge        # a mode that changes what visitors get
wp corex mode set forms-paused --acknowledge       # the site stays open, every public form refuses
wp corex mode set maintenance --acknowledge
wp corex mode set production --phrase=PRODUCTION --user=<login>
```

The same change the Operations & Security screen makes, by the same rules: both go through
`Corex\Config\Operations\ModeChangeService`. The command is not a way round a confirmation.

| The mode | Needs | Without it |
|---|---|---|
| `development`, `staging` | nothing | — |
| `coming-soon`, `forms-paused`, `maintenance` | `--acknowledge` | nothing changes, exit 1 |
| `production`, nothing blocks going live | `--phrase=PRODUCTION` and `--user=<login>` | nothing changes, exit 1 |
| `production`, a check blocks going live | `--phrase="GO LIVE ANYWAY"` and `--user=<login>` | nothing changes, exit 1, and the checks are named |

- **The mode the site is already in needs nothing**: no `--acknowledge`, no `--phrase`, no `--user`. When the
  site had only inherited it from WordPress's environment type, the command stores it as chosen and says so.
- **Exit codes.** 0 when the site is in the mode asked for afterwards, including when it already
  was — a deploy script that sets the mode on every run does not fail on its second. 1 for
  everything else: a confirmation not given, a mode that does not exist, a launch that was blocked.
- **Going live over a blocker** is recorded in the history and the activity log with the checks that were
  skipped. `GO LIVE ANYWAY` is refused while nothing blocks: it then asks for `PRODUCTION`.
- **`--user`.** The change is recorded in the mode history against the user WP-CLI runs as. Without
  `--user` that is nobody, and the history shows "System, from the command line". Going live refuses
  to be recorded against nobody.
- **Leaving Coming soon** removes the preview link, exactly as it does from the screen.
- **A mistyped flag is an error.** `--acknowlege` does not quietly count as no acknowledgement:
  WP-CLI rejects it before the command runs.

For a fresh production install that should not be public yet:

```bash
wp corex mode set coming-soon --acknowledge --user=<login>
```

### `doctor` — health check (spec 036)

```bash
wp corex doctor                                   # health report; non-zero exit if critical
```

Runs the Corex health probes — the same checks shown in **Tools → Site Health** (PHP/WordPress
version, a block theme active, `brand.json` present, uploads writable) — and **exits non-zero on a
critical finding**, so it gates CI and works over SSH. The judgement is the pure, unit-tested
`Corex\Health\HealthReport` + probes; the command and the Site Health registration are thin boundaries.

### `version` — stamp a release version (spec 036)

```bash
wp corex version 0.22.0 --dry-run                 # preview which files would change
wp corex version 0.22.0                           # stamp every framework header + COREX_*_VERSION
```

Aligns every framework plugin/theme header and `COREX_*_VERSION` constant to one semver, so the headers
never drift from the release tag. The pure, unit-tested `Corex\Cli\Release\VersionPlan` computes the edits
(returning only files that actually change); the command reads the files and writes (or previews) the plan.

## Adding a generator

Single-class generators extend `Corex\Cli\Generators\Generator` (a stub name, a
suffix, a sub-path, and the placeholder values) and pair with a `*.stub` under
`packages/cli/stubs/`. Register the instance in `CliServiceProvider::boot()`'s
`make:*` map. The multi-file block path is `BlockScaffolder` + the stub set under
`packages/cli/stubs/block/`: the in-place shape there, the `--records` shape's own
`block.json`, `index.js`, renderer and `style.scss` under
`packages/cli/stubs/block/records/`.
