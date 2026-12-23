<?php

/**
 * @package Corex\Blocks
 */

declare(strict_types=1);

namespace Corex\Blocks;

defined('ABSPATH') || exit;

/**
 * Loads the script with what CoreX adds to WordPress's own blocks in the block editor (`src/editor`, built
 * into `build/editor`): the "Chosen records" Query Loop (spec 149, FR-001). BlocksServiceProvider calls
 * `enqueue()` on `enqueue_block_editor_assets`, so no other request loads it.
 */
final class BlocksEditor
{
    public const HANDLE = 'corex-blocks-editor';

    private const SCRIPT = 'build/editor/index';

    public function __construct(private readonly string $pluginFile)
    {
    }

    /** With nothing built, the editor is WordPress's own. */
    public function enqueue(): void
    {
        $asset = dirname($this->pluginFile) . '/' . self::SCRIPT . '.asset.php';
        if (! is_file($asset)) {
            return;
        }

        ['dependencies' => $dependencies, 'version' => $version] = require $asset;
        wp_enqueue_script(
            self::HANDLE,
            plugins_url(self::SCRIPT . '.js', $this->pluginFile),
            $dependencies,
            $version,
            true,
        );
        wp_set_script_translations(self::HANDLE, 'corex');
    }
}
