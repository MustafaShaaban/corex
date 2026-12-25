# Corex — Progress

**This is a resume point, not a history.** It holds the current baseline, what is in flight, and what
to do next. A session that ends does not append here — it *replaces* what is here.

Where the history went, and why you can stop looking for it in this file:

| Question | Answered in |
|---|---|
| What changed in a release? | [`CHANGELOG.md`](CHANGELOG.md) |
| Why was it built that way? | [`DECISIONS.md`](DECISIONS.md) |
| What was the agreed contract? | [`specs/`](specs/) — one directory per feature, written before its code |
| What happened on a given day? | `git log` |
| What works today? | [`PROJECT-STATUS.md`](PROJECT-STATUS.md) |
| What is planned? | [`ROADMAP.md`](ROADMAP.md) |

Until spec 098 this file was 4,589 lines of stacked `RESUME HERE` blocks, forty sessions deep. Only
the top of it was ever read, and everything beneath that top was already recorded in one of the six
sources above — usually better, and always somewhere a reader could find it. (DECISIONS #216)

---

## Baseline

- **Latest published release: v0.48.1**, tag `v0.48.1`, reachable from `main`.
- **`main` is green** on all six required checks, verified against **WordPress 7.1**.

**`main` can go red without a commit, and that is the design.** CI provisions WordPress with
`--version=latest`, so a result here depends on two inputs and only one of them is in git. Core went
7.0.4 → 7.1 on 2026-08-31 and took two browser specs with it while `main` sat untouched and
green-looking; the breakage was finally read off an unrelated dependency PR three weeks later. There
is a nightly run on `main` now so the discovery happens where it belongs (DECISIONS #221). A red
nightly means current WordPress broke us — read it like a red pull request.

**CI is the authority for the integration and browser suites.** A long-lived development install
accumulates rows a freshly provisioned one does not, which is why five integration tests failed
locally and passed in CI until 2026-10-04 (#224, under "Recently landed"). Check a claim against a CI run, not
against your machine. `composer test`
additionally segfaults at shutdown on Windows/PHP 8.3 ZTS — it does so on an unmodified tree too.

## In flight

**Two lanes since 2026-12-22 (owner: Blackstone has priority, the revamp runs beside it, both kept in sync).** Every
slice of both merges into `main` first, and each lane merges `origin/main` before it opens a pull request.

| Lane | Works in | DECISIONS | Now |
|---|---|---|---|
| Blackstone gaps (first) | `addons/corex-ui/`, `theme/`, `plugins/corex-blocks/`, specs 136 and 149, the gap table below, `main` | #749 to #769 | spec 149 slice 1 (#597) and spec 138 slice 1, then "What Blackstone needs first" below. Blackstone took `0e1634dbb4d5bfefacc918db675eb50209fc7098` on 2026-12-23 (#758) |
| Revamp | `plugins/corex-config/`, the login and modes code of `plugins/corex-core/`, spec 124 | #771 to #789 | spec 124 complete; spec 154 (the product site, in its own repository), then spec 105 slice 6 |
| Public hosts | specs 130 to 132 (ROADMAP section 13) | numbers already in their pull requests | the docs host |

The lanes meet at a `main` that can be tagged: then a wave ships from `main` and the line closes (#651, point 4). To
settle before `v0.49.0`: spec 136's hero uses spec 134's band tokens, which `release/gap-line` does not carry. A lane
that needs a file of another lane agrees it with that lane first; the front-end size budget is one such case.

**The header's page weight, 2026-12-22 (#564, DECISIONS #792).** The header's stylesheet and script are a main file and
five parts, loaded by what the page's markup holds, so a plain page went from 39,267 to 14,745 bytes of CoreX CSS and
JavaScript. A slice that adds header rules puts them in the part they belong to, or a new one, never in the main file
unless every header needs them. It changes spec 137's files, so `release/gap-line` takes it with spec 137.

**The records of sent email, 2026-12-22 (DECISIONS #794).** Lines of the mail log and Email Studio's delivery records are
deleted for good after 180 days, by the daily run that deletes captured email. The inbox says when there is no delivery
record of an email, a reply still joins its conversation, and forgetting a submission still finds its retried emails.
Branch `fix/email-log-retention`; the Arabic of its new strings awaits native review.

**The admin redesign, 2026-12-22 (spec 133, DECISIONS #795).** The owner approved the drawings of all sixteen CoreX screens.
Spec 133 has 15 slices: colours and parts, then the frame, then the screens. Slices 1 (#582,
DECISIONS #796), 2, the frame and the new names (#596, DECISIONS #820, #821), 3, search and each person's appearance
(#601, DECISIONS #823), and 4, Overview (#604, DECISIONS #827), are done. Slice 6, Settings, is done
(#608, DECISIONS #829). Slice 5, the Inbox, is built on `feat/133-5-inbox` (DECISIONS #835) and goes to review; its new Arabic
awaits native review. Next: slice 7, Forms & Flows. The Inbox's screens are the revamp lane's files too; slice 12 (Security & mode) waited for spec 124, which is complete.

**Dependency advisories, 2026-12-22 (DECISIONS #749).** Six more turned "Validate dependency advisories" red: `fpdi` and
`phpdotenv` (two each, both ship to sites), `semver` and `parse5` (build and test tooling). All closed with patched
releases; the policy file holds no exception. Branch `fix/dependency-advisories-2026-12-22`.

**Dependency advisories, 2026-12-10 (DECISIONS #743).** Three moderate `css-what` advisories published that morning
turned "Validate dependency advisories" red on `main` and every PR. Both npm trees take the patched 8.1.0 through an
override; the gate passes again. Branch `fix/css-what-advisories`.

**The Blackstone gap programme (DECISIONS #651 to #659, change request CR-049).** The Blackstone eIT site, a
client site on v0.48.1, found 45 gaps in CoreX. The owner's rule: each is fixed here, released as a tag, then taken
by the site. The gap rows, with paths and the effect on the site, are in that site's repository, which CoreX
sessions only read: `C:\wamp64\www\blackstoneeit-official-website-v2\sites\blackstoneeit\docs\corex-gaps.md`
(section ids refer to `docs\screen-map.md`; the owner's answers are decisions 1 to 24 of `DECISIONS.md` there; the
brief is `docs\corex-session-brief.md`). The rules every session of the programme follows are in the shared notes
file `corex-gap-programme-rules.md` (side-session notes of the Blackstone session) and repeat nothing that
`AGENTS.md` says.

- **Release route (#651).** Every slice merges into `main` first. A wave is then carried by cherry-pick to
  `release/gap-line` (cut at `v0.48.1`, not yet created) through pull requests into that branch, and tagged from
  it: wave 1 `v0.49.0`, wave 2 `v0.50.0`, wave 3 `v0.51.0`, the rest `v0.52.0`. The coordinating session carries
  and tags; a wave session's work ends at `main`. `main`'s own gates (below, "Next") are untouched, and if `main`
  can be tagged when a wave is ready, the wave ships from `main` and the line closes.
- **Now (2026-11-22).** All 45 rows were re-read against `main` at `3a3caeb1` on 2026-11-21: 36 are true as
  written, 8 are partly changed by work `main` gained after v0.48.1 (G-023, G-025, G-029, G-031, G-033, G-036,
  G-039, G-041; what is left is in each row), and G-026 is already fixed on `main` (spec 122, DECISIONS #476) but
  in no release. Wave 1 is in three sessions, each in its own worktree, with decision numbers #660 to #669,
  #670 to #689 and #690 to #699. All three specs are on `main`: spec 136 (#491, `a5b91506`), spec 135 (#492,
  `44356a77`) and spec 137 (#493, `4d0a2b8d`). Slices now merge one pull request at a time, and each carries its
  own rows of the table below: the Slice, PR and State columns say what is on `main`, so this paragraph does not
  repeat them. The first slice landed on 2026-11-22 (spec 135 slice 1, G-001, #495, `819f0be1`). Nothing is
  tagged.
- **Paused 2026-11-24, resumed 2026-12-06, on a daily budget.** The owner lifted the pause on 2026-12-06 ("start
  working on Blackstone, see what we are missing, continue your process"). The account's weekly limit is now split:
  Sunday to Thursday, 10% a day for Blackstone (this programme counts against it) and 10% for Mizzey. So the
  programme runs one session and one builder at a time, no parallel sessions or agent batches; each session does
  one part and hands the next part to a fresh session; the weekly meter is read before and after every slice, the
  real cost goes in the report, and work stops for the day at about 10 points over the day's start. Routing is
  unchanged (DECISIONS #700); Codex is shared with Mizzey, so when its limit is out a slice is reviewed by one
  model and the report says so. The coordinating session's brief is `brief-gap-programme-resume-2026-12-06.md`
  in the shared notes folder named under "Who coordinates". Order to `v0.49.0`, each part where it stopped:
  - Done on 2026-12-06 (`chore/builder-run-caps`, DECISIONS #733): `.claude/agents/corex-builder.md` has
    `maxTurns: 120` and `autoCompactWindow: 150000`, a builder never waits more than four minutes, and a partial
    report is continued by a fresh builder, not a resumed one. A slice that will not fit one capped run is cut
    first (likely spec 137 slice 4 and spec 136 slice 9).
  - Spec 136 slice 5 (the accordion holds blocks, G-004, DECISIONS #683): merged by #534 after the
    UI review of the chevron (Arabic heading line height fixed), the Codex round ("ship", one P2 fixed) and the
    Guard Gate (two docs sentences fixed). Its non-blocking leftovers are listed in #534. Since then
    slices 6a (#550), 7 (#557), 6b (#558), 8 (#566, #568), 9 (#574, #583), 11b (#602) and 10a (#606) followed; next: slices 10b and 11a.
  - Spec 137 (the header system, G-013 and G-054) is complete on `main`: slices 1 to 6, the last (4c, the phone
    action bar) by #544 on 2026-12-13. #548 (5b) was closed as landed: #549 carried its commits. Each slice's
    commit and decisions are in the G-013 row below.
  - Then no release: the owner put `v0.49.0` on hold on 2026-12-22 (DECISIONS #758). Blackstone takes one fixed commit
    of `main`, chosen after spec 136 slice 9b with every check green on it. The next release is cut from `main`, not
    from `release/gap-line`, and needs his new go. Then spec 149 slices 1 to 6.
  - **What Blackstone needs first** (the owner, 2026-12-23, passed on by the Blackstone planning session; it replaces every
    earlier order of this lane). After #597 and spec 138 slice 1:
    - *Home, first take:* spec 136 slice 11b (tabs on a phone), spec 149 slice 5 (count-up), spec 136 slices 10a and 10b
      (accordion), spec 136 slice 11a (a tab open at first). Then one green commit of `main` is named for Blackstone.
    - *Home, second take:* spec 149 slices 2 and 3 (carousel from records), 4 (ticker), 6 (reveal). Then the next commit.
    - *The other pages:* spec 150 slices 1 to 3; spec 149 slices 7a, 7b and 8, then spec 156 slice 1; spec 138 slices 2 to
      10 in its own table's order; spec 150 slices 4 to 6; spec 149 slice 9; spec 153's slices that need no drawing.
    - Everything else waits, the late heading font included: Blackstone has a way around it.
  - Spec 135's G-055 slices 7 to 9 (#518) build only when the order above leaves a slot. Specs 149
    and 150 are written and wait on no drawing (DECISIONS #805). Spec 153 is written; its slices 5 and 9 wait on drawing 153-D1.
- **G-048 joins wave 1 (spec 135 slice 6, after slice 5).** A child of the CoreX theme sees all of the parent's
  patterns and templates and cannot hide them. Correction to the gap as written: a child does not repeat the
  parent's custom templates unless it declares its own `customTemplates` list. The slice adds an opt-in setting
  in the child's `theme.json`, off by default, that hides the parent's patterns and templates from the editor's
  lists (never from template resolution) and keeps the parent's custom templates when the child declares its
  own (DECISIONS #664, FR-021 to FR-023, recorded by spec 135's own pull request). It rests on nothing `main`
  gained after `v0.48.1`.
- **What `v0.49.0` waited for before it was put on hold (DECISIONS #758).** The tag is cut when every wave 1 slice the line can
  carry is on `main`, designed slices included (the owner, 2026-11-22: "No, full wave", when offered an earlier
  tag without them). Its date follows his design approvals: spec 136 slices 6b, 8 and 9 waited for designs D-1 to
  D-3, all approved now (D-3 on 2026-11-23, D-1 and D-2 on 2026-12-07, DECISIONS #737). Spec 137's session reports that he approved all three steps of the header
  drawings on 2026-11-22 (the record is pull request #498, DECISIONS #696), so none of its slices waits for a
  design. Two slices rest on spec 134,
  which the line never carries, and ship with `main`'s own tag (#651 point 4): spec 136 slice 2b (the section
  bands) and spec 135 slice 4 (the CoreX favicon kept off a child theme). Spec 135 slice 2 (G-002) rests on #458
  (the CoreX loop, `fe8bcfad`), which is carried to the line before it: a trial cherry-pick onto `v0.48.1`
  conflicted only in the record files.
- **Pacing (asked for the owner, 2026-11-22).** Two building sessions at a time, one builder or reviewer agent
  at a time inside each, finished work committed and pushed before the next step. Specs 135 and 136 build first;
  spec 137 starts building when one of the two has finished or waits on the owner, on the coordinator's word.
- **Who coordinates.** A coordinating session carries each finished wave to the line, cuts the tag and reports
  to the Blackstone session after each round of merges and at each tag. Its hand-over note, with the session
  ids, worktrees and the release steps, is `corex-coordinator-handover.md` in the shared notes folder named
  above. What it has read about the line since (the version surfaces, the tag's own CI, a log of each round) is
  `gap-coordinator-state.md`, in the side-session notes of the session that started the wave sessions.
- **Next.** (1) Specs 135 and 136 build slice by slice into `main`; spec 137 follows with its slices 1 to 5
  in order when a building slot frees. (2) When wave 1 is
  on `main`: create `release/gap-line` from `v0.48.1`, cherry-pick the wave's squash commits in merge order, open
  one pull request into the line per spec, run `scripts/client-merge-check.mjs`, bump the version surfaces to
  0.49.0 on the line, move the wave's changelog lines into a `[0.49.0]` entry (on the line and on `main`), tag,
  publish, and report the tag, the gaps and the client impact. (3) Spec 149 (G-008, G-010, G-012, then G-009) is
  written (this pull request) and designs 149-D1 to D4 go to the owner; it is built next and ships as `v0.50.0`
  (DECISIONS #701); spec 137 adds slice 6, the header's scroll
  distance, to `v0.49.0`. (4) Then `v0.51.0` specs 150 and 153, `v0.52.0` specs 138 to 143, `v0.53.0` specs 144 to
  148, `v0.54.0` specs 151 and 152 (DECISIONS #701).
- **Waiting on the owner, none of it blocking the slices nobody sees.** Approval of each design for a visible
  slice (the header system, the hero's media and second button, the pause controls, later the careers screens and
  the consent banner). His word on the reversals listed in CR-049's intake (`06-change-control/intake-2026-11-21.md`
  in the planning workspace): the child theme against BRD-D8, the SEO add-on against the market audit, analytics
  and consent against OPS-D2. They are built as decided on 2026-11-21 unless he says otherwise. Whether the two
  new add-ons are included or paid.

| Gap | Effect | What | Wave | Spec | Slice | PR | Tag | State |
|---|---|---|---|---|---|---|---|---|
| G-001 | Low | A client fork with no `origin` is taken for the framework repository | 1 | 135 | 1 | #495 | | merged into `main` (`819f0be1`). Rests on nothing `main` gained after v0.48.1 (#661) |
| G-002 | Low | `make:site` agent stubs still teach Spec Kit | 1 | 135 | 2 | #500 | | merged into `main` (`2e2a85ce`). Rests on #458 (the loop, constitution v2.0.0, `.claude/agents/`), which `main` gained after v0.48.1: carried to the line only with that commit, or it waits for `main` (#651 point 4) |
| G-003 | High | Editor parity: 18 of 30 blocks preview by server render; the stub generates one | 1, rest after 3 | 136, 150 | 136: 3 (the standard, the stub, hero, cta, stat, team), 4 (copyright, newsletter, social share; posts, jobs, breadcrumbs and the form as records), and 5 to 9 for the five containers and the hero | #506 (slice 3), #523 (slice 4) | | slice 3 merged into `main` (`d4944df5`): block kinds, the parity tests and gate, `make:block` in place by default, hero, cta, stat and team edited like their page (DECISIONS #671, #678); slice 4 merged into `main` (#523, `2ded672a`: copyright, newsletter, social share in place; posts, jobs, breadcrumbs, the form as records; DECISIONS #682); the five containers are G-004's row; the hero's slice 9 is G-011's row |
| G-004 | High | Tabs, accordion, carousel, modal and drawer cannot hold blocks | 1 | 136 | 5 (accordion), 6a (tabs), 6b (tabs advance, design D-1 approved), 7 (carousel), 8a (modal), 8b (drawer), design D-2 approved | 5: #534; 6a: #550; 7: #557; 6b: #558; 8a: #566; 8b: #568 | | slice 5 merged into `main` by #534: the accordion holds items that hold blocks (DECISIONS #683); 6a merged into `main` by #550: tabs hold tab blocks, a tab list with keys, fragments and a phone accordion from one view script, old tabs unchanged until Convert (DECISIONS #748; follow-ups in #551); 7 merged into `main` by #557: a carousel holds slides that hold any blocks, old carousels print as before and migrate when opened; 6b merged into `main` by #558: tabs advance by themselves with a Pause button, off by default, and tabs that hold blocks take the kit's look (FR-035, design D-1; DECISIONS #753); 8a merged into `main` by #566: a modal holds any blocks in the look of design D-2, stops what plays in it when it closes, and an old one migrates when opened (DECISIONS #754); 8b merged into `main` by #568: a drawer holds any blocks on the same shared parts, on the side chosen (DECISIONS #755), and closes this row with 8a (spec: DECISIONS #672, #675) |
| G-005 | High | No renderer prints the block wrapper attributes (anchor, align, class) | 1 | 136 | 1 (anchor, alignment, class), 2a (margin, padding, colour), 2b (the bands on section blocks: rests on spec 134, which the line does not carry, so it lands on `main` and is not cherry-picked) | #496 (slice 1), #511 (slice 2a) | | slice 1 merged into `main` (`93bf6321`): anchor, alignment and class reach the page (DECISIONS #670, #676); 2a merged into `main` (#511, `be865838`: margin, padding, colour; DECISIONS #680); 2b to come |
| G-006 | High | A generated client theme has no tokens, block styles or header system | 1 | 135 | 3, 4 | #504 (slice 3), #509 (slice 4) | | slice 3 merged into `main` (`1e6ca459`), rests on nothing the tag lacks; the child theme re-check passed (#660, #663). Slice 4 (the favicon under a child, FR-016) merged into `main` (#509, `9520ae1d`); rests on spec 134, on `main` only, not carried to the line |
| G-007 | High | The generated site plugin boots nothing and cannot build a block | 1 | 135 | 5 | #512 | | slice 5 merged into `main` (#512, `c96f5ed8`; DECISIONS #662, #665, #666). Rests on nothing `main` gained after v0.48.1 that the tag lacks |
| G-008 | High | List blocks read one post type, titles only, no picker | `v0.50.0` | 149 | 1 | | | built on `spec/149-slice-1-chosen-records`: "Chosen records", a variation of core's Query Loop with a picker; `corex/posts` and `corex/projects` are out of the inserter, saved copies render, and a toolbar button replaces one with a Query Loop of the same look (DECISIONS #722, #759). Rests on spec 136 slices 1, 2a, 3 and 4. Arabic is a first draft, native review owed |
| G-009 | High | No visitor-side filters for a list | `v0.50.0` if on `main` with slices 1 to 6, else the next tag | 149 | 7a, 7b, 8 | | | specced: a filter bar inside the Query Loop, a GET form first, term ids in the address, `noindex` (DECISIONS #728). Drawing 149-D4 approved by the owner 2026-12-23 (DECISIONS #805, `design/handoffs/spec-149-filters.md`), so none of its slices waits on a drawing. Slice 7 is split: 7a the bar and term filter, 7b year and status |
| G-010 | High | Carousel: text slides, fixed timing, no ticker | `v0.50.0` | 149 | 2, 3, 4 | | | slice 2, items from slides, a Query Loop or a Gallery (#723), built on `spec/149-slice-2-carousel-items` (DECISIONS #834), its Arabic a first draft, native review owed; specced: sizes, controls, loop, timing, edge fade (#724); a ticker mode with Pause always shown (#725). Slice 2 rests on spec 136 slice 7; drawings 149-D1 and 149-D2 approved by the owner 2026-12-22 (DECISIONS #752, `design/handoffs/spec-149-carousel.md`, `spec-149-ticker.md`), so 3 and 4 wait on no drawing; slice 3 also takes an opening slide, room beside a centred row's ends and arrows a theme may lay over the slides (#767); a saved carousel keeps its layout and gains only the Pause button and larger controls (#724) |
| G-011 | Medium | Hero: one button, no media background, lazy image | 1 | 136 | 9a (layouts, second action, image delivery, scrim, slot), 9b (the video), design D-3 approved | 9a: #574; 9b: #583 | | spec written; the hero drawing (D-3) approved 2026-11-23 (DECISIONS #677, `design/handoffs/spec-136-hero.md`); the design system gained its scrim tokens, icons, 44px link and the drawer on 2026-12-22 (DECISIONS #751), so nothing blocks slice 9. 9a merged into `main` by #574 (`9f52931d`; DECISIONS #756); 9b, the background video and its Pause button (FR-055, FR-056; DECISIONS #757), is #583 and closes this row |
| G-012 | Medium | No reveal on scroll, no count-up | `v0.50.0` | 149 | 5, 6 | | | count-up (slice 5, #605): a setting of `corex/stat` and the public handle `corex-count-up` with `data-corex-count-up` (DECISIONS #727, #828); rests on spec 136 slice 3. "Also when the page opens" counts a figure already on screen too (FR-041a, `data-corex-count-up="always"`, DECISIONS #833). Its Arabic is a first draft, native review owed. reveal (slice 6) built on `spec/149-slice-6-reveal`: a "Reveal" setting of WordPress's seven blocks and CoreX's own that never hides content without the script (DECISIONS #726, #768, #838), with the filter `corex_reveal_blocks`; its Arabic is a first draft too. Drawing 149-D3 approved by the owner 2026-12-22 (DECISIONS #752, `design/handoffs/spec-149-motion.md`). Their motion tokens are new keys with literal defaults, not `main`'s spec 121 durations |
| G-013 | High | Header system: panels beside the menu, three breakpoints, no utility menu or language slot | 1 | 137 | all six: 1 one width, 2 language switcher, 3 mega menu item, 4 phone menu (4a, 4b, 4c), 5 utility menu, search and patterns (5a, 5b, 5c), 6 the header scroll distance (DECISIONS #698, from #701) | spec: #493; 1: #520; 2: #522; 3: #535; 4a: #542; 4b: #543; 4c: #544; 5a: #547; 5b and 5c: #549 (#548 closed, its commits carried by #549); 6: #546 | | merged into `main`, complete with #544 (2026-12-13). Spec `4d0a2b8d`; every drawing approved by the owner on 2026-11-22 (`design/handoffs/header-system.md`, DECISIONS #696). Slice 1 `fbe03540` (DECISIONS #692, #699, #704); 2 `78b00c0e` (#703); 3 by #535 (#705, #706, #738; follow-ups #536, #537); 4a `40b4119d` (#739); 4b `d28dbf95` (#740, #741); 4c #544 (#742); 5a `9101efb3` (#745); 5b and 5c `bbf9e0c9` (#746, #747: the search button keeps WordPress's names, decided 2026-12-10 on the owner's delegation); 6 `f7d82393` (#744). Rests on spec 136's base (#496, #506, #511) and spec 121 (#470). Polish left for later: the switcher keeps the kit's `ink` on a header an owner gives light text (#746); no search without script (#747) |
| G-014 | Medium | Breadcrumbs print Home and the title only | `v0.51.0` | 150 | 1 | | | specced: WordPress's trail, corrected, and its `BreadcrumbList` data from the same steps (DECISIONS #760, which moves the data here from 144). Ready for the builder, waits on no drawing |
| G-015 | Medium | No in-page section navigation | `v0.51.0` | 150 | 3 | | | specced (DECISIONS #761). Drawing 150-D1 approved by the owner 2026-12-23 (DECISIONS #805, `design/handoffs/spec-150-section-navigation.md`). Ready |
| G-016 | Medium | Blocks print images with no `srcset` or size | `v0.51.0` | 150 | 7 | | | specced (DECISIONS #762): the gallery and the team. Waits on no drawing |
| G-017 | Medium | Article parts missing (reading time, contents, author box, related) | `v0.51.0` | 150 | 4, 5, 6 | | | specced (DECISIONS #761, #762): reading time is WordPress's own block. Drawing 150-D2 approved by the owner 2026-12-23 (DECISIONS #805, `design/handoffs/spec-150-article-parts.md`), so slices 4 and 5 wait on no drawing; 6 waits on spec 149 slice 1 |
| G-018 | Low | No pattern, template, post type or taxonomy generator | `v0.54.0` | 151 | | | | open (DECISIONS #701) |
| G-019 | Low | Copyright sentence cannot be edited | `v0.51.0` | 150 | 8 | | | specced (DECISIONS #762). Waits on no drawing |
| G-020 | Medium | No declarative post type, taxonomy and field registration | `v0.54.0` | 151 | | | | open (DECISIONS #701) |
| G-021 | Medium | Portfolio kit cannot be relabelled or reshaped | `v0.54.0` | 151 | | | | open (DECISIONS #701) |
| G-022 | Medium | No people record | 2 | 143 | | | | open |
| G-023 | Medium | Settings: no list type, no live binding (the admin field control knows `textarea` and `json`; no setting declares them) | 2 | 143 | | | | open |
| G-024 | Medium | An editor-built form cannot take a file | `v0.52.0` | 138 | 5 | | | specced (DECISIONS #804): files at the storage stage only. Waits on slice 2, on no drawing |
| G-025 | Medium | Captcha: opt-in for code forms, script not deferred or tied to consent, no notice helper (the silent refusal on half-set keys is fixed on `main`) | `v0.52.0`, consent half in `v0.53.0` | 138, 145 | 3, 12 | | | specced for 138 (DECISIONS #804): reCAPTCHA at the first touch of a form, the notice, a time check. Ready |
| G-026 | High | A stored submission answered 502 when its email failed | 2 | 122 (revamp R3.9), 138 for what is left | | #446 | | fixed on `main`, in no release: it is revamp work, so the line cannot carry it (#651) and it ships with `main`'s own tag. Left for 138, slice 12: say at launch when production mail is still held |
| G-027 | High | Forms fail on pages cached longer than the nonce lives | `v0.52.0` | 138 | 2 | | | specced (DECISIONS #800): the runtime fetches a fresh nonce and sends once more. Ready |
| G-028 | Medium | Form runtime: steps, conditions, error summary, ids | `v0.52.0` | 138 | 4 (ids, words of errors), 6 (the look, the box of errors), 8 (conditions), 9a and 9b (steps), 13 (scripts off) | | | specced (DECISIONS #801, #802). Drawing 138-D1 approved by the owner 2026-12-23 (DECISIONS #806, `design/handoffs/spec-138-forms.md`): 6 waits on slice 4 only, 9b on 6 and 9a |
| G-029 | Medium | Forms hand-off: no webhook, no `dataLayer` push, no campaign capture (`main` accepts and stores the values, but no script sends them) | `v0.52.0` | 138 | 11 | | | specced (DECISIONS #804), each off by default. Ready after slice 2 |
| G-030 | Medium | Public write routes without a rate limit: newsletter subscribe, careers apply, bookings request, the four account routes of `corex-profile` (the assistant has its own limiter) | `v0.52.0` | 138 | 3 | | | specced (DECISIONS #800): a limit by visitor and by address, and no nonce asked. Ready |
| G-031 | Medium | Privacy: no WordPress exporter or eraser, no blocked-attempts log, anonymising leaves files, no retention for subscribers or applications (submission retention is on `main`, unreleased) | 2 | 142 | | | | open |
| G-032 | High | Mail: `wp_mail` is the only provider; no DNS check, no bounces | 2 | 139 | | | | open |
| G-033 | High | The private upload folder is closed on Apache and IIS only; no nginx rule, no probe (files are now served through a viewer check) | 2 | 142 | | | | open |
| G-034 | High | Newsletter block subscribes with no topic, so nothing is ever sent | 2 | 140 | | | | open |
| G-035 | High | Newsletter journey and sending (pages, expiry, headers, batches) | 2 | 140 | | | | open |
| G-036 | High | Careers has no visitor side: no job fields, templates, application block or `JobPosting` (three taxonomies exist) | 2 | 141 | | | | open |
| G-037 | Low | Blog reading analytics receive no events | 3 | 145 | | | | open |
| G-038 | High | No SEO output of any kind | 3 | 144 | | | | open |
| G-039 | High | Agent readiness is scored but not written; two read-only abilities (spec 123 made them public to MCP) | 3 | 146 | | | | open |
| G-040 | High | No analytics, consent banner or consent signal | 3 | 145 | | | | open |
| G-041 | High | No security headers or enforced hardening (seven checks that only read) | 3 | 147 | | | | open |
| G-042 | High | No Polylang or WPML support | 3, rules from 1 | 148 | | | | open |
| G-043 | Medium | The client site workflow has no speed, accessibility or secret checks | then | 152 | | | | open |
| G-044 | Low | No uninstall routine | then | 152 | | | | open |
| G-045 | Low | Docs describe an `I18nHandler` and an Interactivity rule the code does not have | then | 152 | | | | open: the `I18nHandler` half is done by spec 137 slice 2 (`docs/internal/COREX-FRAMEWORK.md` and `COREX-EMAIL-ADDON.md` describe the `LanguageSource`, DECISIONS #9 marked, #703); the Interactivity rule stays with spec 152 |
| G-046 | High | No role between Editor and Administrator for a marketing team (Site Editor for parts, menus and synced patterns only) | `v0.51.0` | 153 | | | | spec written: one ability for parts and menus, a ready role on request (DECISIONS #807), slices 1 and 2 |
| G-047 | Medium | No editor profile per role and post type (core patterns, locking, code editor, allowed blocks) | `v0.51.0` | 153 | | | | spec written: a profile in code, off by default, that closes the seven ways out of a lock (DECISIONS #808), slices 3 and 4 |
| G-048 | High | A child of the CoreX theme cannot hide the parent's patterns and templates from the editor | 1 | 135 | 6 (after slice 5) | #515 | | slice 6 merged into `main` (#515, `22770c01`): the parent's patterns are hidden and custom templates are completed (DECISIONS #664, #667, #668); hiding the parent's templates is withdrawn and goes to spec 153, v0.51.0 (DECISIONS #701); there it is slice 6, for a page's choices only (DECISIONS #812); rests on nothing the tag lacks |
| G-049 | Medium | A theme cannot ship synced patterns, menus or starter pages (`wp corex seed`) | `v0.51.0` | 153 | | | | spec written: `wp corex seed`, which never writes over what a person changed (DECISIONS #810), slices 7 and 8 |
| G-050 | Medium | No pattern parity check in the client workflow stub | `v0.51.0` | 153 | | | | spec written (DECISIONS #811), slices 10 and 11 |
| G-051 | High | The hero takes no child block, so a site block cannot sit inside its media and scrim | 1 | 136 | 9a (with G-011) | #574 | | spec written (DECISIONS #679); addendum board D-3a approved (DECISIONS #681); the slot merged into `main` with slice 9a by #574 (`9f52931d`; DECISIONS #756), which closes this row |
| G-052 | Medium | Repeatable items in a locked section, if content-only mode cannot add or reorder them (conditional) | `v0.51.0` | 153 | | | | needed for a Group of cards and for Columns only (measured); spec written: `corex/items` and `corex/item` (DECISIONS #809), slice 5; waits on drawing 153-D1 |
| G-053 | Low | No pre-publish checks (alt text, sample text, empty required fields) | `v0.51.0` | 153 | | | | spec written: three checks that warn and never block (DECISIONS #811), slice 9; waits on drawing 153-D1 |
| G-054 | Medium | The language switcher cannot print only the other language's name (a toggle) | 1 | 137 | 2 | #522 | | merged into `main` with spec 137 slice 2 (`78b00c0e`): FR-032a (DECISIONS #697), drawing step 2a approved by the owner on 2026-11-23 (DECISIONS #702), built as the switcher's toggle form (#703) |
| G-055 | High | A client site on Azure DevOps gets no CI from `make:site`, and a pipeline-built package ships a site plugin's blocks unbuilt | 1 or 2 | 135 | 7, 8, 9, 10 | | | specced (DECISIONS #669, #712, #713): v0.49.0 if a building slot frees before wave 1's last slice, else v0.50.0; slice 10 (Playwright) v0.50.0 at the earliest |
| G-056 | Medium | An accordion item cannot have a picture in its header or start open, and an accordion cannot always keep one item open | `v0.50.0` | 136 | 10a (open at first, keep one open), 10b (the picture) | | | specced (DECISIONS #769); the owner approved the drawing D-4 of 10b on 2026-12-22 (DECISIONS #766, `design/handoffs/spec-136-accordion.md`); 10a built 2026-12-23 (DECISIONS #830); 10b built 2026-12-23 (DECISIONS #831) |
| G-058 | Low | A page cannot have a shorter name in the breadcrumbs than its title | `v0.51.0` | 150 | 2 | | | specced (DECISIONS #760, #763): an optional "Breadcrumb name" and a step without a link, used by the trail and its data. Ready after slice 1, waits on no drawing |
| G-059 | Medium | Tabs always open on the first tab, and always become an accordion on a phone | `v0.50.0` | 136 | 11a (open when the page loads), 11b (stay tabs on a phone) | | | specced (DECISIONS #764); the owner approved the drawing D-5 on 2026-12-22 (`design/handoffs/spec-136-tabs-phone.md`); 11b built 2026-12-23 (DECISIONS #824); tabs can also have a breakpoint of their own, `settings.custom.tabs.breakpoint` (DECISIONS #826); 11a built 2026-12-23 (DECISIONS #832) |
| G-060 | Medium | The newsletter signup always prints a heading, and its placeholder is fixed | `v0.52.0` | 140 | with G-034 | | | open, decided (DECISIONS #763): "Show the heading", on by default, and a placeholder text; each printed form also gets its own field id |
| G-061 | Medium | A list cannot be grouped under year headings with a count | with G-009 | 149 | 9 | | | specced (DECISIONS #798): a setting of the Query Loop. Waits on slices 7b and 8; drawing approved (#805) |
| G-062 | Medium | The numbers around a filtered list, and fewer items at first on a phone | with G-009 | 149 | 7a, 7b, 8 | | | specced (DECISIONS #797). Drawing approved (#805); ready with slices 7a, 7b and 8 |
| G-063 | Medium | A page cache keeps a list as it was when its records change, or when a date passes | `v0.51.0` | 156 | 1, 2 | | | specced (DECISIONS #799). Waits on no drawing; slice 2 waits on spec 149 slice 7b |
| G-064 | Medium | `corex/form` cannot set the button's words or hide the heading | `v0.52.0` | 138 | 4 | | | specced: on the flow and on the block. Ready |
| G-065 | Medium | What a field of a flow cannot say: a first line in a list, what it is for, a link in the consent; an email's direction; rules with commas | `v0.52.0` | 138 | 1 (the two bugs), 4 | | | slice 1 built on `fix/spec-138-slice-1-form-bugs`, not merged; slice 4 specced |
| G-066 | Medium | Options as cards with an icon and a second line | `v0.52.0` | 138 | 7b | | | specced. Drawing 138-D1 approved by the owner 2026-12-23 (DECISIONS #806, `design/handoffs/spec-138-forms.md`). Ready after slices 6 and 7a |
| G-067 | Medium | A first value from the page's address, and short buttons that fill a field | `v0.52.0` | 138 | 7a, 7b | | | specced (DECISIONS #803). 7a is ready after slice 4; 7b after slices 6 and 7a, its drawing 138-D1 approved by the owner 2026-12-23 (DECISIONS #806, `design/handoffs/spec-138-forms.md`) |
| G-068 | Medium | A form cannot send to a mailbox chosen by an answer | `v0.52.0` | 138 | 10 | | | specced (DECISIONS #804). Ready |
| G-071 | Low | A client repository cannot leave out the assistant files CoreX is built with (`.claude/`, `.agents/`, `.specify/`, `CLAUDE.md`, `AGENTS.md`) | next release | 102 | | | | built (DECISIONS #825), not merged. No CoreX behaviour changes |
| G-072 | Medium | A sticky header inside a template part cannot leave the part's wrapper, so it scrolls away with it (`theme/assets/css/corex-navigation-sticky.css`) | | 137 | | | | open |
| G-073 | Low | The header button that `corex_pattern_header_action()` prints (`theme/inc/pattern-links.php`) takes no button style | | 137 | | | | open |
| G-074 | Medium | Escape does not close a mega menu panel the mouse opened while the focus is elsewhere (WCAG 2.2, 1.4.13) | next release | 137 | | | | built 2026-12-23 (DECISIONS #826, PR #603). A modal dialog inside a panel still stays open, unseen, when Escape closes the panel: open |
| G-077 | Medium | A page with tabs jumps when their script arrives: every panel takes room until then | next release | 136 | | | | built 2026-12-23 (FR-034a, DECISIONS #836). The script's arrival shifts 0 in 130 of 132 measured cases and 0.0001 in two. Firefox still jumps: it keeps a style query's rules after their animation. |
| G-080 | Medium | A figure drawn by a gradient does not count up, and a running number changes digits as the count ends | next release | 149 | | | | built 2026-12-23 (FR-042a, FR-042b; DECISIONS #837) |

State is one of: open, specced (the spec is on `main`), built (every slice on `main`), released (in the tag
named), not fixed (with the reason beside it). A row with two specs is released when both are.

**The revamp, where it stands on 2026-11-11.** Released: stage 0 (R0.1 to R0.4) and R1.1 (v0.47.0,
v0.48.0). Merged, not released: R3.2 (spec 118, #439), R3.4 (spec 119, #440), R3.1 (spec 117, #438), R3.9
(spec 122, #446) and R3.11 (spec 120, #447). The last three were built on 2026-10-23 to 26 and sat unmerged (two of
them with finished commits only on local branches); on 2026-11-11 each was read by `corex-reviewer` against its spec, fixed
test first, guarded (`wp-guard`, `clean-code-guard`, `test-guard`), put through the two-model review (Claude and
Codex) until both agreed nothing was left, brought up to date with each other, and merged with all eleven checks green. What the
reviews changed is in each spec's DECISIONS entries, as dated "Amended 2026-11-11" paragraphs (#420, #422, #423,
#450 to #457, #470 to #477). The release plan now follows the CoreX loop: a visible story is designed in Claude Design
and approved first, a spec ends in slices, and nothing merges without the review steps.
- **Spec 121, tokens and type (R2.1)**, branch `spec/121-tokens-and-type`: built 2026-10-23 to 26, finished to
  2026-11-15, pull request #470. Main was merged in; the catalogue was drafted for the strings main added
  (825 entries on 2026-11-11, 67 more on 2026-11-15, each marked `# Drafted`); the right-to-left line height that
  #454 introduced and the review's test gaps are done. The native Arabic
  review of the catalogue (`specs/121-tokens-and-type/arabic-review.md`) is the owner's and gates the tag.
- **Spec 134, the CoreX theme in CoreX colours (R2.2)**, branch `spec/134-theme-graphite-brass`, draft pull
  request #471: rewritten 2026-11-15. The owner rejected a recolour of today's layout and approved a **visitor
  kit** in the CoreX design system: foundations, 30 components, 28 blocks, 13 page templates, light and dark,
  English and Arabic (DECISIONS #639; `design/handoffs/visitor-kit.md`). Spec 134 builds its first layer in five
  slices: tokens; base elements and section styles (the brass button, the dark band and the brass band,
  DECISIONS #640); the logo set; the theme preview; release notes. The spec merged as #471. **Slice 1** (the
  palette, the kit's custom colours and shadows bound to the brand contract, no text on brass in white, DECISIONS
  #641) is merged (#472, `e990d8da`). **Slice 2** (the brass button, links, focus and selection; the quiet, dark
  and brass bands, registered by corex-ui only where the theme can draw them, DECISIONS #642; corex-ui's style sheet now loads
  for visitors, #643; the 48px control height, #644; the band pages' byte budgets, #645) is merged (#473,
  `5e74ec05`). **Slice 3** (the logo set the owner approved on 2026-11-16, `design/handoffs/spec-134-logo-set.md`:
  light and dark lockups, stacked lockups, a knockout, the favicon set; the login's lockup follows its card; the
  theme links the favicon when the site has no icon, DECISIONS #647) is merged (#475, `8b737a87`); the design
  system's Logos group follows it (Version 12). **Slice 4** (the theme preview: `npm run theme:preview`, a palette
  fingerprint and its test, a new `screenshot.png`; DECISIONS #638 amended) is merged (#479, `0b8b3296`). **Slice 5**
  (the R2.2 changelog section, the branding guide, before and after captures in `specs/134-theme-graphite-brass/evidence/`)
  is merged (#481, `6055afa6`): **R2.2 is complete on `main`**, unreleased, with three follow-ups merged since (#483,
  #484, #485). The tag waits for R2.1's
  native Arabic review and for the Muva and Perego sessions to read the client impact. The kit's components, blocks and templates need later
  specs, and the release order in the planning workspace needs a change request (not written from here).
- **Spec 124, modes and login protection (R3.8), is complete on `main`**, unreleased: twelve slices (#463, #465 to #469,
  #482, #584, #575, #569, #592 and the docs), DECISIONS #520 to #526, #625 to #630, #650, #772 to #774, #776, #777. Its
  hand-offs are `design/handoffs/spec-124-*.md`, the public guide is `guides/operations-modes`, and the client impact is
  in the changelog, slice by slice. The Arabic waits for the native review.
- **Four small faults a client site found** (specs 124 and 072, DECISIONS #841), on
  `fix/sign-in-address-and-notification-boundary`: two at the sign-in address, two in notifications. The changelog's client impact
  gained two lines for client code that draws a page in CoreX's frame or styles the sign-in page.
- **A repeated notification is unread again** (spec 072, FR-011 amended; DECISIONS #779), on `fix/repeated-event-is-unread`: a
  new submission, a failed email or a lockout returns to whoever read or dismissed the earlier one.
- **Spec 129 slice 3** (CoreX Assistant: a time asked for once, a line the server writes, `required_if`), PR
  #456, DECISIONS #617 to #619: merged into `main` 2026-12-22 (`be500a50`), unreleased. Reviewed again 2026-12-22 and its findings fixed (a listener that fails no
  longer leaves the claim unsettled; older zone names; a `required_if` field written with a hyphen or a capital;
  the order of the answers).
- **Three drawings approved by the owner (2026-12-22, DECISIONS #772):** spec 124 slices 8 to 11
  are merged; **spec 154**, the landing page of `corex.mustafashaaban.com` (`specs/154-product-site/spec.md`,
  `design/handoffs/spec-154-product-site.md`), is next, in the private repository `corex-site` (DECISIONS #781). Measured for 154: the site cannot be committed here, because `sites/**` belongs to clients and no release
  may carry a file there, so it gets its own repository.
- **Spec 130, the docs on their own host** (DECISIONS #620, #622, ROADMAP §13 "Public hosts"). Slice 1 is
  branch `spec/130-docs-own-host` (2026-11-12): the docs build reads its address from GitHub Pages and the
  published site is checked after every deploy; merged 2026-12-22 (#464). The switch was made the same day, on the
  owner's yes: the docs are at `https://corex-docs.mustafashaaban.com/` with HTTPS enforced, and an old
  `github.io/corex/` address redirects to the same page (the docs workflow's own check passed). Slice 2, branch
  `spec/130-slice-2`: the admin's links, the README and the docs build's defaults name the new address. One step is
  left for the owner, `switch.sh`'s first stage: verify `mustafashaaban.com` on GitHub. The other four hosts still
  reach the owner's server through Cloudflare's proxy.
- **Specs 131 and 132, the staging host and the update channel**, drafts (DECISIONS #623, #624, #791, ROADMAP §13 "Public
  hosts" steps 2 and 4). Spec 131 slice 1 is done (2026-12-22, the owner's yes): staging runs v0.48.1 behind Cloudflare
  Access, and its checks are in the spec. Next is slice 2, his watched installation from CoreX → Releases; CI installs each
  push to `main` after that. Spec 132 follows: a release tag's package reaches `corex-updates.mustafashaaban.com` by the
  server's own fetch.
- **Spec 110, deploy to production from the local admin**, draft PR #417: waits on the owner's three
  questions (how production is backed up, which reopens spec 107's decision 4; whether production needs a
  configuration line before it accepts a deploy; whether the sites' packaging scripts are retired). Nothing
  is planned or built before the answers.
- **Lead left by this pass, not built:** the Settings guide still asks for "Manage settings", so a holder of the
  view ability does not see it (a guide takes one capability).

**Begun and not finished, 2026-10-13:** the integration test case fails a test that leaves a
post (DECISIONS #364) and checks nothing else. Measured: one run leaves 19 notifications, 5
activity events, 2 queued jobs and changed options, by the files named under "Open, and not
hidden". Every CoreX table has an auto-increment `id` and every insert into them is one row,
so this process's own inserts can be heard through the `query` filter and `$wpdb->insert_id`.
Nothing of it is on `main`.

**Spec 107 has run on the host it is for: twice well and once not.** Perego's first
installation from CoreX → Releases on its shared host, on 2026-10-18, finished; its second,
with a release kept, held the site in maintenance and did not put the release in place. v0.46.1
is the fix, and its own installation there that evening finished. The operator's guide and the first-installation runbook are written
(`docs/en/05-deployment/releases-from-the-admin.md`, `first-installation-by-hand.md`). What is
owed is not code: an installation run by v0.46.1 on a shared host, watched; then
`last_verified` on those two pages.

| Spec | In v0.45.0 | Where it stops | Resume with |
|---|---|---|---|
| [103](specs/103-submissions-inbox-export/spec.md), the submissions inbox and its exports | every slice | three tasks: T045, T043b, and T074b (to whom a notification went, which the server does not record) | the tasks file |
| [104](specs/104-form-contract-and-protection/spec.md), a code-defined form's wording, markup and protection | all four slices | complete | nothing |
| [105](specs/105-submission-trash-restore-delete/spec.md), trash, restore and delete a submission | slices 1 to 5 of six (slice 5: anonymizing removes the files and every copy, DECISIONS #771) | slice 6 has a heading in `tasks.md` and no tasks | slice 6: WordPress's personal data export and erasure. The drawer's own Anonymize button waits for a drawing |
| [106](specs/106-reply-email-experience/spec.md), replies sent as designed emails | slices 1 to 4 of seven. Slice 1: the reply box says when delivery is off and where to switch it on, the pane says what happened to a reply, and the reply is kept on the submission (DECISIONS #305). Slice 2: a reply leaves in the standard design with a plain-text version (#308). Slice 4, built before 3 because the client sites waited for it: a site gives its emails its own colours, logo and footer, or its own template (#311). Slice 3: the reply is written in an editor with bold, italic, lists and links, and Preview shows the email the server will send (#313); a reply that was begun is kept as that person's draft until it is sent or discarded (#320) | slice 11, the email saying what it is, which waits on the owner's answer; then 6. Slice 5 is built: a site names who its replies are from (#357), and its first half before it: a reply that did not go can be sent again (#328). Slice 10 is built: a reply is sent in the conversation the person already has, or as a new email (#325). Slice 8 is built: the header is a band of the card and a logo of any shape is held to 180 by 48 (#322). Slice 9 is built: a reply starts with "Re: " and the form's name (#323). Stories 8 to 11 came from the owner's reading of live replies on 2026-10-12 (#321) | story 11's answer |
| [107](specs/107-release-from-admin/spec.md), a release installed from the admin | all six slices (DECISIONS #307, #310 for the last three) | built; the first installation on a shared host (Perego, 2026-10-18) stranded in maintenance, fixed on the branch above (#369) | an installation of that fix on a shared host, watched, and its record read |
| [108](specs/108-loading-states/spec.md), the admin shows what is coming while it loads | all six slices | complete | nothing |
| [109](specs/109-data-bulk-transfer/spec.md), several data models exported, imported and moved together | slices 1 and 2 of six: personal data marked and asked about by one rule (DECISIONS #309); several models in one export, with a history and a 30-day expiry (#312) | slices 3 to 6 have tasks and no code | T050, slice 3: an import knows a row that is already there, and takes several files |

What to know before resuming each:

- **Spec 105, slice 6.** `SubmissionAnonymizer` takes the files, the emails' records and the stored
  data of the submissions a person may see, the trash included. The eraser needs the same without a
  person's view of the inbox. A row of the mail log is tied to no submission, so removing it by
  address is this slice's.
- **Spec 109.** From the owner's report of 2026-10-11 on the first client site: Import, Export
  and Migrations on CoreX → Data each take one model at a time. He answered its five questions
  "as recommended" (DECISIONS #306): "migrate" meant moving records between installs, so
  several table changes together are not built; pages, templates and settings get a spec of
  their own. Slice 1 changes who is offered personal columns on the Data screen, and slice 2
  removes Data export files older than 30 days on the first daily clean-up: both are in
  v0.45.0's Client impact, and a client site has to be told of both when it is told of the
  release. Slice 5 splits `Releases/ReleaseUpload.php`, a file of spec 107, which is finished;
  what the Releases side relies on is written into task T080. The line a person without the
  right is shown was drawn in Jest and not walked in a browser, because no fixture account
  manages data without being an administrator.
- **Email Studio's store.** `WpEmailStudioStore` slashes a record's name and its content
  before handing them to WordPress, so a backslash is read back (DECISIONS #329; on `main`
  in v0.46.0). A store written beside it has to do the same: WordPress
  unslashes a post's fields and a meta value on their way in, whoever calls it.
- **Spec 106, a reply's subject.** It is kept as typed on the reply, preview and draft routes
  and on Email Studio's **Test send** and **Resend**, by one rule, `Corex\Mail\SubjectLine`
  (DECISIONS #326; in v0.46.0). A subject can now hold `<`, `>`
  and `&` together: whatever prints one escapes it there. Read #326's list of where a subject
  is printed before adding a place that prints one. An Email Studio template's subject, and a
  value merged into it, are read by the same rule (DECISIONS #330; in v0.46.0): nothing is stripped, and a line break in a merged value is a space.
- **The activity record.** `ActivityService::record()` cuts an actor's label, a target's
  label and a target's id to `ActivityEvent::LONGEST_TEXT`, 191 characters, which is also
  what `ActivityTable` makes the columns (DECISIONS #340; in v0.46.0). A new caller may hand over a name of any length. `kind` (100) and
  `target_type` (64) are not cut: hand them text written in code.
- **Specs 105 and 108 carry readings that are the owner's to overrule**, under each spec's
  Assumptions; so does spec 103 (opening a submission marks it read) and spec 104.

No dependency pull request is open. **Node 22.22 is the floor** for building (DECISIONS #272); an
older Node 22 prints a warning and builds.

## Recently landed

**The Settings save that said nothing** (2026-11-17, branch `fix/settings-secret-removal-flake`, DECISIONS #646):
the flaky "a saved secret can be removed" browser test was a real defect. A Settings save kept its result in one
place per person, so a second save (another tab, or the other browser-test worker signed in as the same
administrator) overwrote it before its page was drawn. Each save now waits under its own id, carried by the form
and its redirect.

**Merged, not released, 2026-11-10 and 11.** #458 (the CoreX loop), #457 (public hosts), #452 to #455 (admin
checkboxes, activity time contrast, the shell line height, the inbox dates), and the revamp releases above. Their
paragraphs, and those of the specs released in v0.47.0 to v0.48.1, follow as each was written while it was built;
"not merged by its session" in them was true then.

**Public hosts and spec 130, the docs site on its own host** (2026-11-11, branch `docs/public-hosts`, DECISIONS
#620): the owner bought `mustafashaaban.com` and made six hosts for CoreX (`corex`, `corex-docs`,
`corex-updates`, `corex-demo`, `corex-staging`, plus the root for his own site). The plan and its order are in
`ROADMAP.md` §13, "Public hosts". Spec 130 is a draft for step 1, moving the docs from
`mustafashaaban.github.io/corex/` to `corex-docs.mustafashaaban.com`. Measured: all six hosts resolve through
Cloudflare's proxy; `corex-docs` still reaches the owner's server, not GitHub Pages; the repository's Pages
site has no custom domain. Planning only, no runtime code. Next: spec 130's slices (the CoreX loop), and the owner's
three steps outside the repository (verify the domain on GitHub, point `corex-docs` at
`mustafashaaban.github.io` as DNS only, then set the custom domain).

**The CoreX loop, constitution v2.0.0** (2026-11-11, branch `docs/workflow-matt-and-agents`, DECISIONS #621): Spec
Kit's commands are retired for Matt Pocock's engineering skills around one spec file per feature (grill, spec with
slices, test first, guards, two-model review); `CLAUDE.md` routes each step to a model and effort, and five agents
are in `.claude/agents/`. Anything a person sees is designed first in Claude Design, measured and reviewed against it. Matt's setup: `docs/agents/`, four triage labels created on GitHub. Docs/Planning only.
Owed: the client scaffold (`wp corex make:site`) still tells client sites to use Spec Kit, its own slice.

**CoreX checkboxes and radios** (2026-11-10, branch `fix/admin-checkbox-radio-look`, DECISIONS #515): the shell
draws every CoreX admin screen's checkboxes and radios in brass instead of WordPress blue, in
`plugins/corex-core/assets/css/corex-admin-shell.css`, measured by `tests/e2e/admin-checkboxes.spec.js`. One pull
request, not merged by its session, not tagged.

**Activity times that pass contrast** (2026-11-10, branch `fix/activity-time-contrast`, DECISIONS #516): the
Overview, Access audit log and Insights security card draw event times in `--corex-admin-text-muted`, the Insights
card dates events through `AdminDateTime`, the three rows get a unitless line height, and `seed-quality-site.php`
records three refusals so CI's quality job sees these lists with rows. One pull request (#453), not tagged. The
shell-wide unitless line height it left out is PR #454 (DECISIONS #517).

**The admin shell's line height** (2026-11-10, branch `fix/admin-shell-line-height`, DECISIONS #517): `.corex-admin`
sets `--corex-admin-line-base` (1.4, new) and headings `--corex-admin-line-tight`, so text at 200% stays on its
lines on every CoreX screen; Blog Pro's rows wrap instead of running together at phone width. Blog Pro's
`text-overlaps-at-200` entry is gone from `known-failures.json`. The inbox dates entry stays (US-NFR-04): at 200%
each date field is 192px wide in a 95px column, a filter-panel layout fix not yet made. PR #453 (DECISIONS #516)
sets the normal token on three activity rows; it still stands after this, those rows choosing 1.6 over the base.

**The inbox's date filters** (2026-11-10, branch `fix/inbox-dates-fit-200`, DECISIONS #518): the Submissions
inbox's From and To dates wrap, "To" under "From", when the two do not fit side by side, and on the wide layout the
range is never narrower than its two dates. The `text-overlaps-at-200` entry for `corex-submissions` is gone from
`known-failures.json`. Measured at 375 and 1280px, light and dark, both directions, at 100% and 200%.

**Spec 129, the CoreX Assistant add-on** (2026-11-09, branch `spec/129-corex-assistant`, DECISIONS #600 to
#616): the support-style chat Perego built as its spec 058, made a CoreX add-on on the owner's decision.
`addons/corex-assistant`: a chat button on public pages that answers from the site's own content through free
model tiers in turn (Gemini, Groq, OpenRouter, Mistral), with a callback form in the chat that lands in
Submissions, with a time the visitor picks. CoreX → Assistant holds the switch, the look per language, the
services in the owner's order (free tiers first, paid OpenAI and Claude last and off until turned on), the
booking hours, the limits and "Check services". A site
plugs in its knowledge (`corex_assistant_knowledge_provider`), strings (`corex_assistant_strings`) and colours
(`--corex-assistant-*`). Framework edits: the add-on catalogue and the CoreX rail entry; the token inventory resolves a
package's own `--corex-*` properties (#607). The slice-1 change that saved Settings secrets unloaded is
withdrawn (#602): the Config engine reads only loaded options, so a saved secret went unread.
- Verified (slices 1 and 2, 2026-11-10): Pest unit 3,645 green (the whole suite); integration 1,530 green, 1
  skipped and 1 red that is this scratch site's own (`LoginSlugAvailabilityTest`: Git Bash wrote its permalink
  setting as `/C:/Program Files/Git/%postname%/`; the branch changes no login code); Jest 25; Playwright 4
  (Chromium, axe WCAG 2.2 AA on the open chat and the owner's screen); the quality suite's 33 checks on
  CoreX → Assistant, Add-ons and Data, all green; by hand on a scratch WordPress (port 8929, database
  `corex_wassistant`) with a stubbed model: off by default, lazy chat, chips, fallback on a 429, the callback
  stored, RTL, phone width, a key saved on the screen used by the chain.
- Not done: no real model was asked (no key in this session); not run on a live site.
- Slice 2 (same branch, same PR) built Perego's revision 2 and the owner's additions: paid fallbacks, the
  time picker, channel-led fields, the CoreX → Assistant screen (T014 to T019). Perego can switch once a
  release carries it.
- Slices 1 and 2 merged as PR #449 (`7ef4d31c`, 2026-11-10). **Slice 3** (branch `spec/129-assistant-slice-3`,
  DECISIONS #617 to #619, T020 to T025): a time one visitor asked for is hidden from the next, claimed with
  `INSERT IGNORE` in the callback's new `prepare()` step and freed when its request is binned or deleted; the
  team's time line written by the site with `wp_date()`; `required_if` in the forms engine and its runtime,
  replacing `required_for`. Verified 2026-11-10 on a scratch WordPress (port 8957, database `corex_wslots`):
  Pest unit 3,705 green; integration 1,538 green, 1 skipped (including the claim race on the real options
  table and trash, restore and delete through the inbox's own trash store); Jest 1,580 green; Playwright
  `assistant.spec.js` 5 green (a time hidden from the next visitor, a stale list refused and refreshed); the
  quality suite's checks on CoreX → Assistant. Not done: two truly simultaneous HTTP requests (`php -S` serves
  one at a time; the race is proven by a claim written the moment `prepare()`'s own claim reaches the
  database); a German site by hand (the line is drawn through `Corex\Mail\SiteLanguage` as CoreX emails are).
  Guards: clean-code, wp, test and docs run on the diff; their should-fix items are fixed (a pending claim of a
  request that died goes stale after 15 minutes, `TeamClock` and `StoredCallbackSlot` out of the provider).
- Slice 3 merged into `main` 2026-12-22 (#456, `be500a50`), on the owner's word. Not built: calendar sync, reminders.

**Spec 122, flows that stay live and route to people** (2026-10-26, branch `spec/122-live-flows`, DECISIONS #470
to #479): revamp release R3.9, six stories (US-FLW-01, 03, 04, 07, US-VIS-01, 02), built under the owner's
2026-10-21 mandate. A live flow takes "Publish changes" without leaving the page, keeps its publications and a
Versions tab, and asks before Unpublish; routing assigns a user, team (new Teams view) or role, falls back with a
reason, and a person routed work sees it in their inbox; "Routed owner" is an email recipient; flow actions, email
variables and routing targets register through three filters and run; an Availability tab sets dates, a cap and the
closed message, and a closed or scheduled flow shows its notice instead of vanishing. Spec, plan and tasks written,
every task built; unit, integration (the cap race in two processes), Jest and four new Playwright tests pass locally.
Open: one pull request, not merged by this session. Owed: `forms-flow.spec.js` still fails on a fresh local install
(the field-type option reads `email`, as before), read it off CI; the plain-word condition editor is R3.10's.

**Spec 119, Settings that save what you changed** (2026-10-23, branch `spec/119-settings-save`, DECISIONS #440 to
#447): revamp release R3.4, nine stories (US-SET-01, 02, 03, 06, 07, 08, 09, 13, 15), open choices decided under the
owner's 2026-10-21 mandate. Settings is seven pages under Settings in the CoreX rail, each a form with a save bar
(unsaved state, Discard, a question before leaving, a redirect after a save, a refused value kept in its field, a
failed save said with the edits kept); values set in `.env` or by the network show as locked and are never written;
provider sections say which key is missing and remember their last test (PageSpeed and Cloudflare gain Test
connection); a saved secret can be removed with a confirmation; Media, Captcha and Guides follow their add-on;
every string is translated and on/off settings are switches; Brand gains the login logo link; Corex Media gains
"Convert existing library". One pull request, not merged by its session, not tagged. Not built: Guides' shipped
defaults are still drawn as empty and Off while the add-on reads its own config (a lead, not a story here); Data
retention (R3.5), the Advanced reset (R4.x) and option pages (US-SET-11) are later releases.

**Spec 117, abilities that mean something** (2026-10-23, branch `spec/117-abilities`, DECISIONS #420 to
#427): revamp release R3.1, seven stories (US-ACC-01 to 05, US-SHL-06, US-EML-20), open choices decided under
the owner's 2026-10-21 mandate. Every CoreX screen, route and save asks for its own ability from one map
(`ScreenAbilities`); site administrators hold every ability and cannot be denied one; "See CoreX screens without
changing them" opens Overview, Settings, Operations & Security and Insights read-only; the role matrix is a grid of
resolved states; the overview counts CoreX abilities; the Audit log tab is one access history; ability names are
translated; Email Studio opens for "Manage Email Studio" while mail delivery stays with site administration. Spec,
plan and 33 tasks written; all built, PR #438, not merged by its session, not tagged. Review fixes of 2026-10-23:
only a site administrator may allow a Critical ability, change a role they hold or decide their own request
(DECISIONS #428); the matrix and audit tabs pass the quality checks; three more routes record refusals, the old CSV
export is gone, the capture switch stays with site administration (#429); `main` (v0.48.0) merged in. Left: the Data,
Submissions and widget checks that also accept site administration (the same answer now), and a screen-reader pass
of the grid by a person.

**Spec 120, emails that send what was designed** (2026-10-26, branch `spec/120-designed-emails`, DECISIONS #450 to
#458): revamp release R3.11, seven stories (US-EML-01, 02, 03, 05, 07, 15, 19) under the owner's 2026-10-21
mandate. One frame (`EmailFrame`) draws every CoreX email with the Mail settings' logo, accent and footer, a reason
line and links; a site's own design keeps replies unless it accepts a kind. Email Studio's preview and test send are
drawn by the server with sample values; a template's From and plain text are sent; variables are known from one
catalog (any form field, `{{ form.answers }}`), a missing one is left out and named on the log row, and a flow will
not publish a binding that uses one unconfirmed. Six default templates (four, plus two with the account add-on) are
active on a new site and drafts on an upgraded one; new flows are bound to two; the newsletter and the account add-on
send theirs through `DesignedEmails` on the shared mailer. `MailRequest` takes an optional `plainText`. Left for
R3.12: the rich editor, the five-section navigation, the log viewer, named-event routing. A newsletter preferences
page does not exist, so the preferences link appears only where a site gives one.

**Spec 121, tokens and type** (2026-10-23 to 2026-11-15, branch `spec/121-tokens-and-type`, DECISIONS #460 to
#468): revamp release R2.1, seven stories (US-BRD-02, 03, 04, 08, 09, US-NFR-02, US-DOC-07), built under the
owner's 2026-10-21 mandate. One brand contract with a test over the admin, email and theme copies; Light and
System-light one admin; the theme draws its own spacing, type scale, radius and motion (every template moves,
screenshots in `specs/121-tokens-and-type/evidence/`); Arabic pages in IBM Plex Sans Arabic; interface labels in
Space Grotesk; the navy logo removed; an Arabic catalogue for every CoreX string, loaded even under the CoreX theme,
and an Arabic proof in the quality job; the Foundations page written from the tokens. One pull request against
`main`, not merged or tagged by this session. Owed: the native Arabic review of the catalogue before R2.1 ships
(NFR-D3, `specs/121-tokens-and-type/arabic-review.md`); Perego's session checks its Arabic forms before taking the
release (TC-NFR-02-06); the theme's colours, shadows and logo set, and the Foundations page's navy rows, change in
R2.2.

**Spec 123, an agent works on a CoreX site through MCP** (2026-10-25, branch `spec/123-agent-abilities`,
DECISIONS #500 to #513): Claude, or any MCP agent, reads a CoreX site and installs a release, so the owner no
longer uploads the package by hand in the admin.
- The cause of "not found" for `corex/site-info` on mu-va.com is found: the MCP Adapter keeps an ability private
  unless `meta.mcp.public` (or `meta.public`) is true, and CoreX set neither (#500).
- The owner answered five questions: the adapter stays a separate plugin (#501); an Application Password opens
  the three upload routes only (#502, superseded by #512, below); a Node script sends the package and the site never fetches it (#503);
  CoreX ships a "CoreX agent" role and the owner makes the user and its password (#504); the first settings
  abilities clear the page cache, switch coming-soon and read the flags (#505).
- Build order: visibility fix, read, release, settings.
- Planned (plan, research, data model, three contracts, quickstart):
  - every agent ability is one `WP_Ability` subclass that checks once and journals once (#507);
  - an agent finishes an installation because the maintenance gate also reads the key from a small JSON
    body (#506, spec 107 FR-024a amended);
  - new abilities are MCP only (#508);
  - the switch sits in an "Agent access" panel on Operations & Security (#509);
  - going back and removing leftovers become pairs (#510);
  - a page-cache provider may carry its purge, and LiteSpeed Cache gets one (#511).

Specified, clarified, planned and broken into 49 tasks (`tasks.md`).

**User Story 1 is built** (T001, T003 to T007, 2026-10-25):
- `corex/site-info` and `corex/list-blocks` set `meta.mcp.public`, and both keep `edit_posts`. wp-guard
  caught the plan's `read`, which would have shown the CoreX version to every subscriber against spec 111;
  #508 was corrected.
- Verified on a throwaway WordPress 7.1.3 in the worktree, with MCP Adapter 0.7.1. A scripted MCP session,
  signed in with an Application Password, lists both abilities and runs `corex/site-info` as an author. A
  subscriber gets "Permission denied".
- Pest: 3 new unit tests, 5 integration tests, and the full unit suite (3,424) green.
- Owed: T008, the same check on mu-va.com once a release carries it.

**User Story 4 is built, amended** (T027 to T032a, 2026-10-25, on the owner's later answer relayed by the Muva
session: "A: all release routes accept an Application Password behind a separate wp-config opt-in, superseding
DECISIONS #502; one command builds, uploads and installs"):
- Every Releases route accepts an Application Password in place of the nonce when the site's `wp-config.php`
  defines `COREX_ALLOW_RELEASE_PUSH`, over HTTPS or on a `local` site, for an account that passes `mayManage()`
  (`ReleaseCaller`, `ReleaseRestGateway`; #512). Refusals `push_off`, `push_needs_https`, `not_allowed`. The
  release record and activity entry carry `signed_in_with`, shown in the history.
- `npm run release:push` (`scripts/release-push.mjs`) builds with `build:dist --zip` or takes `--package`,
  uploads, installs and checks, through the screen's own `createReleaseClient()` and `runInstallation()`
  (#513). Key and recovery link kept in `~/.corex/release-push/state/` for `--resume`.
- Verified: Pest 15 integration and 6 unit tests new; Jest 20 new plus one history case; and by hand on a
  throwaway WordPress built from a package (database `corex_wpush`, `php -S` on 8971, in this session's
  scratchpad): a whole installation over HTTP, `signed_in_with` on the record, `push_off` with the constant
  removed. Not run against a shared host.
- Docs: `docs/en/05-deployment/releases-from-your-machine.md`.
- Found, not fixed: `build:dist` copies no plugin when run from inside `.claude/worktrees/` (its `.claude`
  exclude matches the whole path). Builds from the root checkout are unaffected.

Next: the owner's word on merging and releasing. The first release that carries User Story 4 is installed from the
Releases screen; Muva then adds the constant, an Application Password and its settings file, and wires its own
one-line command in a client-site session. Phases 3, 5 and 7 to 9 (from T009) still need spec 117
(`spec/117-abilities`, not merged yet) on `main` first, for `AbilityCheck` and the `action` refusal kind (T002).

**Spec 115, kit and public page safety** (2026-10-21, branch `claude/spec-115-kit-safety-88dd45`,
DECISIONS #400 to #407): the revamp's R0.4. It carries seven stories approved by the owner on
2026-10-20 (US-SAFE-07, 09, 14, 15, US-FLW-02, US-AUT-02, US-VIS-11), built under the owner's
2026-10-21 mandate.
- A kit records the pages it replaces or adopts, and `wp corex reset` puts them and the front page
  back.
- The setup wizard says what it records and promises no backup.
- Sample figures, the quote and the logo cloud in shipped patterns are hidden from visitors until
  edited.
- Theme patterns no longer link to `#` or show invented contacts.
- The front-page hero and call to action are readable, and their buttons go somewhere.
- The flow editor asks before anything throws edits away.
- Registration, the newsletter signup, call requests and job applications work with a captcha
  provider on, and the provider's script now reaches the page (it was queued too late to be printed).

Spec, plan and tasks are written and every task is built. Merged to `main` as 09a72e8c (PR #436), not tagged. Not built, by decision: visitor blocks for call requests
and job applications (#406). Owed:
- the older `forms-flow.spec.js`, which fails on a fresh local install because the field-type option
  reads `email`, not `Email`. Read it off CI.

**Spec 113, mail stays where it should** (2026-10-21, branch `spec/113-mail-capture`, DECISIONS #381 to
#385): revamp release R0.2, five stories (US-SAFE-02, 01, 03, 17, US-EML-18), built under the owner's
2026-10-21 mandate to finish the revamp. One resolver (`Corex\Environment\SiteEnvironment`) decides
development, staging or production; a mail gate in corex-core, asked by CoreX Mail's service and by
`pre_wp_mail`, captures every email on development and staging, holds a flow test's emails everywhere,
and leaves production alone; Email Studio states the outcome on every tab, offers a capture-only switch,
lists the newest mail first and deletes captures after 30 days. Merged to `main` as 180a40a6 (PR #437), not tagged. R0.3 (spec 114), R0.4 (spec 115) and
R1.1 (spec 116) are built in parallel sessions with DECISIONS #390-#399, #400-#409 and #410-#419.

**Spec 114, screens that tell the truth** (2026-10-21, branch `claude/spec-114-truthful-screens-43137f`,
DECISIONS #390 to #398): the third release (R0.3) of the revamp's stage 0, nine stories approved by the owner on
2026-10-20, open choices decided under the owner's 2026-10-21 mandate. The Overview reads each fact it names and
says "Could not check" for one it cannot read; one rule decides whether the default login is hidden; a PageSpeed run
that could not run is a failure with no score, and old 50/D rows are read as failures; mode changes, counted
refusals and lockouts reach the activity log and the Insights card asks for those areas only; the captcha test
button loads and appears under the secret field; the Add-ons screen says what WordPress did and locks network and
must-use add-ons; the login screen has no SSO slot; Blog Pro says it collects no reading data yet and lost its
Sharing card; a Settings save writes only changed fields of sections whose add-on is on. Spec, plan and 30 tasks
written; all built, one pull request, not merged by its session, not tagged. Not built (left for later stories):
reading events themselves (US-BLG-04), per-section save bars (US-SET-01), a check of the site key itself.

**Spec 116, quality checks on every release** (2026-10-21, PR #434, branch
`claude/spec-116-quality-checks-a779c0`, DECISIONS #410 to #419). This is release R1.1 of the CoreX revamp: eight
stories (US-NFR-01, 03 to 09) and no product change. It adds the checks every later release is measured by. A
`quality` CI job opens every admin screen and tab (read from WordPress's menu) and every theme template in eight
cells. It checks layout, WCAG 2.2 AA (axe-core), phone width, the keyboard, motion, the four states, raw keys and
untranslated words, and a front-end budget. The static checks join the existing jobs: admin token contrast, a PHP
translation lint, the completion audit, `corex.pot` and the performance budgets. A client merge check runs on a
generated client site. The browser suite now removes what it made, fails on what it left, and refuses a production
site. What `main` showed is in `tests/e2e/quality/known-failures.json`, each entry with the story that fixes it.
Owed: the steps a person does before a tag (CONTRIBUTING, "Before a tag": the merge check against Muva's and
Perego's repositories, the NVDA pass, the screenshot review). Also owed: removing the Releases history entry of the
refused test package, which lives in the installer's log and the activity log, not in submissions. And the private
workspace's story builder should check the Client impact line (TC-NFR-08-05), a change in that workspace and not
here.

**Spec 118, one launch checklist and an honest Overview** (2026-10-23, branch `claude/spec-118-launch-checklist`,
DECISIONS #430 to #439): revamp release R3.2, thirteen stories (US-OVR-01 to 09, US-WIZ-06, US-SEC-09, US-INS-02,
US-SHL-09), open choices decided under the owner's 2026-10-21 mandate. One readiness evaluation in two groups
(Security and hosting, which can block; Site and content, which advise) is read by the Overview, every tab of
Operations & Security, the readiness notifications (raised once per failure now), the Dashboard widget and the Setup
Wizard's launch step, which goes live through the Operations mode form. The Overview opens with four state tiles
(Site health with a PHP fatal error record kept by corex-core, Environment, Login protection, Add-ons), draws each
card on its own with "Could not load" and a logged reference, counts open, assigned and unread submissions through
the inbox's own query, says activity as sentences from one source shared with Insights and the Access audit log, and
lists only the owner's data. A wizard apply is recorded as applied. Insights chips are a shared state chip; finished
exports and failed jobs are grouped in the bell. Built, one pull request, not merged by its session, not tagged.
Owed: TC-WIZ-06-02 (the override phrase) arrives with US-OPS-05; the rail count of US-SHL-09 with US-SHL-08.

**Spec 112, access and logs** (2026-10-20, #430, in v0.47.0): the first release (R0.1) of the
CoreX revamp's stage 0, approved by the owner as seven stories the same day. Access requests can no longer hand out
locked or critical abilities, grants carry a note and an expiry and can be revoked, repeated refusals are counted,
Maintenance closes public submissions, the Recovery panel gives a route without a command line, Blog Pro follows
WordPress permissions, security records on the Data screen need their owning ability, and an inbox resend goes to
the email's own recipients. Spec, plan and 89 tasks written. Built, on the local branch only (not pushed): story 3,
Maintenance closes public submissions (DECISIONS #373), and story 4, recovery without a command line (DECISIONS
#374), and story 1, access requests and grants (DECISIONS #376; #375 is open PR #428's), and story 2, the counted
access-denied log (DECISIONS #377), and story 6, security records on the Data screen (DECISIONS #378), and story 5,
Blog Pro follows WordPress permissions (DECISIONS #379), and story 7, an inbox resend reaches the email's own
recipients (DECISIONS #380). All seven stories are merged (#430) and released in v0.47.0. Owed, not code: the
recovery check of SC-005 done by hand on a scratch site, and a review of the grants already approved on client sites.
Not built (noted in `tasks.md`): browser runs as a "Manage data" holder and as an Author, and a separate automated
WCAG audit of the new dialog and panels.

**Spec 111, a CoreX site says it runs CoreX** (2026-10-19, branch `spec/111-generator-tag`,
DECISIONS #372): every front-end page head carries `<meta name="generator" content="CoreX" />`,
name only on the owner's word, off on the Coming soon page a visitor sees and with
`add_filter('corex_generator_tag', '__return_false')`. Merged (#427) and released in v0.47.0.
Owed: the owner sends the detection rule in
`specs/111-generator-tag/contracts/detection-rule.md` to `enthec/webappanalyzer` (it asks for ten
public CoreX sites) or to Wappalyzer's suggestion form.


**Merged, not released.** The advisories of 2026-12-01 to 2026-12-04 (DECISIONS #732): thirteen closed with patched releases (`cross-spawn`, `minimatch`, `glob` 14, `terser`, `http-proxy-middleware`, `fast-xml-parser`, `ws`, the last with an override for the copy `@php-wasm/node` pins), a bounded exception for `glob` 7 (review by 2027-02-28), and the four `simple-git` exceptions renewed to 2027-01-15. **That debt is paid (DECISIONS #734, same day):** `@wordpress/env` 12.3.0 is installed, `simple-git` is 4.2.0, the four exceptions are deleted and the gate passes with one exception, `glob` 7. `wp-env start` was measured against Docker on 11.16.0 and on 12.3.0 with the same result (table in #734), the 183 built files are byte-identical, and Dependabot #422 and #450 are closed in its favour. The configuration file is renamed `.wp-env.json`, so `npm run env:start` reads it (DECISIONS #735), and it maps the root autoloader and what it names, so CoreX starts in the container (DECISIONS #736). `release/gap-line` will be cut from `v0.48.1`, whose lockfile is older than this pass, than #734 and than #514, so the line needs all three carried to it before its first pull request, or this check is red there. Of 183 built files, 181 are byte-identical and two change by a version string; the notes are under `[Unreleased]` → Security in `CHANGELOG.md`.

**Merged, not released.** The advisories of 2026-11-09 (DECISIONS #514): overrides for `qs`, `glob` 14, `minimatch` 11 and `isomorphic-git`, and a bounded exception for `deepmerge`, which has no fixed release. The built files are byte-identical; the notes are under `[Unreleased]` → Security in `CHANGELOG.md`.

**In v0.48.1, 2026-10-25.** Spec 123 User Stories 1 and 4 (#442): CoreX abilities public to MCP, and `npm run release:push`, which installs a release with an Application Password on a site that defines `COREX_ALLOW_RELEASE_PUSH` (DECISIONS #512, #513). Its "In flight" paragraph above describes it; the release notes are under `[0.48.1]` in `CHANGELOG.md`. Filed from its verification: #443 (`build:dist` under a `.claude` folder) and #444 (a fresh site's capability checks before the migration runner).

**In v0.48.0, 2026-10-23.** The rest of the revamp's stage 0 and R1.1: spec 113 (R0.2, mail capture, #437), spec 114 (R0.3, truthful screens, #433), spec 115 (R0.4, kit and public page safety, #436) and spec 116 (R1.1, quality checks, #434). Their "In flight" paragraphs above describe each; the release notes are under `[0.48.0]` in `CHANGELOG.md`.

**In v0.47.0, 2026-10-21.** Spec 112, access and logs (#430, DECISIONS #373, #374 and #376 to
#380), spec 111, the generator tag (#427, #372), the advisories of 2026-10-20 (#431), two
lifecycle tests that count only their own captured email (#429), and a site with ACF active keeps backslashes in what is submitted
(DECISIONS #375). #370 slashed `MetaFieldDriver::set()` only; `FieldResolver` picks
`AcfFieldDriver` whenever ACF is active, and ACF hands a post's value to `update_metadata()`,
which unslashes, so `C:\offers\new` was stored as `C:offersnew`. Found as 14 failures of
`SubmissionKeepsBackslashesTest` on corex.local, which runs ACF 6.8.10. CI has no ACF, so only
the unit test guards this there.

**In v0.46.1, 2026-10-18.** CoreX → Releases on a shared host: #418, #419 and #420, described
under "In flight" above and in the changelog. The installation that brings v0.46.1 is run by
v0.46.0's code, so on a shared host the contents of `wp-content/corex-releases/previous/` are
deleted by hand before it is installed (the changelog's Client impact).

**In v0.46.0, 2026-10-13.** A careers application is accepted on a Windows
host. `CareersServiceProvider::apply()` passed `$_FILES['cv']` through `wp_unslash()`, which
took the backslashes out of `tmp_name` (`C:\wamp64\tmp\phpA2C3.tmp` became
`C:wamp64tmpphpA2C3.tmp`), so every application there was refused: `cv_move_failed` in every
release so far, `cv_not_uploaded` on `main` since the store asks `is_uploaded_file()`. The
route now reads the request's file parameters as the forms route does and hands `tmp_name`
on untouched. `tests/Integration/Careers/ApplyRouteUploadTest.php` holds what the store is
handed, through WordPress's REST server. **WordPress adds slashes to `$_GET`, `$_POST`,
`$_COOKIE` and `$_SERVER`, and none to `$_FILES`:** nothing read from a file's description
is unslashed. The careers form has no browser test; the real upload was made by hand with
`curl` on a worktree's own WordPress, on Windows.

**In v0.46.0, 2026-10-13.** A form built in Forms & Flows is guarded by
its trap field and by the site's challenge (DECISIONS #358; spec 068, FR-042a). The
protection stage read the trap field and the token from the values the validation stage
hands on, which are the answers of the flow's fields and nothing else: a filled trap field
passed, and a provider was handed an empty token, since v0.34.0. `SubmissionPipelineContext`
now carries the request as it was received, `received`, and the stage reads it there.
**A stage that judges something the request carried beside its answers reads `received`,
not `values`.** Not run in a browser against a real provider.

**In v0.46.0, 2026-10-13.** On a site without pretty permalinks the admin
adds its query to a REST address as the site spells it (DECISIONS #359). There a route is
a query (`/index.php?rest_route=/corex/v1/submissions`), eight clients wrote a second `?`
after it, and WordPress answered 404: the Submissions inbox did not open, and neither did a
filtered Forms & Flows list, a Data model's records or table changes, an Email Studio
health check, a submission's email log, Blog Pro's refresh or the Setup Wizard's plan.
**A client in `plugins/corex-config/src` that adds a query to an address PHP handed it
uses `withQuery()` from `admin/restAddress.js`, and goes into the table in
`admin/__tests__/restAddress.test.js`.** A script with no build step cannot import it and
sets its parameters on a `URL`, as `setup-wizard.js` does. A path is still written after
the address by hand. `tests/e2e/rest-address-plain.spec.js` runs on CI's site, which has
pretty permalinks, because `tests/e2e/fixtures/corex-e2e-rest-address.php` hands a page
its REST addresses in the other spelling for a request that carries
`X-Corex-E2E-Rest-Address: plain`; a new browser test for a screen's requests can send the
same header.

**In v0.46.0, 2026-10-13.** The schema self-heal takes its lock only when
the site is behind (DECISIONS #360; the second finding of #355). On every admin page,
`admin-ajax.php` call and cron run of a site that was current it made twelve statements,
four of them writes to the options table. `SchemaSelfHeal::run()` now asks
`SiteMigrationRunner::isDueForSite()` first, which reads every component's version in one
statement (`SchemaVersionStore::getMany()`), and a run reads the versions again once the
lock is held (`forget()`), so a migration another request has just finished is not run or
announced twice. The version options stay stored with autoload off. An admin request's boot
went from 11.1 ms to 7.4 ms on a development install.
**Leads, not built:** reading the lock and taking it are two statements, as they have been
since spec 100, so two requests that both find a site behind can both run; a lock the
database grants to one asker would close it. The first finding of #355 (eleven reads of
options that are not stored, on every front-end request) is closed by #361 and #366.

**In v0.46.0, 2026-10-13.** A setting with no override costs no query
(spec 001, FR-011a; DECISIONS #361). CoreX's boot asked the database for eleven options
that were not there on every request of a site with no persistent object cache; it asks
for one. `Support\Config\Sources\OptionsSource` looks for an override among the options
WordPress loaded with the site and asks WordPress only when a `pre_option` or
`default_option` filter may answer or a site is being installed; `Corex\Boot` reads an
add-on's feature flag through it. **An override stored with autoload off is no longer
read**, which nothing of CoreX's stores; the entry's "Client impact" says how a site
checks. Measured on one install: 33 queries to 23 on the front page, `plugins_loaded`
7.5 ms to 5.6 ms. **Owed:** the client sessions are told the check before they take the
release. What was left, three options of CoreX's own stores, is closed by #366.

**In v0.46.0, 2026-10-13.** The update guides name the `.env` variable
that is read, `UPDATES_ENDPOINT` (DECISIONS #363). They said `COREX_UPDATES_ENDPOINT`,
which nothing reads, so a site that followed them was offered no update and nothing said
why. A config key has no `COREX_` prefix in `.env`; `COREX_ENV` and the `COREX_MAIL_*`
names in the secrets guide, the mail guide and `.env.example` were wrong the same way and
are corrected. The update source's empty default is now in `config/updates.php`, under the
key that is read. `tests/Unit/Update/UpdateSourceGuidesTest.php` runs each guide's own
`.env` line through the real `.env` source and the real update service. **Three leads are
left in #363**: where the `.env` is looked for on an ordinary install is inside the web
root while the secrets guide says outside it; the "No update source is configured" notice
sends an administrator to a Settings screen with no field for it; and the architecture
document names an `.env` variable nothing reads. The first is written up since (DECISIONS
#368) and the second is removed (DECISIONS #365).

**In v0.46.0, 2026-10-13: tests only.** An integration test that leaves a
post on the install fails, and the post is deleted first (DECISIONS #364).
`Corex\Tests\Integration\TestCase` watches every post a test inserts, through
`CreatedPosts::watchAll()`, and reads what is still stored after the file's own `afterEach`.
One run on a fresh install had left four posts: `CodeFormSubmissionNotificationTest` two
logged emails, `ComingSoonModeTest` a submission and a logged email. Both now watch for
what they write, and posts by type are the same before and after a run. **A new test that
writes a post it does not delete is red, with the post named: add
`CreatedPosts::watch('<type>')` to its `beforeEach` and `->delete()` to its `afterEach`.**
`EmailStudioServiceTest` no longer passes or fails by the order the unit files run in.

**In v0.46.0, 2026-10-13.** CoreX → Data no longer lists "No update source
is configured" under Needs finishing (spec 074, FR-5.4; the owner's decision; DECISIONS #365).
It was on every site, because no source is the default, and its button opened a Settings
screen with no field for it. Run on a fresh install before it was changed. The updater
itself is as it was, and no field was added for its source: what a set source does was
measured and is in the decision. **Not decided, and the owner's:** whether the in-admin
updater (spec 034) is kept at all now that releases are installed from CoreX → Releases
(under "Open, and not hidden").

**In v0.46.0, 2026-10-13.** Three options CoreX reads on every request
cost no query (spec 001, FR-011b; DECISIONS #366). The login protection settings, the
operations mode and the Email Studio's defaults version were saved with autoload off and
were one query each on every request, stored or not. `Corex\Support\Options\LoadedOptions`
stores them loaded (`store()`), and on a cron or an admin request turns over the rows a
site holds and writes a row that says nothing is stored where there is none
(`ensureLoaded()`, last on `init`). **No read changed:** each store still asks
`get_option()`, so a site between receiving the files and its first cron request reads
what it read, at the query it cost. The first of #361's leads is closed by this; with
pull request #405 as well, CoreX's boot asks the database nothing on a front-end request.
Measured on one install: 35 queries to 32 on the front page, 25 to 22 with #405 merged
in. A provider with a new option that every request reads registers it and writes it
through `store()`. What was seen and left is in the entry's "Found, and not changed".

**In v0.46.0, 2026-10-13.** CI was run on Ubuntu 26.04 before GitHub moves
`ubuntu-latest` to it (2026-10-19 to 2026-11-19; a run lands on either image until then), and
the one job that failed there is changed (DECISIONS #367). Draft pull request #406, not to be
merged, named `ubuntu-26.04` on every job that runs on a pull request. Seven passed as they
are. The browser job stopped on `E: Unable to locate package php8.3-fpm`: the new archive has
`php8.5-fpm` only. Once setup-php has set up PHP 8.3 a PHP-FPM for it is running on both
images, so the job asks apt for the package only where no `php-fpm8.3` is on the path.
With that, the browser job gave 481 passed, 7 skipped and 6 passed on each image. `runs-on`
stays `ubuntu-latest`, for the reason WordPress stays at `latest` (#221). **Not tried on the
new image: `docs.yml`, which runs on a push to `main` only, and `azure-pipelines.yml`**,
which selects PHP 8.3 with a command that ends `|| true` and would build with the image's
PHP 8.5 where there is no PHP 8.3 to select (read in the file, not run).

**In v0.46.0, 2026-10-13.** A CI job that setup-php left without WP-CLI
installs it and carries on (DECISIONS #354). Four jobs in three runs that day stopped on `wp: command
not found` before any test ran: setup-php asks for WP-CLI once, with no retry, and a tool it
could not fetch is a line in its log, so its step ended green. `ensure-wp-cli.sh`, beside the
provisioning action, now asks `wp` for its version after setup-php and, where there is none,
installs WP-CLI 2.12.0 from its release with the checksum checked. **A run that took the
fallback is green and carries a warning, "WP-CLI was installed by the fallback"**: count
those before deciding the fallback is not needed. The release and its checksum are written
in `action.yml` and nothing updates them; only a run with `wp-cli` taken out of setup-php's
`tools` proves a new pair. `tests/provision-wordpress-wp-cli.test.js` runs the script in
each state a runner can be in, with a stand-in for `curl`.

**In v0.46.0, 2026-10-13.** The guides say which directory the `.env` is
read from (DECISIONS #368; the first lead left in #363, run on a WordPress of the
worktree's own). It is two levels above `corex-core`'s real location and nowhere else: the
repository or the release directory where the plugin is linked, `wp-content/` where it is
copied, which is inside the web root. A `.env` beside `wp-config.php` or above the web
root is not read, environment variables are not read, and a `.env` PHP cannot read is
treated as absent with nothing logged. The secrets guide has the section; six other pages
point at it. **The code is not changed and a question is with the owner**: leave it, or
let a constant in `wp-config.php` name the directory (recommended), and whether to say so
when a `.env` is read from inside the web root or cannot be read. **One lead is left in
#368**: by reading, the production Docker image puts Composer's `vendor/` where the plugin
does not look for it.

**In v0.46.0, 2026-10-13: a security fix, and the reason for the next
release.** A form's file field is answered by the file the request carried, and by nothing
in its text (spec 081, FR-002a, Phase H; DECISIONS #353). What a request's body said under
a file field's name was kept as the answer when no file arrived, and an answer to a file
field is read as the number of a stored file. `FileFieldAnswers` is the one place that
rule is written, asked by `FormSubmissionService` and by the flow pipeline's
`ValidationStage`. The attachment store asks `is_uploaded_file()` before it reads a path.
A submission's files are removed with it by field, and not while another submission names
them. A site's listener asks `Corex\Security\Upload\FormUploads::cameThrough()`. The Data
import had the same mistake and reads the file part only.
**Owed:** the Muva and Perego sessions are told what to check in what they store, and
MUVA's `SendBriefEmails` changes to the call when it takes the release. Leads, not
built: a flow offers a file question and has no way to take a file; an answer already
stored that names somebody else's file is still shown by the inbox under both submissions.
Two more leads were measured and are fixed since: the careers form's upload path on a
Windows host (pull request #402), and a flow's trap field and challenge token never
reaching the stage that reads them (DECISIONS #358).

**In v0.46.0, 2026-10-13.** The words CoreX writes into an email are in
the site's language too (spec 106, FR-011b; DECISIONS #362; a lead of #356, confirmed for
all five places it named). A subject, a line of a body or a label translated before a
mailer had it was in the language of the request. The seam moved to the core
(`Corex\Mail\EmailLanguage`, `SiteLanguage`), because Forms and Guides write an email on a
site without CoreX Mail, and is asked in three places: `NotificationDispatcher::dispatch()`
takes a closure that writes the request and calls it inside the scope (both Forms
senders); `SupportMailer::send()` asks for both renderings, and `SupportMessage` holds what
it is about as a key (`SupportCategory`); `MailServiceProvider::registerEmailStudio()`
installs the defaults inside it. `tests/Integration/Email/EmailWordsLanguageTest.php` runs
each on WordPress both ways round, through `Corex\Tests\Support\AdministratorsRequest`.
**A sender hands over what writes its words, or writes them inside
`EmailLanguage::during()`; it does not translate and then hand over text.** CoreX ships no
catalogue, so this changes an email only on a site that translates these strings itself.
**With the owner:** whether Email Studio's defaults already stored on a site are rewritten
(recommended: no; nothing is). Leads, not built: a send's stored outcome
(`NotificationDelivery`'s reason) is kept in the language of the request that made it;
`CreatedPosts::watch('attachment')` never hears of an attachment, so
`NotificationFileLinkTest` leaves a row each run, and a run of the whole integration suite
left five rows on a fresh install. **A test must not lean on a transaction to undo what it
writes:** this machine's tables are MyISAM and a rollback undid nothing.

**In v0.46.0, 2026-10-13.** An email is drawn in the site's language,
whoever's request draws it (spec 106, FR-011a; DECISIONS #356; decided on the owner's
standing "you decide the best for me", and his to overrule). In the admin, and in any REST
request `wp.apiFetch` makes, WordPress answers `is_rtl()`, `get_bloginfo('language')` and
every translation for the signed-in person's profile language: a reply sent from the inbox
by somebody who reads the admin in Arabic left an English site as `lang="ar" dir="rtl"`
with its footer in Arabic. `Corex\Mail\SiteLanguage` makes WordPress's own switch
around the drawing in `ReplyComposer`, `TemplateRenderer` and the brand `Layout` asks for.
`tests/Integration/Email/EmailLanguageTest.php` loads WordPress in a process of its own,
both ways round, with no language pack. **A new place that draws an email draws it inside
`EmailLanguage::during()`.** Its two leads about words made before the mailer has them and
Email Studio's stored defaults are the entry above. Still a lead, not built: the
recipient's own language, for an email to a person with an account, is the option not
taken.

**In v0.46.0, 2026-10-13.** A stored submission of a form defined in code
raises the New submission notification (DECISIONS #352; the owner's report, relayed by the
Muva session). `FormSubmissionService` now dispatches `SubmissionProcessedEvent` once the
form's listeners have run, as the Forms & Flows path always did, and the producer names the
form through `FlowFilterOptions::nameOf()` and links to the inbox by `slug:<slug>`. The key
is `submission.new:<form slug>`, unchanged. `SendEmailListener` tells the event how its
email went, so a form that uses it gets the failed-email notification too; a site with a
listener of its own for the email calls `FormSubmittedEvent::notifiedAs()` to get it.
**A test that registers a form registers it with the container's `FormRegistry` and
leaves the container's binding alone:** `CodeFormDiscoveryTest`'s helper used to bind a new
registry, and every later test's form was unknown to the route. **A form defined in code
sends through `wp_mail()` whatever `MailDelivery` answers:** a test that submits one with
an email listener answers `pre_wp_mail` itself.

**In v0.46.0, 2026-10-13.** No string of the `corex` domain is read before
`init` (DECISIONS #351). Since v0.45.1 every request made what answers a submission's file
link, and with it the mail stack and the email layout, which read the theme's settings and
the site's direction as it was made: WordPress logged "Translation loading for the `corex`
domain was triggered too early" on every request, and the contact notification was drawn
left to right on a right-to-left site. The link's handler is now made when the link is
followed, and `Corex\Email\Template\Layout` asks for its brand when it draws.
`tests/Integration/Foundation/BootTranslationsTest.php` loads WordPress in a process of
its own and names the file and line of anything read early. **Before making an object in
a provider's `boot()` to hook one action, hook the action with a closure that makes it**:
the object brings whatever its constructor needs, on every request. That
`ConfigServiceProvider::boot()` still makes every admin screen, job handler and
`admin-post.php` controller on every request (195 shared entries by the end of
`plugins_loaded`) has since been timed and is left as it is: at most 1.1 ms of an 82 ms
front-end request and 0.13 MB of a 5.8 MB peak (DECISIONS #355; CoreX's whole boot is
7.2 ms there). What that measurement found instead, eleven reads of options that are not
stored and the schema self-heal's lock on every admin request, is fixed since (DECISIONS
#360, #361, #366). The two other leads are closed too: an email's direction followed the
language of whoever is signed in and not the site's (DECISIONS #356), and on a site
without pretty permalinks the Submissions inbox said "The submissions could not be
loaded" (DECISIONS #359).

**In v0.46.0, 2026-10-13.** `GET corex/v1/access/requests`, the list of
open access requests, has the Access & Abilities screen's own check (`manage_options`),
as the decision route has; asking for access keeps its own (spec 079, FR-011a; DECISIONS
#346). `tests/Integration/Access/AccessRequestsReadTest.php` holds it through the REST
server, for each role. A lead, not built: a role given the `corex_manage_access` ability
and not `manage_options` is addressed by the notification of a new request and cannot open
the screen that decides it (read in the code, not walked in a browser); the list, the
decision route and the screen's menu entry would move to the ability together.

**In v0.46.0, 2026-10-13.** A person who asks twice for the same access has
one request (spec 079, FR-008a; DECISIONS #343). `POST corex/v1/access/requests` stored a
request, an audit entry and a notification for every repeat; the form on a denied screen
did not. The question is asked where the request is stored
(`AccessRequestStore::createUnlessPending()`, under a lock named for the requester), so the
route, the form and two asks at the same moment get one answer.

**In v0.46.0, 2026-10-13.** A member who forgot their password resets it on
the account page (spec 068, FR-158a to FR-158c; DECISIONS #341; the owner's decision on
three questions). The reset email is still WordPress's; its link is to the page the reset
was asked from, where the block shows a new-password form. Before, the link was to
`wp-login.php`, the member ended in `wp-admin`, and where the login is moved the email
carried the moved address. `addons/corex-profile/src/Reset/` holds it;
`tests/e2e/account-reset.spec.js` walks it in a browser, with a fixture that keeps the
email and sends nothing.

**In v0.46.0, 2026-10-13.** A request the Access REST routes cannot read is
answered 400 and names the parameter (spec 079, FR-002a; DECISIONS #350). An empty reason,
an ability, area, effect or role CoreX does not have, or a confirmation that could not be
read, was a 500 and a fatal error in the PHP log: the service threw and the route caught
nothing. The service now throws `Corex\Access\InvalidAccessInput` for what a caller sent,
and `AccessController` answers that class alone; a refusal for how things stand is still
200 and `blocked`. `tests/Integration/Access/AccessRouteRefusalTest.php` holds it through
WordPress's REST server.

**In v0.46.0, 2026-10-13.** The page that shows a new preview link (Coming
soon, spec 101) holds it in a field with a **Copy link** button, the owner's ask relayed from
the first client site (FR-011a, tasks T069 to T075, DECISIONS #327). The button is shown by a
script and copies without the Clipboard API where a site is not served over HTTPS; with
scripts off the link is copied from the field by hand. `StandalonePage::copyField()` is the
first standalone page part that carries a script.

**In v0.46.0, 2026-10-13.** The Corex theme has a side gutter: its root
padding, from spacing preset 40, 16 pixels on a page (spec 068, FR-157a and FR-157b;
DECISIONS #344). A block set to full width or to wide in a page's content is now that wide
on a desktop too, and a `corex/form` is one column in a window 600 pixels wide or less.
`tests/e2e/theme-gutter.spec.js` reads every template and every registered pattern at 375
and 320 pixels in both directions: a template or a pattern added later is held by it, and
a template that prints a post's content has to print it full width
(`tests/Unit/Theme/ThemePageCoverageTest.php`). Client themes are themes of their own and
are not moved.

**v0.45.2, 2026-10-11.** Two changes for a form defined in code. Its notification email names
the file it was sent with and links to the submission in the inbox, where the file is opened;
nothing is attached (DECISIONS #319). A site that writes its own emails is handed the stored
submission's id and the inbox's address to do the same. And the inbox's search finds a
submission by the sender its row shows (DECISIONS #318); a search does more work than it did.

**v0.45.1, 2026-10-11.** A submission that carried a file showed `224` under "Answers".
The pane shows the file's name as a link to an address of the submission's own, which gives
the file to whoever the inbox lets read that submission; an export names the file
(DECISIONS #317). `tests/e2e/submission-file.spec.js` is the first test that uploads a file.

**v0.45.0, 2026-10-11.** [`CHANGELOG.md`](CHANGELOG.md) has the entry. Read its Client impact
before a client site takes the release. In short:

- **A release is installed from the admin, and gone back from** (spec 107, slices 4 to 6), with
  an operator's guide and a runbook for the first installation by hand. Not yet run on a shared
  host.
- **A reply from the Submissions inbox is a designed email** (spec 106, slices 1 to 4): written
  in an editor, previewed as it will arrive, sent with a plain-text version, in the site's own
  colours or template, and kept on its submission. The box says beforehand when a reply will
  not be delivered.
- **Several data models are exported in one go**, with a history that says what became of each
  file, and **a column that holds personal data leaves the site only with a person who holds
  "Export personal data"** (spec 109, slices 1 and 2). Managed tables were exported with no
  right asked until then.
- **The `corex/modal` and `corex/drawer` blocks**, six fixes (DECISIONS #315, #316): not closed
  by a press begun inside; inside the window; title and close button in view while the body
  scrolls; a name for a dialog with no title; in the page with scripts off; a drawer's entrance
  from its own edge on a page read right to left. `tests/e2e/block-dialogs.spec.js` is the
  first browser test these blocks have.
- **In the admin:** a `CorexDialog` is not closed by a press that began inside it, which lost a
  note being written in a submission's pane; a secondary button has one border, CoreX's.

Earlier releases are in [`CHANGELOG.md`](CHANGELOG.md), each with its decisions.

## Next

**The Blackstone gap programme runs beside the revamp** (owner, 2026-11-21): its own "Now" and "Next" are at the
top of "In flight", with the table of every gap. It releases from `release/gap-line`, not from `main` (DECISIONS
#651), so nothing below is loosened by it.

The revamp comes first on `main`, in its release plan's order, under the CoreX loop (AGENTS.md). As of 2026-11-20 `main`
holds R2.1, R2.2 (complete), R3.1, R3.2, R3.4, R3.8 (spec 124, complete), R3.9 and R3.11, all unreleased:
1. Spec 124 no longer holds a tag (DECISIONS #628). Next in this lane: spec 154, then spec 105 slice 6.
2. Before the tag: the owner's native Arabic review (`specs/121-tokens-and-type/arabic-review.md`, now with the
   drafts of 2026-11-16, 2026-11-20 and 2026-12-22); the owner's acceptance of what is visible (recorded review rounds are in
   the local review library, `.agent-review/`); the Muva and Perego sessions told the client impact (the
   changelog's Unreleased sections); the client merge check (`scripts/client-merge-check.mjs`, run on 2026-11-20:
   `CODEOWNERS` for both, and five agent-instruction files Perego edited on purpose, no product code).
3. Then the next stage 2 release (R2.3 onwards), each designed on the approved visitor kit
   (`design/handoffs/visitor-kit.md`) before it is built.

Outside the revamp, [`ROADMAP.md`](ROADMAP.md) §17 lists the candidates in order. **M3 (navigation and template
parts) and M4 (the company-page contract)** are the substantive product direction; everything else on that list
is remediation or productization.

Roadmap presence does not authorize implementation (`ROADMAP.md` §16).

## Open, and not hidden

Each is stated with the file that records it in [`PROJECT-STATUS.md`](PROJECT-STATUS.md):
- **The builder's test run of a flow carries no challenge token**, so on a site with a
  provider configured it stops at the protection stage unless the flow's protection is off.
  By reading, not measured; it did before DECISIONS #358 too. Spec 068 FR-038 says a test
  run runs captcha and does not say with what token.
- **No browser test runs on a site that really has no permalink structure.** CI's site has
  pretty permalinks, and `rest-address-plain.spec.js` is handed the other spelling of a
  REST address by a fixture; the routes that answer are the same, the site is not. The
  suite was run on such a site by hand on 2026-10-13, for the five screens of that spec
  and `submission-file.spec.js` only. A submission's email log and an Email Studio health
  check were not opened in a browser there: Jest holds the address each asks, and each
  route was asked by hand. No page a visitor sees was opened there. DECISIONS #359.
- **An admin client writes a path after the REST address it is handed, and that is right
  only while the route is the last thing in the address.** It is, with and without pretty
  permalinks. Something that filters `rest_url` to end in a query of its own (a language
  parameter, say) would have the path written into that query. Read, not seen: no such
  plugin was installed. DECISIONS #359.
- **The integration suite still leaves rows in CoreX's own tables, and changes options.**
  Posts are checked after every test (DECISIONS #364); nothing checks the rest. One run
  leaves 19 `export.ready` notifications (`DataModels/DataExportSetTest`,
  `DataModels/SubmissionsDataExportTest`, `Data/DataManagementControllerTest`,
  `Submissions/SubmissionExportFileTest`), five activity events
  (`Submissions/SubmissionDeleteTest`, `SubmissionTrashClockTest`, `SubmissionTrashTest`)
  and two queued `data.export` jobs (`Data/DataManagementControllerTest`). A first run on a
  fresh install leaves six more notifications, not traced to a file. `page_on_front` is
  gone after a run and three `theme_mods_corex-seam-*` options are new. Measured on
  2026-10-13 by counting every table before and after.
- **The in-admin updater has no way to be switched on from the admin, and whether it is
  kept is not decided.** Its source is set with `wp option update corex_updates_endpoint` or
  a `.env`, neither of which a shared host has, and nothing is published for it to find.
  When a source is set it is fetched twice per check with `wp_remote_get()`, an internal
  address is not refused, and WordPress is offered the package the manifest names for
  `corex-core` alone, one plugin of a release (measured, DECISIONS #365). Spec 107 left its
  future open. A field for the source needs those changed first, in a spec of its own.
- **A failed email sent through `Corex\Mail\Mailer` is reported to the notification centre
  by nothing, unless whoever sent it says so.** Email Studio's failure notification hears
  only of what Email Studio's own service sent. A form's own email listener that sends
  while the request runs reports it with `FormSubmittedEvent::notifiedAs()`. One that
  sends afterwards cannot: Muva's two forms queue their emails and send them from WP-Cron
  (its session's reading), and CoreX's own mail queue answers `queued`. Nothing takes a
  submission id and a result after the event, so those failures raise no notification.
  Bookings and Careers send through the same mailer and were not looked at.
  DECISIONS #352.
- **Naming a form in a notification reads the whole form catalog, which counts every
  form's submissions.** Measured: about 4 ms with a handful of submissions, 62 to 73 ms with
  10,000, once per stored submission on a site with no persistent object cache
  (DECISIONS #352). The count is for the screens that show it; the catalog should count
  only when asked.
- **A site that already holds the same access request twice keeps both.** Each is listed in
  the queue and decided on its own. Nothing merges or removes them, and whether a client
  site holds one was not read.
- **One open request per person rests on a MySQL named lock, on one database server.** The
  lock is asked for on the connection WordPress is using (DECISIONS #343). On a site whose
  database plugin sends reads to replicas, two requests could ask two servers for it and
  both be told yes; two asks at the same moment could then both be stored, as they were
  before. Read, not run: no such site was at hand.
- **No test in CI posts two access requests at once.** What keeps the lock in place is an
  integration test that reads, when the row is written, that the lock is held, and
  afterwards that it was let go. The two-process run (36 pairs, one request each) was made
  by hand on 2026-10-13.

- **A client site's own notification email does not link to the submission yet.** CoreX's
  email names a form's file and links to the submission in the inbox (DECISIONS #319,
  v0.45.2). A site that writes its own emails, as MUVA does, is handed what it needs
  (`FormSubmittedEvent::submissionId()`, `Corex\Mail\SubmissionAddress`) and has to use it
  in its own listener: that is the site's change, not the framework's.
- **A change to a role nobody has is taken by the Access routes.** A role key is checked
  for its form only. Measured through the service on 2026-10-13: a change for
  `probe_no_such_role` was previewed as allowed, answered `completed`, and its grant was
  stored (DECISIONS #350). Nobody holds such a role, so nothing is granted to anybody; the
  row stays and the audit log says a role was changed.
- **A `role` in the body or the query of an Access role route is read before the one in
  the address.** `POST corex/v1/access/roles/editor/apply` with `"role": "author"` in its
  body changes `author`. It is how WordPress orders a request's parameters, and it needs
  `manage_options` either way. Read from the 400 a body's `role` of `!!!` is answered; a
  change landing on another role was not run.
- **`changes` that is not a map is read as no changes** by the Access role routes, and
  answered 200. Read, not run: applying no changes with a confirmation for no changes
  would write "role changed" to the audit log.
- **The notification email's link was not followed from a mailbox.** What it holds was read in
  tests, and the address is the one the inbox already opens a submission from. Nobody has
  received the email and pressed the link, signed in and signed out.
- **CoreX → Data → Form submissions prints that number too**, in its record view and in its
  own export. The Submissions inbox and its export name the file. Read from
  `SubmissionsSource`, not looked at in a browser.
- **An email made from an Email Studio template leaves without a plain-text version.** A
  template has a Plain Text tab, written by hand or made from the HTML, and the health check
  refuses one written by hand and left empty. Nothing that sends reads it: the route and the
  email sent again from a submission build their message from the subject and the HTML
  (`EmailRouteMessageFactory::prepare()`, `EmailStudioSubmissionGateway::resend()`). Measured
  on 2026-10-13 through a route on a site that delivers: the mail driver was handed no
  plain-text version, with a manual one saved on the template. A reply has one. The version
  nobody sends also loses what follows a `<` in a merged value ("under <500 EGP" is "under"
  there). Found while reading for DECISIONS #330, not changed.
- **What Email Studio stored before its store kept a backslash is still without it.** The
  store slashes what it hands to WordPress now (DECISIONS #329), and nothing repairs the
  records already there: a template, a layout or a partial saved earlier with a backslash
  in it has to be opened and saved again. Whether a client site holds one was not read.
- **A name in Email Studio is cleaned as markup for a person who may not post markup.** A
  template's, a layout's and a partial's name is a post's title, and WordPress cleans a
  title for whoever lacks `unfiltered_html`. Measured on 2026-10-13 in a request nobody is
  signed in for: `Tom & Jerry` is kept as `Tom &amp; Jerry` and `Price <500 EGP` as
  `Price &lt;500 EGP`, and the screens print a name as text. An administrator of a single
  site is not affected. By WordPress's rule an administrator of a site in a network is, and
  so is one on a site that sets `DISALLOW_UNFILTERED_HTML`: read, not measured. The content
  of a record is not a title and is kept as written. Not changed.
- **The inbox's list is slow on a site with many thousands of submissions.** Measured on
  2026-10-11 with 10,000 of them: the statement that lists the inbox with no search took
  0.6 s, and 1.2 s on a second seeding; without the clause that leaves out submissions marked
  as tests it took 18 ms. A search is quicker than no search. Whether a client site holds
  anything near that number was not read. Measured for DECISIONS #318, not changed.

- **An account that chose a password with a quote or a backslash through the account
  add-on, and whose owner has not signed in there since DECISIONS #334, is still refused at
  `wp-login.php`.** The add-on now hashes a password WordPress's way and moves such an
  account when its owner signs in on the account block; nothing moves the others, and
  nothing lists them. Moving one signs its owner out of their other browsers, once
  (measured, #334).
- **No kept test fills the registration form from a saved address.** The form's
  username is marked `username` since DECISIONS #347, and Chromium 153 then writes a
  saved address into Email and into Username. That a registration filled so is made, with
  a `+` in the address or with an address over 60 characters, was measured on 2026-10-13
  over the DevTools protocol in a Chromium with a profile of its own. What holds it since
  is the account rule's unit and integration tests and the two tests of the attribute. No
  browser test registers an account: CI's site has registration closed, and a registration
  writes two emails.
- **After a registration the browser does not offer to save the new password.** Measured
  in Chromium 153 on 2026-10-13, before and after DECISIONS #342: its password manager
  holds the address (or the username) and the new password while the form is filled in,
  and decides nothing when "Your account has been created" is written, because the filled
  form stays on the page. After a sign-in the page is loaded again and it offers. Not
  changed.
- **Chromium does not know `nickname`.** The profile's display name has that value
  (DECISIONS #342 has why it is not `name`). Chromium fills nothing into the field, as
  before, and its developer tools list the value as one it does not recognise;
  WordPress's own profile screen has the same on its nickname field. Not changed.
- **The account block's `autocomplete` values were measured in Chromium only.** Not in
  Firefox or Safari, not with a password manager that is not Chromium's own, and not in a
  Chrome signed in to an account, where a made-up password would be offered at
  registration. On the form a reset link leads to, Chromium reads a new password and its
  confirmation and no username (the login is in a hidden field), so which saved password
  it would offer to update was not seen.
- **A page that holds the account block twice fills one block's lists.** Read from
  `account.js`, not run: the session list and the recent-activity list are found with
  `document.querySelector`, so a second block's lists stay empty for a signed-in person.
  The forms of every block are answered, and since DECISIONS #337 no id is on such a page
  twice.
- **With scripts off the account block's forms do not work. Whether they should is the
  owner's decision, asked on 2026-10-13.** The block says so now, in a note above its
  forms that only a browser running no scripts shows, and that names no other place to
  sign in (DECISIONS #339, spec 068 FR-161d). A form sent anyway still goes to the page it
  is on, with what was typed in it, and is not answered. Making the forms work without
  scripts is a second way in for sign-in, registration and the rest, with a spec of its
  own; #339 weighs it and recommends not now.
- **A browser that runs scripts and did not get `account.js` is told nothing.** With the
  file blocked, or the request for it failed, a form goes to the page as it does with
  scripts off, and the note for scripts being off is not shown. Read, not run. Only forms
  that work without scripts close it (DECISIONS #339).
- **The account block's "Recent activity" lists two things, because two are recorded.** A
  row is a sentence and a date now, and a session is named by its browser and system
  (DECISIONS #348, spec 068 FR-161g). What the add-on records is a saved profile and
  signing out the other sessions. Signing in, a changed or reset password, a new account
  and **Sign out everywhere** write no activity event (read from
  `ProfileServiceProvider`), so the list is silent about the things a person most wants to
  see there. Recording them is a change to what the product keeps about a person, with a
  retention period, and is the owner's to ask for.
- **What a person did elsewhere in the product is not in the account block's list.** The
  add-on has a sentence for its own two kinds and lists no other (#348). A member who
  asked for access is the actor of `access.request.created` and is not shown it there;
  the Access add-on would have to word it. No way for another module to add a sentence
  was built: nothing asks for one yet.
- **A session's IP address is not shown in the account block. My reading, the owner's to
  overrule.** WordPress records the address the request came from, which behind a proxy
  or a CDN is the proxy's unless the host puts the visitor's back; an address means little
  to most people, and it is personal data on a page read over a shoulder (#348). It is
  still in the route's answer. A session's name is read from a few tokens of its user
  agent: Brave and Vivaldi read as Chrome, an iPad asking for desktop pages as a Mac.
- **On an Arabic site the account block's rows are English sentences in a right-to-left
  line.** Measured on 2026-10-13 with WordPress's Arabic pack: the month and the am/pm
  mark of a date are Arabic ("أكتوبر 13, 2026 at 1:33 م"), the sentence, "Signed in" and
  "at" are English, and an English sentence's full stop is drawn at its left. The layout
  is right; the words wait for the Arabic catalogue `PROJECT-STATUS.md` says is owed.
- **A list of the account block that does not load after a press is seen and not heard.**
  The sentence in the list's place ("Your sessions could not be loaded. Load this page
  again to see them.") is a paragraph and not a live region, so that it is not announced
  on every visit as the page opens (DECISIONS #345, spec 068 FR-161f). The answer to the
  press is announced; the list failing to refresh above it is not. There is no button to
  try again: the sentence says to load the page.
- **Whether WebKit still calls the account block's two lists lists was not measured.**
  They are drawn without bullets, and Safari with VoiceOver is known to stop announcing a
  list whose bullets are taken away; `role="list"` on the two `<ul>`s is the usual remedy
  and is what was added (#348). Chromium's tree was not the question, and no screen reader
  was listened to.
- **No screen reader was listened to on the account block.** That an answer is announced,
  and once, is read from where it is written (one polite status, in the page before its
  text changes; three of them in Chromium's accessibility tree on the signed-out page,
  none ignored) and from focus not being moved. Firefox's and WebKit's trees were not
  read, and the block's browser tests run in Chromium only.
- **Seven of the theme's eight spacing tokens are not the size theme.json gives them.**
  Measured on 2026-10-13 on WordPress 7.1.3: `--wp--preset--spacing--20` to `--80` are on
  the page as WordPress's own sizes (0.44, 0.67, 1, 1.5, 2.25, 3.38 and 5.06rem) and not
  as the theme's (0.5, 1, 1.5, 2, 3, 4 and 6rem); only `--10` is the theme's. theme.json is
  version 3, where a theme's sizes for the slugs WordPress defines are not used until it
  sets `settings.spacing.defaultSpacingSizes` to false. By the same rule the font sizes
  `small` and `medium` are WordPress's (13px, and 14 to 20px), and the size `2xl` is on
  the page as `--wp--preset--font-size--2-xl` while the CTA block's stylesheet asks for
  `--wp--preset--font-size--2xl`, which is nothing. So seven of the theme's spaces, and the
  blocks' that use them, are an eighth to a third smaller than their tokens say, and the
  gutter of DECISIONS #344 is 16 pixels where theme.json reads 24. Putting it right moves every space on every
  page of a site that runs the theme: the owner's to ask for, with the pages looked at
  before and after. Not changed.
- **A word longer than the window does not break in a heading.** Measured the same day at
  375 pixels: a search for a word of 24 letters leaves the search title 97 pixels past the
  window's edge. A post's title breaks such a word (WordPress's stylesheet for that block
  sets `word-break`), and its stylesheet for the search and archive title sets nothing of
  the kind. A heading in content was not measured. Not changed.
- **A form's message is one narrow column wide on a desktop.** Measured the same day at
  1280 pixels with the line empty: `.corex-form__status` is placed in the grid's second
  column, 38 pixels wide, beside the button. What a message looks like there was not
  looked at. In a window 600 pixels wide or less it has the row to itself since DECISIONS
  #344. Not changed.
- **A project's address is "Page not found" until the permalink rules are saved again.**
  Seen on 2026-10-13 in the browser job of pull request #388: on a newly provisioned site
  `/projects/<a project>/` served the 404 template. That site's rules were saved before
  its add-ons were switched on. Reproduced on a local install by saving the rules with no
  plugin loaded: 404, and found again after WordPress's Permalinks screen was opened. Read:
  `PortfolioServiceProvider` registers `corex_project` with the address `projects`, and
  nothing under `plugins/`, `addons/` or `packages/` calls `flush_rewrite_rules()`. Not
  measured: whether switching the add-on on at CoreX → Add-ons, or applying the portfolio
  kit, leaves a site in that state, and whether another add-on's post type has the same.
  `tests/e2e/theme-gutter.spec.js` opens the Permalinks screen before it reads a project,
  and says why. Not changed.
- **A theme made by `wp corex make:site` starts with no gutter.** Read from
  `packages/cli/stubs/site/theme-json.stub`, not run: it sets
  `useRootPaddingAwareAlignments` and no root padding, as the Corex theme did, and its
  index and front-page templates have no constrained block for a padding to reach. Its
  Coming soon template, and CoreX's own, have one and rely on the theme's root padding. A client theme's layout is the client's;
  whether the starting point should carry a gutter is the owner's to decide.
- **An account registered before DECISIONS #335 with no username is still named by its
  email address.** A new one is named by the part before the @. The old ones keep the
  address as display name and nickname, and in the author address, and a comment written
  under it keeps it whatever the account is renamed to: WordPress copies the name into the
  comment (measured 2026-10-13). Putting them right rewrites a site's accounts and comments
  and is the owner's to ask for. The add-on is off in Muva's decision record and on the
  Perego and Mizzey development installs; their live hosts were not read.
- **A record that cannot be written still fails the request that did the work.** Every
  caller of `ActivityService::record()` but the release installer lets the repository's
  exception out, after its work is done, so the person is answered 500 for something that
  happened. The one cause measured, a name longer than the table holds, is gone
  (DECISIONS #340). What is left was not seen: a database refusing a row it has room for.
  #340 holds a recommendation and no code: a member's own request (a profile saved,
  sessions ended) should not be failed by its record; an administrator's audited action
  should have its record written with the work, in one transaction, so that neither can be
  without the other, which wants a spec. The owner's to decide.
- **`POST corex/v1/access/requests` stores a second request for the same ability from the
  same person.** Measured on 2026-10-13 while measuring #340: two posts, two requests.
  `AccessService::pendingRequestFor()` is asked by the form in the admin and not by the
  route. Not looked into further, not changed.
- **The Profile form's Display name field has no `maxlength`.** A name WordPress would not
  keep is refused by the server with a reason (DECISIONS #340). The field was left alone
  because two open pull requests rewrite the block's markup (#381, #383), and because 250
  is the number only for a name with no `&` or `<` in it.
- **A login made for a long address can still be refused by something else.** An address
  of 61 to 100 characters with no username gets a login made from its first part
  (DECISIONS #338). A listener on `pre_user_login` or `illegal_user_logins`, or a second
  registration at the same moment for the same login, ends in WordPress's own message
  about a username the person did not type. Read, not run.
- **A new member who chose a password is emailed a link to set one.** The account gateway
  sends WordPress's own new-user email, which reads "To set your password, visit the
  following address:". Read on 2026-10-13 from what was handed to `wp_mail()`; what
  following the link does to the chosen password was not run. Not changed. Its link is
  WordPress's own, the one the reset email carried until DECISIONS #341; what this email
  says waits on the owner, and the two emails are meant to end up alike.
- **The reset email is WordPress's plain text, and a page with no mark gets WordPress's
  link.** Sending it in the standard design was put to the owner and left for the decision
  on the new member's email (DECISIONS #341). The link comes back to the account page only
  when the forgot-password form carried the page's mark: a page a cache stored before the
  release does not until it is stored again, and neither does the block in a template that
  is not one page or post.
- **A signed-in member can read the address login protection gives the login.** The
  account block's Sign out link and the admin bar's are WordPress's logout address, and a
  signed-in subscriber is served `/wp-admin/`. Measured on 2026-10-13. The owner accepted
  it (DECISIONS #341); changing it is a sign-out of the add-on's own and no admin bar for
  members, which is not specified.
- **A login made from an address is altered by WordPress, and that is left.** With no
  username typed, `name+shop@example.com` gets the login `nameshop@example.com`; the person
  signs in with the address, as measured (DECISIONS #333). An account registered before
  #333 under a username WordPress changed keeps the changed one; nothing lists those
  accounts.
- **What was stored before DECISIONS #331 and #332 is still without its backslashes**: a
  form's answers, a flow, a note, a comment, an editorial note, a name, an imported row, a
  kit's page, and on a Windows host the record of a WebP file. Nothing repairs it. A flow whose field has a `pattern:` rule with a
  backslash in it does not check what was written until it is written again and published.
  Whether a client site holds such a flow was not read.
- **With ACF active, a field's value goes through `update_field()`, not measured.**
  `FieldResolver` picks `AcfFieldDriver` when ACF is there, for a submission's answers too.
  ACF is not in this repository, so whether it drops a backslash as WordPress's own meta
  write did was not run, and the driver is not changed.
- **Files left by an anonymizing run before spec 105 slice 5 are still on disk.** Those runs removed
  the answers that named the files. Finding them and asking the owner is a screen of its own
  (US-INB-04), which needs an approved drawing.
- **A captured email that went through the mail queue is not found from its submission** (the queue's
  attempt id is not the capture's). It goes with the 30-day limit on captured mail.
- **The mail log keeps a line for each email a form defined in code sent**, with its address and
  subject, after its submission is anonymized or deleted, until it is 180 days old (DECISIONS #794).
  Spec 105 slice 6 removes them by address.
- **Forgetting a submission's emails slows as Email Studio's records grow**: about a second for each
  email at 20,000 stored attempts. They are deleted after 180 days (DECISIONS #794), so only a site
  that sends that many in the time reaches it. A run of 500 could outlast one request, and
  the activity entry is written at its end. Look attempts up by an indexed key, and record in batches.
- **The WebP copy the media add-on makes of an uploaded picture is not checked.** The add-on deletes
  it with the picture; if the server refuses that one file, nothing says so.
- **Installing a release from the admin has not been run on a shared host.** It is built and
  tested over real folders and on a WordPress of its own (spec 107). The first installation on
  the kind of host it is for has not been made, and a site reaches the release that carries it
  by hand, by unpacking the shared-host package over the old one.
- **A dialog block whose script did not run shows a button that does nothing.** With scripting
  off a `corex/modal` or `corex/drawer` is in the page. With scripting on and the block's view
  script blocked or not loaded, its trigger is shown and what it holds is out of reach. Three
  ways to cover it are weighed in DECISIONS #316 and none was built.
- **No screen reader was listened to on the dialog blocks.** What one is told is read from
  where focus is and from the dialog's name, in Playwright's reading and in Chromium's own
  accessibility tree. Firefox's and WebKit's own trees were not read.
- **The role matrix's confirmation is built by the screen.** Applying a change sends back the
  hash of the preview that was read, with who and until when; the server checks the hash against
  the changes sent and the person asking. It is not a token the server issued (DECISIONS #302).
- **Spec Kit was not run end to end in a client repository.** Its state file is no longer
  tracked and its hook is off, so the two framework files it changed are out of the way, and its
  own path script takes a site's directory (#251, DECISIONS #279). Nobody has run `/speckit-specify`
  in Muva or Perego and then `npm run verify:framework`.
- **A hosting package's `vendor/` can be fetched from the web.** CoreX's own describing files are
  left out of a package now (DECISIONS #280). Third-party `README.md` and `composer.json` files
  and `vendor/composer/installed.json` are not, and the package ships no server rule, because
  the host owns its `.htaccess`. Nothing tells an operator to refuse requests into it.
- **From the audit of the first site on shared hosting, not done:** the REST index lists every
  `corex/v1` route to anybody (each answers 401 or 403); there is no setting for security
  headers. The coming-soon page's head is fixed; what its browser test asserts was run in CI
  and not locally, where the spec needs fixtures the whole suite sets up.
- **Turnstile and hCaptcha were not submitted through on a real site.** Their widget is placed
  and a tokenless submission is refused (DECISIONS #278). What was seen is each provider's own
  script rendering into a bare form on a local page, and Turnstile's token cycle there. Nobody
  has completed an hCaptcha challenge through CoreX, and neither was seen inside a CoreX form.
- **Four add-ons check a challenge token nothing produces**: bookings, careers, newsletter and
  profile each verify `captcha_token` on their own route, and no widget or script is placed for
  them. With a provider configured they refuse on a missing token. Read from the code while
  planning spec 104; out of that spec's scope.
- **A message sent from Email Studio cannot name its sender** (#150, the third of its three
  mailboxes). An operator's reply from the Submissions inbox, a routed email and a message
  composed in Email Studio are built in `EmailStudioSubmissionGateway`, `EmailRouteMessageFactory` and `EmailStudioController`
  with no sender, and go to the driver without passing `MailService`. They leave from
  `mail.from.address`. Read from the code on 2026-10-08, not sent (DECISIONS #264).
- **Trusted proxies have no field on the Security screen.** The screen's state carries the list and
  saves it back unchanged; nothing draws it. `wp corex security trusted-proxies` is the only way to
  set it (DECISIONS #250).
- Three browser specs are excluded from a fresh-install run — two block-editor specs and the flow
  builder. The list lives in `tests/e2e/playwright.config.js` with the evidence for each.
- **wp-env is measured by hand only.** No workflow starts it. `tests/wp-env-config.test.js` holds
  `.wp-env.json` to the root autoloader's paths, but that CoreX starts in the container was measured
  against Docker on 2026-12-06 (DECISIONS #736) and is not repeated by CI. The add-ons are mapped for
  their classes and not activated there; the theme is activated by hand, again after a `wp-env reset`.
- **The hidden `/wp-admin/` 404 is distinguishable from a real one by its inline styles.** It carries
  block styles for CoreX blocks that are not on the page; a real 404 does not. Structurally
  unreachable from here — `wp_should_load_separate_core_block_assets()` returns false on `is_admin()`
  before its own filter runs. Measured in DECISIONS #222.
- No bounded dependency exception is left (2026-12-22, DECISIONS #749). The last, `glob` 7.2.3 (DECISIONS #732), was
  deleted when its advisory was narrowed to `glob` 14.0.0 to 14.0.5. The four on
  `simple-git` and its argument parser, two of them rated critical, were deleted on 2026-12-06 when
  `@wordpress/env` 12 brought `simple-git` 4 (DECISIONS #734). The `sprintf-js`, `braces` and `deepmerge`
  exceptions were removed when GitHub withdrew their advisories (2026-10-22, 2026-10-23, 2026-11-16).
- **One override holds a package above what its parents ask for**: `postcss-selector-parser` at
  7.1.6, in the root and in `docs-app`. `@wordpress/scripts` 36 did not retire it as expected:
  `cssnano` 6 still asks for 6.x. Three more hold `js-yaml`, `smol-toml` and `katex` at patched
  releases under `markdownlint-cli` (DECISIONS #272).
- **The Jest suite runs on packages npm marks unsupported**: `@wordpress/jest-preset-default` and
  `@wordpress/jest-console`. Upstream maintains that combination and promises nothing past it;
  moving 64 suites to Vitest is its own piece of work, not started (DECISIONS #272).
- `npm run lint:js` passes with warnings and no errors (58 on 2026-10-08), all from three JSDoc
  rules new in the toolchain.
- **PHP on the CI runner refused a correct argument until the run ended, and the cause is a lead,
  not a proof.** On 2026-10-08 (run 37746210110) `GET corex/v1/flows` answered 200 twenty-eight
  times and then 500 for the rest of the run. The log line: `FlowRestMapper::summary(): Argument
  #2 ($version) must be of type , Corex\Forms\Flow\FlowVersion given`. The parameter is declared
  `FlowVersion`. Eight `submissions-inbox` specs failed on it. Three failed the same way on
  2026-10-04 on #211, when the log was not kept, so that one is assumed and not shown to be the
  same fault. Nothing in CoreX can produce that message, and no test can reproduce it. The job's
  php-fpm was running the tracing JIT with a 256 MB buffer, which nothing in the workflow asks
  for; since #286 the job switches it off and checks. If the fault comes back with the JIT off,
  the JIT was not it: the job prints OPcache's status on every run (memory, string buffer,
  restarts, the JIT), and an ordinary run ends with the 8 MB string buffer 94% full, which is the
  next thing to look at. Re-running the job has cleared it each time (DECISIONS #228 and #268).
- **`max:N` and `min:N` decide what to measure from what the answer looks like.** `2025` in a text
  field is compared as a number. Left as it is by DECISIONS #241, which names the alternative
  (compare as a number only beside `numeric`) and why it is a behaviour change, not a fix.
- **Form rate limits count every visitor behind a proxy as one.** `SubmitController`,
  `FlowSubmissionController` and `FormChallengeContextFactory` read `REMOTE_ADDR` directly, so
  behind a reverse proxy or a CDN the per-client allowance is shared by the whole site. The
  resolver login protection uses cannot be reached from corex-forms as it stands (DECISIONS #242).
- **The dependency gate is still not a required check**, so a red result on `main` blocks nothing.
  Its weekly run on `main` failed every week from 2026-08-12 to 2026-09-30.
- **`client-site-layout` is not a required check either** (spec 102). Making it one is an owner
  setting in branch protection. It is also the only place a built `dist` package is started with
  WordPress and a database (DECISIONS #267); the Jest suite proves that the package loads its
  classes, on a fixture.
- **The Azure pipeline builds a package with no WordPress core in it.** The builder takes core from
  `wp/`, which is git-ignored, and `azure-pipelines.yml` has no step that downloads it. The build
  prints a warning and `verify:dist` does not ask for core. The pipeline's deploy stage is still a
  placeholder. The cPanel guide downloads core into `wp/` before building.
- **Nothing checks that a `dist` package holds the built admin and block bundles.** They are
  git-ignored build output, and the builder copies what is there. A package built without
  `npm run build` verifies: the one built for DECISIONS #267 was.
- **The fixed `dist` package was not uploaded to a shared host.** It was started on a development
  machine and in CI (DECISIONS #267). Whether a host's PHP, its file permissions and its web server
  serve it is the `shared-host` profile's blocker, as before.
- Nothing enforces that `docs/ar/` mirrors `docs/en/`; five pages had no Arabic counterpart from
  spec 087 until 2026-09-04.
- Arabic typography is proved for layout, not for type.
- Development installs predating spec 091 may hold leaked fixture users. Since #221 the
  suite no longer adds `guides-subscriber-*` or `corex-access-requester` accounts; the ones already
  there are not removed by anything.
- `ResetExecutorTest` leaves `show_on_front` at `posts` and `page_on_front` at 0, whatever the
  install had. Read from the test on 2026-10-04, not measured: a before-and-after snapshot shows
  no difference on an install already at those values (DECISIONS #235).
- What earlier runs left on an existing install is not removed by anything: submissions the
  retention test anonymized cannot be restored, and neither can notifications or read state the
  notification tests deleted. `corex_retention_submissions_days` may read 30 on an install whose
  owner never set it, `corex_role_ability_grants` may hold an `editor` / `corex_manage_forms` row
  nobody granted, and the first administrator's notification preferences may have the jobs
  category switched off. The Access request rows (the browser specs' among them), audit events,
  logged emails, reading events about deleted posts and stale ids on `corex_kit_seeded_pages` from
  earlier runs stay too.
- **Deleting a user leaves that user's access requests in place**, pointing at nobody. Nothing in
  CoreX listens for a user being deleted. Whether it should remove or anonymize those requests is
  a product question nobody has decided; the tests clean up after themselves either way.

No security items.

## Before you edit anything

1. [`.specify/memory/constitution.md`](.specify/memory/constitution.md) — the non-negotiable rules.
   They override everything, including this file.
2. [`AGENTS.md`](AGENTS.md) — the precedence order, the Role Gate, and the required handoff format.
3. The active spec in [`specs/`](specs/) for whatever you are about to touch.
