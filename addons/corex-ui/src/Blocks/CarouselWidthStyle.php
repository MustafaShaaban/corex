<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

use Corex\Theme\ThemeWidth;
use Corex\Theme\ThemeWidthSheet;

/**
 * Puts the carousel's rules that depend on the window's width on the page (spec 149, FR-020, FR-027): how many slides a
 * tablet and a phone show, the phone's stack, and the controls a screen with room for every slide does without. They need
 * no script.
 *
 * The two widths are the theme's, `settings.custom.carousel.tabletWidth` and `.desktopWidth`. The rules load with a
 * carousel that has a size to say, so one saved before the sizes brings nothing more than it did (FR-029), and wherever
 * WordPress loads every block's style, the editor's canvas among those.
 */
final class CarouselWidthStyle
{
    public const HANDLE = 'corex-carousel-widths';

    /** The widths `carousel-widths.css` is written with. */
    private const TABLET = '782px';
    private const DESKTOP = '1200px';

    public function __construct(
        private readonly ThemeWidth $width,
        private readonly ThemeWidthSheet $sheet,
        private readonly CarouselSizes $sizes,
        private readonly string $path,
        private readonly string $url,
    ) {
    }

    public function register(): void
    {
        add_filter('render_block_corex/carousel', [$this, 'enqueueOnRender'], 10, 2);
        add_action('enqueue_block_assets', [$this, 'enqueueWhereEveryBlockLoads']);
    }

    /**
     * @param array<string,mixed> $parsedBlock
     * @return string what the carousel printed, unchanged
     */
    public function enqueueOnRender(string $content, array $parsedBlock): string
    {
        if (wp_should_load_block_assets_on_demand() && $this->sizes->areSet((array) ($parsedBlock['attrs'] ?? []))) {
            $this->enqueue();
        }

        return $content;
    }

    public function enqueueWhereEveryBlockLoads(): void
    {
        if (! wp_should_load_block_assets_on_demand()) {
            $this->enqueue();
        }
    }

    /** Once in each style registry: the editor builds its canvas's styles in one of its own. */
    private function enqueue(): void
    {
        if (! wp_style_is(self::HANDLE, 'registered')) {
            $tablet = $this->width->px($this->token('tabletWidth'), self::TABLET);
            $this->sheet->register(self::HANDLE, $this->path, $this->url, COREX_UI_VERSION, [
                self::TABLET => $tablet,
                self::DESKTOP => $this->width->px($this->token('desktopWidth'), self::DESKTOP, $tablet),
            ]);
        }

        wp_enqueue_style(self::HANDLE);
    }

    private function token(string $name): mixed
    {
        return wp_get_global_settings(['custom', 'carousel', $name]);
    }
}
