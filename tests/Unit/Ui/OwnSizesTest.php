<?php

/**
 * Unit tests for the `sizes` a cropped picture keeps (spec 136, FR-043, FR-052). WordPress puts `auto` before the
 * sizes of a lazy image, when it prints one and again when it goes over the content; a browser then reads the width
 * of the picture's box, which is less than the width a cropped picture is drawn at.
 *
 * @package Corex\Tests\Unit\Ui
 */

declare(strict_types=1);

use Corex\Ui\Blocks\OwnSizes;

it('FR-043, FR-052: takes out the "auto" of a picture CoreX crops', function (string $class) {
    expect((new OwnSizes())->keep('<img class="' . $class . '" sizes="auto, calc(3rem * 2)">'))
        ->toBe('<img class="' . $class . '" sizes="calc(3rem * 2)">');
})->with(['corex-hero__bg', 'corex-hero__image', 'corex-accordion__picture']);

it('FR-043, FR-052: leaves every other image as it is, and what another filter made no string of', function () {
    $sizes = new OwnSizes();
    $other = '<img class="wp-image-7" sizes="auto, 100vw">';

    expect($sizes->keep($other))->toBe($other)
        ->and($sizes->keep(null))->toBeNull();
});

it('FR-043, FR-052: listens to the pass over the content', function () {
    $sizes = new OwnSizes();
    $sizes->register();

    expect(has_filter('wp_content_img_tag', [$sizes, 'keep']))->toBe(10);
});
