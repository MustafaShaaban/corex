<?php

/**
 * Unit tests for the renderer of corex/hero with a setting of spec 136 slice 9a in use (User Story 7; FR-050 to
 * FR-054 and FR-057; designs D-3 and D-3a): Split, text at the start, a scrim, a second action, and blocks in its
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
use Corex\Ui\Blocks\InnerContent;

const HERO_WORDS = ['eyebrow' => 'New', 'title' => 'Build', 'subtitle' => 'Text', 'ctaText' => 'Go', 'ctaUrl' => '/go'];
const HERO_PICTURE = ['image' => ['url' => 'https://example.test/a.jpg', 'alt' => 'A view']];
const HERO_SECOND = ['secondText' => 'See <work>', 'secondUrl' => '/work'];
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
    if (! defined('COREX_UI_VERSION')) {
        define('COREX_UI_VERSION', 'test');
    }
    $this->renderer = new HeroRenderer(new HeroImage(new HeroPriority()), new InnerContent(), new BlockStyles('', ''));
    $this->draw = fn (array $attributes): string => $this->renderer->render($attributes, '', (object) []);
    $this->holding = fn (array $attributes, string $drawn): string => $this->renderer->render(
        $attributes,
        $drawn,
        (object) ['inner_blocks' => [(object) []]],
    );
    $this->rootClass = fn (string $html): string => preg_match('/^<section class="([^"]*)"/', $html, $found) === 1 ? $found[1] : '';
});

it('FR-050 to FR-054: draws the tree of each way to set it', function (array $variant) {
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
