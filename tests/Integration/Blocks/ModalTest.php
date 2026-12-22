<?php

/**
 * The modal through WordPress (spec 136 slice 8a, User Story 6 criteria 4 and 7; FR-037, FR-039; the browser
 * cases are in `tests/e2e/dialogs.spec.js`).
 *
 * The new shape, a modal holding any blocks, and the old one, saved before this slice with its text in
 * `content`, are both drawn by `do_blocks`, so the renderer comes from the container, the inner blocks are
 * real and `wp_kses_post` is WordPress's own.
 *
 * @package Corex\Tests\Integration\Blocks
 */

declare(strict_types=1);

/** A modal in the saved shape, holding the given blocks. */
function modalTestBlock(string $content, array $attributes = ['title' => 'Visit us']): string
{
    return sprintf(
        '<!-- wp:corex/modal %s -->%s<!-- /wp:corex/modal -->',
        wp_json_encode($attributes, JSON_UNESCAPED_SLASHES),
        $content,
    );
}

/** What the modal's body holds, from its opening tag to the end of the block. */
function modalTestBody(string $html): string
{
    return explode('<div class="corex-modal__body">', $html, 2)[1] ?? '';
}

it('FR-037, US6 criterion 4: a heading, a list, an image, a form and a video are printed as their blocks draw them', function (string $blocks, array $printed) {
    $body = modalTestBody(do_blocks(modalTestBlock($blocks)));

    // As the same blocks draw on the page outside a modal, and nothing taken away.
    foreach ($printed as $part) {
        expect($body)->toContain($part);
    }
})->with([
    'a heading and a list' => [
        '<!-- wp:heading {"level":3} --><h3 class="wp-block-heading">Hours</h3><!-- /wp:heading -->'
        . '<!-- wp:list --><ul class="wp-block-list"><!-- wp:list-item --><li>Sunday</li><!-- /wp:list-item --></ul><!-- /wp:list -->',
        ['<h3 class="wp-block-heading">Hours</h3>', '<li>Sunday</li>'],
    ],
    'an image' => [
        '<!-- wp:image --><figure class="wp-block-image"><img src="https://example.test/a.jpg" alt="The office"/></figure><!-- /wp:image -->',
        ['src="https://example.test/a.jpg" alt="The office"'],
    ],
    'a form' => [
        '<!-- wp:html --><form action="/send" method="post"><input type="email" name="email" required><select name="day"><option>Sunday</option></select></form><!-- /wp:html -->',
        ['<form action="/send" method="post">', '<input type="email" name="email" required>', '<option>Sunday</option>'],
    ],
    'a video' => [
        '<!-- wp:video --><figure class="wp-block-video"><video controls src="https://example.test/a.mp4"></video></figure><!-- /wp:video -->',
        ['<video controls src="https://example.test/a.mp4"></video>'],
    ],
    'an embedded player' => [
        '<!-- wp:html --><iframe src="https://www.youtube.com/embed/x" allow="autoplay" title="A player"></iframe><!-- /wp:html -->',
        ['<iframe src="https://www.youtube.com/embed/x" allow="autoplay" title="A player"></iframe>'],
    ],
]);

it('FR-037: a block that draws itself is drawn inside, a form of CoreX and a modal among them', function () {
    $inner = modalTestBlock('<!-- wp:paragraph --><p>The small print.</p><!-- /wp:paragraph -->', ['title' => 'Terms', 'anchor' => 'terms']);
    $html = do_blocks(modalTestBlock('<!-- wp:corex/form {"formSlug":"contact"} /-->' . $inner, ['title' => 'Visit us', 'anchor' => 'visit']));
    $ids = [];
    $tags = new WP_HTML_Tag_Processor($html);
    while ($tags->next_tag('DIALOG')) {
        $ids[] = $tags->get_attribute('id');
    }

    expect(modalTestBody($html))->toContain('data-corex-form="contact"')
        ->toContain('The small print.')
        // Two dialogs, each with an id and a trigger of its own.
        ->and(array_unique($ids))->toHaveCount(2)
        ->and(substr_count($html, 'aria-controls="' . $ids[0] . '"'))->toBe(1)
        ->and(substr_count($html, 'aria-controls="' . $ids[1] . '"'))->toBe(1)
        ->and($html)->toStartWith('<div id="visit" class="corex-modal-wrap wp-block-corex-modal">')
        ->and($html)->toContain('<div id="terms" class="corex-modal-wrap wp-block-corex-modal">');
});

it('FR-037: a modal with no title whose blocks draw nothing prints nothing', function () {
    $noImage = '<!-- wp:image --><figure class="wp-block-image"><img alt=""/></figure><!-- /wp:image -->';

    expect(do_blocks(modalTestBlock('<!-- wp:paragraph --><p></p><!-- /wp:paragraph -->', ['triggerLabel' => 'Open it'])))->toBe('')
        ->and(do_blocks(modalTestBlock($noImage, ['triggerLabel' => 'Open it'])))->toBe('');
});

it('FR-039, US6 criterion 7: a modal saved before the change keeps its title, its label and its text, scrubbed', function () {
    // The comment as a page saved by the editor before this slice holds it: no inner block.
    $html = do_blocks(
        '<!-- wp:corex/modal {"title":"Terms \u0026 prices","triggerLabel":"Read the terms",'
        . '"content":"Read \u003cstrong\u003ethis\u003c/strong\u003e.\u003cscript\u003ealert(1)\u003c/script\u003e'
        . '\u003ciframe src=\u0022https://example.test\u0022\u003e\u003c/iframe\u003e"} /-->',
    );

    expect($html)->toContain('>Read the terms</button>')
        ->and($html)->toContain('>Terms &amp; prices</h2>')
        ->and(modalTestBody($html))->toStartWith('Read <strong>this</strong>.')
        ->and($html)->not->toContain('<script')
        ->and($html)->not->toContain('<iframe');
});
