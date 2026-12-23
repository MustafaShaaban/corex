<?php

/**
 * A carousel's sizes through WordPress (spec 149 slice 3; FR-020 to FR-021a, FR-029): the editor's own settings and
 * WordPress's merged on its root, the slides of a loop and of a gallery past those a phone stacks, and the rules a page
 * loads. What the settings make of the root is `tests/Unit/Ui/CarouselSizesTest.php`'s, and what the rules draw is
 * `tests/e2e/carousel.spec.js`'s.
 *
 * @package Corex\Tests\Integration\Blocks
 */

declare(strict_types=1);

const CAROUSEL_SIZES_HANDLE = 'corex-carousel-widths';

/** A carousel in the saved shape, holding the given blocks. */
function carouselSizesBlock(string $inner, array $attributes): string
{
    return '<!-- wp:corex/carousel ' . wp_json_encode($attributes, JSON_UNESCAPED_SLASHES) . ' -->' . $inner . '<!-- /wp:corex/carousel -->';
}

/** @param list<string> $words */
function carouselSizesSlides(array $words): string
{
    return implode('', array_map(
        static fn (string $word): string => "<!-- wp:corex/slide --><!-- wp:paragraph --><p>{$word}</p><!-- /wp:paragraph --><!-- /wp:corex/slide -->",
        $words,
    ));
}

/** @return list<bool> of each slide in order, whether a phone leaves it out */
function carouselSizesPastStack(string $html): array
{
    $past = [];
    $tags = new WP_HTML_Tag_Processor($html);
    while ($tags->next_tag(['class_name' => 'corex-carousel__slide'])) {
        $past[] = $tags->get_attribute('data-corex-carousel-past-stack') !== null;
    }

    return $past;
}

beforeEach(function () {
    // With an admin screen left by another test, WordPress loads no block's style where the block is drawn.
    $this->screen = $GLOBALS['current_screen'] ?? null;
    unset($GLOBALS['current_screen']);
    add_filter('should_load_block_assets_on_demand', '__return_true');
    wp_dequeue_style(CAROUSEL_SIZES_HANDLE);
    wp_deregister_style(CAROUSEL_SIZES_HANDLE);
});

afterEach(function () {
    if ($this->screen !== null) {
        $GLOBALS['current_screen'] = $this->screen;
    }
    remove_filter('should_load_block_assets_on_demand', '__return_true');
    wp_dequeue_style(CAROUSEL_SIZES_HANDLE);
    wp_deregister_style(CAROUSEL_SIZES_HANDLE);
});

it('FR-020: the sizes stand on the root beside what WordPress puts there', function () {
    $html = do_blocks(carouselSizesBlock(carouselSizesSlides(['One', 'Two', 'Three', 'Four', 'Five']), [
        'perView' => 4,
        'fitScreen' => true,
        'align' => 'wide',
        'style' => ['spacing' => ['padding' => ['top' => '1rem']]],
    ]));
    $root = new WP_HTML_Tag_Processor($html);
    $root->next_tag('SECTION');

    expect($root->get_attribute('class'))->toBe('corex-carousel corex-carousel--per-4 corex-carousel--kit corex-carousel--peek alignwide wp-block-corex-carousel')
        ->and($root->get_attribute('style'))->toContain('--corex-carousel-tablet:3;--corex-carousel-phone:1')
        ->and($root->get_attribute('style'))->toContain('padding-top:1rem');
});

it('FR-021: a count nobody set reaches the renderer as none', function () {
    expect(do_blocks(carouselSizesBlock(carouselSizesSlides(['One', 'Two']), ['perView' => 4])))
        ->toStartWith('<section class="corex-carousel corex-carousel--per-4 wp-block-corex-carousel" role="region"');
});

it('FR-020, FR-029, FR-091: only a carousel with sizes loads the rules for a tablet and a phone', function () {
    do_blocks(carouselSizesBlock(carouselSizesSlides(['One', 'Two']), ['perView' => 4, 'autoplay' => true]));
    expect(wp_style_is(CAROUSEL_SIZES_HANDLE, 'enqueued'))->toBeFalse();

    do_blocks(carouselSizesBlock(carouselSizesSlides(['One', 'Two']), ['perView' => 4, 'fitScreen' => true]));
    expect(wp_style_is(CAROUSEL_SIZES_HANDLE, 'enqueued'))->toBeTrue()
        ->and(wp_styles()->registered[CAROUSEL_SIZES_HANDLE]->src)->toEndWith('/assets/carousel-widths.css')
        ->and(is_file((string) wp_styles()->get_data(CAROUSEL_SIZES_HANDLE, 'path')))->toBeTrue();
});

it('FR-020, FR-081: a theme’s own widths are printed in place of CoreX’s', function () {
    $theme = static fn (WP_Theme_JSON_Data $json): WP_Theme_JSON_Data => $json->update_with([
        'version' => 3,
        'settings' => ['custom' => ['carousel' => ['tabletWidth' => '700px', 'desktopWidth' => '1300px']]],
    ]);
    add_filter('wp_theme_json_data_theme', $theme);
    wp_clean_theme_json_cache();
    try {
        do_blocks(carouselSizesBlock(carouselSizesSlides(['One', 'Two']), ['fitScreen' => true]));
        $printed = implode('', (array) wp_styles()->get_data(CAROUSEL_SIZES_HANDLE, 'after'));
    } finally {
        remove_filter('wp_theme_json_data_theme', $theme);
        wp_clean_theme_json_cache();
    }

    expect($printed)->toContain('@media (700px <= width < 1300px)')->not->toContain('782px');
});

it('FR-021a: a gallery’s images past those a phone stacks are marked', function () {
    $image = '<!-- wp:image --><figure class="wp-block-image"><img src="https://example.test/%d.jpg" alt=""/></figure><!-- /wp:image -->';
    $gallery = '<!-- wp:gallery --><figure class="wp-block-gallery has-nested-images columns-default is-cropped">'
        . sprintf($image, 1) . sprintf($image, 2) . sprintf($image, 3) . '</figure><!-- /wp:gallery -->';

    expect(carouselSizesPastStack(do_blocks(carouselSizesBlock($gallery, ['stackPhone' => 2]))))->toBe([false, false, true]);
});

it('FR-021a: a loop’s records past those a phone stacks are marked', function () {
    $ids = array_map(static fn (string $title): int => (int) wp_insert_post([
        'post_title' => $title,
        'post_status' => 'publish',
    ]), ['One', 'Two', 'Three']);
    $loop = '<!-- wp:query ' . wp_json_encode(['queryId' => 1, 'query' => ['perPage' => 3, 'postType' => 'post', 'order' => 'desc', 'orderBy' => 'date', 'sticky' => 'exclude', 'inherit' => false]])
        . ' --><div class="wp-block-query"><!-- wp:post-template --><!-- wp:post-title /--><!-- /wp:post-template --></div><!-- /wp:query -->';
    try {
        $html = do_blocks(carouselSizesBlock($loop, ['stackPhone' => 1]));
    } finally {
        array_map(static fn (int $id): mixed => wp_delete_post($id, true), $ids);
    }

    expect(carouselSizesPastStack($html))->toBe([false, true, true]);
});

it('FR-022a, FR-013: a gallery opens on the image chosen, which alone is marked, and one no visitor sees yet is lazy', function () {
    $image = '<!-- wp:image --><figure class="wp-block-image"><img src="https://example.test/%d.jpg" alt="" width="8" height="6"/></figure><!-- /wp:image -->';
    $gallery = '<!-- wp:gallery --><figure class="wp-block-gallery has-nested-images columns-default is-cropped">'
        . implode('', array_map(static fn (int $n): string => sprintf($image, $n), range(1, 6))) . '</figure><!-- /wp:gallery -->';
    $html = do_blocks(carouselSizesBlock($gallery, ['openingSlide' => 4]));
    $opening = $lazy = [];
    $tags = new WP_HTML_Tag_Processor($html);
    while ($tags->next_tag()) {
        if ($tags->has_class('corex-carousel__slide')) {
            $opening[] = $tags->has_class('is-opening');
        } elseif ($tags->get_tag() === 'IMG') {
            $lazy[] = $tags->get_attribute('loading') === 'lazy';
        }
    }

    expect($opening)->toBe([false, false, false, true, false, false])
        ->and([$lazy[0], $lazy[1], $lazy[5]])->toBe([true, true, true]);
});
