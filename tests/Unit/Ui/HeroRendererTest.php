<?php

/**
<<<<<<< HEAD
 * Unit tests for the renderer of corex/hero with a setting of spec 136 slice 9 in use (User Story 7; FR-050 to
 * FR-057; designs D-3 and D-3a): Split, text at the start, a scrim, a second action, a video, and blocks in its
=======
 * Unit tests for the renderer of corex/hero with a setting of spec 136 slice 9a in use (User Story 7; FR-050 to
 * FR-054 and FR-057; designs D-3 and D-3a): Split, text at the start, a scrim, a second action, and blocks in its
>>>>>>> origin/main
 * slot. What a hero with none of them prints is compared with today's in
 * `tests/Integration/Blocks/HeroTest.php`; the picture's attributes are `HeroImageTest`'s.
 *
 * @package Corex\Tests\Unit\Ui
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Tests\Support\ParityTree;
use Corex\Ui\Blocks\BlockStyles;
use Corex\Ui\Blocks\HeroImage;
use Corex\Ui\Blocks\HeroPriority;
use Corex\Ui\Blocks\HeroRenderer;
<<<<<<< HEAD
use Corex\Ui\Blocks\HeroVideo;
=======
>>>>>>> origin/main
use Corex\Ui\Blocks\InnerContent;

const HERO_WORDS = ['eyebrow' => 'New', 'title' => 'Build', 'subtitle' => 'Text', 'ctaText' => 'Go', 'ctaUrl' => '/go'];
const HERO_PICTURE = ['image' => ['url' => 'https://example.test/a.jpg', 'alt' => 'A view']];
const HERO_SECOND = ['secondText' => 'See <work>', 'secondUrl' => '/work'];
<<<<<<< HEAD
const HERO_FOOTAGE = ['videoWebm' => 'https://example.test/a.webm', 'videoMp4' => 'https://example.test/a.mp4'];
=======
>>>>>>> origin/main
const HERO_BAND = 'is-style-corex-band-dark';

beforeEach(function () {
    Functions\when('esc_html')->alias(fn ($s) => htmlspecialchars((string) $s, ENT_QUOTES));
    Functions\when('esc_attr')->alias(fn ($s) => htmlspecialchars((string) $s, ENT_QUOTES));
    Functions\when('esc_url')->returnArg();
    Functions\when('wp_kses_post')->alias(fn ($s) => '[scrubbed]' . $s);
    Functions\when('wp_high_priority_element_flag')->justReturn(false);
    Functions\when('__')->returnArg();
    Functions\when('wp_register_style')->justReturn(true);
    Functions\when('register_block_style')->justReturn(true);
    // The theme's custom colours: with `band` among them it can draw the bands.
    $this->colours = ['band' => '#14151a'];
    Functions\when('wp_get_global_settings')->alias(fn (): array => $this->colours);
    $this->loaded = [];
    Functions\when('wp_enqueue_style')->alias(function (string $handle): void {
        $this->loaded[] = $handle;
    });
<<<<<<< HEAD
    $this->scripts = [];
    Functions\when('wp_enqueue_script')->alias(function (string $handle): void {
        $this->scripts[] = $handle;
    });
    Functions\when('wp_set_script_translations')->justReturn(true);
    if (! defined('COREX_UI_VERSION')) {
        define('COREX_UI_VERSION', 'test');
    }
    $video = new HeroVideo();
    // As WordPress hands the block's settings on when it registers it.
    $this->type = $video->keepScript(['view_script_handles' => ['corex-hero-view-script'], 'title' => 'Hero'], 'corex/hero');
    $this->renderer = new HeroRenderer(new HeroImage(new HeroPriority()), new InnerContent(), new BlockStyles('', ''), $video);
=======
    if (! defined('COREX_UI_VERSION')) {
        define('COREX_UI_VERSION', 'test');
    }
    $this->renderer = new HeroRenderer(new HeroImage(new HeroPriority()), new InnerContent(), new BlockStyles('', ''));
>>>>>>> origin/main
    $this->draw = fn (array $attributes): string => $this->renderer->render($attributes, '', (object) []);
    $this->holding = fn (array $attributes, string $drawn): string => $this->renderer->render(
        $attributes,
        $drawn,
        (object) ['inner_blocks' => [(object) []]],
    );
    $this->rootClass = fn (string $html): string => preg_match('/^<section class="([^"]*)"/', $html, $found) === 1 ? $found[1] : '';
});

<<<<<<< HEAD
it('FR-050 to FR-055: draws the tree of each way to set it', function (array $variant) {
=======
it('FR-050 to FR-054: draws the tree of each way to set it', function (array $variant) {
>>>>>>> origin/main
    $page = ParityTree::fromMarkup(($this->draw)($variant['attributes']), 'corex-hero');

    expect($page['tree'])->toBe(ParityTree::normalize($variant['tree']));
})->with(fn (): array => array_column(array_map(
    static fn (array $variant): array => [$variant['name'], [$variant]],
    json_decode((string) file_get_contents(dirname(__DIR__, 2) . '/Fixtures/Blocks/hero-variants.json'), true),
), 1, 0));

it('FR-050: takes the kit\'s look only when a new setting is in use', function (array $set, bool $isKit) {
    expect(str_contains(($this->rootClass)(($this->draw)($set + HERO_WORDS)), 'corex-hero--kit'))->toBe($isKit);
})->with([
    'nothing set' => [[], false],
    'every setting at its default' => [['layout' => 'centered', 'textAlign' => 'center', 'scrim' => 'none', 'secondStyle' => 'none'], false],
    'settings it does not know' => [['layout' => 'x', 'textAlign' => 1, 'scrim' => 'light"', 'secondStyle' => []] + HERO_PICTURE, false],
    'a picture alone' => [HERO_PICTURE, false],
    'a scrim with no picture to cover' => [['scrim' => 'light'], false],
    'words of a second action it is not set to show' => [HERO_SECOND, false],
    'Split' => [['layout' => 'split'], true],
    'text at the start' => [['textAlign' => 'start'], true],
    'a scrim' => [['scrim' => 'light'] + HERO_PICTURE, true],
    'a second action' => [['secondStyle' => 'link'], true],
<<<<<<< HEAD
    'a video over its poster' => [HERO_FOOTAGE + HERO_PICTURE, true],
    'a video with no poster' => [HERO_FOOTAGE, false],
=======
>>>>>>> origin/main
]);

it('FR-051: draws each action only when its words and its address are set', function (array $set, bool $first, bool $second) {
    $html = ($this->draw)($set + ['title' => 'T', 'secondStyle' => 'outline']);

    expect(str_contains($html, 'corex-hero__cta'))->toBe($first)
        ->and(str_contains($html, 'corex-hero__second'))->toBe($second)
        ->and(str_contains($html, 'corex-hero__actions'))->toBe($first || $second);
})->with([
    'none' => [[], false, false],
    'both' => [HERO_WORDS + HERO_SECOND, true, true],
    'the second alone' => [HERO_SECOND, false, true],
    'the second with no address' => [['secondText' => 'Work', 'secondUrl' => ' '] + HERO_WORDS, true, false],
    'the second with no words' => [['secondText' => ' ', 'secondUrl' => '/work'] + HERO_WORDS, true, false],
    'the first with no address' => [['ctaUrl' => ''] + HERO_WORDS + HERO_SECOND, false, true],
]);

it('FR-051: the second action is the kit\'s outline button or its text link, its words escaped', function () {
    expect(($this->draw)(['secondStyle' => 'outline'] + HERO_WORDS + HERO_SECOND))
        ->toContain('<a class="wp-element-button corex-hero__cta" href="/go">[scrubbed]Go</a>'
            . '<a class="wp-element-button is-style-corex-secondary corex-hero__second" href="/work">See &lt;work&gt;</a>')
        ->and(($this->draw)(['secondStyle' => 'link'] + HERO_WORDS + HERO_SECOND))
        ->toContain('<a class="corex-hero__link" href="/work">See &lt;work&gt;</a>');
});

it('FR-051: an action whose address is not allowed is not drawn', function (array $set) {
    Functions\when('esc_url')->alias(fn (string $url): string => str_starts_with($url, 'javascript:') ? '' : $url);

    expect(($this->draw)($set + ['title' => 'T'] + HERO_WORDS + HERO_SECOND))->not->toContain('href=""')
        ->toContain('corex-hero__title');
})->with([
    'the first' => [['ctaUrl' => 'javascript:alert(1)']],
    'both' => [['ctaUrl' => 'javascript:alert(1)', 'secondUrl' => 'javascript:alert(1)', 'secondStyle' => 'link']],
]);

it('FR-054: under each scrim it is the dark band, and the band\'s sheet is loaded', function (string $scrim) {
    $html = ($this->draw)(['scrim' => $scrim] + HERO_WORDS + HERO_PICTURE);

    expect(($this->rootClass)($html))->toBe('corex-hero corex-hero--kit corex-hero--scrim ' . HERO_BAND)
        ->and($html)->toMatch('~<img [^>]*><div class="corex-hero__scrim corex-hero__scrim--' . $scrim . '"></div><div class="corex-hero__inner">~')
        ->and($this->loaded)->toBe([BlockStyles::BANDS_HANDLE]);
})->with(['light', 'medium', 'strong']);

it('FR-054: under a theme that cannot draw the bands a scrim names none', function () {
    $this->colours = [];

    expect(($this->rootClass)(($this->draw)(['scrim' => 'light'] + HERO_WORDS + HERO_PICTURE)))
        ->toBe('corex-hero corex-hero--kit corex-hero--scrim')
        ->and($this->loaded)->toBe([]);
});

it('FR-054: with no scrim, or in Split, no band is asked for', function (array $set) {
    expect(($this->rootClass)(($this->draw)($set + HERO_WORDS + HERO_PICTURE)))->not->toContain(HERO_BAND)
        ->and($this->loaded)->toBe([]);
})->with(['no scrim' => [['textAlign' => 'start']], 'Split' => [['layout' => 'split', 'scrim' => 'strong']]]);

it('FR-050: Split with no picture draws its text and no frame', function () {
    expect(($this->draw)(['layout' => 'split'] + HERO_WORDS))
        ->toContain('corex-hero__split')
        ->not->toContain('corex-hero__media');
});

it('FR-057: what a block drew takes the place of the title and the text, under the eyebrow and over the actions', function (array $set, string $before) {
    $drawn = '<h2 class="scenes">Scene one</h2>';
    $html = ($this->holding)($set + HERO_WORDS + HERO_PICTURE, $drawn);

    expect($html)->toContain('<p class="corex-hero__eyebrow">[scrubbed]New</p><div class="corex-hero__slot">' . $drawn
        . '</div><div class="corex-hero__actions">')
        ->toContain($before)
        ->not->toContain('corex-hero__title')
        ->not->toContain('corex-hero__subtitle')
        ->and(($this->rootClass)($html))->toContain('corex-hero--kit');
})->with([
    'Centred, no scrim' => [[], '<div class="corex-hero__inner">'],
    'under a scrim' => [['scrim' => 'light'], '<div class="corex-hero__scrim corex-hero__scrim--light"></div><div class="corex-hero__inner">'],
    'Split' => [['layout' => 'split'], '<div class="corex-hero__split"><div class="corex-hero__inner">'],
]);

it('FR-057: a hero with no title and a block in its slot is drawn', function () {
    expect(($this->holding)([], '<h1>Scene</h1>'))->toContain('<div class="corex-hero__slot"><h1>Scene</h1></div>');
});

it('FR-057: an empty slot changes nothing', function (string $drawn) {
    expect(($this->holding)(HERO_WORDS, $drawn))->toBe(($this->draw)(HERO_WORDS))
        ->and(($this->holding)(['title' => ''] + HERO_WORDS, $drawn))->toBe('');
})->with(['nothing drawn' => [''], 'a blank paragraph' => ["<p>&nbsp;</p>\n"]]);
<<<<<<< HEAD

it('FR-055: prints the poster as its picture and the video\'s addresses as data, never a video element', function (array $set, string $data) {
    $html = ($this->draw)($set + HERO_WORDS + HERO_PICTURE);

    expect($html)->toMatch('~^<section class="[^"]*"' . preg_quote($data, '~') . '>~')
        ->toContain('src="https://example.test/a.jpg" alt="A view" fetchpriority="high"')
        ->not->toContain('<video')
        ->not->toContain('<button');
})->with([
    'both formats' => [HERO_FOOTAGE, ' data-corex-hero-webm="https://example.test/a.webm" data-corex-hero-mp4="https://example.test/a.mp4"'],
    'WebM alone' => [['videoWebm' => 'https://example.test/a.webm'], ' data-corex-hero-webm="https://example.test/a.webm"'],
    'MP4 alone' => [['videoMp4' => 'https://example.test/a.mp4'], ' data-corex-hero-mp4="https://example.test/a.mp4"'],
    'in Split' => [['layout' => 'split', 'videoMp4' => 'https://example.test/a.mp4'], ' data-corex-hero-mp4="https://example.test/a.mp4"'],
]);

it('FR-055: a video that will not be drawn prints nothing and loads no script', function (array $set) {
    Functions\when('esc_url')->alias(fn (string $url, ?array $protocols = null): string => preg_match('~^https?://~', $url) === 1 ? $url : '');

    expect(($this->draw)($set + HERO_WORDS))->toStartWith('<section class="corex-hero"><')
        ->and($this->scripts)->toBe([]);
})->with([
    'no poster' => [HERO_FOOTAGE],
    'a poster with no address' => [HERO_FOOTAGE + ['image' => ['id' => 4]]],
    'no address' => [['videoWebm' => ' ', 'videoMp4' => ''] + HERO_PICTURE],
    'an address that is not of the web' => [['videoWebm' => 'javascript:alert(1)', 'videoMp4' => 'data:video/mp4,x'] + HERO_PICTURE],
    'a value that is no address' => [['videoWebm' => ['a'], 'videoMp4' => 4] + HERO_PICTURE],
]);

it('FR-055: asks for a web address, and for no other kind', function () {
    $asked = [];
    Functions\when('esc_url')->alias(function (string $url, ?array $protocols = null) use (&$asked): string {
        $asked[$url] = $protocols;

        return $url;
    });
    ($this->draw)(HERO_FOOTAGE + HERO_WORDS + HERO_PICTURE);

    expect($asked)->toMatchArray(array_fill_keys(HERO_FOOTAGE, ['http', 'https']));
});

it('FR-055, D-3: a hero with its video behind the text keeps room for the button, and one in Split does not', function () {
    expect(($this->rootClass)(($this->draw)(HERO_FOOTAGE + HERO_WORDS + HERO_PICTURE)))->toBe('corex-hero corex-hero--kit corex-hero--video')
        ->and(($this->rootClass)(($this->draw)(['layout' => 'split'] + HERO_FOOTAGE + HERO_WORDS + HERO_PICTURE)))->toBe('corex-hero corex-hero--kit corex-hero--split');
});

it('FR-056: WordPress is given no view script to load for every hero; the renderer loads it for one with a video', function () {
    expect($this->type)->toBe(['view_script_handles' => [], 'title' => 'Hero']);

    ($this->draw)(HERO_WORDS + HERO_PICTURE);
    expect($this->scripts)->toBe([]);

    ($this->draw)(HERO_FOOTAGE + HERO_WORDS + HERO_PICTURE);
    expect($this->scripts)->toBe(['corex-hero-view-script']);
});

it('FR-056: another block keeps its view script', function () {
    $args = ['view_script_handles' => ['corex-tabs-view-script']];

    expect((new HeroVideo())->keepScript($args, 'corex/tabs'))->toBe($args);
});
=======
>>>>>>> origin/main
