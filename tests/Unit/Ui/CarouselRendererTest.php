<?php

/**
 * Unit tests for the corex/carousel renderer (spec 068, US9 / FR-154, FR-162; spec 136 slice 7, FR-036,
 * FR-039): the scroll-snap slider primitive, a region with a swipeable, keyboard-scrollable viewport of
 * labelled slides plus real prev/next/dot buttons, configurable per-view (1 to 6), opt-in autoplay,
 * escaped and token-only. Its slides are `corex/slide` blocks; a carousel saved in the old shape (its
 * slides' text in `slides`, no inner blocks) prints the same markup from that attribute. Its sizes on each screen are
 * spec 149's (slice 3), and one saved before them prints what it printed.
 *
 * @package Corex\Tests\Unit\Ui
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Ui\Blocks\CarouselControls;
use Corex\Ui\Blocks\CarouselOptions;
use Corex\Ui\Blocks\CarouselRenderer;
use Corex\Ui\Blocks\CarouselRow;
use Corex\Ui\Blocks\CarouselSizes;
use Corex\Ui\Blocks\CarouselSlideMarkup;
use Corex\Ui\Blocks\CarouselSources;
use Corex\Ui\Blocks\InnerContent;
use Corex\Ui\Blocks\LazyImages;
use Corex\Ui\Blocks\SlideRenderer;

beforeEach(function () {
    Functions\when('__')->returnArg();
    Functions\when('esc_attr__')->returnArg();
    Functions\when('esc_html__')->returnArg();
    Functions\when('wp_kses_post')->returnArg();
    Functions\when('esc_html')->alias(fn ($s) => htmlspecialchars((string) $s, ENT_QUOTES));
    Functions\when('esc_attr')->alias(fn ($s) => htmlspecialchars((string) $s, ENT_QUOTES));
    $markup = new CarouselSlideMarkup(new LazyImages());
    $options = new CarouselOptions();
    $sizes = new CarouselSizes($options);
    $row = new CarouselRow($markup, $sizes, $options);
    $controls = new CarouselControls($sizes, $options);
    $this->renderer = new CarouselRenderer($markup, new InnerContent(), $row, new CarouselSources($markup, $row), $sizes, $options, $controls);
});

/** What a `corex/slide` block draws for the given content, as WordPress hands it to the carousel. */
function corexSlide(string $content): string
{
    return (new SlideRenderer(new CarouselSlideMarkup(new LazyImages()), new InnerContent()))->render([], $content, (object) []);
}

/** A carousel holding slide blocks, given what they drew. */
function corexCarouselOfBlocks(CarouselRenderer $r, string $content, array $attributes = [], int $slides = 1): string
{
    return $r->render($attributes, $content, (object) ['inner_blocks' => array_fill(0, $slides, new stdClass())]);
}

/** @return list<array{0:string,1:string}> each slide's label and index, in the order printed */
function corexSlideNumbers(string $html): array
{
    preg_match_all('/<li [^>]*aria-label="([^"]*)" data-corex-carousel-slide="([^"]*)"/', $html, $found, PREG_SET_ORDER);

    return array_map(static fn (array $slide): array => [$slide[1], $slide[2]], $found);
}

/** @param array<int,array<string,string>> $slides */
function corexCarousel(CarouselRenderer $r, array $slides, array $extra = []): string
{
    return $r->render(array_merge(['slides' => $slides], $extra), '', (object) []);
}

it('renders a carousel region with a scroll-snap viewport of labelled slides', function () {
    $html = corexCarousel($this->renderer, [
        ['content' => 'One'],
        ['content' => 'Two'],
        ['content' => 'Three'],
    ]);

    expect($html)->toContain('class="corex-carousel corex-carousel--per-1"')
        ->and($html)->toContain('role="region"')
        ->and($html)->toContain('aria-roledescription="carousel"')
        ->and($html)->toContain('data-corex-carousel')
        ->and($html)->toContain('class="corex-carousel__viewport"')
        ->and($html)->toContain('class="corex-carousel__track"')
        ->and(substr_count($html, 'corex-carousel__slide'))->toBe(3)
        ->and($html)->toContain('One')
        ->and($html)->toContain('Three');
});

it('gives every slide a position label and each a real dot button', function () {
    $html = corexCarousel($this->renderer, [['content' => 'a'], ['content' => 'b']]);

    expect($html)->toContain('aria-roledescription="slide"')
        ->and($html)->toContain('1 of 2')
        ->and($html)->toContain('2 of 2')
        ->and(substr_count($html, 'data-corex-carousel-goto'))->toBe(2)
        ->and($html)->toContain('data-corex-carousel-goto="0"')
        ->and($html)->toContain('aria-current="true"')
        ->and($html)->toContain('data-corex-carousel-prev')
        ->and($html)->toContain('data-corex-carousel-next');
});

it('clamps per-view to the 1–6 range', function () {
    $low  = corexCarousel($this->renderer, [['content' => 'a']], ['perView' => 0]);
    $high = corexCarousel($this->renderer, [['content' => 'a']], ['perView' => 99]);
    $mid  = corexCarousel($this->renderer, [['content' => 'a']], ['perView' => 4]);

    expect($low)->toContain('corex-carousel--per-1')
        ->and($high)->toContain('corex-carousel--per-6')
        ->and($mid)->toContain('corex-carousel--per-4');
});

it('only marks the carousel for autoplay when explicitly enabled', function () {
    $off = corexCarousel($this->renderer, [['content' => 'a']]);
    $on  = corexCarousel($this->renderer, [['content' => 'a']], ['autoplay' => true]);

    expect($off)->not->toContain('data-corex-carousel-autoplay')
        ->and($on)->toContain('data-corex-carousel-autoplay');
});

it('skips empty slides and renders nothing when there are none', function () {
    $mixed = corexCarousel($this->renderer, [['content' => 'a'], ['content' => '  '], ['content' => 'b']]);

    expect(substr_count($mixed, 'corex-carousel__slide'))->toBe(2)
        ->and(corexCarousel($this->renderer, []))->toBe('')
        ->and(corexCarousel($this->renderer, [['content' => '']]))->toBe('');
});

it('escapes the accessible label and is token-only (no hardcoded hex)', function () {
    $html = corexCarousel($this->renderer, [['content' => 'a']], ['label' => '<script>x</script>']);

    expect($html)->not->toContain('<script>x</script>')
        ->and($html)->not->toMatch('/#[0-9a-fA-F]{3,6}\b/');
});

it('FR-039: a carousel saved in the old shape prints the markup it printed before, byte for byte', function () {
    $html = corexCarousel($this->renderer, [['content' => 'One <strong>bold</strong>'], ['content' => ''], ['content' => 'Two']], ['perView' => 2, 'label' => 'News']);
    // Captured from the renderer before slides held blocks; the viewport's id is `uniqid()`'s.
    $before = '<section class="corex-carousel corex-carousel--per-2" role="region" aria-roledescription="carousel" aria-label="News" data-corex-carousel>'
        . '<div id="ID" class="corex-carousel__viewport" tabindex="0" role="group" aria-label="News"><ul class="corex-carousel__track" role="list">'
        . '<li class="corex-carousel__slide" role="group" aria-roledescription="slide" aria-label="1 of 2" data-corex-carousel-slide="0">One <strong>bold</strong></li>'
        . '<li class="corex-carousel__slide" role="group" aria-roledescription="slide" aria-label="2 of 2" data-corex-carousel-slide="1">Two</li>'
        . '</ul></div>'
        . '<div class="corex-carousel__controls">'
        . '<button type="button" class="corex-carousel__arrow corex-carousel__arrow--prev" data-corex-carousel-prev aria-label="Previous slide">&lsaquo;</button>'
        . '<div class="corex-carousel__dots" role="group" aria-label="Choose slide">'
        . '<button type="button" class="corex-carousel__dot" data-corex-carousel-goto="0" aria-label="Go to slide 1" aria-current="true"></button>'
        . '<button type="button" class="corex-carousel__dot" data-corex-carousel-goto="1" aria-label="Go to slide 2"></button>'
        . '</div>'
        . '<button type="button" class="corex-carousel__arrow corex-carousel__arrow--next" data-corex-carousel-next aria-label="Next slide">&rsaquo;</button>'
        . '</div></section>';

    expect(preg_replace('/id="corex-carousel-[0-9a-f]+"/', 'id="ID"', $html))->toBe($before);
});

it('FR-036: slides that hold blocks print the same markup as the old text, their content kept as it was drawn', function () {
    $normalise = static fn (string $html): string => (string) preg_replace('/id="corex-carousel-[0-9a-f]+"/', '', $html);
    $blocks = corexCarouselOfBlocks($this->renderer, corexSlide('One') . corexSlide('Two'), ['perView' => 3]);

    expect($normalise($blocks))->toBe($normalise(corexCarousel($this->renderer, [['content' => 'One'], ['content' => 'Two']], ['perView' => 3])))
        ->and(corexCarouselOfBlocks($this->renderer, corexSlide('<video src="/a.mp4" controls></video>')))
        ->toContain('<video src="/a.mp4" controls></video></li>');
});

it('FR-036: the total, the index and the dots count only the slides that print', function () {
    $html = corexCarouselOfBlocks($this->renderer, corexSlide('<p>One</p>') . corexSlide('<p></p>') . corexSlide('<p>Three</p>'), [], 3);

    expect(corexSlideNumbers($html))->toBe([['1 of 2', '0'], ['2 of 2', '1']])
        ->and(substr_count($html, 'data-corex-carousel-goto'))->toBe(2);
});

it('FR-036: a carousel whose slides all draw nothing prints nothing', function () {
    expect(corexCarouselOfBlocks($this->renderer, corexSlide('') . corexSlide('<p></p>'), [], 2))->toBe('');
});

it('FR-036: a carousel that holds slides is not drawn from an old `slides` left beside them', function () {
    $html = corexCarouselOfBlocks($this->renderer, corexSlide('<p>New</p>'), ['slides' => [['content' => 'Old']]]);

    expect($html)->toContain('<p>New</p>')
        ->and($html)->not->toContain('Old');
});

it('edge case: a carousel inside a slide keeps its own count, and its slides are not counted outside it', function () {
    $inner = corexCarouselOfBlocks($this->renderer, corexSlide('<p>a</p>') . corexSlide('<p>b</p>') . corexSlide('<p>c</p>'), [], 3);
    $html = corexCarouselOfBlocks($this->renderer, corexSlide($inner) . corexSlide('<p>last</p>'), [], 2);

    expect(corexSlideNumbers($html))->toBe([['1 of 2', '0'], ['1 of 3', '0'], ['2 of 3', '1'], ['3 of 3', '2'], ['2 of 2', '1']])
        // Three dots of the inner carousel, two of the outer.
        ->and(substr_count($html, 'data-corex-carousel-goto'))->toBe(5);
});

it('FR-036: numbers a slide whose element WordPress added an anchor, a class and a style to', function () {
    $merged = str_replace('<li class="corex-carousel__slide"', '<li style="margin-top:1rem" id="about" class="corex-carousel__slide wp-block-corex-slide"', corexSlide('<p>One</p>'));

    expect(corexCarouselOfBlocks($this->renderer, $merged))
        ->toContain('<li style="margin-top:1rem" id="about" class="corex-carousel__slide wp-block-corex-slide" role="group" aria-roledescription="slide" aria-label="1 of 1" data-corex-carousel-slide="0"><p>One</p></li>');
});

it('FR-036: what an author writes in a slide is left as written, and not counted', function (string $written) {
    $html = corexCarouselOfBlocks($this->renderer, corexSlide($written));

    expect($html)->toContain($written)
        ->and($html)->toContain('aria-label="1 of 1"')
        ->and(substr_count($html, 'data-corex-carousel-goto'))->toBe(1);
})->with([
    'text that names the attributes' => ['<pre>&lt;li corex-unnumbered-slide&gt;</pre>'],
    'an attribute that names them'   => ['<ul><li title=" corex-unnumbered-slide">A</li></ul>'],
    // `wp_kses_post` keeps both attributes; it drops the marker itself (`Integration/Blocks/CarouselTest`).
    'a list item like a slide'       => ['<ul><li aria-label="" data-corex-carousel-slide="">A</li></ul>'],
]);

it('FR-036: a slide whose tag or content is very long still prints, numbered', function () {
    $long = str_repeat('a', 3 * 1024 * 1024);
    $styled = str_replace('<li ', '<li style="' . $long . '" ', corexSlide('<p>One</p>'));
    $html = corexCarouselOfBlocks($this->renderer, $styled . corexSlide('<p>' . $long . '</p>'), [], 2);

    expect(strlen($html))->toBeGreaterThan(2 * strlen($long))
        ->and(str_contains($html, 'aria-label="1 of 2" data-corex-carousel-slide="0"><p>One</p></li>'))->toBeTrue()
        ->and(str_contains($html, 'aria-label="2 of 2" data-corex-carousel-slide="1"><p>aaa'))->toBeTrue();
});

it('FR-036: escapes the slide words, which a translation gives', function () {
    Functions\when('__')->alias(static fn (string $text): string => $text === '%1$d of %2$d' ? '%1$d "of" %2$d' : $text);

    expect(corexCarouselOfBlocks($this->renderer, corexSlide('<p>One</p>')))->toContain('aria-label="1 &quot;of&quot; 1"');
});

describe('FR-029: a carousel saved before its options', function () {
    /** The slides that were asked for a lazy image, counted by the question WordPress is asked for each. */
    beforeEach(function () {
        $this->lazySlides = 0;
        Functions\when('wp_lazy_loading_enabled')->alias(function (): bool {
            $this->lazySlides++;

            return false;
        });
        $this->print = function (array $saved, array $more = []): string {
            $html = $saved['slides'] === []
                ? $this->renderer->render($more + $saved['attributes'], '', (object) [])
                : corexCarouselOfBlocks($this->renderer, implode('', array_map(corexSlide(...), $saved['slides'])), $more + $saved['attributes'], count($saved['slides']));

            return (string) preg_replace('/id="corex-carousel-[0-9a-f]+"/', 'id="ID"', $html);
        };
    });

    $saved = json_decode((string) file_get_contents(dirname(__DIR__, 2) . '/Fixtures/Blocks/carousel-before-options.json'), true, 512, JSON_THROW_ON_ERROR);

    it('prints the same bytes, and the same images are lazy', function (array $saved) {
        expect(($this->print)($saved))->toBe($saved['markup'])
            ->and($this->lazySlides)->toBe($saved['lazySlides'])
            // As WordPress hands it over: each option at its default.
            ->and(($this->print)($saved, ['fitScreen' => false, 'sizeBy' => 'count', 'slideWidth' => '20rem', 'stackPhone' => 0,
                'slideAlign' => 'start', 'openingSlide' => 1, 'arrows' => true, 'dots' => true, 'arrowsAt' => 'below', 'loop' => false,
                'seconds' => 5, 'fade' => 'none']))->toBe($saved['markup']);
    })->with(array_combine(array_column($saved, 'name'), array_map(static fn (array $case): array => [$case], $saved)));

    it('becomes a new one with any option set, and its slides stay as they were', function (array $option) use ($saved) {
        $track = static fn (string $html): string => str_replace('is-opening ', '', substr($html, (int) strpos($html, '<ul'), strpos($html, '</ul>') - strpos($html, '<ul')));
        $html = ($this->print)($saved[1], $option);

        expect($html)->toContain('corex-carousel--per-4 corex-carousel--kit')
            ->and($track($html))->toBe($track($saved[1]['markup']));
    })->with([
        'fit the screen'          => [['fitScreen' => true]],
        'in the middle'           => [['slideAlign' => 'center']],
        'another opening slide'   => [['openingSlide' => 2]],
        'no arrows'               => [['arrows' => false]],
        'no dots'                 => [['dots' => false]],
        'the arrows at the sides' => [['arrowsAt' => 'sides']],
        'loop'                    => [['loop' => true]],
        'a fade'                  => [['fade' => 'end']],
        'seconds of its own'      => [['autoplay' => true, 'seconds' => 6]],
    ]);
});

it('FR-021a: stacked on a phone, the slides past the first ones are marked, by their place among the items', function () {
    $slides = corexSlide('<p>One</p>') . corexSlide('') . corexSlide('<p>Two</p>') . corexSlide('<p>Three</p>');
    $html = corexCarouselOfBlocks($this->renderer, $slides, ['stackPhone' => 2], 4);

    expect(corexSlideNumbers($html))->toBe([['1 of 3', '0'], ['2 of 3', '1'], ['3 of 3', '2']])
        ->and(substr_count($html, 'data-corex-carousel-past-stack'))->toBe(1)
        ->and($html)->toContain('data-corex-carousel-slide="2" data-corex-carousel-past-stack><p>Three</p>');
});

it('FR-021a, edge case: a stacked carousel marks its own slides, not those of one inside it', function () {
    $inner = corexCarouselOfBlocks($this->renderer, corexSlide('<p>a</p>') . corexSlide('<p>b</p>'), [], 2);
    $html = corexCarouselOfBlocks($this->renderer, corexSlide($inner) . corexSlide('<p>last</p>'), ['stackPhone' => 1], 2);

    expect(substr_count($html, 'data-corex-carousel-past-stack'))->toBe(1)
        ->and($html)->toContain('data-corex-carousel-past-stack><p>last</p>');
});

it('FR-013: the pictures in view on any screen, and the next one, keep the decision of WordPress', function () {
    $asked = 0;
    Functions\when('wp_lazy_loading_enabled')->alias(function () use (&$asked): bool {
        $asked++;

        return false;
    });
    $slides = str_repeat(corexSlide('<img src="/a.jpg" alt="" width="8" height="6">'), 8);
    corexCarouselOfBlocks($this->renderer, $slides, ['perView' => 1, 'perViewTablet' => 4], 8);

    expect($asked)->toBe(3);
});

/** @param array<string,mixed> $attributes */
function corexCarouselOf(CarouselRenderer $r, int $slides, array $attributes): string
{
    return corexCarouselOfBlocks($r, implode('', array_map(static fn (int $n): string => corexSlide("<p>{$n}</p>"), range(1, $slides))), $attributes, $slides);
}

/** @return list<string> the classes of each control, in the order printed */
function corexControls(string $html): array
{
    preg_match_all('/<(?:button|div)[^>]* class="(?:wp-element-button [^"]*)?corex-carousel__((?:arrow|dots|pause)[^"]*)"/', $html, $found);

    return array_map(static fn (string $class): string => (string) preg_replace('/^.*--/', '', $class), $found[1]);
}

describe('FR-022a: the opening slide', function () {
    it('is marked, by its place among the items, and its dot is the current one', function (int $number, int $index) {
        $slides = corexSlide('') . implode('', array_map(static fn (int $n): string => corexSlide("<p>{$n}</p>"), range(1, 5)));
        $html = corexCarouselOfBlocks($this->renderer, $slides, ['fitScreen' => true, 'openingSlide' => $number], 6);

        expect(preg_match('/class="is-opening corex-carousel__slide"[^>]* data-corex-carousel-slide="(\d)"/', $html, $found))->toBe(1)
            ->and((int) $found[1])->toBe($index)
            ->and(substr_count($html, 'is-opening'))->toBe(1)
            ->and($html)->toContain('data-corex-carousel-goto="' . $index . '" aria-label="Go to slide ' . ($index + 1) . '" aria-current="true"')
            ->and(substr_count($html, 'aria-current'))->toBe(1);
    })->with(['the first' => [1, 0], 'the third' => [3, 2], 'past the last, the last' => [40, 4], 'below the first, the first' => [-2, 0]]);

    it('keeps the classes WordPress gave the slide, and leaves a carousel inside it alone', function () {
        $inner = corexCarouselOf($this->renderer, 3, ['fitScreen' => true, 'openingSlide' => 2]);
        $mine = str_replace('class="corex-carousel__slide"', 'class="corex-carousel__slide corex-carousel__slide--big"', corexSlide('<p>b</p>'));
        $html = corexCarouselOfBlocks($this->renderer, corexSlide($inner) . $mine, ['fitScreen' => true, 'openingSlide' => 2], 2);

        expect($html)->toContain('is-opening corex-carousel__slide--big')
            ->and(substr_count($html, 'is-opening'))->toBe(2)
            ->and($html)->toContain('class="is-opening corex-carousel__slide" role="group" aria-roledescription="slide" aria-label="2 of 3"');
    });

    it('FR-013: the pictures in view from it on, and one beside them, keep the decision of WordPress', function (array $attributes, int $asked) {
        $lazy = [];
        Functions\when('wp_lazy_loading_enabled')->alias(function () use (&$lazy): bool {
            $lazy[] = true;

            return false;
        });
        corexCarouselOfBlocks($this->renderer, str_repeat(corexSlide('<img src="/a.jpg" alt="" width="8" height="6">'), 10), $attributes, 10);

        // The slides asked for a lazy image: all ten but those.
        expect(10 - count($lazy))->toBe($asked);
    })->with([
        'the first, three in view: 1 to 4'               => [['perView' => 3, 'fitScreen' => true], 4],
        'the fifth, three in view: 4 to 8'               => [['perView' => 3, 'openingSlide' => 5], 5],
        'the last, three in view at the end: 7 to 10'    => [['perView' => 3, 'openingSlide' => 10], 4],
        'the fifth in the middle of three: 3 to 7'       => [['perView' => 3, 'openingSlide' => 5, 'slideAlign' => 'center'], 5],
        'the fifth in the middle of two: 3 to 7'         => [['perView' => 2, 'openingSlide' => 5, 'slideAlign' => 'center'], 5],
        'the first in the middle of three: 1 to 3'       => [['perView' => 3, 'slideAlign' => 'center'], 3],
        'the fifth, one in view: 4 to 6'                 => [['openingSlide' => 5], 3],
    ]);
});

describe('FR-023, FR-025: the controls of a new carousel', function () {
    it('come after the slides as dots, previous, next, each shown or not', function (array $attributes, array $controls) {
        $html = corexCarouselOf($this->renderer, 3, $attributes + ['fitScreen' => true]);

        expect(corexControls($html))->toBe($controls)
            ->and(str_contains($html, 'corex-carousel__controls'))->toBe($controls !== [])
            ->and(substr_count($html, 'data-corex-carousel-goto'))->toBe(in_array('dots', $controls, true) ? 3 : 0);
    })->with([
        'both'                    => [[], ['dots', 'prev', 'next']],
        'the arrows at the sides' => [['arrowsAt' => 'sides'], ['dots', 'prev', 'next']],
        'no arrows'               => [['arrows' => false], ['dots']],
        'no dots'                 => [['dots' => false], ['prev', 'next']],
        'none'                    => [['arrows' => false, 'dots' => false], []],
        // FR-024: what the eye meets is what the keyboard meets.
        'advancing'               => [['autoplay' => true], ['dots', 'pause', 'prev', 'next']],
        'advancing, at the sides' => [['autoplay' => true, 'arrowsAt' => 'sides'], ['dots', 'pause', 'prev', 'next']],
        'advancing, no arrows'    => [['autoplay' => true, 'arrows' => false], ['dots', 'pause']],
        'advancing, nothing else' => [['autoplay' => true, 'arrows' => false, 'dots' => false], ['pause']],
    ]);

    it('149-D1: with the arrows at the sides, the dots and Pause are a line of their own under the slides', function () {
        $html = corexCarouselOf($this->renderer, 3, ['fitScreen' => true, 'arrowsAt' => 'sides', 'autoplay' => true]);

        expect($html)->toMatch('/<div class="corex-carousel__line"><div class="corex-carousel__dots".*<\/div><div class="corex-carousel__buttons"><button[^>]*corex-carousel__pause[^>]*>.*Pause<\/button><\/div><\/div><div class="corex-carousel__buttons"><button[^>]*prev/');
    });

    it('an arrow is named, and its icon is not read out', function () {
        $html = corexCarouselOf($this->renderer, 3, ['fitScreen' => true]);

        expect($html)->toMatch('/<button type="button" class="corex-carousel__arrow corex-carousel__arrow--next" data-corex-carousel-next aria-label="Next slide"><svg [^>]*aria-hidden="true"/')
            ->and($html)->not->toContain('&rsaquo;')
            // The two are one item of the line, so a narrow one never parts them.
            ->and($html)->toMatch('/<div class="corex-carousel__buttons"><button[^>]*prev[^>]*>.*<\/button><button[^>]*next[^>]*>.*<\/button><\/div><\/div><\/section>$/');
    });

    it('with Loop off the arrow at an end is `aria-disabled` from the start, never `disabled`', function (array $attributes, array $disabled) {
        $html = corexCarouselOf($this->renderer, 3, $attributes + ['fitScreen' => true]);
        preg_match_all('/data-corex-carousel-(prev|next)[^>]* aria-disabled="true"/', $html, $found);

        expect($found[1])->toBe($disabled)
            ->and($html)->not->toMatch('/ disabled[ =>]/')
            ->and(str_contains($html, ' data-corex-carousel-loop'))->toBe(($attributes['loop'] ?? false) === true);
    })->with([
        'at the first' => [[], ['prev']],
        'in between'   => [['openingSlide' => 2], []],
        'at the last'  => [['openingSlide' => 3], ['next']],
        'loop'         => [['loop' => true], []],
    ]);
});

it('SC-003: a dot past the last place the row stops at on a screen says so, so the script takes no dot away', function (array $attributes, int $total, array $stops) {
    $html = corexCarouselOf($this->renderer, $total, $attributes);
    preg_match_all('/<button[^>]*data-corex-carousel-goto="\d+"[^>]*>/', $html, $dots);
    $past = static fn (string $screen): int => count(preg_grep('/data-corex-carousel-past="[a-z ]*\b' . $screen . '\b/', $dots[0]));

    expect(count($dots[0]))->toBe($total)
        ->and(array_map(static fn (string $screen): int => $total - $past($screen), ['desktop', 'tablet', 'phone']))->toBe($stops);
})->with([
    'a count for each screen' => [['perView' => 6, 'fitScreen' => true], 10, [5, 7, 9]],
    'a phone that shows part of the next' => [['perView' => 3, 'fitScreen' => true], 8, [6, 7, 8]],
    'a phone with a count of its own' => [['perView' => 3, 'perViewPhone' => 2], 8, [6, 7, 7]],
    'one count for all' => [['perView' => 4, 'loop' => true], 8, [5, 5, 5]],
    'fewer slides than fit' => [['perView' => 4, 'fitScreen' => true], 3, [1, 1, 3]],
    'a slide clear of a fade at the start, but on a phone' => [['perView' => 3, 'perViewPhone' => 2, 'fade' => 'both'], 8, [7, 8, 7]],
    'a fade, one slide as wide as the row' => [['perView' => 1, 'fade' => 'start'], 4, [4, 4, 4]],
    'a fade at the end' => [['perView' => 3, 'perViewPhone' => 2, 'fade' => 'end'], 8, [6, 7, 7]],
    'a fade, one more than fit' => [['perView' => 3, 'loop' => true, 'fade' => 'start'], 4, [3, 3, 2]],
    'a fade, and all fit' => [['perView' => 3, 'loop' => true, 'fade' => 'start'], 3, [1, 1, 1]],
    'in the middle each slide has a place' => [['perView' => 3, 'slideAlign' => 'center'], 8, [8, 8, 8]],
    'with a width only the page can tell' => [['sizeBy' => 'width', 'slideWidth' => '20rem'], 8, [8, 8, 8]],
]);

describe('FR-024, FR-025: a carousel that advances by itself', function () {
    it('takes its seconds, 5 unless set and never under 4', function (mixed $seconds, string $printed) {
        $html = corexCarouselOf($this->renderer, 3, ['fitScreen' => true, 'autoplay' => true, 'seconds' => $seconds]);

        expect($html)->toContain(' data-corex-carousel-autoplay="' . $printed . '"');
    })->with(['not set' => [null, '5'], 'seven' => [7, '7'], 'one' => [1, '4'], 'an hour' => [3600, '60'], 'no number' => ['soon', '5']]);

    it('has its Pause button from the start, with room for the word Play, so neither the script nor a press moves anything', function () {
        $html = corexCarouselOf($this->renderer, 3, ['fitScreen' => true, 'autoplay' => true]);

        expect($html)->toMatch('/<button type="button" class="wp-element-button is-style-corex-secondary corex-play-pause corex-carousel__pause" data-corex-carousel-word="Play" aria-label="Pause the slides"><svg class="corex-play-pause__icon"[^>]* aria-hidden="true".*<\/svg>Pause<\/button>/');
    });

    it('FR-029: one saved before its options prints no button, and its seconds are not said', function () {
        $html = corexCarouselOf($this->renderer, 3, ['autoplay' => true]);

        expect($html)->toContain(' data-corex-carousel-autoplay>')->not->toContain('corex-carousel__pause');
    });

    it('seconds left from a carousel that no longer advances change nothing', function () {
        expect(corexCarouselOf($this->renderer, 3, ['autoplay' => false, 'seconds' => 9]))->not->toContain('--kit');
    });
});

it('FR-026, FR-083: the row that fades has the class a theme may style', function (string $fade, bool $fades) {
    $html = corexCarouselOf($this->renderer, 3, ['fitScreen' => true, 'fade' => $fade]);

    expect(str_contains($html, 'class="corex-carousel__viewport corex-carousel__fade"'))->toBe($fades);
})->with(['none' => ['none', false], 'the start' => ['start', true], 'the end' => ['end', true], 'both' => ['both', true], 'a word it does not know' => ['up', false]]);
