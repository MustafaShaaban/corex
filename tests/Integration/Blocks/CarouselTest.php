<?php

/**
 * The carousel through WordPress (spec 136 slice 7, User Story 6 criteria 1 and 2; FR-036, FR-039;
 * TC-BLK-03-* as far as a slide's content and a saved carousel reach; the browser cases are in
 * `tests/e2e/carousel.spec.js`).
 *
 * The new shape, a carousel holding slides that hold any blocks, and the old shape, saved before this
 * slice with its slides' text in `slides`, are both drawn by `do_blocks`, so the renderers come from
 * the container and the wrapper attributes are merged into each slide before its carousel numbers it.
 *
 * @package Corex\Tests\Integration\Blocks
 */

declare(strict_types=1);

/** A slide in the saved shape, holding the given blocks. */
function carouselTestSlide(string $content, array $attributes = []): string
{
    return sprintf(
        '<!-- wp:corex/slide %s -->%s<!-- /wp:corex/slide -->',
        $attributes === [] ? '' : wp_json_encode($attributes, JSON_UNESCAPED_SLASHES),
        $content,
    );
}

/** A carousel in the saved shape, holding the given slides. */
function carouselTestBlock(string $slides, array $attributes = []): string
{
    return sprintf(
        '<!-- wp:corex/carousel %s -->%s<!-- /wp:corex/carousel -->',
        $attributes === [] ? '' : wp_json_encode($attributes, JSON_UNESCAPED_SLASHES),
        $slides,
    );
}

function carouselTestParagraph(string $text): string
{
    return '<!-- wp:paragraph --><p>' . $text . '</p><!-- /wp:paragraph -->';
}

/**
 * Every slide of the markup, in order.
 *
 * @return list<array{label:?string,index:?string,id:?string,class:string}>
 */
function carouselTestSlides(string $html): array
{
    $slides = [];
    $tags = new WP_HTML_Tag_Processor($html);
    while ($tags->next_tag(['tag_name' => 'LI', 'class_name' => 'corex-carousel__slide'])) {
        $slides[] = [
            'label' => $tags->get_attribute('aria-label'),
            'index' => $tags->get_attribute('data-corex-carousel-slide'),
            'id' => $tags->get_attribute('id'),
            'class' => (string) $tags->get_attribute('class'),
        ];
    }

    return $slides;
}

it('FR-036, US6 criterion 1: a slide holds an image, a testimonial or a group of columns', function () {
    $image = '<!-- wp:image --><figure class="wp-block-image"><img src="https://example.test/office.jpg" alt="The office"/></figure><!-- /wp:image -->';
    $quote = '<!-- wp:corex/testimonial {"quote":"They answered the same day.","author":"Mona"} /-->';
    $columns = '<!-- wp:columns --><div class="wp-block-columns"><!-- wp:column --><div class="wp-block-column">'
        . carouselTestParagraph('Left') . '</div><!-- /wp:column --></div><!-- /wp:columns -->';

    $html = do_blocks(carouselTestBlock(
        carouselTestSlide($image) . carouselTestSlide($quote) . carouselTestSlide($columns),
        ['perView' => 2, 'label' => 'Our work'],
    ));
    // What each slide holds, the markup after its opening tag.
    [, $first, $second, $third] = explode('<li class="corex-carousel__slide', $html);

    expect($html)->toStartWith('<section class="corex-carousel corex-carousel--per-2 wp-block-corex-carousel"')
        ->and(array_column(carouselTestSlides($html), 'label'))->toBe(['1 of 3', '2 of 3', '3 of 3'])
        ->and(array_column(carouselTestSlides($html), 'index'))->toBe(['0', '1', '2'])
        ->and($first)->toContain('alt="The office"')
        ->and($second)->toContain('They answered the same day.')
        ->and($second)->toContain('<blockquote')
        ->and($third)->toContain('wp-block-columns')
        ->and($third)->toContain('Left')
        ->and(substr_count($html, 'data-corex-carousel-goto'))->toBe(3);
});

it('FR-036: a slide exists only inside a carousel, and its anchor reaches its element', function () {
    $slides = carouselTestSlides(do_blocks(carouselTestBlock(carouselTestSlide(carouselTestParagraph('A'), ['anchor' => 'first-client']))));

    expect(WP_Block_Type_Registry::get_instance()->get_registered('corex/slide')->parent)->toBe(['corex/carousel'])
        ->and($slides)->toBe([[
            'label' => '1 of 1',
            'index' => '0',
            'id' => 'first-client',
            'class' => 'corex-carousel__slide wp-block-corex-slide',
        ]]);
});

it('FR-036, edge case: a slide whose blocks draw nothing is skipped, and a carousel of such slides prints nothing', function () {
    // An image with no file chosen yet draws nothing, as an empty paragraph says nothing.
    $noImage = '<!-- wp:image --><figure class="wp-block-image"><img alt=""/></figure><!-- /wp:image -->';
    $html = do_blocks(carouselTestBlock(
        carouselTestSlide(carouselTestParagraph('')) . carouselTestSlide(carouselTestParagraph('Kept')) . carouselTestSlide($noImage),
    ));

    expect(array_column(carouselTestSlides($html), 'label'))->toBe(['1 of 1'])
        ->and($html)->toContain('Kept')
        ->and(do_blocks(carouselTestBlock(carouselTestSlide(carouselTestParagraph('')) . carouselTestSlide(''))))->toBe('');
});

it('FR-036: a list item an author pastes to look like a slide is not counted', function () {
    $pasted = '<ul><li class="corex-carousel__slide" aria-label="" data-corex-carousel-slide="" corex-unnumbered-slide>A</li></ul>';
    $html = do_blocks(carouselTestBlock(carouselTestSlide('<!-- wp:html -->' . wp_kses_post($pasted) . '<!-- /wp:html -->')));

    expect(substr_count($html, 'data-corex-carousel-goto'))->toBe(1)
        ->and($html)->toContain('aria-label="1 of 1"')
        ->and($html)->not->toContain('corex-unnumbered-slide');
});

it('edge case: a carousel in a slide is counted on its own', function () {
    $inner = carouselTestBlock(carouselTestSlide(carouselTestParagraph('a')) . carouselTestSlide(carouselTestParagraph('b')), ['label' => 'Inner']);
    $html = do_blocks(carouselTestBlock(
        carouselTestSlide($inner) . carouselTestSlide(carouselTestParagraph('Two')) . carouselTestSlide(carouselTestParagraph('Three')),
        ['perView' => 3, 'label' => 'Outer'],
    ));

    expect(array_column(carouselTestSlides($html), 'label'))->toBe(['1 of 3', '1 of 2', '2 of 2', '2 of 3', '3 of 3'])
        ->and(array_column(carouselTestSlides($html), 'index'))->toBe(['0', '0', '1', '1', '2']);
});

it('FR-039, US6 criterion 2: a carousel saved before the change keeps its slides', function () {
    // The comment as a page saved by the text editor before this slice holds it: no inner block.
    $saved = '<!-- wp:corex/carousel {"slides":[{"content":"Fast \u003cstrong\u003ereplies\u003c/strong\u003e."},{"content":""},'
        . '{"content":"شريك موثوق"}],"perView":2,"autoplay":true,"label":"Clients"} /-->';
    $html = do_blocks($saved);

    expect($html)->toStartWith('<section class="corex-carousel corex-carousel--per-2 wp-block-corex-carousel" role="region"')
        ->and($html)->toContain('data-corex-carousel-autoplay')
        ->and($html)->toContain('aria-label="Clients"')
        ->and(array_column(carouselTestSlides($html), 'label'))->toBe(['1 of 2', '2 of 2'])
        ->and($html)->toContain('data-corex-carousel-slide="0">Fast <strong>replies</strong>.</li>')
        ->and($html)->toContain('data-corex-carousel-slide="1">شريك موثوق</li>');
});
