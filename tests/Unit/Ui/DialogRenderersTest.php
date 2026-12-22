<?php

/**
 * Unit tests for the renderers of the dialog blocks, corex/modal (spec 054, US3) and corex/drawer (spec 068,
 * US9), and, through them, for `DialogMarkup`, which draws what both share (spec 136 slices 8a and 8b, FR-037,
 * FR-039): a trigger, a native `<dialog>` with a header (the title and the close button) and a body, which holds
 * what the inner blocks drew, or, for a block saved before it held blocks, its old text.
 *
 * Every test runs for each of the two blocks. The drawer's side is `DrawerRendererTest`'s.
 *
 * @package Corex\Tests\Unit\Ui
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Ui\Blocks\DialogMarkup;
use Corex\Ui\Blocks\DrawerRenderer;
use Corex\Ui\Blocks\InnerContent;
use Corex\Ui\Blocks\ModalRenderer;

// Each block's renderer, the class every class of it starts with, and the classes of its panel.
$dialogBlocks = [
    'corex/modal'  => [ModalRenderer::class, 'corex-modal', 'corex-modal'],
    'corex/drawer' => [DrawerRenderer::class, 'corex-drawer', 'corex-drawer corex-drawer--end'],
];

foreach ($dialogBlocks as $name => [$renderer, $class, $panel]) {
    describe($name, function () use ($renderer, $class, $panel) {
        beforeEach(function () use ($renderer, $class, $panel) {
            Functions\when('__')->returnArg();
            Functions\when('esc_attr__')->returnArg();
            // Marked, so a test sees what was scrubbed and what was not.
            Functions\when('wp_kses_post')->alias(fn ($s) => '[scrubbed]' . $s);
            // Real escaping so the escaping test observes it (passthrough would hide it).
            Functions\when('esc_html')->alias(fn ($s) => htmlspecialchars((string) $s, ENT_QUOTES));
            Functions\when('esc_attr')->alias(fn ($s) => htmlspecialchars((string) $s, ENT_QUOTES));
            $this->renderer = new $renderer(new DialogMarkup(new InnerContent()));
            $this->class = $class;
            $this->panel = $panel;
            $this->old = fn (array $attributes): string => $this->renderer->render($attributes, '', (object) []);
            // What WordPress passes for a block that holds blocks: what they drew, and the blocks themselves.
            $this->holding = fn (array $attributes, string $drawn): string => $this->renderer->render(
                $attributes,
                $drawn,
                (object) ['inner_blocks' => [(object) []]],
            );
        });

        it('FR-037: prints what its blocks drew, whole, between the header and the end of the dialog', function (string $drawn) {
            $html = ($this->holding)(['title' => 'Visit us', 'triggerLabel' => 'See the place'], $drawn);

            expect($html)->toEndWith('<div class="' . $this->class . '__body">' . $drawn . '</div></dialog></div>')
                ->and($html)->not->toContain('[scrubbed]');
        })->with([
            'an image' => ['<figure class="wp-block-image"><img src="/a.jpg" alt="The office" srcset="/a.jpg 1x"/></figure>'],
            'a form'   => ['<form class="corex-form" action="/x"><input type="email" name="email"><button>Send</button></form>'],
            'a video'  => ['<figure class="wp-block-video"><video controls src="/a.mp4"></video></figure>'],
            'an embed' => ['<figure class="wp-block-embed is-type-video"><iframe src="https://www.youtube.com/embed/x"></iframe></figure>'],
        ]);

        it('FR-037: a blank paragraph left in the body is not printed', function () {
            expect(($this->holding)(['title' => 'Visit us'], '<p></p>'))
                ->toContain('<div class="' . $this->class . '__body"></div>');
        });

        it('FR-037: prints nothing with no title and nothing in it', function (string $drawn) {
            expect(($this->holding)(['title' => ' ', 'triggerLabel' => 'Open it'], $drawn))->toBe('');
        })->with(['nothing drawn' => [''], 'a blank paragraph' => ['<p class="x"> &nbsp;</p>']]);

        it('FR-039: a dialog saved before it held blocks prints its text, scrubbed, in the same markup', function () {
            $html = ($this->old)(['title' => 'Terms', 'triggerLabel' => 'Read terms', 'content' => ' Read <strong>this</strong>. ']);

            expect($html)->toEndWith('<div class="' . $this->class . '__body">[scrubbed]Read <strong>this</strong>.</div></dialog></div>');
        });

        it('FR-039: the old text is not printed beside the blocks', function () {
            expect(($this->holding)(['title' => 'Terms', 'content' => 'Old text'], '<p>New</p>'))
                ->toContain('<p>New</p>')
                ->not->toContain('Old text');
        });

        it('renders a trigger button and a dialog it controls', function () {
            $html = ($this->old)(['title' => 'Terms', 'triggerLabel' => 'Read terms', 'content' => 'Hello']);

            expect($html)->toMatch(
                '~^<div class="' . $this->class . '-wrap"><button type="button" class="' . $this->class . '__trigger" aria-haspopup="dialog" '
                . 'aria-controls="([^"]+)">Read terms</button><dialog id="\1" class="' . $this->panel . '" ~',
            );
        });

        it('puts the close button in the header and before the body, with a title and without one', function (string $title, string $heading) {
            $html = ($this->holding)(['title' => $title], '<a href="#terms">The terms</a>');

            // The first thing in the dialog to take focus is where a browser opens it: the close button,
            // not the link in what it holds. Its cross is a picture, so its name is its label's.
            expect($html)->toMatch(
                '~<dialog [^>]*><div class="' . $this->class . '__header">' . $heading
                . '<button type="button" class="' . $this->class . '__close" data-' . $this->class . '-close aria-label="Close">'
                . '<svg class="' . $this->class . '__cross" viewBox="0 0 24 24" aria-hidden="true" focusable="false">.*</svg></button></div>'
                . '<div class="' . $this->class . '__body"><a href="\#terms">The terms</a></div></dialog>~',
            );
        })->with([
            'a title'  => ['Terms', '<h2 id="[^"]+" class="' . $class . '__title">Terms</h2>'],
            'no title' => ['', ''],
        ]);

        it('names a dialog that has a title by its heading, and by nothing else', function () {
            $html = ($this->old)(['title' => 'Terms', 'triggerLabel' => 'Read terms', 'content' => 'Hello']);

            expect($html)->toMatch('~<dialog [^>]*aria-labelledby="([^"]+)"[^>]*>.*<h2 id="\1"~s')
                ->and($html)->not->toMatch('~<dialog [^>]*aria-label=~');
        });

        it('names a dialog that has no title by the label of its trigger', function (string $triggerLabel, string $name) {
            $html = ($this->old)(['triggerLabel' => $triggerLabel, 'content' => 'Hello']);

            // No heading to point at, so the name is written on the dialog.
            expect($html)->toMatch('~<dialog [^>]*aria-label="' . $name . '"[^>]*>~')
                ->and($html)->not->toContain('aria-labelledby=');
        })->with([
            'the label the editor wrote'                    => ['Read terms', 'Read terms'],
            'the label a trigger gets when none is written' => ['', 'Open'],
        ]);

        it('escapes the trigger label where it names the dialog', function () {
            expect(($this->old)(['triggerLabel' => 'Terms" onclick="x', 'content' => 'ok']))
                ->toContain('aria-label="Terms&quot; onclick=&quot;x"');
        });

        it('escapes the title and trigger label', function () {
            $html = ($this->holding)(['title' => '<script>x</script>', 'triggerLabel' => '<b>y</b>'], '<p>ok</p>');

            expect($html)->toContain('&lt;script&gt;x&lt;/script&gt;</h2>')
                ->and($html)->toContain('&lt;b&gt;y&lt;/b&gt;</button>')
                ->and($html)->not->toContain('<script>x</script>')
                ->and($html)->not->toContain('<b>y</b>');
        });

        it('renders nothing when there is no title and no content', function () {
            expect(($this->old)(['title' => '', 'content' => '']))->toBe('');
        });

        it('defaults the trigger label when none is given', function () {
            expect(($this->old)(['title' => 'Hi', 'content' => 'x']))->toContain('>Open</button>');
        });

        it('is token-only: no hardcoded hex colour in the markup', function () {
            expect(($this->old)(['title' => 'Hi', 'content' => 'x']))->not->toMatch('/#[0-9a-fA-F]{3,6}\b/');
        });
    });
}
