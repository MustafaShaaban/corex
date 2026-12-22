# Feature Specification: The page cache follows the site's records

**Feature Branch**: `spec/156-page-cache-freshness` (the spec), then one branch per slice

**Created**: 2026-12-23

**Status**: Draft

**Input**: Gap G-063 of the Blackstone gap programme (DECISIONS #651). Decision #799. Nothing in it is visible, so there is no
drawing.

## Why this spec exists

A page that lists records is kept by a page cache as it was when it was drawn. An event that ended yesterday still says
"Upcoming", and a person who left still stands in the team list, until the cache runs out.

### What was measured

**CoreX** (`main` at `fd8ce54c`). `PageCachePurge` can ask six cache plugins to clear their pages, all pages at once. It
listens to one thing, a change of the site's mode (#524, #625); the agent's "clear the page cache" is the other way in (#505).
Spec 078 FR-022 keeps CoreX from having a page cache of its own, and stands.

**The cache plugins**, read in the current source of each on 2026-12-23:

| Plugin | A saved record that has a page | A saved record with no page (`public` false) | A date that passes | Clears one address |
|---|---|---|---|---|
| WP Rocket | its page, home, its terms and archives | nothing: returns when the type is not public | nothing | `rocket_clean_files()` |
| LiteSpeed Cache | its page, home, terms, archives and, by default, every page | its own tag only, so no page that lists it | nothing | `litespeed_purge_url`, or its tags |
| W3 Total Cache | its page and the posts page or the type's archive; more only by setting | the same two addresses, which visitors cannot open | nothing | `w3tc_flush_url()` |
| WP Super Cache | its page, home and its archives | nothing: returns when the type is not public | nothing | `wpsc_delete_url_cache()` |
| WP Fastest Cache | its own page; more by setting | its own address; more by setting | nothing | `wpfc_clear_cache_by_url()` |
| SiteGround Optimizer | its page, parents, terms, posts page and home | the REST answers only | nothing | `sg_cachepress_purge_cache()` |

So a plugin covers a record's own page and archives. No plugin knows that an ordinary page holds a list, except LiteSpeed for
records that have a page, and none knows a date.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A changed record shows at once (Priority: P1)

**Independent Test**: a site with a cache plugin, a post type with `public` false and two pages, one of which lists it.

1. **Given** both pages are cached, **When** a record is published, changed, unpublished or deleted, **Then** the page that
   lists it is cleared and the other stays cached.
2. **Given** an import of 300 records in one request, **Then** each page that lists them is cleared once.
3. **Given** a draft is saved, **Then** nothing is cleared.
4. **Given** no cache plugin, **Then** nothing is recorded, nothing is asked and no page is slower.

### User Story 2 - A list that follows dates changes on the day (Priority: P1)

1. **Given** a cached page with "Upcoming" events, **When** an event's last day is over in the site's time zone, **Then** the page
   is cleared once, in the first run after midnight.
2. **Given** a day on which nothing changes, **Then** nothing is cleared.

### Edge Cases

- **A list in a header, a footer or a template that every page uses**: every page holds it. FR-006 then clears the whole cache.
- **A page whose list was removed**: its next draw takes it off the record.
- **A record changed by WP-CLI, an import or the REST API**: the same, since the hooks are WordPress's.
- **Clocks that change**: midnight is worked out for each day, never as 24 hours after the last.
- **A CDN or a host's own cache**: CoreX cannot clear it. FR-008 gives it the addresses.

## Requirements *(mandatory)*

- **FR-001**: CoreX MUST keep a record of which addresses show which post types, in a small table of its own: the address, the
  post type, and the date field when the list follows a date. It is written while a page is drawn, only on a request whose
  answer a cache may keep: GET, signed out, answered 200, and an address with no query. It replaces what that address had, and
  writes nothing when nothing changed.
- **FR-002**: It MUST be kept only while someone can use it: one of the six plugins is active, or something listens to FR-008.
- **FR-003**: What counts: every Query Loop and every CoreX block that prints records, by the post types of its query. A site
  block or a value that shows a record says so with the action `corex_page_shows` and the post type.
- **FR-004**: A change that a visitor can see MUST mark the post type: a record published, unpublished, deleted, or saved while
  published, its fields and terms included, and a term of the type renamed or deleted. A draft, a revision and an autosave
  mark nothing.
- **FR-005**: At the end of the request CoreX MUST ask each active plugin to clear each marked address once, by the call in the
  table above. SiteGround's call clears everything below an address, so for the home page slice 1 looks for the call that
  SiteGround uses itself for one page, and says in the docs what it found. CoreX clears pages only, never an object cache, where rate limits and spent tokens can live (spec 078).
- **FR-006**: When more than 100 addresses show the marked types, CoreX MUST ask for the whole page cache once instead. The
  number is a filter.
- **FR-007**: LiteSpeed Cache MUST be asked by tag: a page is tagged with the post types it shows and the tag is cleared. That
  covers its addresses with a query, such as a filtered list, which it caches apart. For the other five, slice 1 measures
  whether a filtered address is cached in the plugin's default settings, and its docs say what it finds.
- **FR-008**: The action `corex_pages_stale` MUST pass the addresses (or that all are stale) to any other cache: a CDN, a host.
- **FR-009**: When a list follows a date (spec 149's status filter, or a site's own list that says so through FR-003), a daily
  event MUST run just after midnight in the site's time zone. It finds, with one query for each type and date field, whether a
  record's last day has ended since the last run, and clears that field's addresses only then. A missed day is caught up by the
  next run. The event exists only while such a list is on record.
- **FR-010**: A failure MUST never stop the save that caused it. What was asked and what failed is written to the log, not to
  the activity history: a save is not an event that a person looks up there.
- **FR-011**: When the feature first comes with an update, the page cache MUST be cleared once, because pages kept from before
  are on no record.
- **FR-012**: `PageCachePurge` stays the one place that knows the plugins. The mode change and the agent's request keep their
  behaviour and tests. The table is in the uninstall list and in the retention rules of its add-on.
- **FR-013**: The docs MUST say that WordPress's own schedule runs only when a visit reaches PHP, which a full-page cache can
  prevent, so a site with date lists needs a real server cron; and that a CDN keeps its copy unless it listens to FR-008.

## Success Criteria *(mandatory)*

- **SC-001**: With each of the six plugins, or a double of its published call where it cannot run in the test site, a change to a
  record clears the pages that list it and no other.
- **SC-002**: With no cache plugin, a page view makes no query more than today.
- **SC-003**: A page already on record makes at most one query more when it is drawn, and no write.
- **SC-004**: The daily run is right on the days when the clocks change, in a time zone ahead of UTC and in one behind it.

## Client impact

Nothing on a page changes. A site with a cache plugin sees list pages follow their records. The changelog names the new table and
asks for a server cron on sites with date lists.

## Out of scope

- A page cache of CoreX's own (spec 078 FR-022), clearing a CDN, warming the cache after a clearing.
- Prices, stock and orders: WooCommerce and the cache plugins cover them.

## Slices

One pull request each, test first, merged into `main` on green.

| Slice | What | Requirements | Waits on | Principles | Rests on |
|---|---|---|---|---|---|
| 0 | This spec, DECISIONS #799, the gap row | | | X | nothing |
| 1 | The record of list pages, and clearing them when a record changes | FR-001 to FR-008, FR-010 to FR-013 | 0 | III, IV, VII, IX | spec 124's `PageCachePurge` (on `main`) |
| 2 | Lists that follow a date | FR-009 | 1, spec 149 slice 7b | III, IV, IX | slice 1 |

Both slices are for `v0.51.0`. Slice 2 joins the tag that carries spec 149's status filter when it is on `main` by then, because that
filter is what goes stale.
