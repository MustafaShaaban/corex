<?php

/**
 * How the admin looks to one person, and to a new install (spec 133, FR-020).
 *
 * @package Corex\Tests\Unit\AdminUi
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Config\AdminUi\AppearanceStore;
use Corex\Config\AdminUi\NewInstallAppearance;
use Corex\Config\AdminUi\PersonalAppearance;
use Corex\Config\Settings\SettingsStore;
use Corex\Support\Config\Repository;
use Corex\Support\Config\Sources\DefaultsSource;

it('draws the admin as the person chose, and as the site is set for whoever has not', function (mixed $stored, string $expected) {
    Functions\when('is_admin')->justReturn(true);
    Functions\when('get_current_user_id')->justReturn(3);
    Functions\when('get_user_meta')->justReturn($stored);

    expect((new PersonalAppearance(new AppearanceStore()))->resolve('light'))->toBe($expected);
})->with([
    'chose dark'                     => ['dark', 'dark'],
    'chose to follow the device'     => ['system', 'system'],
    'has not chosen'                 => ['', 'light'],
    'holds a value nobody can choose' => ['sepia', 'light'],
]);

it('leaves what a visitor sees to the site\'s setting, whoever is signed in', function () {
    Functions\when('is_admin')->justReturn(false);
    Functions\when('get_current_user_id')->justReturn(3);
    Functions\when('get_user_meta')->justReturn('dark');

    expect((new PersonalAppearance(new AppearanceStore()))->resolve('light'))->toBe('light');
});

it('makes a new install dark, and leaves an updated site and a setting that is answered already alone', function (array $options, array $answered, array $expected) {
    Functions\when('get_option')->alias(static function (string $name, mixed $default = false) use (&$options): mixed {
        return $options[$name] ?? $default;
    });
    Functions\when('update_option')->alias(static function (string $name, mixed $value) use (&$options): bool {
        $options[$name] = $value;

        return true;
    });

    (new NewInstallAppearance(new SettingsStore(), new Repository([new DefaultsSource($answered)]), 'corex_version_of_the_schema'))->run();

    expect($options)->toBe($expected);
})->with([
    'a new install' => [[], [], ['corex_brand_admin_appearance' => 'dark']],
    'an updated site that never saved one' => [
        ['corex_version_of_the_schema' => '7'],
        [],
        ['corex_version_of_the_schema' => '7'],
    ],
    'a new site whose network has a default' => [[], ['brand' => ['admin_appearance' => 'light']], []],
]);
