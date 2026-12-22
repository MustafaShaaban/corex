<?php

/**
 * The languages a message for visitors is written in (spec 124, FR-007).
 *
 * @package Corex\Tests\Unit\VisitorMessages
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Config\VisitorMessages\MessageLanguage;
use Corex\Tests\Unit\VisitorMessages\Fixtures;

function languageTags(string ...$offered): array
{
    return array_map(static fn (MessageLanguage $language): string => $language->tag, Fixtures::languages(...$offered)->all());
}

it('FR-007: a site with one language is asked for its own, not for the signed-in person\'s', function (array $offered) {
    Fixtures::site(locale: 'ar');
    Functions\when('determine_locale')->justReturn('en_US');

    $languages = Fixtures::languages(...$offered)->all();

    expect($languages)->toHaveCount(1)
        ->and([$languages[0]->tag, $languages[0]->locale, $languages[0]->direction])->toBe(['ar', 'ar', 'rtl']);
})->with(['with no source' => [[]], 'with a source that answers one' => [['en-US']]]);

it('FR-007: puts the site\'s own language first, and the first offered when none is the site\'s', function (string $locale, array $expected) {
    Fixtures::site(locale: $locale);

    expect(languageTags('en', 'ar', 'fr'))->toBe($expected);
})->with([
    'the same tag'      => ['ar', ['ar', 'en', 'fr']],
    'the same language' => ['fr_FR', ['fr', 'en', 'ar']],
    'none of them'      => ['de_DE', ['en', 'ar', 'fr']],
]);

it('FR-007: speaks a language with the installed locale of it, and the main one with the site\'s', function () {
    Fixtures::site(locale: 'en_GB');
    Functions\when('get_available_languages')->justReturn(['fr_FR']);

    $locales = array_map(static fn (MessageLanguage $language): string => $language->locale, Fixtures::languages('fr', 'en', 'pt-BR')->all());

    expect($locales)->toBe(['en_GB', 'fr_FR', 'pt_BR']);
});

it('FR-007: names two offered variants of one language in full, and any other by its language', function () {
    Fixtures::site();

    $names = array_map(static fn ($language): string => $language->name, Fixtures::languages('pt-BR', 'pt-PT', 'ar-EG')->all());

    expect($names)->toBe(['Portuguese (Brazil)', 'Portuguese (Portugal)', 'Arabic']);
})->skip(! extension_loaded('intl'), 'The names come from the intl extension.');
