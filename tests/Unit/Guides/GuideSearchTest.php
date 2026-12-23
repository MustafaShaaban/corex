<?php

/**
 * Guides in the search of the CoreX top bar (spec 133, FR-021).
 *
 * @package Corex\Tests\Unit\Guides
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Guides\Guide;
use Corex\Guides\GuideRegistry;
use Corex\Guides\GuideSearch;

beforeEach(function () {
    foreach (['__', '_x'] as $translate) {
        Functions\when($translate)->returnArg();
    }
    Functions\when('admin_url')->alias(static fn (string $path = ''): string => 'https://site.test/wp-admin/' . $path);
    Functions\when('add_query_arg')->alias(static fn (string $key, string $value, string $url): string => "{$url}?{$key}={$value}");
});

it('finds a guide by what it says, for a person it is written for only, after what was found before', function () {
    Functions\when('current_user_can')->alias(static fn (string $ability): bool => $ability === 'reply');
    $guides = new GuideRegistry();
    $guides->register(Guide::for('inbox', 'Answer a message')->withSummary('How a reply is sent.')->requiring('reply'));
    $guides->register(Guide::for('mail', 'Set up email')->withSummary('Where a reply comes from.')->requiring('manage'));
    $guides->register(Guide::for('menu', 'Change the menu')->withSummary('Add a page to it.'));
    $before = ['id' => 'form-1', 'label' => 'Forms > Reply', 'url' => 'https://site.test/form'];

    expect((new GuideSearch($guides))->add([$before], 'reply'))->toBe([
        $before,
        [
            'id'    => 'guide-inbox',
            'label' => 'Guides > Answer a message',
            'url'   => 'https://site.test/wp-admin/admin.php?page=corex-guides#guide-inbox',
        ],
    ]);
});

it('puts a guide with the word in its title before the many that mention it', function () {
    $guides = new GuideRegistry();
    foreach (range(1, 8) as $n) {
        $guides->register(Guide::for("other-{$n}", "Guide {$n}")->withSummary('About your site.'));
    }
    $guides->register(Guide::for('new', 'Setting up a new site')->withSummary('Where to start.'));

    expect((new GuideSearch($guides))->add([], 'site')[0]['id'])->toBe('guide-new');
});
