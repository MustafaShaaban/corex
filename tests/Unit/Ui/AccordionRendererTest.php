<?php

/**
 * The accordion and its items, drawn (spec 136 slice 5, User Story 4; FR-030, FR-031, FR-032, FR-039).
 *
 * An accordion that holds accordion items prints its root around what they drew. One saved in the old
 * shape (its questions and answers in `items`, no inner blocks) is drawn from that attribute in the new
 * markup, with the same questions and answers. An item draws a native `details`: its question in the
 * `summary`, as a heading of the accordion's level or as plain text, then the kit's chevron, then its
 * answer. "Open one at a time" is the `name` of `details`, the same for every item of one accordion.
 *
 * Slice 10a (FR-041, FR-042, FR-044) adds an item open when the page loads and an accordion that always
 * keeps one open. Which item of an accordion that holds items is open is read from what the items drew,
 * with WordPress's own tag processor, so those cases are in `tests/Integration/Blocks/AccordionTest.php`.
 *
 * Slice 10b (FR-043) adds a picture beside an item's question; which picture is printed, and how, is
 * `AccordionPictureTest`'s.
 *
 * @package Corex\Tests\Unit\Ui
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Ui\Blocks\AccordionGroups;
use Corex\Ui\Blocks\AccordionItemMarkup;
use Corex\Ui\Blocks\AccordionItemRenderer;
use Corex\Ui\Blocks\AccordionOpenItem;
use Corex\Ui\Blocks\AccordionPicture;
use Corex\Ui\Blocks\AccordionRenderer;
use Corex\Ui\Blocks\AccordionViewScript;
use Corex\Ui\Blocks\InnerContent;
use Corex\Ui\Blocks\OwnSizes;

beforeEach(function () {
    Functions\when('esc_attr')->returnArg();
    Functions\when('wp_kses_post')->returnArg();
    $this->ids = 0;
    Functions\when('wp_unique_id')->alias(fn (string $prefix = ''): string => $prefix . (string) ++$this->ids);
    $this->scripts = [];
    Functions\when('wp_enqueue_script')->alias(function (string $handle): void {
        $this->scripts[] = $handle;
    });
});

function accordionRenderer(): AccordionRenderer
{
    return new AccordionRenderer(
        new AccordionItemMarkup(new InnerContent()),
        new InnerContent(),
        new AccordionOpenItem(),
        new AccordionViewScript(),
    );
}

function accordionItemRenderer(): AccordionItemRenderer
{
    return new AccordionItemRenderer(new AccordionItemMarkup(new InnerContent()), new AccordionPicture(new OwnSizes()));
}

/** What the item markup draws for a question, as a string to compare. */
function accordionItemHtml(string $question, string $answer = '', string $tag = 'span', string $name = ''): string
{
    return '<details class="corex-accordion__item"' . ($name === '' ? '' : ' name="' . $name . '"') . '>'
        . '<summary class="corex-accordion__summary"><' . $tag . ' class="corex-accordion__question">' . $question . '</' . $tag . '>'
        . AccordionItemMarkup::CHEVRON . '</summary>'
        . ($answer === '' ? '' : '<div class="corex-accordion__content">' . $answer . '</div>')
        . '</details>';
}

/** A block as WordPress passes it, with inner blocks and context. */
function accordionBlock(array $innerBlocks = [], array $context = []): object
{
    return (object) ['inner_blocks' => $innerBlocks, 'context' => $context];
}

it("FR-032: the kit's chevron is an icon hidden from assistive technology, painted in the text colour", function () {
    expect(AccordionItemMarkup::CHEVRON)->toContain('class="corex-accordion__icon"')
        ->toContain('aria-hidden="true"')
        ->toContain('focusable="false"')
        ->toContain('stroke="currentColor"')
        ->not->toMatch('/\b\d+px\b/');
});

it('FR-030: an item draws its question in the summary and its answer after it', function () {
    $html = accordionItemRenderer()
        ->render(['question' => 'What is CoreX?'], '<p>A framework.</p>', accordionBlock());

    expect($html)->toBe(accordionItemHtml('What is CoreX?', '<p>A framework.</p>'));
});

it('FR-030: an item with no question prints nothing; one with no answer prints no answer', function () {
    $renderer = accordionItemRenderer();

    expect($renderer->render(['question' => '  '], '<p>A</p>', accordionBlock()))->toBe('')
        ->and($renderer->render([], '<p>A</p>', accordionBlock()))->toBe('')
        ->and($renderer->render(['question' => 'Q'], "\n", accordionBlock()))->toBe(accordionItemHtml('Q'));
});

it('FR-030: an answer made only of empty paragraphs is no answer, so the item opens to no empty strip', function (string $answer) {
    $renderer = accordionItemRenderer();

    expect($renderer->render(['question' => 'Q'], $answer, accordionBlock()))->toBe(accordionItemHtml('Q'));
})->with([
    'an empty paragraph' => ['<p></p>'],
    'one with a class, around new lines' => ["\n<p class=\"wp-block-paragraph\"></p>\n"],
    'spaces and a no-break space' => ['<p> &nbsp; </p><p>&#160;</p>'],
    'a no-break space as a character' => ["<p>\u{00A0}</p>"],
    'a line break alone' => ['<p><br></p>'],
]);

it('FR-030: an answer with text in any paragraph, or another block, is kept', function () {
    $renderer = accordionItemRenderer();

    expect($renderer->render(['question' => 'Q'], '<p></p><p>Yes.</p>', accordionBlock()))
        ->toBe(accordionItemHtml('Q', '<p></p><p>Yes.</p>'))
        ->and($renderer->render(['question' => 'Q'], '<p></p><figure><img src="a.jpg" alt="A"></figure>', accordionBlock()))
        ->toBe(accordionItemHtml('Q', '<p></p><figure><img src="a.jpg" alt="A"></figure>'));
});

it("FR-032: an item's question is a heading of the accordion's level, plain text by default or out of range", function () {
    $renderer = accordionItemRenderer();
    $at = static fn (mixed $level): string => $renderer->render(
        ['question' => 'Q'],
        '',
        accordionBlock([], ['corex/accordionHeadingLevel' => $level]),
    );

    expect($at(3))->toBe(accordionItemHtml('Q', '', 'h3'))
        ->and($at('6'))->toBe(accordionItemHtml('Q', '', 'h6'))
        ->and($at(0))->toBe(accordionItemHtml('Q'))
        ->and($at(1))->toBe(accordionItemHtml('Q'))
        ->and($at(7))->toBe(accordionItemHtml('Q'));
});

it('FR-031: an item takes the name its accordion gives it, so one opens at a time', function () {
    $html = accordionItemRenderer()
        ->render(['question' => 'Q'], '', accordionBlock([], ['corex/accordionName' => 'corex-accordion-4']));

    expect($html)->toBe(accordionItemHtml('Q', '', 'span', 'corex-accordion-4'));
});

it('FR-030: an accordion that holds items prints its root around what they drew', function () {
    $renderer = accordionRenderer();
    $items = accordionItemHtml('Q1', '<p>A1</p>') . "\n" . accordionItemHtml('Q2', '<p>A2</p>');

    expect($renderer->render([], $items, accordionBlock([(object) [], (object) []])))
        ->toBe('<div class="corex-accordion">' . $items . '</div>')
        // Items that all drew nothing (none has a question): the accordion prints nothing.
        ->and($renderer->render([], "\n\n", accordionBlock([(object) []])))->toBe('');
});

it('FR-039: an accordion saved in the old shape is drawn from its items in the new markup, keeping every question and answer', function () {
    $html = accordionRenderer()->render([
        'items' => [
            ['title' => 'What is Corex?', 'content' => 'A WordPress framework.'],
            ['title' => 'Title only', 'content' => ''],
            ['title' => '', 'content' => 'An answer with no question is skipped, as before.'],
        ],
    ], '', accordionBlock());

    expect($html)->toBe(
        '<div class="corex-accordion">'
        . accordionItemHtml('What is Corex?', 'A WordPress framework.')
        . accordionItemHtml('Title only')
        . '</div>'
    );
});

it('FR-039: an old accordion with nothing in it prints nothing', function () {
    $renderer = accordionRenderer();

    expect($renderer->render(['items' => []], '', accordionBlock()))->toBe('')
        ->and($renderer->render([], '', accordionBlock()))->toBe('');
});

it('FR-039: an old accordion saved as delimited text prints nothing; only the editor migrates it (DECISIONS #683)', function () {
    $html = accordionRenderer()->render(['items' => "Q | A\nTitle only"], '', accordionBlock());

    expect($html)->toBe('');
});

it('FR-031, FR-032: an old accordion takes the heading level and one name for all its items', function () {
    $html = accordionRenderer()->render([
        'items' => [['title' => 'Q1', 'content' => 'A1'], ['title' => 'Q2', 'content' => 'A2']],
        'oneOpen' => true,
        'headingLevel' => 4,
    ], '', accordionBlock());

    expect($html)->toBe(
        '<div class="corex-accordion">'
        . accordionItemHtml('Q1', 'A1', 'h4', 'corex-accordion-1')
        . accordionItemHtml('Q2', 'A2', 'h4', 'corex-accordion-1')
        . '</div>'
    );
});

it('FR-031: an accordion with "Open one at a time" gives each of its items the same name, another accordion another', function () {
    $groups = new AccordionGroups();
    $first = (object) ['name' => 'corex/accordion', 'attributes' => ['oneOpen' => true]];
    $second = (object) ['name' => 'corex/accordion', 'attributes' => ['oneOpen' => true]];
    $item = ['blockName' => 'corex/accordion-item'];

    $a = $groups->context([], $item, $first)[AccordionGroups::CONTEXT];
    $b = $groups->context(['postId' => 7], $item, $first);
    $c = $groups->context([], $item, $second)[AccordionGroups::CONTEXT];

    expect($a)->toBe('corex-accordion-1')
        ->and($b)->toBe(['postId' => 7, AccordionGroups::CONTEXT => 'corex-accordion-1'])
        ->and($c)->toBe('corex-accordion-2');
});

it('FR-031: an item of an accordion with the setting off has no name, even inside one that has it on', function () {
    $groups = new AccordionGroups();
    $off = (object) ['name' => 'corex/accordion', 'attributes' => ['oneOpen' => false]];

    // An outer accordion's name reaches its descendants as block context; an inner one turns it off.
    expect($groups->context([AccordionGroups::CONTEXT => 'corex-accordion-9'], ['blockName' => 'corex/accordion-item'], $off))
        ->toBe([AccordionGroups::CONTEXT => '']);
});

it('FR-031: leaves the context of every other block as it is', function () {
    $groups = new AccordionGroups();
    $accordion = (object) ['name' => 'corex/accordion', 'attributes' => ['oneOpen' => true]];
    $group = (object) ['name' => 'core/group', 'attributes' => []];

    expect($groups->context(['postId' => 1], ['blockName' => 'core/paragraph'], $accordion))->toBe(['postId' => 1])
        ->and($groups->context(['postId' => 1], ['blockName' => 'corex/accordion-item'], $group))->toBe(['postId' => 1])
        ->and($groups->context(['postId' => 1], ['blockName' => 'corex/accordion-item'], null))->toBe(['postId' => 1]);
});

/** What an accordion printed before slice 10, written out: two items, a heading level, a shared name. */
const ACCORDION_BEFORE = '<div class="corex-accordion">'
    . '<details class="corex-accordion__item" name="corex-accordion-1"><summary class="corex-accordion__summary">'
    . '<h3 class="corex-accordion__question">Q1</h3><svg class="corex-accordion__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
    . '<path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"></path></svg>'
    . '</summary><div class="corex-accordion__content">A1</div></details>'
    . '<details class="corex-accordion__item" name="corex-accordion-1"><summary class="corex-accordion__summary">'
    . '<h3 class="corex-accordion__question">Q2</h3><svg class="corex-accordion__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
    . '<path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"></path></svg>'
    . '</summary><div class="corex-accordion__content">A2</div></details>'
    . '</div>';

it('FR-044: with the settings off, or saved as off, an accordion in the old shape prints the same bytes as before', function (array $settings) {
    $html = accordionRenderer()->render($settings + [
        'items' => [['title' => 'Q1', 'content' => 'A1'], ['title' => 'Q2', 'content' => 'A2']],
        'oneOpen' => true,
        'headingLevel' => 3,
    ], '', accordionBlock());

    expect($html)->toBe(ACCORDION_BEFORE)
        ->and($this->scripts)->toBe([]);
})->with(['not saved' => [[]], 'saved as off' => [['keepOneOpen' => false]]]);

it('FR-044: with the settings off, or saved as off, an accordion that holds items prints the same bytes as before', function (array $item, array $accordion) {
    $items = accordionItemRenderer();
    $context = ['corex/accordionHeadingLevel' => 3, 'corex/accordionName' => 'corex-accordion-1'];
    $drawn = $items->render(['question' => 'Q1'] + $item, 'A1', accordionBlock([], $context))
        . $items->render(['question' => 'Q2'] + $item, 'A2', accordionBlock([], $context));

    expect(accordionRenderer()->render($accordion, $drawn, accordionBlock([(object) [], (object) []])))->toBe(ACCORDION_BEFORE)
        ->and($this->scripts)->toBe([]);
})->with([
    'not saved' => [[], []],
    'saved as off' => [['openByDefault' => false], ['keepOneOpen' => false]],
    'a picture chosen, then removed' => [['picture' => [], 'pictureAlt' => ''], []],
]);

it('FR-041: an item set to open when the page loads is printed open, with its name or without one', function () {
    $renderer = accordionItemRenderer();
    $item = ['question' => 'Q', 'openByDefault' => true];

    expect($renderer->render($item, '', accordionBlock()))->toStartWith('<details class="corex-accordion__item" open>')
        ->and($renderer->render($item, '', accordionBlock([], ['corex/accordionName' => 'corex-accordion-4'])))
        ->toStartWith('<details class="corex-accordion__item" name="corex-accordion-4" open>');
});

it('FR-043: the picture is the first thing in the summary, before the question and outside its heading, closed and open', function (bool $isOpen) {
    Functions\when('wp_get_attachment_metadata')->justReturn(false);
    Functions\when('wp_get_global_settings')->justReturn(null);
    Functions\when('wp_get_attachment_url')->justReturn('https://example.test/a.jpg');
    Functions\when('wp_get_attachment_image')->alias(
        static fn (int $id, string $size, bool $icon, array $attributes): string => "<img from=\"library\" alt=\"{$attributes['alt']}\">",
    );
    $html = accordionItemRenderer()->render(
        ['question' => 'Q', 'picture' => ['id' => 7], 'pictureAlt' => 'Our office', 'openByDefault' => $isOpen],
        '<p>A</p>',
        accordionBlock([], ['corex/accordionHeadingLevel' => 3]),
    );
    $without = accordionItemRenderer()->render(['question' => 'Q', 'openByDefault' => $isOpen], '<p>A</p>', accordionBlock([], ['corex/accordionHeadingLevel' => 3]));

    expect($html)->toContain('<summary class="corex-accordion__summary"><img from="library" alt="Our office"><h3 class="corex-accordion__question">Q</h3><svg ')
        ->and(str_replace('<img from="library" alt="Our office">', '', $html))->toBe($without);
})->with(['closed' => [false], 'open' => [true]]);

it('FR-043: an accordion in the old shape has no picture', function () {
    $html = accordionRenderer()->render(['items' => [['title' => 'Q', 'content' => 'A', 'picture' => ['id' => 7]]]], '', accordionBlock());

    expect($html)->toBe('<div class="corex-accordion">' . accordionItemHtml('Q', 'A') . '</div>');
});

it('FR-041: with "Open one at a time" off, every item that asks is open: the accordion prints what its items drew', function () {
    $items = '<details class="corex-accordion__item" open></details><details class="corex-accordion__item" open></details>';

    expect(accordionRenderer()->render([], $items, accordionBlock([(object) []])))->toBe('<div class="corex-accordion">' . $items . '</div>');
});

it('FR-042: an old accordion that always keeps one open prints its first item open, says so on its root and loads the script', function () {
    $html = accordionRenderer()->render([
        'items' => [['title' => '', 'content' => 'Skipped'], ['title' => 'Q1', 'content' => 'A1'], ['title' => 'Q2', 'content' => 'A2']],
        'oneOpen' => true,
        'keepOneOpen' => true,
    ], '', accordionBlock());

    expect($html)->toStartWith('<div class="corex-accordion" data-corex-accordion-keep-open><details class="corex-accordion__item" name="corex-accordion-1" open>')
        ->and(substr_count($html, ' open>'))->toBe(1)
        ->and($html)->toContain('<details class="corex-accordion__item" name="corex-accordion-1"><summary')
        ->and($this->scripts)->toBe(['corex-accordion-view-script']);
});

it('FR-042: "Always keep one open" is ignored without "Open one at a time", in both shapes', function () {
    $item = '<details class="corex-accordion__item"></details>';
    $old = accordionRenderer()->render(['items' => [['title' => 'Q', 'content' => '']], 'keepOneOpen' => true], '', accordionBlock());

    expect(accordionRenderer()->render(['keepOneOpen' => true], $item, accordionBlock([(object) []])))->toBe('<div class="corex-accordion">' . $item . '</div>')
        ->and($old)->toBe('<div class="corex-accordion">' . accordionItemHtml('Q') . '</div>')
        ->and($this->scripts)->toBe([]);
});

it('FR-042: an accordion that prints nothing loads no script', function () {
    $settings = ['oneOpen' => true, 'keepOneOpen' => true];

    expect(accordionRenderer()->render($settings, " \n", accordionBlock([(object) []])))->toBe('')
        ->and(accordionRenderer()->render($settings, '', accordionBlock()))->toBe('')
        ->and($this->scripts)->toBe([]);
});

it("FR-042: WordPress is given no view script of CoreX's to load for every accordion, and keeps a site's; other blocks keep theirs", function () {
    $script = new AccordionViewScript();
    $tabs = ['view_script_handles' => ['corex-tabs-view-script']];

    expect($script->keepScript(['title' => 'Accordion', 'view_script_handles' => ['site-a', 'corex-accordion-view-script', 'site-b']], 'corex/accordion'))
        ->toBe(['title' => 'Accordion', 'view_script_handles' => ['site-a', 'site-b']])
        ->and($script->keepScript($tabs, 'corex/tabs'))->toBe($tabs);
});
