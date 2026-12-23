<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

/**
 * Figures that count up (spec 149, FR-040 to FR-046; design 149-D3).
 *
 * The page is printed with the final value. The script (`shared/count-up.js`) counts to it every element that has
 * the attribute, CoreX's own (`corex/stat`) or a site's block's. The handle and the attribute are a public contract,
 * written in the README of corex-ui: a site's block prints the one and enqueues the other.
 */
final class CountUp
{
    /** The attribute of an element that holds a value. */
    public const ATTRIBUTE = 'data-corex-count-up';

    /** The attribute's one word: the value counts in view as the page opens too. Any other is as none. */
    public const ALWAYS = 'always';

    /** The script's handle. It is loaded only where something enqueues it. */
    public const HANDLE = 'corex-count-up';

    /**
     * @param string $assetFile The record the build writes beside the script (`count-up.asset.php`).
     * @param string $url       The script's address.
     */
    public function __construct(private readonly string $assetFile, private readonly string $url)
    {
    }

    /** Registers the script. With no build there is none, and the page keeps its values. */
    public function register(): void
    {
        if (! is_file($this->assetFile)) {
            return;
        }

        $asset = require $this->assetFile;

        wp_register_script(self::HANDLE, $this->url, $asset['dependencies'], $asset['version'], [
            'strategy'  => 'defer',
            'in_footer' => true,
        ]);
    }

    /**
     * What goes in the tag of an element that holds a value, with the space before it.
     *
     * @param bool $isAlways Whether the value counts in view as the page opens too.
     */
    public static function mark(bool $isAlways): string
    {
        return ' ' . self::ATTRIBUTE . ($isAlways ? '="' . self::ALWAYS . '"' : '');
    }

    /**
     * Loads the script: call it for a block that prints a value with the attribute.
     *
     * For a value that counts as the page opens it goes in the head, still deferred, so that the browser has it sooner and
     * the final value is seen for a shorter time before the count. The head of a block theme is printed after its blocks;
     * in any other theme the script stays at the end of the page.
     */
    public function load(bool $isAlways = false): void
    {
        wp_enqueue_script(self::HANDLE);
        if ($isAlways) {
            wp_script_add_data(self::HANDLE, 'group', 0);
        }
    }
}
