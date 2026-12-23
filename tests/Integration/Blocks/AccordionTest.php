<?php

/**
 * The accordion through WordPress (spec 136 slices 5 and 10, User Story 4; FR-030, FR-031, FR-032, FR-039
 * to FR-044; TC-BLK-02-01 to 03 and 06 as far as markup reaches; the browser cases are in
 * `tests/e2e/accordion.spec.js`).
 *
 * The new shape, an accordion holding accordion items whose answers hold any blocks, and the old
 * shape, saved before this slice with its questions and answers in `items`, are both drawn by
 * `do_blocks`, so the renderers come from the container, the block context reaches the items and the
 * wrapper attributes are merged.
 *
 * @package Corex\Tests\Integration\Blocks
 */

declare(strict_types=1);

use Corex\Ui\Patterns\PatternLibrary;

/** An accordion item in the saved shape: its question, and its answer's blocks. */
function accordionTestItem(string $question, string $answer, array $extra = []): string
{
    return sprintf(
        '<!-- wp:corex/accordion-item %s -->%s<!-- /wp:corex/accordion-item -->',
        wp_json_encode(['question' => $question] + $extra, JSON_UNESCAPED_SLASHES),
        $answer,
    );
}

/** An accordion in the saved shape, holding the given items. */
function accordionTestBlock(string $items, array $attributes = []): string
{
    return sprintf(
        '<!-- wp:corex/accordion %s -->%s<!-- /wp:corex/accordion -->',
        $attributes === [] ? '' : wp_json_encode($attributes, JSON_UNESCAPED_SLASHES),
        $items,
    );
}

function accordionTestParagraph(string $text): string
{
    return '<!-- wp:paragraph --><p>' . $text . '</p><!-- /wp:paragraph -->';
}

/**
 * Every `details` of the markup, in order, each with its attributes and the tag of its question.
 *
 * @return list<array{class:string,name:?string,id:?string,open:bool,question:string}>
 */
function accordionTestItems(string $html): array
{
    $items = [];
    $tags = new WP_HTML_Tag_Processor($html);
    while ($tags->next_tag()) {
        if ($tags->get_tag() === 'DETAILS') {
            $items[] = [
                'class' => (string) $tags->get_attribute('class'),
                'name' => $tags->get_attribute('name'),
                'id' => $tags->get_attribute('id'),
                'open' => $tags->get_attribute('open') !== null,
                'question' => '',
            ];
        } elseif ($tags->has_class('corex-accordion__question') && $items !== []) {
            $items[array_key_last($items)]['question'] = $tags->get_tag();
        }
    }

    return $items;
}

it('FR-030, TC-BLK-02-01: an answer holds any blocks: a list, an image and a button render inside it', function () {
    $answer = accordionTestParagraph('Three ways in.')
        . '<!-- wp:list --><ul class="wp-block-list"><!-- wp:list-item --><li>One</li><!-- /wp:list-item --></ul><!-- /wp:list -->'
        . '<!-- wp:image --><figure class="wp-block-image"><img src="https://example.test/a.jpg" alt="A diagram"/></figure><!-- /wp:image -->'
        . '<!-- wp:buttons --><div class="wp-block-buttons"><!-- wp:button --><div class="wp-block-button"><a class="wp-block-button__link wp-element-button" href="https://example.test/start">Start</a></div><!-- /wp:button --></div><!-- /wp:buttons -->';
    $html = do_blocks(accordionTestBlock(
        accordionTestItem('How do I start?', $answer) . accordionTestItem('Is it free?', accordionTestParagraph('Yes.')),
    ));

    // The first item's answer: from its content to the end of its details.
    $answerHtml = substr($html, (int) strpos($html, 'corex-accordion__content'));
    $answerHtml = substr($answerHtml, 0, (int) strpos($answerHtml, '</details>'));

    expect($html)->toStartWith('<div class="corex-accordion wp-block-corex-accordion"')
        ->and(accordionTestItems($html))->toHaveCount(2)
        ->and($html)->toContain('<summary class="corex-accordion__summary"><span class="corex-accordion__question">How do I start?</span>')
        ->and($answerHtml)->toContain('<li>One</li>')
        ->toContain('alt="A diagram"')
        ->toContain('class="wp-block-button__link wp-element-button" href="https://example.test/start"');
});

it("FR-030: an item's root carries its own class, its anchor and its parent's prefix", function () {
    $html = do_blocks(accordionTestBlock(accordionTestItem('Q', accordionTestParagraph('A'), ['anchor' => 'pricing-question'])));
    [$item] = accordionTestItems($html);

    expect($item['id'])->toBe('pricing-question')
        ->and(explode(' ', $item['class']))->toContain('corex-accordion__item', 'wp-block-corex-accordion-item');
});

it('FR-030: an item with no question is skipped on the page, and an accordion of such items prints nothing', function () {
    $html = do_blocks(accordionTestBlock(accordionTestItem('', accordionTestParagraph('Orphan answer')) . accordionTestItem('Kept', accordionTestParagraph('A'))));

    expect(accordionTestItems($html))->toHaveCount(1)
        ->and($html)->not->toContain('Orphan answer')
        ->and(do_blocks(accordionTestBlock(accordionTestItem('', accordionTestParagraph('A')))))->toBe('');
});

it('FR-030: a question saved with the empty paragraph its item starts with has no answer on the page', function () {
    // What the editor saves for an item whose starting paragraph was left empty.
    $html = do_blocks(accordionTestBlock(accordionTestItem('No answer yet?', '<!-- wp:paragraph -->' . "\n" . '<p></p>' . "\n" . '<!-- /wp:paragraph -->')));

    expect(accordionTestItems($html))->toHaveCount(1)
        ->and($html)->not->toContain('corex-accordion__content');
});

it('FR-031, TC-BLK-02-03: with "Open one at a time" off, the default, no item has a name, so several stay open', function () {
    $items = accordionTestItems(do_blocks(accordionTestBlock(accordionTestItem('Q1', '') . accordionTestItem('Q2', ''))));

    expect(array_column($items, 'name'))->toBe([null, null]);
});

it('FR-031, TC-BLK-02-02: with it on, the items of one accordion share a name, and another accordion has its own', function () {
    $two = accordionTestItem('Q1', accordionTestParagraph('A1')) . accordionTestItem('Q2', accordionTestParagraph('A2'));
    $html = do_blocks(accordionTestBlock($two, ['oneOpen' => true]) . accordionTestBlock($two, ['oneOpen' => true]));
    $names = array_column(accordionTestItems($html), 'name');

    expect($names)->toHaveCount(4)
        ->and($names[0])->toStartWith('corex-accordion-')
        ->and($names[1])->toBe($names[0])
        ->and($names[2])->toBe($names[3])
        ->and($names[2])->not->toBe($names[0]);
});

it('FR-031: an accordion inside an answer works on its own', function () {
    $inner = accordionTestBlock(accordionTestItem('Inner 1', '') . accordionTestItem('Inner 2', ''));
    $html = do_blocks(accordionTestBlock(accordionTestItem('Outer 1', $inner) . accordionTestItem('Outer 2', ''), ['oneOpen' => true]));
    $names = array_column(accordionTestItems($html), 'name');

    // Document order: Outer 1, Inner 1, Inner 2, Outer 2.
    expect($names[0])->toStartWith('corex-accordion-')
        ->and($names[3])->toBe($names[0])
        ->and([$names[1], $names[2]])->toBe([null, null]);
});

it('FR-032: the questions are headings of the chosen level, inside the summary, beside the chevron', function () {
    $html = do_blocks(accordionTestBlock(accordionTestItem('Q1', '') . accordionTestItem('Q2', ''), ['headingLevel' => 3]));

    expect(array_column(accordionTestItems($html), 'question'))->toBe(['H3', 'H3'])
        ->and($html)->toContain('<summary class="corex-accordion__summary"><h3 class="corex-accordion__question">Q1</h3><svg class="corex-accordion__icon"')
        ->and(array_column(accordionTestItems(do_blocks(accordionTestBlock(accordionTestItem('Q', '')))), 'question'))->toBe(['SPAN']);
});

it('FR-039, TC-BLK-02-06: an accordion saved before the change keeps its questions and answers', function () {
    // As a page saved before this slice holds it: a self-closing block, its items in the attribute.
    $saved = '<!-- wp:corex/accordion {"items":[{"title":"What is Corex?","content":"A WordPress <strong>framework</strong>."},'
        . '{"title":"Title only","content":""}]} /-->';
    $html = do_blocks($saved);
    $items = accordionTestItems($html);

    expect($html)->toStartWith('<div class="corex-accordion wp-block-corex-accordion"')
        ->and($items)->toHaveCount(2)
        ->and(array_column($items, 'question'))->toBe(['SPAN', 'SPAN'])
        ->and($html)->toContain('<span class="corex-accordion__question">What is Corex?</span>')
        ->toContain('<div class="corex-accordion__content">A WordPress <strong>framework</strong>.</div>')
        ->toContain('<span class="corex-accordion__question">Title only</span>' . \Corex\Ui\Blocks\AccordionItemMarkup::CHEVRON . '</summary></details>');
});

it('FR-040: the FAQ pattern inserts an accordion with items, so it shows questions', function () {
    $faq = array_column((new PatternLibrary())->patterns(), 'content', 'name')['corex/faq'];
    $administrators = get_users(['role' => 'administrator', 'number' => 1, 'fields' => 'ID']);
    wp_set_current_user((int) ($administrators[0] ?? 0));

    try {
        $html = do_blocks($faq);
    } finally {
        wp_set_current_user(0);
    }
    $items = accordionTestItems($html);

    expect(parse_blocks($faq)[0]['innerBlocks'][1]['blockName'] ?? null)->toBe('corex/accordion')
        ->and($items)->toHaveCount(3)
        ->and(array_column($items, 'question'))->toBe(['H3', 'H3', 'H3'])
        ->and(substr_count($html, 'class="corex-accordion__content"'))->toBe(3)
        ->and($html)->toContain('Sample: replace before publishing');
});

it("FR-040: the FAQ pattern's questions are sample content: a visitor sees its heading and no question, as before", function () {
    wp_set_current_user(0);
    $html = do_blocks(array_column((new PatternLibrary())->patterns(), 'content', 'name')['corex/faq']);

    expect($html)->toContain('Frequently asked questions')
        ->and(accordionTestItems($html))->toBe([])
        ->and($html)->not->toContain('corex-accordion');
});

it("FR-040: the hidden sample accordion loads no style sheet for a visitor; an editor's page loads it", function () {
    // WordPress (6.9 and later) takes back the assets a block enqueued when it prints nothing, which
    // is what SampleBlocks makes of it for a visitor. This holds that in place for the FAQ.
    $faq = array_column((new PatternLibrary())->patterns(), 'content', 'name')['corex/faq'];
    $handles = WP_Block_Type_Registry::get_instance()->get_registered('corex/accordion')->style_handles;
    $enqueued = static fn (): bool => array_filter($handles, static fn (string $handle): bool => wp_style_is($handle, 'enqueued')) !== [];
    $reset = static function () use ($handles): void {
        foreach ($handles as $handle) {
            wp_dequeue_style($handle);
        }
    };

    expect($handles)->not->toBe([]);

    $reset();
    wp_set_current_user(0);
    do_blocks($faq);
    $visitor = $enqueued();

    $reset();
    $administrators = get_users(['role' => 'administrator', 'number' => 1, 'fields' => 'ID']);
    wp_set_current_user((int) ($administrators[0] ?? 0));
    try {
        do_blocks($faq);
        $editor = $enqueued();
    } finally {
        wp_set_current_user(0);
        $reset();
    }

    expect($visitor)->toBeFalse()
        ->and($editor)->toBeTrue();
});

/** What a page printed for two items before slice 10, written out; the name is the accordion's own. */
function accordionBefore(string $name, string $itemClass): string
{
    $item = static fn (string $question, string $answer): string => '<details class="corex-accordion__item' . $itemClass . '"'
        . ($name === '' ? '' : ' name="' . $name . '"') . '><summary class="corex-accordion__summary">'
        . '<h3 class="corex-accordion__question">' . $question . '</h3>'
        . '<svg class="corex-accordion__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
        . '<path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"></path></svg>'
        . '</summary><div class="corex-accordion__content">' . $answer . '</div></details>';

    return '<div class="corex-accordion wp-block-corex-accordion">' . $item('Q1', 'A1') . $item('Q2', 'A2') . '</div>';
}

it('FR-044: with the settings off, or saved as off, an accordion prints the same bytes as before, in both shapes', function (array $accordion, array $item) {
    $old = ['items' => [['title' => 'Q1', 'content' => 'A1'], ['title' => 'Q2', 'content' => 'A2']]];
    $items = accordionTestItem('Q1', 'A1', $item) . accordionTestItem('Q2', 'A2', $item);

    foreach ([[], ['oneOpen' => true]] as $oneOpen) {
        $settings = ['headingLevel' => 3] + $oneOpen + $accordion;
        $new = do_blocks(accordionTestBlock($items, $settings));
        $fromOld = do_blocks('<!-- wp:corex/accordion ' . wp_json_encode($old + $settings) . ' /-->');

        expect($new)->toBe(accordionBefore((string) accordionTestItems($new)[0]['name'], ' wp-block-corex-accordion-item'))
            ->and($fromOld)->toBe(accordionBefore((string) accordionTestItems($fromOld)[0]['name'], ''));
    }
})->with([
    'not saved' => [[], []],
    'saved as off' => [['keepOneOpen' => false], ['openByDefault' => false]],
    'a picture chosen, then removed' => [[], ['picture' => new stdClass(), 'pictureAlt' => '']],
]);

it('FR-041: an item set to open when the page loads is printed open; with "Open one at a time" off, every one that asks is', function () {
    $open = ['openByDefault' => true];
    $html = do_blocks(accordionTestBlock(accordionTestItem('Q1', '') . accordionTestItem('Q2', '', $open) . accordionTestItem('Q3', '', $open)));

    expect(array_column(accordionTestItems($html), 'open'))->toBe([false, true, true]);
});

it('FR-041: with "Open one at a time" on, only the first printed item that asks is open', function () {
    $open = ['openByDefault' => true];
    $html = do_blocks(accordionTestBlock(
        // Asks, but has no question, so it is not printed and does not count.
        accordionTestItem('', '', $open) . accordionTestItem('Q1', '') . accordionTestItem('Q2', '', $open) . accordionTestItem('Q3', '', $open),
        ['oneOpen' => true],
    ));

    expect(array_column(accordionTestItems($html), 'open'))->toBe([false, true, false])
        ->and($html)->not->toContain('data-corex-accordion-keep-open');
});

it('FR-042: an accordion that always keeps one open prints its first item open when none asks, and the one that asks otherwise', function () {
    $keep = ['oneOpen' => true, 'keepOneOpen' => true];
    $none = do_blocks(accordionTestBlock(accordionTestItem('', '') . accordionTestItem('Q1', '') . accordionTestItem('Q2', ''), $keep));
    $second = do_blocks(accordionTestBlock(accordionTestItem('Q1', '') . accordionTestItem('Q2', '', ['openByDefault' => true]), $keep));
    $old = do_blocks('<!-- wp:corex/accordion ' . wp_json_encode($keep + ['items' => [['title' => 'Q1', 'content' => 'A'], ['title' => 'Q2', 'content' => 'A']]]) . ' /-->');

    expect(array_column(accordionTestItems($none), 'open'))->toBe([true, false])
        ->and(array_column(accordionTestItems($second), 'open'))->toBe([false, true])
        ->and(array_column(accordionTestItems($old), 'open'))->toBe([true, false])
        ->and($none)->toMatch('~^<div class="corex-accordion[^"]*"[^>]* data-corex-accordion-keep-open~');
});

it('FR-042: an item something else hides from the page does not count: the first that prints is open', function () {
    $hide = static fn (string $html): string => str_contains($html, 'Hidden question') ? '' : $html;
    add_filter('render_block_corex/accordion-item', $hide);
    try {
        $html = do_blocks(accordionTestBlock(
            accordionTestItem('Hidden question', '', ['openByDefault' => true]) . accordionTestItem('Q1', '') . accordionTestItem('Q2', ''),
            ['oneOpen' => true, 'keepOneOpen' => true],
        ));
    } finally {
        remove_filter('render_block_corex/accordion-item', $hide);
    }

    expect(array_column(accordionTestItems($html), 'open'))->toBe([true, false]);
});

it('FR-042: without "Open one at a time" the setting is ignored', function () {
    $two = accordionTestItem('Q1', '') . accordionTestItem('Q2', '');

    expect(do_blocks(accordionTestBlock($two, ['keepOneOpen' => true])))->toBe(do_blocks(accordionTestBlock($two)));
});

it('FR-042: an accordion inside an answer follows its own settings, and a Details block there stays as it was saved', function () {
    $open = ['openByDefault' => true];
    $native = '<!-- wp:details {"showContent":true} --><details class="wp-block-details" open><summary>Native</summary></details><!-- /wp:details -->';
    $free = accordionTestBlock(accordionTestItem('Free 1', '', $open) . accordionTestItem('Free 2', '', $open));
    $kept = accordionTestBlock(accordionTestItem('Kept 1', '') . accordionTestItem('Kept 2', ''), ['oneOpen' => true, 'keepOneOpen' => true]);
    $html = do_blocks(accordionTestBlock(
        accordionTestItem('Outer 1', $free . $native . $kept) . accordionTestItem('Outer 2', '', $open),
        ['oneOpen' => true, 'keepOneOpen' => true],
    ));

    // Document order: Outer 1, Free 1, Free 2, the Details block, Kept 1, Kept 2, Outer 2.
    expect(array_column(accordionTestItems($html), 'open'))->toBe([false, true, true, true, true, false, true])
        ->and(substr_count($html, 'data-corex-accordion-keep-open'))->toBe(2);
});

it('FR-042: only an accordion that always keeps one open, and prints something, loads the view script', function () {
    $handle = generate_block_asset_handle('corex/accordion', 'viewScript');
    $two = accordionTestItem('Q1', '', ['openByDefault' => true]) . accordionTestItem('Q2', '');
    $isLoaded = static function (string $items, array $attributes) use ($handle): bool {
        wp_dequeue_script($handle);
        do_blocks(accordionTestBlock($items, $attributes));

        return wp_script_is($handle, 'enqueued');
    };
    $keep = ['oneOpen' => true, 'keepOneOpen' => true];

    expect($isLoaded($two, []))->toBeFalse()
        ->and($isLoaded($two, ['oneOpen' => true]))->toBeFalse()
        ->and($isLoaded($two, ['keepOneOpen' => true]))->toBeFalse()
        ->and($isLoaded(accordionTestItem('', ''), $keep))->toBeFalse()
        ->and($isLoaded($two, $keep))->toBeTrue()
        ->and(wp_scripts()->registered[$handle]->src)->toEndWith('/accordion/view.js');
    wp_dequeue_script($handle);
});

/**
 * A picture of the media library, 1200 by 600, with its medium size. The test that asks for it deletes it.
 *
 * @return array{id: int, file: string} its id and its file's name, without the extension
 */
function accordionTestPicture(): array
{
    $uploads = wp_upload_dir();
    $name = 'corex-accordion-' . bin2hex(random_bytes(4));
    $file = $uploads['path'] . "/{$name}.jpg";
    imagejpeg(imagecreatetruecolor(1200, 600), $file, 60);
    $id = (int) wp_insert_attachment(['post_mime_type' => 'image/jpeg', 'post_title' => $name, 'post_status' => 'inherit'], $file);
    update_post_meta($id, '_wp_attachment_image_alt', 'The words of the library');
    wp_update_attachment_metadata($id, [
        'width' => 1200,
        'height' => 600,
        'file' => _wp_relative_upload_path($file),
        'sizes' => ['medium' => ['file' => "{$name}-300x150.jpg", 'width' => 300, 'height' => 150, 'mime-type' => 'image/jpeg']],
    ]);

    return ['id' => $id, 'file' => $name];
}

/** The first image of the markup, as its attributes. */
function accordionTestImage(string $html): array
{
    $tags = new WP_HTML_Tag_Processor($html);
    if (! $tags->next_tag('IMG')) {
        return [];
    }
    $names = $tags->get_attribute_names_with_prefix('') ?? [];

    return array_combine($names, array_map([$tags, 'get_attribute'], $names));
}

it('FR-043: an item prints its picture from the library, small, sized and lazy, at the start of its question, and nothing once it is deleted', function () {
    ['id' => $id, 'file' => $file] = accordionTestPicture();
    $url = (string) wp_get_attachment_url($id);
    $content = accordionTestBlock(
        accordionTestItem('Q1', accordionTestParagraph('A'), ['picture' => ['id' => $id, 'url' => $url]]) . accordionTestItem('Q2', ''),
        ['headingLevel' => 3],
    );

    try {
        $html = do_blocks($content);
        $image = accordionTestImage($html);
        // WordPress goes over the content once more, and adds "auto" to the sizes of a lazy image.
        $later = accordionTestImage(wp_filter_content_tags($html, 'the_content'));
    } finally {
        wp_delete_attachment($id, true);
    }
    $gone = do_blocks($content);

    expect($image)->toMatchArray([
        'class' => 'corex-accordion__picture', 'alt' => '', 'width' => '300', 'height' => '150', 'loading' => 'lazy', 'decoding' => 'async',
        // Twice as wide as it is tall: drawn at twice the side of its square.
        'sizes' => 'calc(3rem * 2)',
    ])->not->toHaveKey('fetchpriority')
        ->and($image['src'])->toEndWith("/{$file}-300x150.jpg")
        ->and($image['srcset'])->toContain('300w')->toContain('1200w')
        ->and($later['sizes'])->toBe('calc(3rem * 2)')
        ->and($html)->toMatch('~<summary class="corex-accordion__summary"><img [^>]+><h3 class="corex-accordion__question">Q1</h3><svg ~')
        ->and($html)->toContain('<summary class="corex-accordion__summary"><h3 class="corex-accordion__question">Q2</h3>')
        ->and($gone)->not->toContain('<img')
        ->and($gone)->toBe(preg_replace('~<img [^>]+>~', '', $html));
});

it('FR-043: content imported from another site, whose number is another picture here, shows the picture chosen', function () {
    ['id' => $id, 'file' => $file] = accordionTestPicture();
    $chosen = 'https://example.test/wp-content/uploads/2026/12/office.jpg';
    try {
        $html = do_blocks(accordionTestBlock(accordionTestItem('Q', '', ['picture' => ['id' => $id, 'url' => $chosen]])));
    } finally {
        wp_delete_attachment($id, true);
    }

    expect(accordionTestImage($html))->toMatchArray(['class' => 'corex-accordion__picture', 'src' => $chosen, 'alt' => '', 'loading' => 'lazy'])
        ->and($html)->not->toContain($file);
});

it('FR-043: a picture an editor described has those words, escaped, and not the library\'s', function () {
    ['id' => $id] = accordionTestPicture();
    try {
        $html = do_blocks(accordionTestBlock(accordionTestItem('Q', '', ['picture' => ['id' => $id], 'pictureAlt' => 'Our "main" office'])));
    } finally {
        wp_delete_attachment($id, true);
    }

    expect($html)->toContain('alt="Our &quot;main&quot; office"')
        ->and($html)->not->toContain('The words of the library');
});
