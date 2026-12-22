<?php

/**
 * What the maintenance page says to a visitor (spec 124, FR-007 and FR-008).
 *
 * @package Corex\Tests\Unit\VisitorMessages
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Config\VisitorMessages\MaintenancePage;
use Corex\Config\VisitorMessages\VisitorMessageStore;
use Corex\Http\VisitorMessages;
use Corex\Tests\Unit\VisitorMessages\Fixtures;

function maintenanceBody(array $languages = [], array $config = []): string
{
    $store = new VisitorMessageStore();
    $page  = new MaintenancePage(new VisitorMessages($store->for(...)), Fixtures::languages(...$languages), Fixtures::config($config));

    return $page->bodyHtml(new DateTimeImmutable('2026-12-22T10:00:00Z'));
}

it('FR-007: says CoreX\'s own words, the site\'s name and no time when nothing is set', function () {
    Fixtures::site();

    expect(maintenanceBody())->toBe(
        '<main class="corex-maintenance"><p class="corex-maintenance__site"><bdi>Northline Studio</bdi></p>'
        . '<div class="corex-maintenance__language" lang="en-US" dir="ltr"><h1 class="corex-maintenance__title">We’ll be back soon</h1>'
        . '<p class="corex-maintenance__text">The site is undergoing brief maintenance. Please check back shortly.</p></div></main>',
    );
});

it('FR-007: shows the owner\'s message escaped, and the time in the site\'s formats and time zone', function () {
    Fixtures::site(Fixtures::stored(['maintenance' => ['messages' => ['en-US' => 'Up <b>50%</b> faster'], 'back_by' => '2026-12-22T16:00:00Z']]));

    expect(maintenanceBody())->toContain('Up &lt;b&gt;50%&lt;/b&gt; faster')
        ->toContain('<p class="corex-maintenance__when">Back by 22 December 2026 at 18:00</p>')
        ->not->toContain('undergoing brief maintenance');
});

it('FR-008: says it is taking longer once the time has passed', function () {
    Fixtures::site(Fixtures::stored(['maintenance' => ['messages' => [], 'back_by' => '2026-12-22T10:00:00Z']]));

    expect(maintenanceBody())->toContain('This is taking longer than planned.')->not->toContain('Back by');
});

it('FR-007: speaks each of the site\'s languages in its own block, and puts the locale back', function () {
    Fixtures::site(Fixtures::stored(['maintenance' => ['messages' => ['en' => 'Hello'], 'back_by' => '']]));
    $GLOBALS['corex_test_locales'] = ['en_US'];
    Functions\when('determine_locale')->alias(static fn (): string => end($GLOBALS['corex_test_locales']));
    Functions\when('switch_to_locale')->alias(static function (string $locale): bool {
        $GLOBALS['corex_test_locales'][] = $locale;

        return true;
    });
    Functions\when('restore_previous_locale')->alias(static fn (): ?string => array_pop($GLOBALS['corex_test_locales']));
    Functions\when('is_rtl')->alias(static fn (): bool => end($GLOBALS['corex_test_locales']) === 'ar');
    Functions\when('__')->alias(static fn (string $text): string => end($GLOBALS['corex_test_locales']) . ': ' . $text);

    $body = maintenanceBody(['en', 'ar']);

    expect($body)->toContain('lang="ar" dir="rtl"><h2 class="corex-maintenance__title">ar: We’ll be back soon</h2>')
        ->toContain('<p class="corex-maintenance__text">ar: The site is undergoing')
        ->toContain('<p class="corex-maintenance__text">Hello</p>')
        ->and($GLOBALS['corex_test_locales'])->toBe(['en_US']);
});

it('FR-007: never announces English as a language WordPress cannot speak', function (array $messages, string $block) {
    Fixtures::site(Fixtures::stored(['maintenance' => ['messages' => $messages, 'back_by' => '']]));
    Functions\when('switch_to_locale')->justReturn(false);

    $body = maintenanceBody(['en', 'ar']);

    expect(str_contains($body, 'lang="ar"'))->toBe($block !== '')->and($body)->toContain($block);
})->with([
    'its message alone'         => [['ar' => 'نعود قريبًا'], 'lang="ar" dir="rtl"><p class="corex-maintenance__text">نعود قريبًا</p></div>'],
    'left out with no message' => [[], ''],
]);

it('FR-007: marks CoreX\'s English words as English when they stand in for the main language', function () {
    Fixtures::site(locale: 'ar');
    Functions\when('is_textdomain_loaded')->justReturn(false);

    expect(maintenanceBody())->toContain('lang="ar" dir="rtl"><h1 class="corex-maintenance__title" lang="en" dir="ltr">');
});

it('FR-007: links the site\'s email address, and shows nothing for a value that is not one', function (mixed $email, bool $isShown) {
    Fixtures::site();

    expect(str_contains(maintenanceBody(config: ['brand.email' => $email]), '<a href="mailto:hello@site.test" dir="ltr">hello@site.test</a>'))->toBe($isShown)
        ->and(str_contains(maintenanceBody(config: ['brand.email' => $email]), 'corex-maintenance__contact'))->toBe($isShown);
})->with(['an address' => ['hello@site.test', true], 'not one' => ['call us', false], 'none' => [null, false]]);
