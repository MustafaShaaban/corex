<?php

/**
 * The one declared list of CoreX screens (spec 133, FR-010 and FR-011).
 *
 * @package Corex\Tests\Unit\Admin
 */

declare(strict_types=1);

use Brain\Monkey\Filters;
use Brain\Monkey\Functions;
use Corex\Admin\Frame\ScreenList;

beforeEach(function () {
    Functions\when('__')->returnArg();
    Functions\when('_x')->returnArg();
});

/** @param list<array{group:string,label:string,screens:list<array{slug:string,icon:string}>}> $groups */
function slugsByGroup(array $groups): array
{
    $found = [];
    foreach ($groups as $group) {
        $found[$group['group']] = array_column($group['screens'], 'slug');
    }

    return $found;
}

it('puts every CoreX screen in the map\'s group and order, whatever order it is given in (FR-010)', function () {
    $slugs = array_reverse((new ScreenList())->slugs());

    expect(slugsByGroup((new ScreenList())->arrange($slugs)))->toBe([
        ''         => ['corex-settings'],
        'work'     => ['corex-submissions', 'corex-forms', 'corex-email-studio', 'corex-data-models', 'corex-blog-pro', 'corex-assistant'],
        'insights' => ['corex-insights', 'corex-notifications'],
        'site'     => ['corex-operations-security', 'corex-releases', 'corex-setup'],
        'account'  => ['corex-addons', 'corex-access', 'corex-settings-config', 'corex-guides'],
    ]);
});

it('arranges only the screens it is given, with no empty group (FR-011)', function () {
    $groups = (new ScreenList())->arrange(['corex-guides', 'corex-submissions']);

    expect(slugsByGroup($groups))->toBe(['work' => ['corex-submissions'], 'account' => ['corex-guides']])
        ->and(array_column($groups, 'label'))->toBe(['Work', 'Account']);
});

it('names a CoreX screen as the map does, and leaves another page its own name (FR-010)', function (string $slug, ?string $name) {
    expect((new ScreenList())->nameOf($slug))->toBe($name);
})->with([
    ['corex-settings', 'Overview'],
    ['corex-submissions', 'Inbox'],
    ['corex-email-studio', 'Email'],
    ['corex-blog-pro', 'Blog'],
    ['corex-insights', 'Performance'],
    ['corex-operations-security', 'Security & mode'],
    ['corex-releases', 'Updates'],
    ['corex-setup', 'Setup'],
    ['corex-access', 'Access'],
    ['bakery-hours', null],
]);

it('puts a page the list does not name last, under More, with the neutral icon (FR-011)', function () {
    $groups = (new ScreenList())->arrange(['bakery-hours', 'corex-settings', 'corex-guides']);

    expect(end($groups))->toBe([
        'group'   => 'more',
        'label'   => 'More',
        'screens' => [['slug' => 'bakery-hours', 'icon' => ScreenList::NEUTRAL_ICON]],
    ]);
});

it('places a client\'s page where the filter says, between CoreX\'s own (FR-011)', function () {
    Filters\expectApplied('corex_admin_screens')->andReturnUsing(static function (array $screens): array {
        $screens['bakery-hours'] = ['group' => 'work', 'icon' => 'forms', 'order' => 15];

        return $screens;
    });

    $groups = (new ScreenList())->arrange(['corex-forms', 'bakery-hours', 'corex-submissions']);

    expect($groups[0]['screens'])->toBe([
        ['slug' => 'corex-submissions', 'icon' => 'submissions'],
        ['slug' => 'bakery-hours', 'icon' => 'forms'],
        ['slug' => 'corex-forms', 'icon' => 'forms'],
    ]);
});

it('cannot be used to add a screen the person was not given (FR-011)', function () {
    Filters\expectApplied('corex_admin_screens')->andReturnUsing(
        static fn (array $screens): array => $screens + ['secret-page' => ['group' => 'work', 'icon' => 'forms', 'order' => 1]],
    );

    expect(slugsByGroup((new ScreenList())->arrange(['corex-guides'])))->toBe(['account' => ['corex-guides']]);
});

it('puts a screen whose entry is not valid under More with the neutral icon (FR-011)', function (mixed $entry) {
    Filters\expectApplied('corex_admin_screens')->andReturnUsing(
        static fn (array $screens): array => array_merge($screens, ['bakery-hours' => $entry]),
    );

    expect((new ScreenList())->arrange(['bakery-hours']))->toBe([[
        'group'   => 'more',
        'label'   => 'More',
        'screens' => [['slug' => 'bakery-hours', 'icon' => ScreenList::NEUTRAL_ICON]],
    ]]);
})->with([
    'not a list'       => ['work'],
    'a group we lack'  => [['group' => 'kitchen', 'icon' => 'forms', 'order' => 1]],
    'the lone group'   => [['group' => '', 'icon' => 'forms', 'order' => 1]],
    'an icon we lack'  => [['group' => 'work', 'icon' => 'cake', 'order' => 1]],
    'an order in text' => [['group' => 'work', 'icon' => 'forms', 'order' => '1']],
    'no order'         => [['group' => 'work', 'icon' => 'forms']],
    'a list as a name' => [['group' => ['work'], 'icon' => 'forms', 'order' => 1]],
]);

it('keeps Overview first, alone and with no group, whatever a filter says of it (FR-010)', function () {
    Filters\expectApplied('corex_admin_screens')->andReturnUsing(
        static fn (array $screens): array => array_merge($screens, ['corex-settings' => ['group' => 'more', 'icon' => 'forms', 'order' => 99]]),
    );

    $groups = (new ScreenList())->arrange(['corex-guides', 'corex-settings']);

    expect($groups[0])->toBe(['group' => '', 'label' => '', 'screens' => [['slug' => 'corex-settings', 'icon' => 'overview']]]);
});

it('keeps its own list when a filter returns something that is not one (FR-011)', function () {
    Filters\expectApplied('corex_admin_screens')->andReturn(null);

    expect(slugsByGroup((new ScreenList())->arrange(['corex-guides'])))->toBe(['account' => ['corex-guides']]);
});

it('keeps two pages with the same order as they were registered (FR-011)', function () {
    expect(slugsByGroup((new ScreenList())->arrange(['bakery-hours', 'bakery-about'])))
        ->toBe(['more' => ['bakery-hours', 'bakery-about']]);
});
