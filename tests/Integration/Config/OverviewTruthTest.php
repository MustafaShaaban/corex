<?php

/**
 * The Overview reads each fact it names (spec 114, US-SAFE-10), on real WordPress.
 *
 * Its rows came from a status that called branding, forms and PageSpeed configured by default,
 * a captcha driver of None configured, and counted hardening warnings as login protection. Here
 * the facts are read from where they live, each set for the test through the option it is
 * stored in, and the rendered Overview is read for the words it draws.
 *
 * @package Corex\Tests\Integration\Config
 */

declare(strict_types=1);

use Corex\Boot;
use Corex\Config\Overview\Facts\OverviewReader;
use Corex\Config\Overview\Facts\PerformanceFacts;
use Corex\Config\Overview\OverviewRenderer;
use Corex\Config\Overview\OverviewTileFacts;
use Corex\Config\Security\LoginProtection\LoginProtectionSettingsStore;

beforeEach(function () {
    $this->filters = [];
    $this->answer  = function (string $option, mixed $value): void {
        $filter = static fn (): mixed => $value;
        add_filter('pre_option_' . $option, $filter);
        $this->filters[$option] = $filter;
    };
});

afterEach(function () {
    foreach ($this->filters as $option => $filter) {
        remove_filter('pre_option_' . $option, $filter);
    }
});

it('spec 124 FR-013, scenario 7: says login protection from the switches in force, in either stored shape', function (array $stored, string $line) {
    ($this->answer)(LoginProtectionSettingsStore::OPTION, $stored);

    $facts = Boot::app()->container()->make(OverviewTileFacts::class)->gather(time());

    expect($facts['login']->line)->toBe($line);
})->with([
    'a fresh install' => [['enabled' => false, 'block_default_endpoints' => true], 'Off: failed sign-ins not limited, login address not hidden'],
    'previous release, protection on, hiding on' => [['enabled' => true, 'custom_slug' => 'team-login', 'block_default_endpoints' => true], 'On: failed sign-ins limited, login address private'],
    'previous release, protection on, hiding off' => [['enabled' => true, 'block_default_endpoints' => false], 'On: failed sign-ins limited, login address not hidden'],
    'this release, the admin hidden alone' => [['hide_wp_login' => false, 'hide_admin' => true, 'limit_attempts' => false, 'enabled' => true, 'block_default_endpoints' => false], 'Partly on: failed sign-ins not limited, admin hidden'],
    'this release, wp-login.php hidden and limits' => [['hide_wp_login' => true, 'hide_admin' => false, 'limit_attempts' => true, 'enabled' => true, 'block_default_endpoints' => false], 'On: failed sign-ins limited, login address moved but public'],
]);

it('reads the latest PageSpeed run, a failed one stored by an earlier release included', function () {
    $check = [
        'provider' => 'performance', 'label' => 'Performance', 'score' => 50, 'grade' => 'D', 'status' => 'recommended',
        'summary' => 'PageSpeed cannot crawl a local or private URL. Test a public URL instead.',
        'metrics' => [], 'recommendations' => ['PageSpeed cannot crawl a local or private URL. Test a public URL instead.'],
        'checkedAt' => 1700000000,
    ];
    ($this->answer)('corex_insights', ['performance' => ['latest' => $check, 'history' => [$check]]]);

    $performance = Boot::app()->container()->make(PerformanceFacts::class)->gather();

    expect($performance['lastFailed'])->toBeTrue()
        ->and($performance['score'])->toBeNull();
});

it('draws a brand with no logo as pending, linked to the Brand settings', function () {
    // Since spec 118 the brand is a check of the one launch checklist, read where it is saved.
    ($this->answer)('corex_brand_company_name', 'Acme Trading');
    ($this->answer)('corex_brand_logo_url', '');

    $container = Boot::app()->container();
    $html      = $container->make(OverviewRenderer::class)->render($container->make(OverviewReader::class)->open('', '', current_datetime()));

    expect($html)->toContain('<a href="' . esc_url(admin_url('admin.php?page=corex-settings-config&corex_tab=brand')) . '">Brand set</a>')
        ->and($html)->toContain('No admin logo')
        ->and($html)->toContain('Security and hosting')
        ->and($html)->not->toContain('Provider connected');
});
