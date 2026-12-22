<?php

/**
 * The three scrims the hero puts between a picture and its text (spec 136, FR-054; D-3, DECISIONS #677).
 *
 * A scrim token is an opacity of a layer in the band's colour, so the layer is laid here over a pure
 * white picture, the worst one there is, and the band's inks are read against what is left.
 *
 * @package Corex\Tests\Unit\Theme
 */

declare(strict_types=1);

use Corex\Tests\Support\ThemeContract;

/** The colour seen where a layer of `$colour` at `$opacity` lies over white. */
function scrim_over_white(string $colour, float $opacity): string
{
    $channels = array_map(
        static fn (string $pair): int => (int) round(hexdec($pair) * $opacity + 255 * (1 - $opacity)),
        str_split(ltrim($colour, '#'), 2),
    );

    return vsprintf('#%02x%02x%02x', $channels);
}

it('gives the three scrims the approved strengths', function () {
    $scrims = ThemeContract::json('theme/theme.json')['settings']['custom']['scrim'] ?? null;

    expect($scrims)->toBe(['light' => '0.75', 'medium' => '0.82', 'strong' => '0.9']);
});

it('keeps the band\'s text, links and button edge readable over a white picture', function (string $file, string $strength) {
    $variation = ThemeContract::json($file);
    $scrims = $variation['settings']['custom']['scrim'] ?? ThemeContract::json('theme/theme.json')['settings']['custom']['scrim'];
    $opacity = (float) $scrims[$strength];
    $colours = ThemeContract::colours($variation);
    $ground = scrim_over_white($colours['custom.band'], $opacity);

    expect(ThemeContract::contrastRatio($colours['custom.bandInk'], $ground))->toBeGreaterThanOrEqual(4.5)
        ->and(ThemeContract::contrastRatio($colours['custom.bandLink'], $ground))->toBeGreaterThanOrEqual(4.5)
        ->and(ThemeContract::contrastRatio($colours['custom.bandAccent'], $ground))->toBeGreaterThanOrEqual(3.0);
})->with(['light' => 'theme/theme.json', 'dark' => 'theme/styles/dark.json'])
    ->with(['light', 'medium', 'strong']);
