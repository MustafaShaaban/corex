<?php

/**
 * The editor script with what CoreX adds to WordPress's own blocks (spec 149, FR-001, FR-090): it loads with
 * what its build says it needs and with its translations, and a site with nothing built loads nothing.
 *
 * @package Corex\Tests\Unit\Blocks
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Blocks\BlocksEditor;

beforeEach(function () {
    $this->plugin = sys_get_temp_dir() . '/corex-blocks-editor-' . bin2hex(random_bytes(4));
    mkdir($this->plugin . '/build/editor', 0777, true);
    Functions\when('plugins_url')->alias(static fn (string $path): string => 'https://acme.test/' . $path);
});

afterEach(function () {
    array_map(unlink(...), glob($this->plugin . '/build/editor/*') ?: []);
    rmdir($this->plugin . '/build/editor');
    rmdir($this->plugin . '/build');
    rmdir($this->plugin);
});

it('FR-001, FR-090: loads the built script with its dependencies, its version and its translations', function () {
    file_put_contents(
        $this->plugin . '/build/editor/index.asset.php',
        "<?php return ['dependencies' => ['wp-blocks', 'wp-data'], 'version' => 'abc'];",
    );
    Functions\expect('wp_enqueue_script')->once()
        ->with('corex-blocks-editor', 'https://acme.test/build/editor/index.js', ['wp-blocks', 'wp-data'], 'abc', true);
    Functions\expect('wp_set_script_translations')->once()->with('corex-blocks-editor', 'corex');

    (new BlocksEditor($this->plugin . '/corex-blocks.php'))->enqueue();
});

it('loads nothing when nothing is built', function () {
    Functions\expect('wp_enqueue_script')->never();

    (new BlocksEditor($this->plugin . '/corex-blocks.php'))->enqueue();
});
