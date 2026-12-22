<?php

/**
 * Unit tests for the hero's picture (spec 136 slice 9a, FR-052 and FR-053; US-BLK-14): which hero of a page takes
 * the priority, what each prints, and when an image is printed from its attachment. WordPress's own markup for an
 * attachment and Corex Media's filter are read in `tests/Integration/Blocks/HeroTest.php`.
 *
 * @package Corex\Tests\Unit\Ui
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Ui\Blocks\HeroImage;
use Corex\Ui\Blocks\HeroPriority;

beforeEach(function () {
    Functions\when('esc_attr')->returnArg();
    Functions\when('esc_url')->returnArg();
    $this->flags = [];
    Functions\when('wp_high_priority_element_flag')->alias(function (?bool $value = null): bool {
        $this->flags[] = $value;

        return false;
    });
    // The library: attachment 7 is a.jpg, 2400 by 1200.
    Functions\when('wp_get_attachment_metadata')->alias(
        fn (int $id): array|false => $id === 7 ? ['width' => 2400, 'height' => 1200, 'file' => '2026/12/a.jpg'] : false,
    );
    Functions\when('wp_image_file_matches_image_meta')->alias(
        fn (string $url, array $meta): bool => str_ends_with($url, $meta['file']),
    );
    Functions\when('wp_get_attachment_url')->justReturn('https://example.test/uploads/2026/12/a.jpg');
    $this->printed = [];
    Functions\when('wp_get_attachment_image')->alias(function (int $id, string $size, bool $icon, array $attributes): string {
        $this->printed[] = [$id, $size, $attributes];

        return '<img from="library">';
    });
    $this->priority = new HeroPriority();
    $this->image = new HeroImage($this->priority);
    $this->address = ['url' => 'https://example.test/b.jpg', 'alt' => 'A view'];
    $this->library = ['id' => 7, 'url' => 'https://old.test/uploads/2026/12/a.jpg', 'alt' => 'A view'];
});

it('FR-053: the first picture has the priority and is not lazy; the next is lazy and has none', function () {
    $img = '<img class="corex-hero__bg" src="https://example.test/b.jpg" alt="A view" %s decoding="async" />';

    expect($this->image->behind($this->address))->toBe(sprintf($img, 'fetchpriority="high"'))
        ->and($this->flags)->toBe([false])
        ->and($this->image->behind($this->address))->toBe(sprintf($img, 'loading="lazy"'))
        ->and($this->flags)->toBe([false]);
});

it('FR-053: a hero with no picture does not take the turn', function (mixed $none) {
    expect($this->image->behind($none))->toBe('')
        ->and($this->image->beside($this->address))->toContain('fetchpriority="high"');
})->with([[null], [[]], ['x'], [['url' => ' ']], [['id' => 7]]]);

it('FR-053: each page has a first hero, and each entry of a REST answer, but not a loop inside one', function (string $start, bool $isRest, bool $isInside, bool $isFirst) {
    Functions\when('wp_is_serving_rest_request')->justReturn($isRest);
    Functions\when('doing_filter')->alias(fn (string $hook): bool => $hook === 'the_content' && $isInside);
    $this->image->behind($this->address);

    expect($this->priority->{$start}('passed on'))->toBe('passed on')
        ->and(str_contains($this->image->behind($this->address), 'fetchpriority="high"'))->toBe($isFirst);
})->with([
    'a page starts' => ['onPageStart', false, false, true],
    'an entry of a REST answer is set up' => ['onPostSetup', true, false, true],
    'an entry of a loop inside an entry of a REST answer' => ['onPostSetup', true, true, false],
    'an entry of a query on a page is set up' => ['onPostSetup', false, false, false],
]);

it('FR-053: what is drawn inside the head is forgotten, and what was drawn before it is not', function (bool $isTaken) {
    if ($isTaken) {
        $this->image->behind($this->address);
    }
    $this->priority->onHeadStart();
    $this->image->behind($this->address);
    $this->priority->onHeadEnd();

    expect(str_contains($this->image->behind($this->address), 'fetchpriority="high"'))->toBe(! $isTaken);
})->with(['a block theme, its template drawn before the head' => [true], 'a theme that prints its content after it' => [false]]);

it('FR-053: listens for the start of a page, for its head and for each entry', function () {
    $this->priority->register();

    expect(has_filter('template_include', [$this->priority, 'onPageStart']))->toBe(PHP_INT_MAX)
        ->and(has_action('wp_head', [$this->priority, 'onHeadStart']))->toBe(PHP_INT_MIN)
        ->and(has_action('wp_head', [$this->priority, 'onHeadEnd']))->toBe(PHP_INT_MAX)
        ->and(has_action('the_post', [$this->priority, 'onPostSetup']))->toBe(10);
});

it('FR-052: a picture of the library is printed from its attachment, with the sizes its place asks for', function (string $place, string $class, string $sizes) {
    expect($this->image->{$place}($this->library))->toBe('<img from="library">')
        ->and($this->printed)->toBe([[7, 'full', [
            'class' => $class,
            'alt' => 'A view',
            'sizes' => $sizes,
            'decoding' => 'async',
            'loading' => false,
            'fetchpriority' => 'high',
        ]]]);

    $this->image->{$place}($this->library);
    expect($this->printed[1][2]['loading'])->toBe('lazy')
        ->and($this->printed[1][2])->not->toHaveKey('fetchpriority');
})->with([
    // Twice as wide as it is tall: behind a tall hero, and in a 4 by 3 frame, it is drawn wider than its box.
    'behind the text' => ['behind', 'corex-hero__bg', 'max(100vw, 150vh)'],
    'beside the text' => ['beside', 'corex-hero__image', '(min-width: 928px) 864px, 150vw'],
]);

it('FR-052: a later picture keeps its sizes, to which WordPress adds the width of its box, and no other image\'s change', function () {
    Functions\when('wp_get_attachment_image')->justReturn('<img class="corex-hero__bg" sizes="auto, max(100vw, 150vh)">');
    $this->image->register();

    expect($this->image->behind($this->library))->toBe('<img class="corex-hero__bg" sizes="max(100vw, 150vh)">')
        ->and(has_filter('wp_content_img_tag', [$this->image, 'ownSizes']))->toBe(10)
        ->and($this->image->ownSizes('<img class="wp-image-7" sizes="auto, 100vw">'))->toBe('<img class="wp-image-7" sizes="auto, 100vw">')
        ->and($this->image->ownSizes(null))->toBeNull();
});

it('FR-052: an address with no attachment, or whose id is another picture, is drawn from the address', function (array $image) {
    expect($this->image->behind($image))->toContain('src="' . $image['url'] . '"')
        ->and($this->printed)->toBe([]);
})->with([
    'no id' => [['url' => 'https://example.test/b.jpg']],
    'an attachment that is gone' => [['id' => 99, 'url' => 'https://example.test/b.jpg']],
    'the id of another picture, as an import leaves it' => [['id' => 7, 'url' => 'https://example.test/b.jpg']],
]);

it('FR-052: an attachment WordPress prints nothing for is drawn from the address', function () {
    Functions\when('wp_get_attachment_image')->justReturn('');

    expect($this->image->behind($this->library))->toContain('src="' . $this->library['url'] . '"');
});

it('FR-052: Corex Media\'s filter is given the picture, its address, its attachment and its priority', function () {
    $seen = [];
    Functions\when('apply_filters')->alias(function (string $hook, string $img, array $about) use (&$seen): string {
        $seen[] = [$hook, $img, $about];

        return '<picture>' . $img . '</picture>';
    });

    expect($this->image->behind($this->library))->toBe('<picture><img from="library"></picture>');
    $this->image->behind($this->address);

    expect($seen)->toBe([
        ['corex_media_optimize_image', '<img from="library">', [
            'url' => 'https://example.test/uploads/2026/12/a.jpg', 'alt' => 'A view', 'class' => 'corex-hero__bg',
            'loading' => 'eager', 'lcp' => true, 'attachment' => 7,
        ]],
        ['corex_media_optimize_image', '<img class="corex-hero__bg" src="https://example.test/b.jpg" alt="A view" loading="lazy" decoding="async" />', [
            'url' => 'https://example.test/b.jpg', 'alt' => 'A view', 'class' => 'corex-hero__bg',
            'loading' => 'lazy', 'lcp' => false, 'attachment' => 0,
        ]],
    ]);
});
