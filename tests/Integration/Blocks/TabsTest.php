<?php

/**
 * The tabs through WordPress (spec 136 slice 6a, User Story 5; FR-033, FR-034, FR-039; TC-BLK-01-01,
 * -06 and -07 as far as markup reaches; the browser cases are in `tests/e2e/tabs.spec.js`).
 *
 * The new shape, tabs holding tab blocks whose panels hold any blocks, and the old shape, saved
 * before this slice with its labels and text in `tabs`, are both drawn by `do_blocks`, so the
 * renderers come from the container, the fragments' record is the request's, and the wrapper
 * attributes are merged. `tests/Fixtures/Blocks/tabs-old-shape/page.html` is what WordPress printed
 * for `saved.html` with `main`'s code before this slice (captured on 2026-12-13 at `37c7c001`). Slices 11a and
 * 11b added two settings (FR-045 to FR-047).
 *
 * @package Corex\Tests\Integration\Blocks
 */

declare(strict_types=1);

const TABS_TEST_FIXTURES = __DIR__ . '/../../Fixtures/Blocks/tabs-old-shape';

/** A tab in the saved shape: its label, and its panel's blocks. */
function tabsTestTab(string $label, string $panel, array $extra = []): string
{
    return sprintf(
        '<!-- wp:corex/tab %s -->%s<!-- /wp:corex/tab -->',
        wp_json_encode(['label' => $label] + $extra, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE),
        $panel,
    );
}

/** Tabs in the saved shape, holding the given tabs. */
function tabsTestBlock(string $tabs, array $attributes = []): string
{
    return sprintf(
        '<!-- wp:corex/tabs %s -->%s<!-- /wp:corex/tabs -->',
        $attributes === [] ? '' : wp_json_encode($attributes, JSON_UNESCAPED_SLASHES),
        $tabs,
    );
}

function tabsTestParagraph(string $text): string
{
    return '<!-- wp:paragraph --><p>' . $text . '</p><!-- /wp:paragraph -->';
}

/**
 * Every tab of the markup, in order: its title's text and its panel's id, at any depth.
 *
 * @return list<array{title:string,id:?string}>
 */
function tabsTestTabs(string $html): array
{
    $tabs = [];
    $processor = WP_HTML_Processor::create_fragment($html);
    $title = null;
    while ($processor !== null && $processor->next_token()) {
        if ($processor->get_token_type() === '#tag' && ! $processor->is_tag_closer()) {
            if ($processor->has_class('corex-tabs__title')) {
                $title = '';
            } elseif ($processor->has_class('corex-tabs__panel')) {
                $tabs[] = ['title' => (string) $title, 'id' => $processor->get_attribute('id')];
                $title = null;
            }
        } elseif ($processor->get_token_type() === '#text' && $title !== null) {
            $title .= $processor->get_modifiable_text();
        }
    }

    return $tabs;
}

/** What a tab's panel holds: from its id to the end of the panel's section. */
function tabsTestPanel(string $html, string $id): string
{
    $start = strpos($html, 'id="' . $id . '"');
    if ($start === false) {
        return '';
    }
    $panel = substr($html, $start);
    $end = strpos($panel, '<div class="corex-tabs__section');

    return $end === false ? $panel : substr($panel, 0, $end);
}

beforeEach(function () {
    $administrators = get_users(['role' => 'administrator', 'number' => 1, 'fields' => 'ID']);
    wp_set_current_user((int) ($administrators[0] ?? 0));
    $this->scripts = wp_scripts()->queue;
});

afterEach(function () {
    wp_set_current_user(0);
    foreach (array_diff(wp_scripts()->queue, $this->scripts) as $handle) {
        wp_dequeue_script($handle);
    }
});

it('FR-033, TC-BLK-01-01: each panel holds its blocks: a pricing group in one, an accordion in another', function () {
    $pricing = '<!-- wp:columns --><div class="wp-block-columns"><!-- wp:column --><div class="wp-block-column">'
        . '<!-- wp:corex/pricing {"plan":"Starter","price":"10"} /-->'
        . '</div><!-- /wp:column --><!-- wp:column --><div class="wp-block-column">'
        . '<!-- wp:corex/pricing {"plan":"Team","price":"40"} /-->'
        . '</div><!-- /wp:column --></div><!-- /wp:columns -->';
    $faq = '<!-- wp:corex/accordion --><!-- wp:corex/accordion-item {"question":"Can I cancel?"} -->'
        . tabsTestParagraph('Yes, at any time.') . '<!-- /wp:corex/accordion-item --><!-- /wp:corex/accordion -->';
    $html = do_blocks(tabsTestBlock(
        tabsTestTab('Overview', tabsTestParagraph('What the plan includes.'), ['fragment' => 'tc0101-overview'])
        . tabsTestTab('Pricing', $pricing, ['fragment' => 'tc0101-pricing'])
        . tabsTestTab('FAQ', $faq, ['fragment' => 'tc0101-faq']),
    ));

    expect($html)->toStartWith('<div class="corex-tabs wp-block-corex-tabs"')
        ->and(tabsTestTabs($html))->toBe([
            ['title' => 'Overview', 'id' => 'tc0101-overview'],
            ['title' => 'Pricing', 'id' => 'tc0101-pricing'],
            ['title' => 'FAQ', 'id' => 'tc0101-faq'],
        ])
        ->and(tabsTestPanel($html, 'tc0101-overview'))->toContain('What the plan includes.')
        ->and(tabsTestPanel($html, 'tc0101-pricing'))->toContain('wp-block-columns')
        ->toContain('Starter')
        ->toContain('Team')
        ->and(tabsTestPanel($html, 'tc0101-faq'))->toContain('<details class="corex-accordion__item')
        ->toContain('Can I cancel?')
        ->toContain('Yes, at any time.');
});

it('FR-034, TC-BLK-01-06: with scripts off, every panel is shown under its title, in order: nothing hidden, no radio input', function () {
    $html = do_blocks(tabsTestBlock(
        tabsTestTab('One', tabsTestParagraph('First'), ['fragment' => 'tc0106-one'])
        . tabsTestTab('Two', tabsTestParagraph('Second'), ['fragment' => 'tc0106-two']),
    ));

    expect($html)->not->toContain('hidden')
        ->not->toContain('<input')
        ->not->toContain('role=')
        ->and(strpos($html, '>One<'))->toBeLessThan(strpos($html, 'First'))
        ->and(strpos($html, 'First'))->toBeLessThan(strpos($html, '>Two<'))
        ->and(strpos($html, '>Two<'))->toBeLessThan(strpos($html, 'Second'));
});

it("FR-033: a tab's root carries its own class and its parent's prefix", function () {
    $html = do_blocks(tabsTestBlock(tabsTestTab('One', tabsTestParagraph('A'), ['fragment' => 'root-class', 'className' => 'is-first'])));

    expect($html)->toContain('<div class="corex-tabs__section is-first wp-block-corex-tab"><div class="corex-tabs__title">One</div>');
});

it('FR-004: a tab declares no anchor; its fragment is its id', function () {
    $type = WP_Block_Type_Registry::get_instance()->get_registered('corex/tab');

    expect($type)->not->toBeNull()
        ->and($type->supports['anchor'] ?? false)->toBeFalse()
        ->and($type->parent)->toBe(['corex/tabs']);
});

it('FR-033: two tabs with the same label, in one block or two, have different ids; an Arabic label gives an Arabic one', function () {
    $html = do_blocks(
        tabsTestBlock(tabsTestTab('Same label', '') . tabsTestTab('Same label', ''))
        . tabsTestBlock(tabsTestTab('Same label', '') . tabsTestTab('خطط الأسعار', '')),
    );
    $ids = array_column(tabsTestTabs($html), 'id');

    expect($ids)->toHaveCount(4)
        ->and(array_unique($ids))->toHaveCount(4)
        ->and($ids[0])->toStartWith('same-label')
        ->and($ids[1])->toStartWith('same-label-')
        ->and($ids[3])->toStartWith('خطط-الأسعار');
});

it('FR-033: a label keeps bold and italic, and loses a link and an id, which the tab and phone row would repeat', function () {
    $html = do_blocks(tabsTestBlock(tabsTestTab('Our <strong id="plans-note">plans</strong> <em>now</em> <a href="/elsewhere">here</a>', '')));

    expect($html)->toContain('<div class="corex-tabs__title">Our <strong>plans</strong> <em>now</em> here</div>')
        ->not->toContain('plans-note')
        ->not->toContain('href="/elsewhere"');
});

it('FR-033: a tab with no label is skipped on the page, and tabs of such tabs print nothing', function () {
    $html = do_blocks(tabsTestBlock(tabsTestTab('', tabsTestParagraph('Orphan panel')) . tabsTestTab('Kept', tabsTestParagraph('A'))));

    expect(tabsTestTabs($html))->toHaveCount(1)
        ->and($html)->not->toContain('Orphan panel')
        ->and(do_blocks(tabsTestBlock(tabsTestTab('', tabsTestParagraph('A')))))->toBe('');
});

it('FR-033: tabs inside a tab are drawn inside its panel', function () {
    $inner = tabsTestBlock(tabsTestTab('Monthly', tabsTestParagraph('M'), ['fragment' => 'nested-monthly']));
    $html = do_blocks(tabsTestBlock(tabsTestTab('Pricing', $inner, ['fragment' => 'nested-pricing'])));

    expect(array_column(tabsTestTabs($html), 'id'))->toBe(['nested-pricing', 'nested-monthly'])
        ->and(tabsTestPanel($html, 'nested-pricing'))->toContain('<div class="corex-tabs wp-block-corex-tabs">');
});

it("FR-039, TC-BLK-01-07: tabs saved in the old shape print today's markup, byte for byte", function () {
    $html = do_blocks((string) file_get_contents(TABS_TEST_FIXTURES . '/saved.html'));
    // The radio group's name is WordPress's unique id, numbered by request: the captured page had 1.
    $normalised = preg_replace('/corex-tabs-\d+/', 'corex-tabs-1', $html);

    expect($normalised)->toBe((string) file_get_contents(TABS_TEST_FIXTURES . '/page.html'));
});

it('FR-034: tabs that hold blocks load the view script; old tabs alone load none, as before', function () {
    $handles = WP_Block_Type_Registry::get_instance()->get_registered('corex/tabs')->view_script_handles;
    $enqueued = static fn (): bool => array_filter($handles, static fn (string $handle): bool => wp_script_is($handle, 'enqueued')) !== [];

    expect($handles)->not->toBe([]);

    // A page that has not drawn tabs yet: an earlier test in this run may have enqueued the script.
    array_map('wp_dequeue_script', $handles);
    do_blocks((string) file_get_contents(TABS_TEST_FIXTURES . '/saved.html'));
    $old = $enqueued();

    do_blocks(tabsTestBlock(tabsTestTab('One', tabsTestParagraph('A'))));
    $new = $enqueued();

    // Old tabs after new ones leave the script the new ones need.
    do_blocks((string) file_get_contents(TABS_TEST_FIXTURES . '/saved.html'));

    expect($old)->toBeFalse()
        ->and($new)->toBeTrue()
        ->and($enqueued())->toBeTrue();
});

it('FR-035: tabs set to advance print their seconds on the root, through WordPress; an attribute of the wrong type is its default', function () {
    $tab = tabsTestTab('One', tabsTestParagraph('A'), ['fragment' => 'advance-one']);
    $rootOf = static fn (string $html): string => substr($html, 0, (int) strpos($html, '>') + 1);

    expect($rootOf(do_blocks(tabsTestBlock($tab, ['advance' => true, 'seconds' => 8]))))
        ->toContain('data-corex-tabs-advance="8"')
        ->and($rootOf(do_blocks(tabsTestBlock($tab, ['advance' => true]))))->toContain('data-corex-tabs-advance="5"')
        ->and($rootOf(do_blocks(tabsTestBlock($tab, ['advance' => true, 'seconds' => 1]))))->toContain('data-corex-tabs-advance="4"')
        ->and($rootOf(do_blocks(tabsTestBlock($tab, ['advance' => true, 'seconds' => 'soon']))))->toContain('data-corex-tabs-advance="5"')
        ->and($rootOf(do_blocks(tabsTestBlock($tab))))->toBe('<div class="corex-tabs wp-block-corex-tabs">');
});

it('FR-046, FR-047: "On a phone" reaches the root through WordPress; at its default, or as no choice of it, the bytes are the same', function () {
    $tab = tabsTestTab('One', tabsTestParagraph('A'), ['fragment' => 'phone-one']);
    $draw = static fn (array $attributes): string => (string) preg_replace('/phone-one-\d+/', 'phone-one', do_blocks(tabsTestBlock($tab, $attributes)));
    $before = '<div class="corex-tabs wp-block-corex-tabs">';

    $default = $draw([]);

    expect($default)->toStartWith($before)
        ->and($draw(['phone' => 'accordion']))->toBe($default)
        ->and($draw(['phone' => 'carousel']))->toBe($default)
        ->and($draw(['phone' => 'tabs']))->toBe(str_replace(
            $before,
            '<div class="corex-tabs wp-block-corex-tabs" data-corex-tabs-phone="tabs">',
            $default,
        ));
});

it('FR-045, FR-047: "Open when the page loads" reaches the section of its tab through WordPress; off, the bytes are the same', function () {
    $draw = static fn (array $first, array $second): string => (string) preg_replace('/(open-(?:one|two))-\d+/', '$1', do_blocks(tabsTestBlock(
        tabsTestTab('One', tabsTestParagraph('A'), ['fragment' => 'open-one'] + $first)
        . tabsTestTab('Two', tabsTestParagraph('B'), ['fragment' => 'open-two'] + $second),
    )));
    $section = '<div class="corex-tabs__section wp-block-corex-tab">';
    $open = '<div class="corex-tabs__section wp-block-corex-tab" data-corex-tabs-open>';
    $two = '<div class="corex-tabs__title">Two</div>';

    $default = $draw([], []);

    expect($default)->toContain($section . $two)
        ->not->toContain('data-corex-tabs-open')
        ->and($draw(['openByDefault' => false], ['openByDefault' => false]))->toBe($default)
        // A word is no choice of it: WordPress gives an attribute of the wrong type its default.
        ->and($draw([], ['openByDefault' => 'yes']))->toBe($default)
        ->and($draw([], ['openByDefault' => true]))->toBe(str_replace($section . $two, $open . $two, $default));
});

it('FR-045: every printed tab that asks says so, in order, for the script to open the first; one with no label prints nothing', function () {
    $html = do_blocks(tabsTestBlock(
        tabsTestTab('', tabsTestParagraph('Orphan'), ['openByDefault' => true])
        . tabsTestTab('One', tabsTestParagraph('A'))
        . tabsTestTab('Two', tabsTestBlock(tabsTestTab('Inside', tabsTestParagraph('I'), ['openByDefault' => true])), ['openByDefault' => true])
        . tabsTestTab('Three', tabsTestParagraph('C'), ['openByDefault' => true]),
    ));
    preg_match_all('/<div class="corex-tabs__section[^>]*>(?=<div class="corex-tabs__title">([^<]*))/', $html, $sections);

    expect($sections[1])->toBe(['One', 'Two', 'Inside', 'Three'])
        ->and(array_map(static fn (string $tag): bool => str_contains($tag, ' data-corex-tabs-open'), $sections[0]))
        ->toBe([false, true, true, true])
        ->and($html)->not->toContain('Orphan')
        ->not->toContain('hidden');
});

it('FR-047: tabs in the old shape print the bytes they printed, whatever is set on a tab of theirs', function () {
    $saved = '<!-- wp:corex/tabs ' . wp_json_encode(['tabs' => [
        ['label' => 'One', 'content' => 'A'],
        ['label' => 'Two', 'content' => 'B', 'openByDefault' => true],
    ]]) . ' /-->';
    $draw = static fn (string $content): string => (string) preg_replace('/corex-tabs-\d+/', 'corex-tabs-1', do_blocks($content));

    expect($draw($saved))->toBe($draw(str_replace(',"openByDefault":true', '', $saved)))
        ->toContain('type="radio"')
        ->not->toContain('data-corex-tabs-open');
});
