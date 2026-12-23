<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

use Corex\Theme\NavigationBreakpoint;

/**
 * Tabs until their view script arrives (spec 136, FR-034a; gap G-077).
 *
 * Tabs print every panel, and the script hides all but one. The sheet (`tabs/waiting.scss`, which the build writes
 * beside the script as `view.css`) gives the tabs the room they will have then, so the page does not jump. It is
 * loaded where tabs that hold blocks are drawn on a page, and nowhere else: not for tabs in the old shape, which have
 * no script, and not in the editor, whose canvas shows every panel.
 *
 * It is written with the CoreX theme's width. A media condition cannot read a token, so when the tabs change at
 * another width the same rules are printed inline with that one, as `NavigationCollapseStyle` does for the menu. The
 * width is read as the script reads it: the tabs' own token, or else the menu's.
 *
 * The sheet cannot know the tab the address names: a browser finds what an address names (`:target`) only after the
 * deferred scripts have run, the tabs' own among them. So a line of script marks it. It is printed at the end of the
 * page, not beside the tabs' script: a block theme prints that one in the head, before there are tabs to look in. Where
 * a site's content policy refuses the line, the tab that opens without an address stands there.
 */
final class TabsWaiting
{
    public const HANDLE = 'corex-tabs-waiting';

    /** Marks every tab, one in another too, that holds what the address names, found as `tabs/view.js` finds it. */
    private const MARK_NAMED = '(e=>{try{e=decodeURIComponent(e)}catch{}'
        . 'for(e=e&&document.getElementById(e);e=e&&e.closest(".corex-tabs__section");e=e.parentNode)'
        . 'e.dataset.corexTabsNamed=""})(location.hash.slice(1));';

    /** The wait is an animation, which a site can hold still: five seconds are the most in any case. */
    private const END_WAIT = 'setTimeout(()=>document.documentElement.getAnimations()'
        . '.forEach(e=>"corex-wait"===e.animationName&&e.cancel()),5e3)';

    /**
     * @param string $folder Where the build writes the tabs' files.
     * @param string $url    The address of that folder.
     */
    public function __construct(
        private readonly NavigationBreakpoint $breakpoint,
        private readonly string $folder,
        private readonly string $url,
    ) {
    }

    public function register(): void
    {
        add_filter('render_block_corex/tabs', [$this, 'enqueue'], 10, 2);
    }

    /**
     * @param string              $content     What the tabs printed.
     * @param array<string,mixed> $parsedBlock The block drawn.
     * @return string What the tabs printed, unchanged.
     */
    public function enqueue(string $content, array $parsedBlock): string
    {
        $file = $this->folder . '/view.css';
        $record = $this->folder . '/view.asset.php';

        if ($content === '' || ($parsedBlock['innerBlocks'] ?? []) === [] || ! is_file($file) || ! is_file($record)) {
            return $content;
        }

        if (! wp_style_is(self::HANDLE, 'registered')) {
            $asset = require $record;
            $this->registerStyle($file, $asset['version']);
            $this->registerLine($asset['version']);
        }

        wp_enqueue_style(self::HANDLE);
        wp_enqueue_script(self::HANDLE);

        return $content;
    }

    private function registerLine(string $version): void
    {
        wp_register_script(self::HANDLE, false, [], $version, true);
        wp_add_inline_script(self::HANDLE, self::MARK_NAMED . self::END_WAIT);
    }

    private function registerStyle(string $file, string $version): void
    {
        $width = $this->breakpoint->width(
            wp_get_global_settings(['custom', 'tabs', 'breakpoint']),
            wp_get_global_settings(['custom', 'nav', 'breakpoint']),
        );

        if ($this->breakpoint->isDefault($width)) {
            wp_register_style(self::HANDLE, $this->url . '/view.css', [], $version);
            // As for any block style: WordPress may print a small file inline from its path.
            wp_style_add_data(self::HANDLE, 'path', $file);

            return;
        }

        wp_register_style(self::HANDLE, false, [], $version);
        wp_add_inline_style(
            self::HANDLE,
            str_replace(NavigationBreakpoint::DEFAULT, $width, (string) file_get_contents($file)),
        );
    }
}
