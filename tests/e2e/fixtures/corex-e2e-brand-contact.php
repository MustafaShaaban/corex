<?php

/**
 * Plugin Name: CoreX E2E Brand contact (test fixture)
 * Description: Test fixture. Shows one request a Brand phone and email, or none, without saving them.
 * Version: 1.0.0
 *
 * @package Corex\Tests\E2E
 */

declare(strict_types=1);

defined('ABSPATH') || exit;

/**
 * The browser checks of the utility row (spec 137 FR-036, FR-037: `tests/e2e/utility-row.spec.js`).
 *
 * The Brand phone and email are choices of the whole site, and the other spec files of a run read the front end at
 * the same time, so they are not saved. A request carrying the cookie `corex_e2e_contact=set` reads a fixed phone
 * and email; `corex_e2e_contact=none` reads neither.
 *
 * Copied into `wp-content/mu-plugins/` with the other `corex-e2e-*.php` fixtures, by the CI jobs and by
 * `scripts/setup-wordpress.ps1`.
 */
$corexContact = isset($_COOKIE['corex_e2e_contact']) && is_string($_COOKIE['corex_e2e_contact'])
    ? sanitize_key(wp_unslash($_COOKIE['corex_e2e_contact']))
    : '';

if ($corexContact === 'set' || $corexContact === 'none') {
    $corexSet = $corexContact === 'set';

    add_filter('pre_option_corex_brand_phone', static fn (): string => $corexSet ? '+20 2 1234 5678' : '');
    add_filter('pre_option_corex_brand_email', static fn (): string => $corexSet ? 'hello@example.com' : '');
}
