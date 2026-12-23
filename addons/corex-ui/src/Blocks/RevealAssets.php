<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

/**
 * The sheet and the script of the blocks that reveal, and the script of the setting in the editor (spec 149, FR-051; the
 * build's `reveal.css`, `reveal.js` and `reveal-editor.js`). A page loads the first two only with a block that reveals.
 */
final class RevealAssets
{
    /** The handle of the page's sheet, and of its script. */
    private const HANDLE = 'corex-reveal';

    private const EDITOR = 'corex-reveal-editor';

    /**
     * @param string $folder  The folder the build writes in.
     * @param string $address Its address.
     */
    public function __construct(
        private readonly string $folder,
        private readonly string $address,
        private readonly RevealBlocks $blocks,
    ) {
    }

    /** Registers the sheet and the script. With no build there is neither, and every block is shown. */
    public function register(): void
    {
        $asset = $this->recordOf('reveal');
        if ($asset === null) {
            return;
        }

        wp_register_script(self::HANDLE, $this->address . '/reveal.js', $asset['dependencies'], $asset['version'], [
            'strategy'  => 'defer',
            'in_footer' => true,
        ]);
        wp_register_style(self::HANDLE, $this->address . '/reveal.css', [], $asset['version']);
        wp_style_add_data(self::HANDLE, 'path', $this->folder . '/reveal.css');
    }

    /** Whether the page is to load the sheet and the script so far. */
    public function isLoaded(): bool
    {
        return wp_script_is(self::HANDLE, 'enqueued');
    }

    /** Loads the sheet and the script: call it for each block that prints the setting. */
    public function load(): void
    {
        wp_enqueue_style(self::HANDLE);
        wp_enqueue_script(self::HANDLE);
    }

    /** Takes them back. */
    public function unload(): void
    {
        wp_dequeue_style(self::HANDLE);
        wp_dequeue_script(self::HANDLE);
    }

    /** Adds the setting to the blocks in the editor, with the lists the page goes by. */
    public function enqueueEditor(): void
    {
        $asset = $this->recordOf('reveal-editor');
        if ($asset === null) {
            return;
        }

        wp_enqueue_script(self::EDITOR, $this->address . '/reveal-editor.js', $asset['dependencies'], $asset['version'], true);
        wp_set_script_translations(self::EDITOR, 'corex');
        wp_add_inline_script(self::EDITOR, 'window.corexRevealBlocks = ' . wp_json_encode([
            'all'          => $this->blocks->all(),
            'closed'       => RevealBlocks::CLOSED,
            'withoutTurns' => RevealBlocks::WITHOUT_TURNS,
            'pictures'     => RevealBlocks::PICTURES,
            'withPicture'  => RevealBlocks::WITH_PICTURE,
        ]) . ';', 'before');
    }

    /** @return array{dependencies: list<string>, version: string}|null What the build wrote of a script. */
    private function recordOf(string $script): ?array
    {
        $file = "{$this->folder}/{$script}.asset.php";

        return is_file($file) ? require $file : null;
    }
}
