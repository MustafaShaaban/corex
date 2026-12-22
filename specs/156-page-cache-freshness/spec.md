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
listens to one thing, a change of the site's mode (#524, #625). Spec 123 plans an agent's request beside it (#505); it is not built.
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
3. **Given** a visitor who chose "Upcoming" yesterday, **When** they open the same address today, **Then** it is right: a filtered
   address is never kept (FR-007).

### Edge Cases

- **A list in a header, a footer or a template that every page uses**: FR-006 clears the whole cache.
- **A page whose list was removed**: its next draw takes it off the record.
- **A page that was deleted, or whose address changed**: its old row goes with it, after that address has been cleared.
- **A cache plugin that ignores a call**, as WP Rocket does during an import: the row stays, so the next change asks again.
- **The list of related articles on an article**: it waits for the cache's own time (FR-001b).
- **A record changed by WP-CLI, an import or the REST API**: the same, since the hooks are WordPress's.
- **Clocks that change**: midnight is worked out for each day, never as 24 hours after the last.
- **A CDN or a host's own cache**: CoreX cannot clear it. FR-008 gives it the addresses.

## Requirements *(mandatory)*

- **FR-001**: CoreX MUST keep a record of which addresses show which post types, in a small table of its own. It is written while
  a page is drawn, on a request that is GET, signed out and answered 200. The address is the page's own, made from what
  WordPress found (the page's permalink, the archive's or the term's link, the home page, the posts page) under the site's
  own address: never the address that was asked for, its host or its query. So a page first opened from a campaign link is on
  record as itself, and a visitor cannot add rows by inventing addresses.
- **FR-001a**: One row holds an address, a post type, and the start and end date fields when the list follows dates. The address and
  type are unique by a hash. A row is written only when it is new or different, and an address that no longer shows a type
  loses that row at its next draw. A clearing MUST NOT remove a row: CoreX knows what it asked for, not what was cleared, and a page that
  stayed in the cache without a row would never be cleared again. A row goes only with its page, term or address: at a deletion, a
  new slug, or a new permalink structure, which empties the table and clears the whole page cache.
- **FR-001b**: The page of a single record MUST NOT be recorded, except of the type `page`: a "more like this" list under an article
  is not worth clearing every article for each new one. CoreX's own theme has such a list in `single.html`. For the same reason the archive of a
  term, a date or an author MUST NOT be recorded for a public type: there can be hundreds, and the plugins clear the archives a
  record belongs to. The archive of a type and the posts page are recorded, one address each, and so is a term's archive for a type that is
  not public. The same rule decides what LiteSpeed tags. A site can change it by a filter.
- **FR-002**: It MUST be kept only while someone can use it: one of the six plugins is active, or something listens to FR-008.
- **FR-003**: What counts: every Query Loop and every CoreX block that prints records, by the post types of its query. A site
  block or a value that shows records says so with the action `corex_page_shows`, given the post type and, when the list follows
  dates, its start and end fields.
- **FR-004**: A change that a visitor can see MUST mark the post type: a record published, unpublished, deleted, or saved while
  published, its fields and terms included, and a term of the type renamed or deleted. A draft, a revision and an autosave
  mark nothing.
- **FR-005**: At the end of the request CoreX MUST ask each active plugin to clear each marked address once, by the call in the
  table above, and, for an archive or the posts page, its pages 2 to 10 as far as they exist. SiteGround's call clears everything
  below an address, so for the home page slice 1 finds the call that SiteGround uses itself for one page. CoreX clears pages
  only, never an object cache, where rate limits and spent tokens can live (spec 078).
- **FR-006**: A type MUST have 100 rows at most (a filter changes the number). When it would need more, its rows are replaced by one
  that says "everywhere", and a change to that type clears the whole page cache once. That row stays until something that
  every page uses changes: the theme, a template or a template part. Then the table is emptied, the whole page cache is cleared, and
  the table fills again as pages are drawn. This keeps the table small, and it is reached only when more than 100 pages or
  archives list one type, as with a list in the footer.
- **FR-007**: With LiteSpeed Cache a page MUST be tagged with the types that FR-001b would record for it and the tag cleared, so FR-006's "everywhere" is not
  needed there. With the other five, an address that carries a list's filter or page in its query (`filter-*`, `query-*-page`)
  MUST NOT be kept by a page cache at all: CoreX defines `DONOTCACHEPAGE`, which WP Rocket, W3 Total Cache, WP Super Cache and
  WP Fastest Cache obey, and sends WordPress's no-cache headers for a cache in front of the site. SiteGround writes its list of
  parameters (`sgo_bypass_query_params`) once into its own settings file, and these names carry the list's id, so they cannot stand
  there: slice 1 shows by a test that the headers keep such a page out of its cache, or its docs name this as a limit with that plugin. Most of the plugins already leave such an address alone. A parameter that no list on the
  page knows changes nothing. A test for each plugin, or for its published rule, shows it.
- **FR-008**: The action `corex_pages_stale` MUST pass the addresses (or that all are stale) to any other cache: a CDN, a host.
- **FR-009**: When a list on record follows dates (spec 149's status filter, or a site's own list), a daily event MUST run just after
  midnight in the site's time zone. For each type and its fields one query finds whether a record's first day has come or its
  last day has ended since the last run, and only then the addresses of that type with those fields are cleared. A missed day is
  caught up by the next run. The event exists only while such a list is on record.
- **FR-010**: A failure MUST never stop the save that caused it. What was asked and what failed is written to the log, not to
  the activity history: a save is not an event that a person looks up there.
- **FR-011**: When the feature first comes with an update, the page cache MUST be cleared once, because pages kept from before
  are on no record.
- **FR-012**: `PageCachePurge` stays the one place that knows the plugins. The mode change keeps its behaviour
  and tests. The table is in `corex-config`'s uninstall list. It holds addresses of the site and no personal data, and FR-006 keeps
  it small, so it needs no retention rule.
- **FR-013**: The docs MUST say that WordPress's own schedule runs only when a visit reaches PHP, which a full-page cache can
  prevent, so a site with date lists needs a real server cron; and that a CDN keeps its copy unless it listens to FR-008.

## Success Criteria *(mandatory)*

- **SC-001**: With each of the six plugins, or a double of its published call where it cannot run in the test site, a change to a
  record clears the pages that list it and no other.
- **SC-002**: With no cache plugin, a page view makes no query more than today.
- **SC-003**: A page already on record makes at most one query more when it is drawn, and no write.
- **SC-004**: The daily run is right on the days when the clocks change, in a time zone ahead of UTC and in one behind it.

## Client impact

Nothing on a page changes. A site with a cache plugin sees list pages follow their records. An address that carries a list's page or
filter is drawn anew each time, where some plugins kept it before. The changelog names the new table and
asks for a server cron on sites with date lists.

## Out of scope

- A page cache of CoreX's own (spec 078 FR-022), clearing a CDN, warming the cache after a clearing.
- Prices, stock and orders: WooCommerce and the cache plugins cover them.

## Slices

One pull request each, test first, merged into `main` on green.

| Slice | What | Requirements | Waits on | Principles | Rests on |
|---|---|---|---|---|---|
| 0 | This spec, DECISIONS #799, the gap row | | | X | nothing |
| 1 | The record of list pages, and clearing them when a record changes | FR-001 to FR-008 with FR-001a and FR-001b, FR-010 to FR-013 | 0 | III, IV, VII, IX | spec 124's `PageCachePurge` (on `main`) |
| 2 | Lists that follow a date | FR-009 | 1, spec 149 slice 7b | III, IV, IX | slice 1 |

Both slices are for `v0.51.0`. The status filter itself never shows an old answer, because a filtered address is not kept; what waits
for slice 2 is a page whose first view follows dates.
