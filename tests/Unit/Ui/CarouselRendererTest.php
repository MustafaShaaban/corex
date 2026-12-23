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
    Functions\when('wp_kses_post')->returnArg();
    Functions\when('esc_html')->alias(fn ($s) => htmlspecialchars((string) $s, ENT_QUOTES));
    Functions\when('esc_attr')->alias(fn ($s) => htmlspecialchars((string) $s, ENT_QUOTES));
    $markup = new CarouselSlideMarkup(new LazyImages());
    $row = new CarouselRow();
    $sizes = new CarouselSizes();
    $this->renderer = new CarouselRenderer($markup, new InnerContent(), $row, new CarouselSources($markup, $row, $sizes), $sizes);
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
            ->and(($this->print)($saved, ['fitScreen' => false, 'sizeBy' => 'count', 'slideWidth' => '20rem', 'stackPhone' => 0]))->toBe($saved['markup']);
    })->with(array_combine(array_column($saved, 'name'), array_map(static fn (array $case): array => [$case], $saved)));

    it('becomes a new one with an option set, and only its root says so', function () use ($saved) {
        expect(($this->print)($saved[1], ['fitScreen' => true]))->toBe(str_replace(
            '<section class="corex-carousel corex-carousel--per-4"',
            '<section class="corex-carousel corex-carousel--per-4 corex-carousel--kit corex-carousel--peek"'
                . ' style="--corex-carousel-tablet:3;--corex-carousel-phone:1"',
            $saved[1]['markup'],
        ));
    });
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
