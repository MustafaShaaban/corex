# corex-blocks

The Corex block engine: convention-based discovery of `corex/*` blocks and their registration via
`register_block_type`, with conditional assets (declared in each `block.json`), a container-resolved render
callback, and Block-Bindings connectors. Server-rendered; no JS build required for registration.

## Mount-safe asset URLs (spec 040)

WordPress derives a block's editor/view/style URLs from the directory passed to `register_block_type`, using
`plugins_url()` — which only works when that path is under `WP_PLUGIN_DIR`. In a monorepo dev setup the plugins
are linked into `wp-content/plugins` (junctions on Windows, symlinks on POSIX). If the block directory is ever
**realpath-resolved** to its real location outside `wp-content/plugins` (symlink mounts, a `realpath()` call, or
the PHP realpath cache), `plugins_url()` cannot strip the prefix and emits a malformed URL embedding a filesystem
path (e.g. `…/wp-content/plugins/C:/…/addons/corex-ui/…/index.js`), which 404s and silently breaks the block in
the editor.

To prevent this on any mount, `DynamicBlockRegistrar` normalizes every discovered block directory back to its
`WP_PLUGIN_DIR`-relative location before registration:

- `BlockPathResolver` (pure) maps a possibly-realpath-resolved dir back under the plugins dir using a mount map;
  it returns an already-under-plugins path **unchanged** (no regression for the junction case).
- `PluginMountMap` is the boundary that builds the map (`realpath()` of each plugin-dir entry → its mount name).

The fix lives at the single registration chokepoint, so it covers `corex-blocks` and every add-on provider with
no per-provider change.

## Visibility: the block-assets health check

`BlockAssetsProbe` (in `corex-core`, folded into the spec-036 health seam) inspects every registered `corex/*`
block's asset URLs and reports a **failing** Site Health / `wp corex doctor` status — naming the offending
blocks — if any URL embeds a filesystem path, so a misconfigured mount is diagnosed in seconds instead of
showing up as a blank editor panel.

## Chosen records (spec 149)

"Chosen records" is a variation of WordPress's Query Loop that lists the records an editor picks by hand, in order.

| Part | What it does |
|---|---|
| `src/editor/chosen-records/` | The variation, the panel to choose with, and the canvas's query. Built to `build/editor` |
| `ChosenRecords\ChosenRecords` | The one rule for what a list shows: whole ids, each once, the first 100, published, without a password, of the loop's post type |
| `ChosenRecords\ChosenRecordsQuery` | Applies that rule to the page's loop (`query_loop_block_query_vars`) and to the REST request the canvas makes (`rest_{type}_query`, only when it carries `corexChosen`) |
| `QueryLoopStyles` | Loads a retired list block's stylesheet with the Query Loop that took its place, by the loop's class |

The choice is `query.corexChosen` in the block's attributes. `corex_chosen_records` filters the ids (ids, post type, the
block or `null` over REST); what it returns passes the same rule. What other plug-ins
add to the query is kept, and a record they exclude (`post__not_in`) is left out.
`query.corexLockPostType` keeps an editor from changing the post type, for a pattern. See the docs site's Blocks guide.

## Reveal's data attributes (spec 149)

A block with the "Reveal" setting has `data-corex-reveal` on its first tag, and an inner block that takes a turn has
`data-corex-reveal-turn`, WordPress's Query Loop and its cards too. A style may target both: they are a public contract. The setting is
corex-ui's, and "Blocks that reveal" in `addons/corex-ui/README.md` has the rest.
