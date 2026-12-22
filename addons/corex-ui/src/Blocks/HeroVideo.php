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
 * WordPress loads a block's view script for every block of the type. A hero with no video needs none, so the script is
 * taken off the type when WordPress registers it, and loaded here for a hero that has one.
 */
final class HeroVideo
{
    private const HERO = 'corex/hero';

    /** The data attribute of each format, by the setting that holds its address. */
    private const FORMATS = ['videoWebm' => 'data-corex-hero-webm', 'videoMp4' => 'data-corex-hero-mp4'];

    /** @var list<string> the handles of the hero's view script */
    private array $handles = [];

    public function register(): void
    {
        add_filter('register_block_type_args', [$this, 'keepScript'], 10, 2);
    }

    /**
     * Keeps the hero's view script for the heroes that need it.
     *
     * @param array<string,mixed> $args the settings of a block type about to be registered
     * @return array<string,mixed>
     */
    public function keepScript(array $args, string $name): array
    {
        $handles = $args['view_script_handles'] ?? [];

        if ($name !== self::HERO || ! is_array($handles) || $handles === []) {
            return $args;
        }

        $this->handles = array_values(array_filter($handles, 'is_string'));

        return ['view_script_handles' => []] + $args;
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

    /** Loads the view script: call it for a hero that prints a video's addresses. */
    public function loadScript(): void
    {
        foreach ($this->handles as $handle) {
            wp_enqueue_script($handle);
            wp_set_script_translations($handle, 'corex');
        }
    }
}
