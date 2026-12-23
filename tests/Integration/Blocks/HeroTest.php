<?php

/**
 * The hero on real WordPress (spec 136 slice 9, User Story 7; FR-050 to FR-057; US-BLK-14): a hero that uses no new
 * setting prints today's markup but for the attributes of its picture; a picture of the library is printed from its
 * attachment; one picture of a page has the priority; a video is data beside its poster, and only a hero that has one
 * loads the view script and its style; and the slot holds only the blocks a site names.
 *
 * Each entry of a REST answer is a page of its own too: that needs a real request, so `hero.spec.js` reads it.
 *
 * `hero-before-slice-9.json` was captured from `do_blocks()` before slice 9.
 *
 * @package Corex\Tests\Integration\Blocks
 */

declare(strict_types=1);

use Corex\Boot;
use Corex\Ui\Blocks\BlockStyles;
use Corex\Ui\Blocks\HeroPriority;

/** @param array<string,mixed> $attributes */
function heroMarkup(array $attributes, string $inside = ''): string
{
    $set = $attributes === [] ? '' : serialize_block_attributes($attributes) . ' ';

    return do_blocks($inside === ''
        ? "<!-- wp:corex/hero {$set}/-->"
        : "<!-- wp:corex/hero {$set}-->{$inside}<!-- /wp:corex/hero -->");
}

/** The attributes of the first `<img>` of the markup, by name. */
function heroImageAttributes(string $markup): array
{
    $tags = new WP_HTML_Tag_Processor($markup);
    expect($tags->next_tag('img'))->toBeTrue();
    $attributes = [];
    foreach ($tags->get_attribute_names_with_prefix('') as $name) {
        $attributes[$name] = $tags->get_attribute($name);
    }

    return $attributes;
}

beforeEach(function () {
    Boot::app();
    // Each test is a page of its own.
    $this->newPage = fn (): mixed => Boot::app()->container()->make(HeroPriority::class)->onPageStart();
    ($this->newPage)();
    wp_high_priority_element_flag(true);
    $this->files = [];
    $this->attachment = 0;
    // A picture of the library with one smaller size, 1200 by 600, its size file beside it.
    $this->upload = function (): int {
        $uploads = wp_upload_dir();
        $name = 'corex-hero-' . bin2hex(random_bytes(4));
        $file = $uploads['path'] . "/{$name}.jpg";
        $picture = imagecreatetruecolor(1200, 600);
        imagejpeg($picture, $file, 60);
        $this->files = [$file];
        $this->attachment = (int) wp_insert_attachment(['post_mime_type' => 'image/jpeg', 'post_title' => $name, 'post_status' => 'inherit'], $file);
        wp_update_attachment_metadata($this->attachment, [
            'width' => 1200,
            'height' => 600,
            'file' => _wp_relative_upload_path($file),
            'sizes' => ['medium' => ['file' => "{$name}-300x150.jpg", 'width' => 300, 'height' => 150, 'mime-type' => 'image/jpeg']],
        ]);

        return $this->attachment;
    };
});

afterEach(function () {
    if ($this->attachment > 0) {
        wp_delete_attachment($this->attachment, true);
    }
    array_map(static fn (string $file) => is_file($file) && unlink($file), $this->files);
});

it('FR-050, FR-052, FR-057: with no new setting prints today\'s markup, but for the attributes of its picture', function (array $before) {
    $withoutPicture = static fn (string $markup): string => (string) preg_replace('~<img [^>]*>~', '<img>', $markup);
    $markup = heroMarkup($before['attributes']);

    expect($withoutPicture($markup))->toBe($withoutPicture($before['markup']));
    if (str_contains($before['markup'], '<img')) {
        $was = heroImageAttributes($before['markup']);
        expect(array_diff_assoc(heroImageAttributes($markup), $was))->toBe(['fetchpriority' => 'high'])
            ->and(array_diff_assoc($was, heroImageAttributes($markup)))->toBe(['loading' => 'lazy']);
    }
})->with(fn (): array => array_column(array_map(
    static fn (array $before): array => [$before['name'], [$before]],
    json_decode((string) file_get_contents(dirname(__DIR__, 2) . '/Fixtures/Blocks/hero-before-slice-9.json'), true),
), 1, 0));

it('FR-052, FR-053: the first picture of a page has the priority, and each is printed from its attachment', function () {
    $id = ($this->upload)();
    $url = (string) wp_get_attachment_url($id);
    $hero = ['title' => 'T', 'image' => ['id' => $id, 'url' => $url, 'alt' => 'A view']];
    $first = heroImageAttributes(heroMarkup($hero));
    $second = heroImageAttributes(heroMarkup(['layout' => 'split'] + $hero));

    expect($first)->toMatchArray([
        'width' => '1200', 'height' => '600', 'src' => $url, 'class' => 'corex-hero__bg', 'alt' => 'A view',
        'sizes' => 'max(100vw, 150vh)', 'fetchpriority' => 'high', 'decoding' => 'async',
    ])->not->toHaveKey('loading')
        ->and($first['srcset'])->toContain('300w')->toContain('1200w')
        ->and($second)->toMatchArray([
            'class' => 'corex-hero__image', 'loading' => 'lazy', 'sizes' => '(min-width: 928px) 864px, 150vw',
        ])->not->toHaveKey('fetchpriority')
        // No image after it takes the priority: WordPress's own turn is spent.
        ->and(wp_high_priority_element_flag())->toBeFalse();

    ($this->newPage)();
    expect(heroImageAttributes(heroMarkup($hero)))->toHaveKey('fetchpriority');
});

it('FR-052: WordPress\'s later pass over the content leaves a hero\'s sizes as they are', function () {
    $id = ($this->upload)();
    $hero = ['title' => 'T', 'image' => ['id' => $id, 'url' => wp_get_attachment_url($id), 'alt' => '']];
    heroMarkup($hero);

    expect(heroImageAttributes(wp_filter_content_tags(heroMarkup($hero), 'the_content'))['sizes'])->toBe('max(100vw, 150vh)');
});

it('FR-052: an id that is another picture here, as an import leaves it, is not printed', function () {
    $id = ($this->upload)();

    expect(heroImageAttributes(heroMarkup(['title' => 'T', 'image' => ['id' => $id, 'url' => 'https://example.test/other.jpg', 'alt' => '']])))
        ->toMatchArray(['src' => 'https://example.test/other.jpg'])
        ->not->toHaveKey('srcset');
});

it('FR-052, FR-053: with Corex Media the WebP is served beside the same image, its sizes and priority kept', function () {
    $id = ($this->upload)();
    $webp = str_replace('.jpg', '.webp', $this->files[0]);
    file_put_contents($webp, 'RIFF');
    $this->files[] = $webp;
    $hero = ['title' => 'T', 'image' => ['id' => $id, 'url' => wp_get_attachment_url($id), 'alt' => '']];
    $markup = heroMarkup($hero);

    expect($markup)->toContain('<picture><source type="image/webp" srcset="' . str_replace('.jpg', '.webp', (string) wp_get_attachment_url($id)) . '" /><img ')
        ->and(heroImageAttributes($markup))->toHaveKeys(['srcset', 'width', 'height', 'sizes', 'fetchpriority']);

    update_post_meta($id, '_corex_webp', ['active_for_delivery' => false]);
    ($this->newPage)();
    expect(heroMarkup($hero))->not->toContain('<picture>');
});

it('FR-054: under a scrim the page loads the sheet of the dark band it is drawn as', function () {
    wp_dequeue_style(BlockStyles::BANDS_HANDLE);
    $markup = heroMarkup(['title' => 'T', 'scrim' => 'light', 'image' => ['url' => 'https://example.test/a.jpg']]);

    expect($markup)->toContain('class="corex-hero corex-hero--kit corex-hero--scrim is-style-corex-band-dark ')
        ->and(wp_style_is(BlockStyles::BANDS_HANDLE, 'enqueued'))->toBeTrue();
});

it('FR-055: a video\'s poster is the page\'s first picture, printed from its attachment, and its addresses are data', function () {
    $id = ($this->upload)();
    $markup = heroMarkup([
        'title' => 'T',
        'image' => ['id' => $id, 'url' => wp_get_attachment_url($id), 'alt' => 'A view'],
        'videoWebm' => 'https://example.test/a.webm?x=1&y="2"',
        'videoMp4' => 'javascript:alert(1)',
        'anchor' => 'top',
    ]);
    $tags = new WP_HTML_Tag_Processor($markup);
    $tags->next_tag('section');

    expect($tags->get_attribute('data-corex-hero-webm'))->toBe('https://example.test/a.webm?x=1&y=2')
        ->and($tags->get_attribute('data-corex-hero-mp4'))->toBeNull()
        ->and($tags->has_class('corex-hero--video'))->toBeTrue()
        ->and($markup)->not->toContain('<video')
        ->and(heroImageAttributes($markup))->toMatchArray(['fetchpriority' => 'high', 'width' => '1200', 'class' => 'corex-hero__bg']);
});

it('FR-056: only a hero with a video that will be drawn loads the view script, in the site\'s language', function () {
    // The name WordPress gives the file `block.json` names, built or not.
    $handle = generate_block_asset_handle('corex/hero', 'viewScript');
    $picture = ['image' => ['url' => 'https://example.test/a.jpg']];
    $video = ['videoMp4' => 'https://example.test/a.mp4'];
    $isLoaded = static function (array $attributes) use ($handle): bool {
        wp_dequeue_script($handle);
        heroMarkup(['title' => 'T'] + $attributes);

        return wp_script_is($handle, 'enqueued');
    };

    expect(array_map($isLoaded, [[], $picture, $video, $picture + $video, ['layout' => 'split'] + $picture + $video]))
        ->toBe([false, false, false, true, true])
        ->and(wp_scripts()->registered[$handle]->src)->toEndWith('/hero/view.js')
        ->and(wp_scripts()->registered[$handle]->textdomain)->toBe('corex');
});

it('FR-056: only a hero with a video loads the video\'s style, after the hero\'s own, and the editor always has it', function () {
    $handle = generate_block_asset_handle('corex/hero', 'viewStyle');
    $hero = WP_Block_Type_Registry::get_instance()->get_registered('corex/hero');
    $picture = ['title' => 'T', 'image' => ['url' => 'https://example.test/a.jpg']];
    $styles = wp_styles();
    $queue = $styles->queue;

    $styles->queue = [];
    heroMarkup($picture);
    expect($styles->queue)->not->toContain($handle);

    $styles->queue = [];
    heroMarkup($picture + ['videoMp4' => 'https://example.test/a.mp4']);
    expect(array_values(array_intersect($styles->queue, ['corex-hero-style', $handle])))->toBe(['corex-hero-style', $handle])
        ->and($styles->registered)->toHaveKey($handle)
        ->and($hero->view_style_handles)->toBe([])
        ->and($hero->editor_style_handles)->toContain($handle);
    $styles->queue = $queue;
});

it('FR-056: a view script a site gives the hero loads for every hero, whether its filter runs before CoreX\'s or after', function (int $priority) {
    $settings = ['view_script_handles' => ['corex-hero-view-script']];
    $added = static fn (array $args, string $name): array => $name === 'corex/hero'
        ? ['view_script_handles' => [...$args['view_script_handles'], 'site-hero']] + $args
        : $args;
    add_filter('register_block_type_args', $added, $priority, 2);
    $hero = new WP_Block_Type('corex/hero', $settings);
    remove_filter('register_block_type_args', $added, $priority);

    expect($hero->view_script_handles)->toBe(['site-hero']);
})->with(['before' => [5], 'after' => [20]]);

it('FR-057: a hero saved with a block in its slot draws the block in place of the title, under the scrim', function () {
    $markup = heroMarkup(
        ['title' => 'Hidden', 'eyebrow' => 'New', 'scrim' => 'light', 'image' => ['url' => 'https://example.test/a.jpg']],
        '<!-- wp:heading {"level":1} --><h1 class="wp-block-heading">Scene</h1><!-- /wp:heading -->',
    );

    expect($markup)->toMatch('~corex-hero__scrim--light"></div><div class="corex-hero__inner"><p class="corex-hero__eyebrow">New</p><div class="corex-hero__slot"><h1 class="wp-block-heading">Scene</h1></div></div>~')
        ->not->toContain('Hidden');
});

it('FR-057: no block may go in the slot until a site names one', function () {
    $hero = WP_Block_Type_Registry::get_instance()->get_registered('corex/hero');
    expect($hero->allowed_blocks)->toBe([]);

    // As the guide has a site do it: the filter runs when a block is registered.
    $named = static function (array $args, string $name): array {
        return $name === 'corex/hero' ? ['allowed_blocks' => ['acme/scene']] + $args : $args;
    };
    add_filter('register_block_type_args', $named, 10, 2);
    $again = new WP_Block_Type('corex/hero', ['allowed_blocks' => []]);
    remove_filter('register_block_type_args', $named, 10);

    expect($again->allowed_blocks)->toBe(['acme/scene']);
});
