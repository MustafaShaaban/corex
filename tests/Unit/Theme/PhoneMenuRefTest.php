<?php

/**
 * Spec 137, slice 4 (FR-024): a phone menu shows the header's menu.
 *
 * While a header Navigation block (class `corex-header__nav`, an `overlay` and a `ref`) renders, a phone menu
 * Navigation block (class `corex-mobile-menu__nav`, no inner blocks) takes the header's `ref`, replacing any `ref`
 * the Site Editor gave it. Nothing else is ever touched.
 *
 * @package Corex\Tests\Unit\Theme
 */

declare(strict_types=1);

use Corex\Container\Container;
use Corex\Theme\NavigationServiceProvider;
use Corex\Theme\PhoneMenuRef;

/**
 * @param array<string, mixed>             $attrs
 * @param array<int, array<string, mixed>> $innerBlocks
 * @return array<string, mixed>
 */
function corexNavBlock(array $attrs, array $innerBlocks = []): array
{
    return ['blockName' => 'core/navigation', 'attrs' => $attrs, 'innerBlocks' => $innerBlocks];
}

/** @return array<string, mixed> */
function corexHeaderNav(): array
{
    return corexNavBlock(['className' => 'corex-header__nav', 'overlay' => 'mobile-menu', 'ref' => 42]);
}

/** @return array<string, mixed> */
function corexPhoneNav(): array
{
    return corexNavBlock(['className' => 'corex-mobile-menu__nav', 'overlayMenu' => 'never']);
}

it('FR-024: gives the phone menu the header menu while the header navigation renders', function () {
    $ref = new PhoneMenuRef();

    $ref->enter(corexHeaderNav());
    $phone = $ref->enter(corexPhoneNav());

    expect($phone['attrs']['ref'])->toBe(42)
        ->and($phone['attrs']['className'])->toBe('corex-mobile-menu__nav');
});

it('FR-024: never touches a navigation without the phone menu class', function () {
    $ref = new PhoneMenuRef();
    $ref->enter(corexHeaderNav());

    $plain = corexNavBlock(['overlayMenu' => 'never']);
    $lookalike = corexNavBlock(['className' => 'corex-mobile-menu__navigation']);

    expect($ref->enter($plain))->toBe($plain)
        ->and($ref->enter($lookalike))->toBe($lookalike);
});

it('FR-024: a phone menu the Site Editor gave a ref still shows the header menu', function () {
    // Measured in the browser (tests/e2e/phone-menu-editor.spec.js, DECISIONS #741): opening the part in the
    // Site Editor gives its Navigation block the fallback menu's ref, and a save writes it in.
    $ref = new PhoneMenuRef();
    $ref->enter(corexHeaderNav());

    $phone = $ref->enter(corexNavBlock(['className' => 'corex-mobile-menu__nav', 'ref' => 7]));

    expect($phone['attrs']['ref'])->toBe(42);
});

it('FR-024: leaves a phone menu that holds its links inline alone', function () {
    $ref = new PhoneMenuRef();
    $ref->enter(corexHeaderNav());

    $inline = corexNavBlock(
        ['className' => 'corex-mobile-menu__nav'],
        [['blockName' => 'core/navigation-link', 'attrs' => [], 'innerBlocks' => []]],
    );

    expect($ref->enter($inline))->toBe($inline);
});

it('FR-024: shares nothing from a header navigation without an overlay or a ref', function () {
    $ref = new PhoneMenuRef();

    $ref->enter(corexNavBlock(['className' => 'corex-header__nav', 'ref' => 42]));
    $ref->enter(corexNavBlock(['className' => 'corex-header__nav', 'overlay' => 'mobile-menu']));

    expect($ref->enter(corexPhoneNav()))->toBe(corexPhoneNav());
});

it('FR-024: changes nothing outside a header render', function () {
    $ref = new PhoneMenuRef();
    $other = ['blockName' => 'core/group', 'attrs' => ['className' => 'corex-header__nav'], 'innerBlocks' => []];

    expect($ref->enter(corexPhoneNav()))->toBe(corexPhoneNav())
        ->and($ref->enter($other))->toBe($other);
});

it('FR-024: forgets the header menu once the header navigation has rendered', function () {
    $ref = new PhoneMenuRef();

    $ref->enter(corexHeaderNav());
    $html = $ref->leave('<nav></nav>', corexHeaderNav());

    expect($html)->toBe('<nav></nav>')
        ->and($ref->enter(corexPhoneNav()))->toBe(corexPhoneNav());
});

it('FR-024: a nested header navigation lends its own menu, and the outer one returns after it', function () {
    $ref = new PhoneMenuRef();
    $inner = corexNavBlock(['className' => 'corex-header__nav', 'overlay' => 'mobile-menu', 'ref' => 9]);

    $ref->enter(corexHeaderNav());
    $ref->enter($inner);
    expect($ref->enter(corexPhoneNav())['attrs']['ref'])->toBe(9);

    $ref->leave('', $inner);
    expect($ref->enter(corexPhoneNav())['attrs']['ref'])->toBe(42);

    // Leaving for a block that is not a header navigation keeps the state.
    $ref->leave('', corexPhoneNav());
    expect($ref->enter(corexPhoneNav())['attrs']['ref'])->toBe(42);
});

it('FR-024: a header navigation that never entered does not end the outer header render', function () {
    $ref = new PhoneMenuRef();
    $stray = corexNavBlock(['className' => 'corex-header__nav', 'overlay' => 'mobile-menu', 'ref' => 9]);

    $ref->enter(corexHeaderNav());
    $ref->leave('', $stray);

    expect($ref->enter(corexPhoneNav())['attrs']['ref'])->toBe(42);
});

it('FR-024: the provider binds one phone menu ref and hooks it around every block render', function () {
    $container = new Container();
    $provider = new NavigationServiceProvider($container);

    $provider->register();
    $provider->boot();

    $ref = $container->make(PhoneMenuRef::class);

    expect($ref)->toBe($container->make(PhoneMenuRef::class))
        ->and(has_filter('render_block_data', [$ref, 'enter']))->toBe(10)
        ->and(has_filter('render_block', [$ref, 'leave']))->toBe(10);
});
