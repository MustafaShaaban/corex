<?php

/**
 * `corex/posts` and `corex/projects` are retired for WordPress's Query Loop (spec 149, FR-007, FR-008): they are
 * out of the inserter, what is saved with them prints as before, and what CoreX itself writes is a Query Loop
 * that lists the same records under the same classes.
 *
 * @package Corex\Tests\Integration\Blocks
 */

declare(strict_types=1);

use Corex\Boot;
use Corex\Portfolio\PortfolioBlueprint;
use Corex\Tests\Support\CreatedPosts;
use Corex\Tests\Support\SavedOption;

/** @return list<array{string,string}> Each card's address and title, by the classes of the retired block. */
function retiredCards(string $markup, string $name): array
{
    preg_match_all(
        "/<article[^>]*class=\"[^\"]*{$name}__item[^>]*>.*?<h3[^>]*class=\"[^\"]*{$name}__title[^>]*><a[^>]*href=\"([^\"]+)\"[^>]*>(.*?)<\\/a><\\/h3>/s",
        $markup,
        $cards,
        PREG_SET_ORDER,
    );

    return array_map(static fn (array $card): array => [$card[1], $card[2]], $cards);
}

/** What the theme's pattern file prints. */
function selectedWork(): string
{
    ob_start();
    require get_theme_root() . '/corex/patterns/section-selected-work.php';

    return (string) ob_get_clean();
}

beforeEach(function () {
    Boot::app();
    $this->created = CreatedPosts::watch('post', 'corex_project');
    $this->sticky = get_option('sticky_posts');
    // Made out of date order, and the oldest post is sticky, which the blocks never minded.
    foreach (['post', 'corex_project'] as $type) {
        foreach ([2000, 2020, 2010] as $year) {
            $ids[$type][] = wp_insert_post([
                'post_type' => $type, 'post_status' => 'publish', 'post_title' => "Retired {$type} {$year} &amp; more", 'post_date' => "{$year}-01-01 00:00:00",
            ]);
        }
    }
    update_option('sticky_posts', [$ids['post'][0]]);
});

afterEach(function () {
    $this->created->delete();
    SavedOption::restore('sticky_posts', $this->sticky);
});

it('FR-007: neither block is offered in the inserter, and both still print', function (string $name) {
    expect(WP_Block_Type_Registry::get_instance()->get_registered("corex/{$name}")->supports['inserter'])->toBeFalse()
        ->and(retiredCards(do_blocks("<!-- wp:corex/{$name} {\"count\":2} /-->"), "corex-{$name}"))->toHaveCount(2);
})->with(['posts', 'projects']);

it('FR-008: what CoreX writes is a Query Loop that lists the same records, in the same order, with the same links', function (string $writer, string $block, string $name) {
    $content = match ($writer) {
        'news' => WP_Block_Patterns_Registry::get_instance()->get_registered('corex/news')['content'],
        'selected work' => selectedWork(),
        'home' => (new PortfolioBlueprint())->pages()[0]['content'],
        'projects' => (new PortfolioBlueprint())->pages()[1]['content'],
    };
    $printed = do_blocks($content);

    expect($content)->not->toContain('wp:corex/posts')->not->toContain('wp:corex/projects')
        // A fixed id would tie two of them on one page together (FR-060).
        ->and($content)->not->toContain('queryId')
        ->and(retiredCards($printed, $name))->toBe(retiredCards(do_blocks($block), $name))
        ->and(count(retiredCards($printed, $name)))->toBeGreaterThanOrEqual(3);
})->with([
    'the news pattern' => ['news', '<!-- wp:corex/posts {"count":3} /-->', 'corex-posts'],
    'the selected work pattern' => ['selected work', '<!-- wp:corex/projects {"count":6} /-->', 'corex-projects'],
    'the portfolio home page' => ['home', '<!-- wp:corex/projects /-->', 'corex-projects'],
    'the portfolio projects page' => ['projects', '<!-- wp:corex/projects /-->', 'corex-projects'],
]);

it('FR-008: with the portfolio kit off, the selected work section lists nothing, not the blog', function () {
    $type = get_post_type_object('corex_project');
    unset($GLOBALS['wp_post_types']['corex_project']);

    try {
        expect(selectedWork())->toContain('Recent projects')->not->toContain('wp:query');
    } finally {
        $GLOBALS['wp_post_types']['corex_project'] = $type;
    }
});

it('FR-007, FR-091: the loop in a block\'s place brings that block\'s stylesheet, any other loop does not', function (string $class, bool $brought) {
    foreach (['posts', 'projects'] as $name) {
        wp_dequeue_style("corex-{$name}-style");
    }

    do_blocks("<!-- wp:query {\"query\":{\"postType\":\"post\",\"inherit\":false},\"className\":\"{$class}\"} --><div class=\"wp-block-query {$class}\"></div><!-- /wp:query -->");

    expect(wp_style_is('corex-posts-style'))->toBe($brought)
        ->and(wp_style_is('corex-projects-style'))->toBeFalse();
})->with(['its class' => ['corex-posts', true], 'another class' => ['mine', false]]);
