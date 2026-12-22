<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

/**
 * The hero's background video (spec 136, FR-055, FR-056; design D-3).
 *
 * The page is printed with the poster, which is the hero's picture, and with the video's addresses as data. The view
 * script (`hero/view.js`) adds the video over the poster once the page has loaded, where it may play.
 *
 * WordPress loads a block's view script and view style for every block of the type. A hero with no video needs neither,
 * so CoreX's own are taken off the type when WordPress registers it, and loaded here for a hero that has one. What a
 * site adds to the hero stays. The editor draws a hero with a video too, so there the style is the type's.
 */
final class HeroVideo
{
    private const HERO = 'corex/hero';

    private const SCRIPT = 'corex-hero-view-script';

    private const STYLE = 'corex-hero-view-style';

    /** The hero's own sheet, which `STYLE` adds to and must come after. */
    private const HERO_STYLE = 'corex-hero-style';

    /** The data attribute of each format, by the setting that holds its address. */
    private const FORMATS = ['videoWebm' => 'data-corex-hero-webm', 'videoMp4' => 'data-corex-hero-mp4'];

    public function register(): void
    {
        add_filter('register_block_type_args', [$this, 'keepAssets'], 10, 2);
    }

    /**
     * Keeps CoreX's view script and view style for the heroes that need them.
     *
     * @param array<string,mixed> $args the settings of a block type about to be registered
     * @return array<string,mixed>
     */
    public function keepAssets(array $args, string $name): array
    {
        if ($name !== self::HERO) {
            return $args;
        }

        $args['view_script_handles'] = $this->without(self::SCRIPT, $args['view_script_handles'] ?? []);
        $args['view_style_handles'] = $this->without(self::STYLE, $args['view_style_handles'] ?? []);
        $args['editor_style_handles'] = [...(array) ($args['editor_style_handles'] ?? []), self::STYLE];

        return $args;
    }

    /**
     * The addresses of a hero's video as the attributes of its root, each with a space before it; '' with none. Only
     * an address of the web is printed.
     *
     * @param array<string,mixed> $attributes
     */
    public function data(array $attributes): string
    {
        $data = '';

        foreach (self::FORMATS as $setting => $name) {
            $address = $attributes[$setting] ?? '';
            $url = is_string($address) ? esc_url(trim($address), ['http', 'https']) : '';
            $data .= $url === '' ? '' : sprintf(' %s="%s"', $name, $url);
        }

        return $data;
    }

    /** Loads the script and the style: call it for a hero that prints a video's addresses. */
    public function load(): void
    {
        wp_enqueue_script(self::SCRIPT);
        wp_set_script_translations(self::SCRIPT, 'corex');

        // WordPress loads the hero's own sheet once the hero is drawn, which is after this.
        wp_enqueue_style(self::HERO_STYLE);
        wp_enqueue_style(self::STYLE);
    }

    /** @return list<mixed> the handles but this one */
    private function without(string $handle, mixed $handles): array
    {
        return array_values(array_diff((array) $handles, [$handle]));
    }
}
