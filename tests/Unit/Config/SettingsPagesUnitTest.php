<?php

/**
 * The Settings pages, their cards and the addresses that reach them (spec 119, US-SET-01;
 * spec 133, FR-030, FR-031, FR-033).
 *
 * @package Corex\Tests
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Config\Settings\SettingsPages;
use Corex\Config\Settings\SettingsRegistry;

beforeEach(function () {
    Functions\when('__')->returnArg();
    Functions\when('_x')->returnArg();
    Functions\when('admin_url')->returnArg();
});

it('lists the six pages in the order of the navigation (FR-030)', function () {
    expect(array_keys((new SettingsPages())->all()))
        ->toBe(['general', 'email', 'media', 'insights', 'retention', 'advanced']);
});

it('puts every setting on exactly one card, so none is lost in the move (FR-031)', function () {
    $placed = [];
    foreach ((new SettingsPages())->all() as $page) {
        foreach ($page->cards as $card) {
            $placed = [...$placed, ...$card->fields];
        }
    }

    sort($placed);
    $declared = (new SettingsRegistry())->keys();
    sort($declared);

    expect($placed)->toBe($declared);
});

it('ends every registry section on exactly one card, where a client\'s panel is drawn (FR-031)', function () {
    $sections = [];
    foreach ((new SettingsPages())->all() as $page) {
        $sections = [...$sections, ...$page->sections()];
    }

    sort($sections);
    $declared = array_keys((new SettingsRegistry())->sections());
    sort($declared);

    expect($sections)->toBe($declared);
});

it('opens the page that now holds what an address asks for (FR-033)', function (string $page, string $tab, ?string $found) {
    expect((new SettingsPages())->requested($page, $tab)?->key)->toBe($found);
})->with([
    'nothing asked: the first page'       => ['', '', 'general'],
    'a page by its key'                   => ['insights', '', 'insights'],
    'Captcha, a page of its own before'   => ['captcha', '', 'email'],
    'Guides, a page of its own before'    => ['guides', '', 'email'],
    'an older link to a section'          => ['', 'brand', 'general'],
    'an older link to Mail'               => ['', 'mail', 'email'],
    'an older link to Forms'              => ['', 'forms', 'email'],
    'an older link to Captcha'            => ['', 'captcha', 'email'],
    'an older link to Guides'             => ['', 'guides', 'email'],
    'an older link to Media'              => ['', 'media', 'media'],
    'an older link to Insights'           => ['', 'insights', 'insights'],
    'an older link to Advanced'           => ['', 'advanced', 'advanced'],
    'an older link to the Dashboard'      => ['', 'dashboard', 'general'],
    'a page that does not exist'          => ['nowhere', '', null],
    'an older link that names no section' => ['', 'nowhere', null],
]);

it('sends an address of before to its card on the page of now (FR-033)', function (string $page, string $tab, ?string $url) {
    expect((new SettingsPages())->moved($page, $tab))->toBe($url);
})->with([
    'Captcha'                      => ['captcha', '', 'admin.php?page=corex-settings-config&section=email#corex-settings-card-captcha'],
    'Guides'                       => ['guides', '', 'admin.php?page=corex-settings-config&section=email#corex-settings-card-guides'],
    'a tab of Captcha'             => ['', 'captcha', 'admin.php?page=corex-settings-config&section=email#corex-settings-card-captcha'],
    'a tab of the Dashboard'       => ['', 'dashboard', 'admin.php?page=corex-settings-config&section=general#corex-settings-card-dashboard'],
    'a tab whose card is first'    => ['', 'mail', 'admin.php?page=corex-settings-config&section=email'],
    'a page of today stays put'    => ['email', '', null],
    'nothing asked'                => ['', '', null],
    'a page that does not exist'   => ['nowhere', '', null],
]);

it('links straight to the card when something asks for a page of before (FR-033)', function () {
    $pages = new SettingsPages();

    expect($pages->url('captcha'))->toEndWith('section=email#corex-settings-card-captcha')
        ->and($pages->url('retention'))->toEndWith('section=retention');
});

it('ties the captcha and Guides cards to their add-ons, and the Media page to its own (FR-030)', function () {
    $pages = new SettingsPages();

    foreach (['captcha' => 'corex-captcha', 'guides' => 'corex-guides', 'media' => 'corex-media'] as $section => $slug) {
        $addon = $pages->addonOf($section);

        expect($addon?->slug)->toBe($slug)
            ->and($addon?->pluginFile)->toBe($slug . '/' . $slug . '.php')
            ->and($addon?->cardAnchor())->toBe('corex-addon-' . $slug);
    }

    expect($pages->find('email')?->addon)->toBeNull()
        ->and($pages->addonOf('mail'))->toBeNull()
        ->and($pages->find('media')?->addon?->slug)->toBe('corex-media');
});
