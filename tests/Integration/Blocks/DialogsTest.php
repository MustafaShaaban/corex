<?php

/**
 * The modal and the drawer through WordPress (spec 136 slices 8a and 8b, User Story 6 criteria 4 and 7; FR-037,
 * FR-039; the browser cases are in `tests/e2e/dialogs.spec.js`).
 *
 * The new shape, a dialog holding any blocks, and the old one, saved before this slice with its text in
 * `content`, are both drawn by `do_blocks`, so the renderer comes from the container, the inner blocks are
 * real and `wp_kses_post` is WordPress's own.
 *
 * @package Corex\Tests\Integration\Blocks
 */

declare(strict_types=1);

dataset('dialog blocks', ['modal', 'drawer']);

/** A modal or a drawer in the saved shape, holding the given blocks. */
function dialogsTestBlock(string $kind, string $content, array $attributes = ['title' => 'Visit us']): string
{
    return sprintf(
        '<!-- wp:corex/%1$s %2$s -->%3$s<!-- /wp:corex/%1$s -->',
        $kind,
        wp_json_encode($attributes, JSON_UNESCAPED_SLASHES),
        $content,
    );
}

/** What the body of the first dialog of that kind holds, from its opening tag to the end of the block. */
function dialogsTestBody(string $kind, string $html): string
{
    return explode('<div class="corex-' . $kind . '__body">', $html, 2)[1] ?? '';
}

it('FR-037, US6 criterion 4: a heading, a list, an image, a form and a video are printed as their blocks draw them', function (string $kind, string $blocks, array $printed) {
    $body = dialogsTestBody($kind, do_blocks(dialogsTestBlock($kind, $blocks)));

    // As the same blocks draw on the page outside a dialog, and nothing taken away.
    foreach ($printed as $part) {
        expect($body)->toContain($part);
    }
})->with('dialog blocks')->with([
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

it('FR-037: a block that draws itself is drawn inside, a form of CoreX and a dialog of either kind among them', function (string $outer, string $inner) {
    $held = dialogsTestBlock($inner, '<!-- wp:paragraph --><p>The small print.</p><!-- /wp:paragraph -->', ['title' => 'Terms', 'anchor' => 'terms']);
    $html = do_blocks(dialogsTestBlock($outer, '<!-- wp:corex/form {"formSlug":"contact"} /-->' . $held, ['title' => 'Visit us', 'anchor' => 'visit']));
    $ids = [];
    $tags = new WP_HTML_Tag_Processor($html);
    while ($tags->next_tag('DIALOG')) {
        $ids[] = $tags->get_attribute('id');
    }
    $root = '<div id="%1$s" class="corex-%2$s-wrap wp-block-corex-%2$s">';

    expect(dialogsTestBody($outer, $html))->toContain('data-corex-form="contact"')
        ->toContain('The small print.')
        // Two dialogs, each with an id and a trigger of its own.
        ->and(array_unique($ids))->toHaveCount(2)
        ->and(substr_count($html, 'aria-controls="' . $ids[0] . '"'))->toBe(1)
        ->and(substr_count($html, 'aria-controls="' . $ids[1] . '"'))->toBe(1)
        ->and($html)->toStartWith(sprintf($root, 'visit', $outer))
        ->and($html)->toContain(sprintf($root, 'terms', $inner));
})->with('dialog blocks')->with('dialog blocks');

it('FR-037: a dialog with no title whose blocks draw nothing prints nothing', function (string $kind) {
    $noImage = '<!-- wp:image --><figure class="wp-block-image"><img alt=""/></figure><!-- /wp:image -->';

    expect(do_blocks(dialogsTestBlock($kind, '<!-- wp:paragraph --><p></p><!-- /wp:paragraph -->', ['triggerLabel' => 'Open it'])))->toBe('')
        ->and(do_blocks(dialogsTestBlock($kind, $noImage, ['triggerLabel' => 'Open it'])))->toBe('');
})->with('dialog blocks');

it('FR-039, US6 criterion 7: a dialog saved before the change keeps its title, its label and its text, scrubbed', function (string $kind) {
    // The comment as a page saved by the editor before the block held blocks has it: no inner block.
    $html = do_blocks(
        '<!-- wp:corex/' . $kind . ' {"title":"Terms \u0026 prices","triggerLabel":"Read the terms",'
        . '"content":"Read \u003cstrong\u003ethis\u003c/strong\u003e.\u003cscript\u003ealert(1)\u003c/script\u003e'
        . '\u003ciframe src=\u0022https://example.test\u0022\u003e\u003c/iframe\u003e"} /-->',
    );

    expect($html)->toContain('>Read the terms</button>')
        ->and($html)->toContain('>Terms &amp; prices</h2>')
        ->and(dialogsTestBody($kind, $html))->toStartWith('Read <strong>this</strong>.')
        ->and($html)->not->toContain('<script')
        ->and($html)->not->toContain('<iframe');
})->with('dialog blocks');

it('FR-037, FR-039: a drawer keeps the side it was saved with, holding blocks or its old text', function () {
    $side = '<dialog id="%s" class="corex-drawer corex-drawer--start"';
    $holding = do_blocks(dialogsTestBlock('drawer', '<!-- wp:paragraph --><p>Hi</p><!-- /wp:paragraph -->', ['side' => 'start']));
    $old = do_blocks('<!-- wp:corex/drawer {"content":"Hi","side":"start"} /-->');

    foreach ([$holding, $old] as $html) {
        $tags = new WP_HTML_Tag_Processor($html);
        expect($tags->next_tag('DIALOG'))->toBeTrue()
            ->and($html)->toContain(sprintf($side, $tags->get_attribute('id')));
    }
});
