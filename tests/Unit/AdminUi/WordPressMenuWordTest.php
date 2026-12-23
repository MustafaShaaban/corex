<?php

/**
 * CoreX's word in WordPress's own menu (spec 133, FR-012).
 *
 * @package Corex\Tests\Unit\AdminUi
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Config\AdminUi\WordPressMenuWord;

beforeEach(function () {
    Functions\when('__')->returnArg();
});

it('shows CoreX for the one CoreX entry and leaves the rest of it as registered (FR-012)', function () {
    $posts = ['Posts', 'edit_posts', 'edit.php', '', 'menu-top', 'menu-posts', 'dashicons-admin-post'];
    $corex = ['COREX FRAMEWORK', 'read', 'corex-settings', 'CoreX Framework', 'menu-top', 'toplevel_page_corex-settings', 'dashicons-layout'];

    $menu = (new WordPressMenuWord())->rename([5 => $posts, 58 => $corex]);

    expect($menu[5])->toBe($posts)
        ->and($menu[58])->toBe(['CoreX', ...array_slice($corex, 1)]);
});

it('finds the entry after WordPress has moved it to the first screen the person may open (FR-012)', function () {
    $menu = (new WordPressMenuWord())->rename([
        58 => ['COREX FRAMEWORK', 'read', 'corex-submissions', 'CoreX Framework', 'menu-top', 'toplevel_page_corex-settings', ''],
    ]);

    expect($menu[58][0])->toBe('CoreX')
        ->and($menu[58][2])->toBe('corex-submissions');
});

it('leaves a separator, which has no id, alone (FR-012)', function () {
    $separator = [4 => ['', 'read', 'separator1', '', 'wp-menu-separator']];

    expect((new WordPressMenuWord())->rename($separator))->toBe($separator);
});
