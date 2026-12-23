<?php

/**
 * A tab, drawn (spec 136 slice 6a, User Story 5; FR-033, FR-034).
 *
 * A tab prints its title, then its panel, whose `id` is its fragment; with scripts off both are shown.
 * The fragment is the one saved, or one made from the label: Unicode letters, marks and digits kept,
 * any other run of characters one hyphen, lower case where the script has case, so an Arabic label
 * gives an Arabic fragment. A fragment already printed in this request gets a number added (`-2`,
 * `-3`), so two tabs with the same label, in one block or two, differ. A tab with no label prints
 * nothing and takes no fragment. A tab set to open when the page loads says so on its section (slice 11a;
 * FR-045); one that is not prints the bytes it printed before the setting (FR-047).
 *
 * @package Corex\Tests\Unit\Ui
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Ui\Blocks\TabFragments;
use Corex\Ui\Blocks\TabRenderer;

beforeEach(function () {
    Functions\when('esc_attr')->returnArg();
    Functions\when('wp_kses')->returnArg();
    Functions\when('wp_strip_all_tags')->alias(static fn (string $text): string => trim(strip_tags($text)));
});

/** What a tab draws: its title, then its panel. */
function tabTestHtml(string $label, string $id, string $panel = ''): string
{
    return '<div class="corex-tabs__section">'
        . '<div class="corex-tabs__title">' . $label . '</div>'
        . '<div class="corex-tabs__panel" id="' . $id . '">' . $panel . '</div>'
        . '</div>';
}

it('FR-033, FR-034: a tab prints its title, then its panel, whose id is its fragment; nothing is hidden', function () {
    $html = (new TabRenderer(new TabFragments()))
        ->render(['label' => 'Overview', 'fragment' => 'overview'], '<p>Intro.</p>', (object) []);

    expect($html)->toBe(tabTestHtml('Overview', 'overview', '<p>Intro.</p>'))
        ->not->toContain('hidden')
        ->not->toContain('role=');
});

it('FR-033: a tab with no label is skipped on the page, and takes no fragment', function () {
    $fragments = new TabFragments();
    $renderer = new TabRenderer($fragments);

    expect($renderer->render(['label' => '  ', 'fragment' => 'overview'], '<p>A</p>', (object) []))->toBe('')
        ->and($renderer->render(['fragment' => 'overview'], '<p>A</p>', (object) []))->toBe('')
        ->and($renderer->render(['label' => 'Overview', 'fragment' => 'overview'], '', (object) []))
        ->toBe(tabTestHtml('Overview', 'overview'));
});

it('FR-033: a tab with no fragment saved takes one made from its label', function () {
    $renderer = new TabRenderer(new TabFragments());

    expect($renderer->render(['label' => 'Plans &amp; <strong>Pricing</strong>'], '', (object) []))
        ->toBe(tabTestHtml('Plans &amp; <strong>Pricing</strong>', 'plans-pricing'));
});

it('FR-033: a fragment keeps the letters of any script: an Arabic label gives an Arabic fragment', function (string $label, string $fragment) {
    expect((new TabFragments())->fragmentOf($label))->toBe($fragment);
})->with([
    'English, lower case' => ['Overview', 'overview'],
    'spaces to hyphens' => ['  Our   Plans ', 'our-plans'],
    'punctuation dropped' => ['FAQ & help?', 'faq-help'],
    'digits kept' => ['Plan 2026', 'plan-2026'],
    'Arabic' => ['الأسعار والخطط', 'الأسعار-والخطط'],
    'Arabic with its marks' => ['مُقدّمة', 'مُقدّمة'],
    'a script with case' => ['ÜBERSICHT Größe', 'übersicht-größe'],
    'markup and entities' => ['<em>Q&amp;A</em>', 'q-a'],
    'nothing left' => ['???', ''],
]);

it('FR-033: a fragment written in the editor is kept, in the same form', function () {
    $renderer = new TabRenderer(new TabFragments());

    expect($renderer->render(['label' => 'Overview', 'fragment' => 'Start Here'], '', (object) []))
        ->toBe(tabTestHtml('Overview', 'start-here'));
});

it('FR-033: a tab whose label and fragment hold no letter or digit takes the fragment "tab"', function () {
    $renderer = new TabRenderer(new TabFragments());

    expect($renderer->render(['label' => '★', 'fragment' => '!!'], '', (object) []))->toBe(tabTestHtml('★', 'tab'));
});

it('FR-033: two tabs with the same label, in one block or two, differ: a fragment already printed gets a number', function () {
    $renderer = new TabRenderer(new TabFragments());
    $draw = static fn (string $label, string $fragment = ''): string => $renderer->render(
        ['label' => $label, 'fragment' => $fragment],
        '',
        (object) [],
    );

    // The first block's two tabs, then a second block's.
    expect($draw('Overview', 'overview'))->toBe(tabTestHtml('Overview', 'overview'))
        ->and($draw('Overview', 'overview'))->toBe(tabTestHtml('Overview', 'overview-2'))
        ->and($draw('Overview'))->toBe(tabTestHtml('Overview', 'overview-3'))
        ->and($draw('الأسعار'))->toBe(tabTestHtml('الأسعار', 'الأسعار'))
        ->and($draw('الأسعار'))->toBe(tabTestHtml('الأسعار', 'الأسعار-2'));
});

it('FR-033: a number added never repeats a fragment printed before it', function () {
    $fragments = new TabFragments();

    expect($fragments->claim('overview-2'))->toBe('overview-2')
        ->and($fragments->claim('overview'))->toBe('overview')
        ->and($fragments->claim('overview'))->toBe('overview-3')
        ->and($fragments->claim('overview-2'))->toBe('overview-2-2');
});

it('FR-047: a tab not set to open when the page loads prints the bytes it printed before the setting', function (array $off) {
    $html = (new TabRenderer(new TabFragments()))
        ->render(['label' => 'Overview', 'fragment' => 'overview'] + $off, '<p>Intro.</p>', (object) []);

    expect($html)->toBe(tabTestHtml('Overview', 'overview', '<p>Intro.</p>'));
})->with([
    'nothing set' => [[]],
    'off, saved' => [['openByDefault' => false]],
    'emptied' => [['openByDefault' => null]],
]);

it('FR-045: a tab set to open when the page loads says so on its section, and nothing is hidden or marked open', function () {
    $html = (new TabRenderer(new TabFragments()))
        ->render(['label' => 'Overview', 'fragment' => 'overview', 'openByDefault' => true], '<p>Intro.</p>', (object) []);

    expect($html)->toBe(str_replace(
        '<div class="corex-tabs__section">',
        '<div class="corex-tabs__section" data-corex-tabs-open>',
        tabTestHtml('Overview', 'overview', '<p>Intro.</p>'),
    ));
});

it('FR-045: a tab with no label prints nothing, set to open or not', function () {
    expect((new TabRenderer(new TabFragments()))->render(['label' => ' ', 'openByDefault' => true], '<p>A</p>', (object) []))->toBe('');
});

it('FR-061: the new markup holds no colour, size or inline style', function () {
    $html = (new TabRenderer(new TabFragments()))->render(['label' => 'L', 'fragment' => 'l'], '', (object) []);

    expect($html)->not->toMatch('/#[0-9a-fA-F]{3,6}\b/')
        ->not->toMatch('/\b\d+px\b/')
        ->not->toMatch('/style\s*=/');
});
