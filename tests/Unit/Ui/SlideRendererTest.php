<?php

/**
 * A slide of a carousel, drawn (spec 136 slice 7, User Story 6; FR-036).
 *
 * A slide prints the carousel's slide element around whatever its blocks drew. Its label ("1 of 3") and
 * its index are missing: only its carousel knows how many slides print, and fills them in
 * (`CarouselRendererTest`). A slide whose blocks drew nothing prints nothing, as an empty slide did.
 *
 * @package Corex\Tests\Unit\Ui
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Ui\Blocks\CarouselSlideMarkup;
use Corex\Ui\Blocks\InnerContent;
use Corex\Ui\Blocks\LazyImages;
use Corex\Ui\Blocks\SlideRenderer;

beforeEach(function () {
    Functions\when('esc_attr__')->returnArg();
    $this->renderer = new SlideRenderer(new CarouselSlideMarkup(new LazyImages()), new InnerContent());
});

it('FR-036: a slide prints its element around what its blocks drew, for its carousel to number', function () {
    expect($this->renderer->render([], '<figure><img src="/a.jpg" alt="A"></figure>', (object) []))->toBe(
        '<li class="corex-carousel__slide" role="group" aria-roledescription="slide" corex-unnumbered-slide>'
        . '<figure><img src="/a.jpg" alt="A"></figure></li>',
    );
});

it('FR-036: a slide whose blocks draw nothing prints nothing', function (string $content) {
    expect($this->renderer->render([], $content, (object) []))->toBe('');
})->with([
    'no block'                => [''],
    'whitespace'              => ["\n  \n"],
    'an empty paragraph'      => ["\n<p></p>\n"],
    'blank paragraphs'        => ['<p class="wp-block-paragraph">&nbsp;</p><p><br></p>'],
]);

it('FR-036: a slide with an image and an empty paragraph is no empty slide', function () {
    expect($this->renderer->render([], '<p></p><img src="/a.jpg" alt="">', (object) []))->toContain('<p></p><img src="/a.jpg" alt="">');
});
