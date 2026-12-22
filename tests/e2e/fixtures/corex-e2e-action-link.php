<?php

/**
 * Plugin Name: CoreX E2E action link (test fixture)
 * Description: Test fixture. Shows one request a Brand call-to-action link and label, without saving them.
 * Version: 1.0.0
 *
 * @package Corex\Tests\E2E
 */

declare(strict_types=1);

defined('ABSPATH') || exit;

/**
 * The browser checks of the phone action bar (spec 137 FR-027: `tests/e2e/mobile-action-bar.spec.js`).
 *
 * The Brand call to action is a choice of the whole site, and the other spec files of a run read
 * the front end at the same time, so it is not saved. A request carrying the cookie
 * `corex_e2e_action_link` reads it as the Brand primary action's link, a path on this site, or no
 * link for `none`; `corex_e2e_action_label` is read as its label.
 *
 * Copied into `wp-content/mu-plugins/` with the other `corex-e2e-*.php` fixtures, by the CI jobs
 * and by `scripts/setup-wordpress.ps1`.
 */
$corexActionLink = isset($_COOKIE['corex_e2e_action_link'])
    ? sanitize_text_field(wp_unslash((string) $_COOKIE['corex_e2e_action_link']))
    : '';

if (str_starts_with($corexActionLink, '/')) {
    $corexActionLabel = isset($_COOKIE['corex_e2e_action_label'])
        ? sanitize_text_field(wp_unslash((string) $_COOKIE['corex_e2e_action_label']))
        : '';

    add_filter('pre_option_corex_brand_primary_action_link', static fn (): string => home_url($corexActionLink));
    add_filter('pre_option_corex_brand_primary_action_label', static fn (): string => $corexActionLabel);
}

if ($corexActionLink === 'none') {
    add_filter('pre_option_corex_brand_primary_action_link', static fn (): string => '');
}
