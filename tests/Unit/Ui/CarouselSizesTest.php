<?php

/**
 * Unit tests for a carousel's sizes (spec 149 slice 3, part A; FR-020, FR-021, FR-021a, FR-029) and what else its root says (part B; FR-022, FR-023, FR-025): what its
 * settings make of it, on a desktop, a tablet and a phone. The cases are shared with the editor's own copy of the rules
 * (`carousel/sizes.test.js`), so the canvas and the page cannot part.
 *
 * @package Corex\Tests\Unit\Ui
 */

declare(strict_types=1);

use Corex\Ui\Blocks\CarouselOptions;
use Corex\Ui\Blocks\CarouselSizes;

$cases = array_column(
    array_map(
        static fn (array $case): array => ['name' => $case['name'], 'given' => [$case]],
        json_decode((string) file_get_contents(dirname(__DIR__, 2) . '/Fixtures/Blocks/carousel-sizes.json'), true, 512, JSON_THROW_ON_ERROR),
    ),
    'given',
    'name',
);

it('FR-020, FR-021, FR-021a, FR-029: what the settings make of the root', function (array $case) {
    $sizes = new CarouselSizes(new CarouselOptions());
    $style = implode(';', array_map(
        static fn (string $name, string|int $value): string => "{$name}:{$value}",
        array_keys($case['style']),
        $case['style'],
    ));

    expect([...$sizes->classes($case['attributes'], $case['total']), ...(new CarouselOptions())->classes($case['attributes'])])->toBe($case['classes'])
        ->and($sizes->style($case['attributes']))->toBe($style);
})->with($cases);

it('FR-013: counts the slides in view at the width that shows the most', function (array $case) {
    expect((new CarouselSizes(new CarouselOptions()))->mostInView($case['attributes']))->toBe($case['inView']);
})->with($cases);

it('FR-020: a setting of another kind than its own is read as not set', function (string $name, mixed $value) {
    expect((new CarouselSizes(new CarouselOptions()))->classes(['perView' => 2, $name => $value], 4))->toBe([])
        ->and((new CarouselSizes(new CarouselOptions()))->style(['perView' => 2, $name => $value]))->toBe('');
})->with([
    'a tablet count of words' => ['perViewTablet', 'three'],
    'a phone count of null'   => ['perViewPhone', null],
    'fit, as a word'          => ['fitScreen', 'false'],
    'a stack below nothing'   => ['stackPhone', -2],
    'a size by something else' => ['sizeBy', 'height'],
]);

it('FR-020: a width in the root cannot end its declaration', function (string $width) {
    expect((new CarouselSizes(new CarouselOptions()))->style(['sizeBy' => 'width', 'slideWidth' => $width]))
        ->toBe('--corex-carousel-slide-width:20rem');
})->with(["384px\n", '384px;--x:1', '-20rem', '20', '50%', 'calc(1px)', 'var:preset|spacing|40);x:(', 'var:preset|color|ink', '1e3px']);
