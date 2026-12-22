# Corex Media

Optional image optimization for Corex (spec 048; settings + regeneration spec 061): WebP on upload, a settings
panel, a regeneration command, and an optimized `<picture>` helper.

- **WebP on upload** — a JPEG/PNG upload gets a sibling `.webp` (the original is **always** preserved) when the
  server supports GD/Imagick + WebP. With no support, the upload succeeds unchanged (Principle IX).
- **Settings** (Corex → Settings → **Media**) — toggle WebP conversion, set the quality (1–100), and toggle
  JPEG/PNG conversion. The panel shows a live **server-support** read-out (GD / Imagick / WebP encode / uploads
  writable). The section is hidden/disabled until the add-on is installed/active; originals are always kept (not a
  setting). Filter seams: `corex_media_webp_enabled`, `corex_media_webp_quality`, `corex_media_convert_jpeg`,
  `corex_media_convert_png`, `corex_media_convertible_mimes`.
- **Activation gate (spec 062)** — a WebP is **not served just because it exists**. After conversion the derivative
  is measured and served only if it passes a gate (present + valid, dimensions match, smaller than the original by
  the minimum-saving threshold — default 5%, configurable); otherwise the original is delivered. Tracked per
  attachment in `_corex_webp` meta (paths/bytes/saving/dimensions/quality/source-hash/generated-at +
  `active_for_delivery` + `inactive_reason`).
- **Convert existing library** (spec 119) — on **Corex → Settings → Media**, for sites with no command line: starts
  the bounded job below, shows converted / skipped / failed of the total while the page is open and again when it is
  reopened (WP-Cron carries on when it is closed), can be cancelled, runs one at a time, lists the files that failed
  with the reason, and records its start, cancellation and end in the activity log. Routes: `GET`/`POST
  corex/v1/media/conversion`, `POST …/advance`, `POST …/cancel` (`manage_options` + REST nonce). Unavailable, with
  the reason, while conversion is off or the server cannot write WebP.
- **Regeneration** — `wp corex media regenerate-webp [--dry-run] [--limit=<n>] [--attachment=<id>]` backfills WebP
  siblings for existing uploads (also tracked + gated). It never deletes/overwrites originals, skips attachments
  that already have a sibling, respects the current settings, and reports convert/skipped/converted/failed counts.
  For large libraries the same backfill also runs as a **bounded background job** (`MediaRegenerationJob`, kind
  `media-webp-regeneration`): it processes attachments in resumable batches (`WpMediaRegenerationSource` →
  `WebpRegenerator` plan → `WebpConverter`) so a big library is converted safely without one blocking request.
  The job's pure progression logic is unit-tested; it never overwrites an original or an existing sibling.
- **Reset/cleanup** — `wp corex media reset-webp [--dry-run] [--all] [--attachment=<id>] [--limit=<n>]` deletes only
  tracked CoreX-generated derivatives (never originals, manually-uploaded WebP, or untracked files), clears the
  meta, and reports scanned/deleted/skipped/failed. Deleting an attachment removes only its tracked derivative.
- **`MediaImage` helper** — `$media->render($attachmentId, 'large', $isLcp)` emits an accessible `<picture>`:
  a WebP `<source>` + an `<img>` fallback, real `alt`, `loading="lazy"` + `decoding="async"`, and
  `fetchpriority="high"` + eager for the LCP/hero image; responsive `srcset`/`sizes`. No WebP → plain `<img>`.
  For raw URLs (block attributes), `$media->pictureForUrl($url, $alt, $lcp)` does the same; any block can opt in
  without depending on this add-on via `apply_filters('corex_media_optimize_image', $fallbackImgHtml, ['url'=>…, 'alt'=>…])`.
  For an `<img>` printed from an attachment, add its id (`'attachment'=>$id`): that `<img>` is kept as it is, with its
  sizes and its priority, and the activation gate decides about its WebP.
- **Why `.webp` siblings aren't separate Media Library items** — the WebP is written next to the original on disk,
  not registered as its own WordPress attachment, so it won't appear as a distinct library item. Delivery happens
  through the `<picture>` helper / the optimize filter, which serve WebP to supporting browsers and the original
  everywhere else; a plain inserted `<img>` keeps using the original unless rendered through the helper.
- **Health probe** — reports GD/Imagick/WebP/AVIF support in Site Health + `wp corex doctor` (advisory).

The pure cores (`ImageCapability`, `ConversionPlan`, `PictureRenderer`, `MediaImageProbe`) are unit-tested;
the GD/Imagick conversion + WP attachment access are thin boundaries. **AVIF generation and CDN/Blob offload are
out of scope** (a later increment; the probe still reports AVIF support). Core never depends on this add-on.
