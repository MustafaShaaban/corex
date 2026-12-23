<?php

/**
 * The "Reveal" setting on real WordPress (spec 149 slice 6, User Story 5; FR-050 to FR-052a, FR-054, FR-080, FR-091): a block
 * without it prints the bytes it did, over every block the setting is on; one with it prints it on its first tag and loads
 * the sheet and the script; inner blocks have their turns in the order of the page; and in a carousel, a modal and a drawer
 * nothing of it is left.
 *
 * What the sheet and the script do is `tests/e2e/reveal.spec.js`'s.
 *
 * @package Corex\Tests\Integration\Blocks
 */

declare(strict_types=1);

use Corex\Boot;
use Corex\Tests\Support\CreatedPosts;
use Corex\Ui\Blocks\Reveal;
use Corex\Ui\Blocks\RevealBlocks;

const REVEAL_HANDLE = 'corex-reveal';

/** @param array<string,mixed>|null $setting */
function revealBlock(string $name, ?array $setting, string $html = '', array $more = []): string
{
    $attributes = $more + ($setting === null ? [] : ['corexReveal' => $setting]);

    // An empty list is written `[]`, which WordPress does not read as a block.
    return sprintf('<!-- wp:%1$s %2$s -->%3$s<!-- /wp:%1$s -->', $name, serialize_block_attributes((object) $attributes), $html);
}

/** @param array<string,mixed>|null $setting */
function revealGroup(?array $setting, string $inner): string
{
    return revealBlock('group', $setting, '<div class="wp-block-group">' . $inner . '</div>');
}

function revealWords(string $text): string
{
    return "<!-- wp:paragraph --><p>{$text}</p><!-- /wp:paragraph -->";
}

/** @return array<string,string> the turn of each element that has one, by its text */
function revealTurns(string $html): array
{
    preg_match_all('~ data-corex-reveal-turn="(\d+)"[^>]*>(?:<[^>]+>)*([^<]*)~', $html, $found, PREG_SET_ORDER);

    return array_column(array_map(static fn (array $one): array => [$one[2], $one[1]], $found), 1, 0);
}

function revealIsLoaded(): bool
{
    return wp_script_is(REVEAL_HANDLE, 'enqueued') && wp_style_is(REVEAL_HANDLE, 'enqueued');
}

beforeEach(function () {
    $this->isFromCorexUi = wp_script_is(REVEAL_HANDLE, 'registered');
    if (! $this->isFromCorexUi) {
        // Nothing is built in CI's integration job, and corex-ui registers the two with the record its build writes.
        wp_register_script(REVEAL_HANDLE, 'https://example.test/reveal.js', [], 'test', ['strategy' => 'defer', 'in_footer' => true]);
        wp_register_style(REVEAL_HANDLE, 'https://example.test/reveal.css', [], 'test');
    }
    wp_dequeue_script(REVEAL_HANDLE);
    wp_dequeue_style(REVEAL_HANDLE);
    $this->heads = $GLOBALS['wp_actions']['wp_head'] ?? null;
    unset($GLOBALS['wp_actions']['wp_head']);
});

afterEach(function () {
    wp_dequeue_script(REVEAL_HANDLE);
    wp_dequeue_style(REVEAL_HANDLE);
    if (! $this->isFromCorexUi) {
        wp_deregister_script(REVEAL_HANDLE);
        wp_deregister_style(REVEAL_HANDLE);
    }
    if ($this->heads !== null) {
        $GLOBALS['wp_actions']['wp_head'] = $this->heads;
    }
    remove_all_filters('corex_reveal_blocks');
});

it('FR-051: a block without the setting prints the same bytes as before it', function () {
    // What each block printed as the setting's own listener got it, and as it left it.
    $before = [];
    $after = [];
    add_filter('render_block', $seeBefore = static function (string $html, array $block) use (&$before): string {
        $before[] = [$block['blockName'], $html];

        return $html;
    }, 19, 2);
    add_filter('render_block', $seeAfter = static function (string $html, array $block) use (&$after): string {
        $after[] = [$block['blockName'], $html];

        return $html;
    }, 21, 2);

    $inner = revealWords('One');
    $html = "\n<!-- a comment --><div class='x'  data-y>&nbsp;{$inner}</div >";
    foreach ((new RevealBlocks())->all() as $name) {
        $short = str_starts_with($name, 'core/') ? substr($name, 5) : $name;
        do_blocks(revealBlock($short, null, $html, [
            'title' => 'T', 'label' => 'L', 'value' => '1', 'message' => 'M', 'quote' => 'Q', 'plan' => 'P', 'question' => 'Q',
        ]));
    }
    remove_filter('render_block', $seeBefore, 19);
    remove_filter('render_block', $seeAfter, 21);

    expect($after)->toBe($before)
        ->and(array_unique(array_column($before, 0)))->toContain(...(new RevealBlocks())->all())
        ->and(revealIsLoaded())->toBeFalse();
});

it('FR-050, FR-051: every block on the list, WordPress\'s and CoreX\'s, has the attribute, with no default', function () {
    $registry = WP_Block_Type_Registry::get_instance();
    $have = array_filter((new RevealBlocks())->all(), static fn (string $name): bool => $registry->is_registered($name));

    expect($have)->toContain('core/group', 'core/query', 'corex/hero');
    foreach ($have as $name) {
        expect($registry->get_registered($name)->attributes['corexReveal'] ?? null)->toBe(['type' => 'object'], $name);
    }
    expect($registry->get_registered('core/paragraph')->attributes)->not->toHaveKey('corexReveal')
        ->and($registry->get_registered('corex/slide')->attributes ?? [])->not->toHaveKey('corexReveal');
});

it('FR-051: a block with it prints it on its first tag, and nothing else of the page changes', function (string $effect) {
    $plain = do_blocks(revealGroup(null, revealWords('One')));
    $html = do_blocks(revealGroup(['effect' => $effect], revealWords('One')));

    expect($html)->toBe(preg_replace('~<div ~', "<div data-corex-reveal=\"{$effect}\" ", $plain, 1))
        ->and(revealIsLoaded())->toBeTrue();
})->with(['fade', 'rise']);

it('FR-051: the first tag is the first that is drawn, and a block that draws none is left as it is', function (string $printed, string $expected) {
    register_block_type('acme/reveal', ['render_callback' => static fn (): string => $printed]);
    add_filter('corex_reveal_blocks', static fn (array $blocks): array => [...$blocks, 'acme/reveal']);
    $html = do_blocks('<!-- wp:acme/reveal {"corexReveal":{"effect":"fade"}} /-->');
    unregister_block_type('acme/reveal');

    expect($html)->toBe($expected)
        ->and(revealIsLoaded())->toBe($printed !== $expected);
})->with([
    'a comment and text first'   => ['<!-- a --> b <p>c</p>', '<!-- a --> b <p data-corex-reveal="fade">c</p>'],
    'a sheet and a script first' => [
        '<style>a > b {}</style><script>"<i>"</script><p>c</p>',
        '<style>a > b {}</style><script>"<i>"</script><p data-corex-reveal="fade">c</p>',
    ],
    'only text'                  => ['b', 'b'],
    'only a sheet'               => ['<style>a {}</style>', '<style>a {}</style>'],
    'nothing'                    => ['', ''],
]);

it('US5 criterion 4: inner blocks have their turns in the order of the page, and one that draws nothing has none', function () {
    $html = do_blocks(revealGroup(
        ['effect' => 'rise', 'inner' => true],
        revealWords('One') . '<!-- wp:corex/hero /-->' . revealWords('Two') . revealGroup(null, revealWords('Three')),
    ));

    expect($html)->toContain('data-corex-reveal="rise inner"')
        ->and(revealTurns($html))->toBe(['One' => '0', 'Two' => '1', 'Three' => '2']);
});

it('FR-050: an inner block with a reveal of its own keeps it, and its own inner blocks count from nothing', function () {
    $html = do_blocks(revealGroup(
        ['effect' => 'fade', 'inner' => true],
        revealWords('One')
            . revealGroup(['effect' => 'rise', 'inner' => true], revealWords('A') . revealWords('B'))
            . revealWords('Two'),
    ));

    expect(revealTurns($html))->toBe(['One' => '0', 'A' => '0', 'B' => '1', 'Two' => '1'])
        ->and(substr_count($html, 'data-corex-reveal="'))->toBe(2);
});

it('FR-050: a block with nothing inside to take a turn reveals as a whole', function () {
    expect(do_blocks('<!-- wp:corex/stat {"value":"1","corexReveal":{"effect":"rise","inner":true}} /-->'))
        ->toContain('data-corex-reveal="rise"');
});

it('FR-050: the cards of a Query Loop take the turns', function () {
    $posts = CreatedPosts::watch('page');
    foreach (['One', 'Two', 'Three'] as $title) {
        wp_insert_post(['post_title' => "reveal {$title}", 'post_status' => 'publish', 'post_type' => 'page', 'menu_order' => -999]);
    }
    $html = do_blocks(revealBlock(
        'query',
        ['effect' => 'rise', 'inner' => true],
        '<div class="wp-block-query"><!-- wp:post-template --><!-- wp:post-title /--><!-- wp:list --><ul><li>in</li></ul><!-- /wp:list --><!-- /wp:post-template --></div>',
        ['queryId' => 149, 'query' => ['perPage' => 3, 'postType' => 'page', 'search' => 'reveal', 'inherit' => false]],
    ));
    $posts->delete();

    preg_match_all('~<(\w+)[^>]* data-corex-reveal-turn="(\d)"~', $html, $turns);
    expect($turns[1])->toBe(['li', 'li', 'li'])->and($turns[2])->toBe(['0', '1', '2']);
});

it('FR-054: in a carousel, a modal and a drawer a saved one is ignored, however deep, and loads nothing', function (string $markup) {
    $html = do_blocks($markup);

    expect($html)->toContain('Inside')->not->toContain('data-corex-reveal')
        ->and(revealIsLoaded())->toBeFalse();
})->with(static function (): array {
    $inside = revealGroup(null, revealGroup(['effect' => 'rise', 'inner' => true, 'open' => true], revealWords('Inside')));
    $slide = '<!-- wp:corex/slide {"corexReveal":{"effect":"fade"}} -->' . $inside . '<!-- /wp:corex/slide -->';

    return [
        'a slide'              => ['<!-- wp:corex/carousel -->' . $slide . '<!-- /wp:corex/carousel -->'],
        'the slides, in turn'  => ['<!-- wp:corex/carousel {"corexReveal":{"inner":true}} -->' . $slide . '<!-- /wp:corex/carousel -->'],
        'a modal'              => ['<!-- wp:corex/modal {"title":"T"} -->' . $inside . '<!-- /wp:corex/modal -->'],
        'a drawer'             => ['<!-- wp:corex/drawer {"title":"T"} -->' . $inside . '<!-- /wp:corex/drawer -->'],
    ];
});

it('FR-054: a mark written by hand in a carousel is taken off, and what the page loaded for another block stays', function () {
    $html = do_blocks(
        revealGroup(['effect' => 'fade'], revealWords('Beside'))
        . '<!-- wp:corex/carousel --><!-- wp:corex/slide --><!-- wp:html --><p data-corex-reveal="rise">Inside</p><!-- /wp:html -->'
        . '<!-- /wp:corex/slide --><!-- /wp:corex/carousel -->',
    );

    expect($html)->toContain('Inside')->not->toContain('data-corex-reveal="rise"')
        ->and($html)->toContain('data-corex-reveal="fade"')
        ->and(revealIsLoaded())->toBeTrue();
});

it('FR-051: a page that prints only the excerpt of a post loads nothing', function () {
    $posts = CreatedPosts::watch('page');
    $id = wp_insert_post(wp_slash([
        'post_title' => 'reveal excerpt', 'post_status' => 'publish', 'post_type' => 'page',
        'post_content' => revealBlock(
            'media-text',
            ['effect' => 'fade'],
            '<div class="wp-block-media-text"><figure class="wp-block-media-text__media"></figure><div class="wp-block-media-text__content">' . revealWords('Words') . '</div></div>',
        ),
    ]));
    $excerpt = get_the_excerpt($id);
    $isLoaded = revealIsLoaded();
    $posts->delete();

    expect($excerpt)->toContain('Words')->and($isLoaded)->toBeFalse();
});

it('FR-054: the carousel itself reveals, as a whole, and a block beside it keeps its own', function () {
    $html = do_blocks(
        revealGroup(['effect' => 'fade'], revealWords('Beside'))
        . '<!-- wp:corex/carousel {"corexReveal":{"effect":"rise","inner":true}} --><!-- wp:corex/slide -->'
        . revealGroup(['effect' => 'fade'], revealWords('Inside')) . '<!-- /wp:corex/slide --><!-- /wp:corex/carousel -->',
    );

    preg_match_all('~<(\w+)[^>]* data-corex-reveal="([^"]*)"~', $html, $found);
    expect($found[1])->toBe(['div', 'section'])
        ->and($found[2])->toBe(['fade', 'rise'])
        ->and($html)->not->toContain('data-corex-reveal-turn')
        ->and(revealIsLoaded())->toBeTrue();
});

it('FR-052a: a block says it reveals as the page opens only while its sheet can still be in the head, and a picture never does', function () {
    $open = ['effect' => 'rise', 'open' => true];
    $image = revealBlock('image', $open, '<figure class="wp-block-image"><img src="https://example.test/a.jpg" alt=""/></figure>');

    expect(do_blocks(revealGroup($open, revealWords('One'))))->toContain('data-corex-reveal="rise open"')
        ->and(do_blocks($image))->toContain('data-corex-reveal="rise"');

    $GLOBALS['wp_actions']['wp_head'] = 1;
    expect(do_blocks(revealGroup($open, revealWords('One'))))->toContain('data-corex-reveal="rise"');
});

it('FR-051: with corex-ui off, WordPress prints the block as without the setting', function () {
    $reveal = Boot::app()->container()->make(Reveal::class);
    remove_filter('render_block', [$reveal, 'mark'], 20);
    remove_filter('render_block_data', [$reveal, 'takeTurn'], 10);
    $html = do_blocks(revealGroup(['effect' => 'rise', 'inner' => true], revealWords('One')));
    $plain = do_blocks(revealGroup(null, revealWords('One')));
    add_filter('render_block_data', [$reveal, 'takeTurn'], 10, 3);
    add_filter('render_block', [$reveal, 'mark'], 20, 2);

    expect($html)->toBe($plain);
});

it('FR-080, FR-084: WordPress prints the theme\'s tokens by the names the sheet reads', function () {
    expect(wp_get_global_stylesheet(['variables']))
        ->toContain('--wp--custom--reveal--distance: var(--wp--preset--spacing--40);')
        ->toContain('--wp--custom--reveal--opacity-start: 0.9;')
        ->toContain('--wp--custom--reveal--duration: 500ms;')
        ->toContain('--wp--custom--reveal--easing: cubic-bezier(0.2, 0, 0, 1);')
        ->toContain('--wp--custom--reveal--stagger: 80ms;')
        ->toContain('--wp--custom--reveal--stagger-max: 400ms;')
        ->toContain('--wp--custom--reveal--threshold: 0.15;');
});
