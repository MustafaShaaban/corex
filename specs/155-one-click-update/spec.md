# Feature Specification: A new release is installed with one button

**Feature Branch**: `spec/155-one-click-update`

**Created**: 2026-12-22

**Status**: Approved by the owner on 2026-12-22 with the three recommended answers (DECISIONS #775). Not built. The
screen's drawing was approved on 2026-12-23 (DECISIONS #778, `design/handoffs/spec-155-updates-screen.md`). The channels
wait for specs 131 and 132

**Input**: the owner, 2026-12-22: when a new CoreX release exists there should be an update like any WordPress plugin's,
a button he presses to update, now that there is a server. This is ROADMAP §13 "Public hosts", step 6.

## Why this spec exists

Today a release reaches a site when a person builds a package, carries it to the site and sends it from CoreX,
Releases (spec 107). The site checks it, installs it as a whole, and can go back. What is missing is the way there:
nothing tells the site a release exists, and the site cannot fetch it.

### What was measured (`main` at `75548015`, 2026-12-22, by reading the code)

- **A package belongs to one site's repository.** It holds CoreX, the site's own plugin and theme, and one shared
  autoloader built for exactly those. `ReleasePackageInspector` refuses a package built for no client, or for another
  one, on a site that has a client. That refusal is right: the framework's own package has an autoloader that does not
  know the site's code. **So one public CoreX package cannot update a client's site.**
- **The old updater (spec 034) cannot be the button.** It gives WordPress a package for `corex-core` alone, one plugin of
  a release whose parts move together, and it has no source.
- **Spec 107 forbids fetching (FR-060)**, because a site that takes a release on its own moves ahead of its repository.
  That reason holds for a public package on a client's site. It does not hold for a package that the site's own
  repository built.
- **Packages are not signed.** The checks catch a damaged or wrong package, not one that someone made to look right.
- **WordPress can check a signature on every host**: it ships `sodium_compat` for a PHP with no sodium extension, as the
  one on the development machine is.
- **WordPress's own requests name the site**: its default user agent holds the site's address.

## How it works

1. A **channel** is where a site reads that a release exists: one small signed description, naming one package.
2. A site with no client code reads **CoreX's channel**, which a CoreX tag fills (spec 132).
3. A client's site reads **its own channel**, filled by its own repository after it has taken the CoreX release and its
   tests have passed. The button is the same. A new CoreX release appears on a client's site once that client's
   repository has taken it, not before.
4. The site fetches the package and hands it to the Releases screen's own checks and installation (spec 107). Nothing
   about how a release is installed, confirmed or undone is new.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The administrator updates with one button (Priority: P1)

An administrator sees that a release is out, reads what changed, presses "Update", confirms, and the site runs it.

**Independent Test**: on staging, publish a release to its channel, press the button and read "Running now".

1. **Given** a newer release in the channel, **When** the administrator opens Updates, **Then** the screen names the
   version, its date, what changed and what it replaces, with one button.
2. **Given** the button is pressed, **When** the package has arrived and passed every check, **Then** the screen shows
   spec 107's statement and asks for its confirmation, and only then installs.
3. **Given** the download stops part-way, **When** it is tried again, **Then** it goes on from where it stopped, and the
   site has not changed.
4. **Given** a problem after the update, **When** the administrator goes back, **Then** spec 107's return works as it does
   for an uploaded package.

### User Story 2 - A release is seen without looking for it (Priority: P1)

1. **Given** a newer release, **When** someone who may install releases opens the admin, **Then** the CoreX menu shows it,
   the Overview lists it under "Needs you", and WordPress's own Updates page names it with a link to the screen.
2. **Given** someone who may not install releases, **When** they open the admin, **Then** they see none of it.
3. **Given** the channel does not answer, **When** the admin is opened, **Then** no page waits for it, and the Updates
   screen says when it last heard from it.

### User Story 3 - Only a genuine release is offered (Priority: P1)

1. **Given** a description or package changed by anyone after it was signed, **When** the site reads it, **Then** it is
   refused, nothing is unpacked, and the refusal is recorded.
2. **Given** a genuine but older release put back in the channel, **When** the site reads it, **Then** it is not offered.
3. **Given** a genuine package of another client, **When** the site reads it, **Then** it is refused, as today.

### User Story 4 - A client's repository fills its own channel (Priority: P2)

1. **Given** a release tag in a client's repository whose checks passed, **When** its workflow runs, **Then** the
   package is built with that client's code, signed, and put in that client's channel.
2. **Given** anyone without that site's download key, **When** they ask for the package, **Then** they get nothing.

### Edge Cases

- **The site is set not to change its files**: the notice is shown, the button is not, and the screen names spec 107's
  setting (FR-018 there). A site whose project installs releases another way keeps that and reads only the notice.
- **The host is too old** for the release (PHP, WordPress): said before the download, from the description.
- **No room** for the package and the release kept before: said before the download.
- **A signing key is lost or leaked**: sites trust two keys, so the second signs the release that replaces the first.
- **A network**: one check and one button for the network, not one per site.
- **A site that skipped releases** goes straight to the newest, as an uploaded package does.

## Requirements *(mandatory)*

**Telling**

- **FR-001**: A site MUST read its channel at most twice a day in the background, and when an administrator asks. No page
  MUST wait for it.
- **FR-002**: The request MUST carry nothing about the site: no address, version, user or count, in the address or the
  headers, WordPress's default user agent included. The download key of FR-012 is the one exception, for that request.
- **FR-003**: Reading the channel MUST be a setting an administrator can turn off, and the screen MUST say what is asked,
  how often and of whom.
- **FR-004**: Spec 034's updater MUST stop offering WordPress a package for `corex-core` alone.

**Trusting**

- **FR-005**: The description MUST be signed (Ed25519) and MUST hold the version, the client, the package's size and
  SHA-256, the PHP and WordPress it needs, the address of its notes, and when it was signed.
- **FR-006**: The site MUST check the signature against public keys that ship in the code, before using anything the
  description says, and MUST check the package's size and SHA-256 against it before opening the package.
- **FR-007**: A release that is not newer than the one running MUST NOT be offered. Going back is spec 107's.
- **FR-008**: The private key MUST NOT be on the host that serves packages, nor in any repository.
- **FR-009**: Addresses MUST be HTTPS, MUST be on the channel's own host, redirects included, and MUST NOT be an internal
  address.

**Fetching**

- **FR-010**: The package MUST be fetched in parts, across requests, without a scheduled job, on a host with a short time
  limit, and kept where the public cannot reach it (spec 107, FR-003).
- **FR-011**: From there the package MUST go through every check, statement, confirmation, record and way back of spec
  107. There MUST NOT be a second installer. Fetching needs the same ability as installing.
- **FR-012**: A client's package MUST be given only to a request that carries that site's download key, which the owner can
  replace. The key MUST be stored as CoreX's other secrets are, never shown again, and never written to a log.

**The screen**

- **FR-013**: The states below MUST be drawn on the approved admin look (spec 133) and approved before they are built (done, DECISIONS #778): up
  to date; a release is out; downloading; ready to confirm; refused; no answer from the channel; the host cannot take it;
  this site only tells. "Give the site a package" stays, as the second way.
- **FR-014**: Every string MUST be translatable, with Arabic, and the screen MUST meet the admin's accessibility and
  right-to-left rules.

## What it amends

- Spec 107, FR-060 becomes: a site MUST NOT fetch a release except from its own channel, signed (this spec).
- Spec 132, FR-005 becomes: a client's package MUST NOT be public. Its FR-007 and question 1 are answered here: the
  channel tells first, and installs once this spec is built.

Both stand as written until this spec is built.

## Success Criteria *(mandatory)*

- **SC-001**: On staging, from a published release to "Running now", one screen and no file handled by a person.
- **SC-002**: 0 of these are offered or unpacked: a changed description, a changed package, a wrong key, an older release,
  another client's package.
- **SC-003**: With the channel unreachable, no admin page's time changes.
- **SC-004**: A recorded request to the channel holds nothing that names the site.

## Answered by the owner, 2026-12-22

He approved each as recommended.

1. **Does a site ever update with nobody pressing?** No. He asked for a button, and a client's site should
   not change with no one watching.
2. **Who signs a release?** The release workflow, with a key that is released to it only after the owner
   approves that release. It costs him one approval for each release. A key on his own computer is safer still and means
   no release without that computer.
3. **Who sees the button on a client's site?** Whoever may install releases today, administrators at first.

## Not in this spec

- Paid licences and who is entitled to updates (ROADMAP §14).
- Taking a CoreX release into a client's repository, which stays the documented merge.
- Backups, and moving content between sites.

## Slices

| # | Slice | Waits for | Requirements |
|---|---|---|---|
| 1 | Sign a package's description, and check it: the command, the two public keys, the refusals | nothing | FR-005 to FR-009 |
| 2 | The site reads its channel and tells; the old updater stops | 1, spec 132 | FR-001 to FR-004 |
| 3 | The site fetches the package and hands it to Releases | 1 | FR-010, FR-011 |
| 4 | The screen, as drawn (`design/handoffs/spec-155-updates-screen.md`) | 2, 3, spec 133's Updates screen | FR-013, FR-014 |
| 5 | A client's own channel, with its key and its workflow | 3, one client repository that agrees | FR-012 |
| 6 | The run on staging that the owner watches, and the guides | 4 | SC-001 to SC-004 |

## Clients

- **Muva, Perego and Blackstone** see the button after slice 5 and one last release installed the way they do it today.
  Until then nothing changes for them.
- **Mizzey** decided that its releases come only from its own pipeline. It gets the notice, not the button, unless that
  is decided again there.
