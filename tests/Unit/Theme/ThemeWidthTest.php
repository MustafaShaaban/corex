<?php

/**
 * Spec 149 slice 3 (FR-020), after spec 137 FR-004: the width a theme's token stands for in a media condition. The
 * header's breakpoint and the carousel's two widths are read by the same rule; the values that are refused are
 * `NavigationBreakpointTest`'s, which asks this class.
 *
 * @package Corex\Tests\Unit\Theme
 */

declare(strict_types=1);

use Corex\Theme\ThemeWidth;

it('FR-020: takes a number of px, and gives the default for anything else', function (mixed $token, string $width) {
    expect((new ThemeWidth())->px($token, '1200px'))->toBe($width);
})->with([
    'a whole number' => ['960px', '960px'],
    'a decimal' => ['960.5px', '960.5px'],
    'no width at all' => ['0px', '0px'],
    'another unit' => ['60rem', '1200px'],
    'CSS after it' => ['960px) { body { display: none } } @media (width >= 1px', '1200px'],
    'not set' => [['custom' => []], '1200px'],
    'a number too large to be finite' => [str_repeat('9', 400) . 'px', '1200px'],
]);

it('FR-020: reads a width below the least one as the least', function () {
    $width = new ThemeWidth();

    expect($width->px('700px', '1200px', '782px'))->toBe('782px')
        ->and($width->px('no', '700px', '782px'))->toBe('782px')
        ->and($width->px('1000px', '1200px', '782.5px'))->toBe('1000px');
});
