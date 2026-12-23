<?php

/**
 * Unit tests for the picture beside an accordion item's question (spec 136 slice 10b, FR-043; US-BLK-02 criterion 10;
 * design D-4): when one is printed, and what WordPress is asked to print it with. WordPress's own markup for an
 * attachment is read in `tests/Integration/Blocks/AccordionTest.php`; how it looks, in `tests/e2e/accordion.spec.js`.
 *
 * @package Corex\Tests\Unit\Ui
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Ui\Blocks\AccordionPicture;
use Corex\Ui\Blocks\OwnSizes;

beforeEach(function () {
    // The library: 7 is a square, 8 is four times as wide as it is tall, 9 is tall, 10 is an SVG, with no size known.
    $this->shapes = [6 => [1000, 600], 7 => [600, 600], 8 => [1600, 400], 9 => [400, 1600]];
    Functions\when('wp_get_attachment_metadata')->alias(
        fn (int $id): array|false => isset($this->shapes[$id]) ? ['width' => $this->shapes[$id][0], 'height' => $this->shapes[$id][1]] : false,
    );
    $this->address = 'https://example.test/wp-content/uploads/2026/12/a.jpg';
    Functions\when('wp_get_attachment_url')->alias(fn (int $id): string|false => $id <= 10 ? $this->address : false);
    Functions\when('esc_url')->returnArg();
    Functions\when('esc_attr')->alias(static fn (string $text): string => htmlspecialchars($text, ENT_QUOTES));
    $this->token = '3rem';
    Functions\when('wp_get_global_settings')->alias(
        fn (array $path): mixed => $path === ['custom', 'accordion', 'pictureSize'] ? $this->token : null,
    );
    $this->asked = [];
    Functions\when('wp_get_attachment_image')->alias(function (int $id, string $size, bool $icon, array $attributes): string {
        $this->asked[] = [$id, $size, $icon, $attributes];

        return $id <= 10 ? '<img class="corex-accordion__picture" sizes="auto, ' . $attributes['sizes'] . '">' : '';
    });
    $this->picture = new AccordionPicture(new OwnSizes());
    $this->sizesOf = function (int $id): string {
        $this->picture->draw(['id' => $id], '');

        return end($this->asked)[3]['sizes'];
    };
});

it('FR-043: is printed by WordPress from its attachment, lazy, as decoration, and keeps its sizes', function () {
    expect($this->picture->draw(['id' => 7, 'url' => $this->address], ''))
        ->toBe('<img class="corex-accordion__picture" sizes="3rem">')
        ->and($this->asked)->toBe([[7, 'medium', false, [
            'class' => 'corex-accordion__picture',
            'alt' => '',
            'sizes' => '3rem',
            'loading' => 'lazy',
            'decoding' => 'async',
        ]]]);
});

it('FR-043: has the description its editor wrote', function () {
    $this->picture->draw(['id' => 7], ' Our Riyadh office ');

    expect($this->asked[0][3]['alt'])->toBe('Our Riyadh office');
});

it('FR-043: with no picture, or one that is no attachment, asks WordPress for nothing', function (mixed $none) {
    expect($this->picture->draw($none, 'Words'))->toBe('')
        ->and($this->asked)->toBe([]);
})->with([[null], ['x'], [[]], [['id' => 0]], [['id' => -3]], [['id' => [7]]], [['url' => 'https://example.test/a.jpg']]]);

it('FR-043: a picture deleted from the library prints nothing, whatever address was saved', function () {
    expect($this->picture->draw(['id' => 99, 'url' => 'https://example.test/gone.jpg'], 'Gone'))->toBe('');
});

// The same table as in `accordion-item/picture.test.js`: the page and the editor show the same picture.
it('FR-043: the picture chosen, whatever its number is of now', function (string $now, bool $isTheSame) {
    $this->address = $now;
    $chosen = 'https://example.test/wp-content/uploads/2026/12/a-300x150.jpg';

    expect($this->picture->draw(['id' => 7, 'url' => $chosen], ' The "main" office '))->toBe($isTheSame
        ? '<img class="corex-accordion__picture" sizes="3rem">'
        : '<img class="corex-accordion__picture" src="' . $chosen . '" alt="The &quot;main&quot; office" loading="lazy" decoding="async" />');
})->with([
    'edited since' => ['https://example.test/wp-content/uploads/2026/12/a-scaled-e1766500000000.jpg', true],
    'on another host' => ['https://cdn.test/f/2026/12/a.jpg?w=9', true],
    'another picture, in content from another site' => ['https://example.test/wp-content/uploads/2026/12/b.jpg', false],
    'one of the same name from another month' => ['https://example.test/wp-content/uploads/2026/11/a.jpg', false],
]);

it('FR-043: its sizes are the width it is drawn at: a wide one is wider than its square, and an SVG is taken as one', function () {
    expect(($this->sizesOf)(8))->toBe('calc(3rem * 4)')
        ->and(($this->sizesOf)(6))->toBe('calc(3rem * 1.67)')
        ->and(($this->sizesOf)(9))->toBe('3rem')
        ->and(($this->sizesOf)(10))->toBe('3rem');
});

it("FR-043: its sizes follow the theme's token", function (mixed $token, string $sizes) {
    $this->token = $token;

    expect(($this->sizesOf)(7))->toBe($sizes);
})->with([
    'a client theme\'s 64px' => ['4rem', '4rem'],
    'pixels' => ['64px', '64px'],
    'a size that follows the page' => ['clamp(2.5rem, 4vw, 4rem)', 'clamp(2.5rem, 4vw, 4rem)'],
    // The browser reads `sizes` before any style: what it cannot read there would fetch a picture as wide as the page.
    'a preset' => ['var(--wp--preset--spacing--60)', '3rem'],
    'a percentage' => ['10%', '3rem'],
    'a sum with a percentage in it' => ['calc(100% - 2rem)', '3rem'],
    'a range with a preset in it' => ['clamp(1rem, var(--x), 4rem)', '3rem'],
    'a container unit' => ['12cqi', '3rem'],
    'no unit' => ['48', '3rem'],
    'nothing' => ['', '3rem'],
    'a theme without the token, for which WordPress answers with every setting' => [['color' => []], '3rem'],
]);

it('FR-043: the CoreX theme sets the approved size, corners and gap as tokens', function () {
    $theme = json_decode((string) file_get_contents(dirname(__DIR__, 3) . '/theme/theme.json'), true);

    expect($theme['settings']['custom']['accordion'] ?? null)->toBe([
        'pictureSize' => '3rem',
        'pictureRadius' => 'var(--wp--custom--radius--sm)',
        'pictureGap' => 'var(--wp--preset--spacing--30)',
    ]);
});
