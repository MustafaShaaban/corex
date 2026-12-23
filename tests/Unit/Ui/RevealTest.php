<?php

/**
 * Unit tests for the "Reveal" setting (spec 149 slice 6, User Story 5; FR-050, FR-051, FR-054): which blocks have it, the
 * attribute WordPress is told of, a block without it left as it was, and the sheet and script by their handle. What a
 * block with it prints needs WordPress's tag processor: `tests/Integration/Blocks/RevealTest.php`.
 *
 * @package Corex\Tests\Unit\Ui
 */

declare(strict_types=1);

use Brain\Monkey\Filters;
use Brain\Monkey\Functions;
use Corex\Ui\Blocks\Reveal;
use Corex\Ui\Blocks\RevealAssets;
use Corex\Ui\Blocks\RevealBlocks;
use Corex\Ui\Blocks\RevealMarks;

beforeEach(function () {
    $this->build = sys_get_temp_dir() . '/corex-reveal-' . uniqid();
    mkdir($this->build);
    foreach (['reveal', 'reveal-editor'] as $name) {
        file_put_contents("{$this->build}/{$name}.asset.php", "<?php return ['dependencies' => ['wp-i18n'], 'version' => 'abc123'];");
    }
    $this->blocks = new RevealBlocks();
    $this->assets = new RevealAssets($this->build, 'https://example.test/build', $this->blocks);
    $this->reveal = new Reveal($this->blocks, new RevealMarks(), $this->assets);
});

afterEach(function () {
    array_map('unlink', glob($this->build . '/*') ?: []);
    rmdir($this->build);
});

/** @return list<string> the name of every CoreX block in the repository, but the two that have no such setting */
function revealCorexBlocks(): array
{
    $root = dirname(__DIR__, 3);
    $files = new RegexIterator(new RecursiveIteratorIterator(new RecursiveCallbackFilterIterator(
        new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS),
        static fn (SplFileInfo $file): bool => ! in_array($file->getFilename(), ['node_modules', 'build', 'vendor', 'tests', 'dist', 'wp', 'wp-ms', '.git', '.claude', 'sites', 'packages', 'docs-app'], true),
    )), '~[\\\\/]block\.json$~');
    // Registered in PHP alone, by corex-profile.
    $names = ['corex/account'];
    foreach ($files as $file) {
        $names[] = json_decode((string) file_get_contents((string) $file), true)['name'];
    }

    return array_values(array_diff($names, ['corex/slide', 'corex/mega-menu']));
}

it('FR-050: the setting is on seven of WordPress\'s blocks and on every CoreX block', function () {
    $expected = [
        'core/group', 'core/cover', 'core/columns', 'core/media-text', 'core/image', 'core/gallery', 'core/query',
        ...revealCorexBlocks(),
    ];

    expect($this->blocks->all())->toEqualCanonicalizing($expected);
});

it('FR-050: a site changes the list with corex_reveal_blocks', function () {
    Filters\expectApplied('corex_reveal_blocks')->andReturn(['core/group', 'acme/card', 7]);

    expect($this->blocks->all())->toBe(['core/group', 'acme/card'])
        ->and($this->reveal->addAttribute(['attributes' => []], 'acme/card')['attributes'])->toHaveKey('corexReveal')
        ->and($this->reveal->addAttribute(['attributes' => []], 'core/cover')['attributes'])->toBe([]);
});

it('FR-051: the setting is a registered attribute with no default, beside the block\'s own', function () {
    expect($this->reveal->addAttribute(['title' => 'Group', 'attributes' => ['tagName' => ['type' => 'string']]], 'core/group'))
        ->toBe(['title' => 'Group', 'attributes' => ['tagName' => ['type' => 'string'], 'corexReveal' => ['type' => 'object']]])
        ->and($this->reveal->addAttribute([], 'corex/account'))->toBe(['attributes' => ['corexReveal' => ['type' => 'object']]])
        ->and($this->reveal->addAttribute(['attributes' => null], 'core/paragraph'))->toBe(['attributes' => null]);
});

it('FR-051: a block without the setting prints the same bytes, and loads nothing', function (mixed $setting) {
    Functions\expect('wp_enqueue_script')->never();
    Functions\expect('wp_enqueue_style')->never();
    $html = "<!-- a -->\n<div CLASS='x' data-y>&nbsp;<P>Text</div >";

    foreach ($this->blocks->all() as $name) {
        $block = ['blockName' => $name, 'attrs' => $setting === null ? [] : ['corexReveal' => $setting]];

        expect($this->reveal->mark($html, $block))->toBe($html);
    }
})->with([
    'not set'              => [null],
    'empty'                => [[]],
    'none chosen'          => [['inner' => true, 'open' => true]],
    'an effect of no name' => [['effect' => 'spin']],
    'no object'            => ['fade'],
]);

it('FR-051: a block that is not on the list ignores a saved setting', function () {
    Functions\expect('wp_enqueue_script')->never();

    expect($this->reveal->mark('<p>T</p>', ['blockName' => 'core/paragraph', 'attrs' => ['corexReveal' => ['effect' => 'fade']]]))->toBe('<p>T</p>')
        ->and($this->reveal->mark('<p>T</p>', ['blockName' => null, 'attrs' => []]))->toBe('<p>T</p>')
        ->and($this->reveal->mark(null, ['blockName' => 'core/group', 'attrs' => []]))->toBeNull();
});

it('FR-050: an inner block has a turn only where the block that holds it asks for it', function (string $holder, mixed $setting, array $own, bool $hasTurn) {
    $parent = (object) ['parsed_block' => ['blockName' => $holder, 'attrs' => ['corexReveal' => $setting]]];
    $block = ['blockName' => 'corex/stat', 'attrs' => $own];

    expect($this->reveal->takeTurn($block, $block, $parent) !== $block)->toBe($hasTurn);
})->with([
    'asked for'                       => ['core/columns', ['effect' => 'rise', 'inner' => true], [], true],
    'not asked for'                   => ['core/columns', ['effect' => 'rise'], [], false],
    'with no effect'                  => ['core/columns', ['inner' => true], [], false],
    'one with a reveal of its own'    => ['core/columns', ['effect' => 'rise', 'inner' => true], ['corexReveal' => ['effect' => 'fade']], false],
    'tabs, seen one at a time'        => ['corex/tabs', ['effect' => 'rise', 'inner' => true], [], false],
    'FR-054: the slides of a carousel' => ['corex/carousel', ['effect' => 'rise', 'inner' => true], [], false],
    'FR-054: what a modal holds'      => ['corex/modal', ['effect' => 'rise', 'inner' => true], [], false],
]);

it('FR-050: a block that no other holds has no turn', function () {
    $block = ['blockName' => 'core/group', 'attrs' => []];

    expect($this->reveal->takeTurn($block, $block, null))->toBe($block);
});

it('FR-051, FR-091: registers the sheet and the script by their handle, the script deferred', function () {
    Functions\expect('wp_register_script')->once()->with(
        'corex-reveal',
        'https://example.test/build/reveal.js',
        ['wp-i18n'],
        'abc123',
        ['strategy' => 'defer', 'in_footer' => true],
    );
    Functions\expect('wp_register_style')->once()->with('corex-reveal', 'https://example.test/build/reveal.css', [], 'abc123');
    // WordPress prints a small sheet in the page when it knows the file.
    Functions\expect('wp_style_add_data')->once()->with('corex-reveal', 'path', $this->build . '/reveal.css');

    $this->assets->register();
});

it('FR-052: with no build nothing is registered, so every block is shown', function () {
    Functions\expect('wp_register_script')->never();
    Functions\expect('wp_register_style')->never();
    Functions\expect('wp_enqueue_script')->never();

    $assets = new RevealAssets($this->build . '/none', 'https://example.test/build', $this->blocks);
    $assets->register();
    $assets->enqueueEditor();
});

it('FR-054: loads the sheet and the script, says so, and takes them back', function () {
    $queue = [];
    Functions\when('wp_script_is')->alias(static function () use (&$queue): bool {
        return in_array('script', $queue, true);
    });
    foreach (['script', 'style'] as $kind) {
        Functions\when("wp_enqueue_{$kind}")->alias(static function (string $handle) use (&$queue, $kind): void {
            $queue = $handle === 'corex-reveal' ? array_unique([...$queue, $kind]) : $queue;
        });
        Functions\when("wp_dequeue_{$kind}")->alias(static function (string $handle) use (&$queue, $kind): void {
            $queue = $handle === 'corex-reveal' ? array_diff($queue, [$kind]) : $queue;
        });
    }

    expect($this->assets->isLoaded())->toBeFalse();
    $this->assets->load();
    expect($queue)->toEqualCanonicalizing(['script', 'style'])
        ->and($this->assets->isLoaded())->toBeTrue();
    $this->assets->unload();
    expect($queue)->toBe([]);
});

it('FR-051: a block WordPress draws to build an excerpt prints no mark and loads nothing', function () {
    Functions\expect('wp_enqueue_script')->never();
    Functions\expect('wp_enqueue_style')->never();
    $block = ['blockName' => 'core/media-text', 'attrs' => ['corexReveal' => ['effect' => 'fade']]];
    Filters\expectApplied('get_the_excerpt')->andReturnUsing(fn (string $text): string => $this->reveal->mark($text, $block));

    expect(apply_filters('get_the_excerpt', '<div>T</div>'))->toBe('<div>T</div>');
});

it('FR-050, FR-052a, FR-054: the editor gets the lists the page goes by', function () {
    Functions\when('wp_json_encode')->alias('json_encode');
    Functions\expect('wp_enqueue_script')->once()
        ->with('corex-reveal-editor', 'https://example.test/build/reveal-editor.js', ['wp-i18n'], 'abc123', true);
    Functions\expect('wp_set_script_translations')->once()->with('corex-reveal-editor', 'corex');
    $said = '';
    Functions\expect('wp_add_inline_script')->once()->andReturnUsing(function (string $handle, string $script, string $place) use (&$said): bool {
        $said = $script;

        return $handle === 'corex-reveal-editor' && $place === 'before';
    });

    $this->assets->enqueueEditor();

    $lists = json_decode(substr($said, strlen('window.corexRevealBlocks = '), -1), true);
    expect($lists)->toBe([
        'all'        => $this->blocks->all(),
        'closed'     => ['corex/carousel', 'corex/modal', 'corex/drawer'],
        'withoutTurns' => ['corex/carousel', 'corex/modal', 'corex/drawer', 'corex/tabs'],
        'pictures'   => ['core/image', 'core/gallery', 'corex/gallery'],
        'withPicture' => ['core/cover', 'core/media-text', 'corex/hero'],
    ]);
});
