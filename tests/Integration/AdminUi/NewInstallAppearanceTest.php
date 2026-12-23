<?php

/**
 * A new install's admin is dark, through the schema run that makes the install (spec 133, FR-020).
 *
 * @package Corex\Tests\Integration\AdminUi
 */

declare(strict_types=1);

use Corex\Boot;
use Corex\Database\Schema\SiteMigrationRunner;

const FOUNDATION_VERSION = 'corex_product_foundation_schema_version';
const SITE_APPEARANCE = 'corex_brand_admin_appearance';

beforeEach(function () {
    $this->before = [FOUNDATION_VERSION => get_option(FOUNDATION_VERSION), SITE_APPEARANCE => get_option(SITE_APPEARANCE)];
    delete_option(SITE_APPEARANCE);
});

afterEach(function () {
    foreach ($this->before as $option => $value) {
        $value === false ? delete_option($option) : update_option($option, $value);
    }
});

it('makes a site CoreX has never run on dark, and leaves one with an older version as it was', function (?string $version, mixed $expected) {
    $version === null ? delete_option(FOUNDATION_VERSION) : update_option(FOUNDATION_VERSION, $version);

    Boot::app()->container()->make(SiteMigrationRunner::class)->runForSite(get_current_blog_id());

    expect(get_option(SITE_APPEARANCE))->toBe($expected)
        ->and(get_option(FOUNDATION_VERSION))->not->toBe($version);
})->with([
    'never run on' => [null, 'dark'],
    'updated'      => ['0', false],
]);
