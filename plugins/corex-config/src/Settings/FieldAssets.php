<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Settings;

defined('ABSPATH') || exit;

use Corex\Config\AdminUi\ScreenAsset;

/**
 * What a media field and a saved secret load, on the Settings screen and on a client's option page alike.
 */
final class FieldAssets
{
    public const STYLE = 'corex-fields';
    public const MEDIA = 'corex-media-field';

    public function style(): void
    {
        wp_enqueue_style(
            self::STYLE,
            $this->url('fields.css'),
            ['corex-admin-shell'],
            ScreenAsset::version($this->path('fields.css')),
        );
    }

    /** The media library, and the script that puts what is chosen there into the field. */
    public function mediaPicker(): void
    {
        wp_enqueue_media();
        wp_enqueue_script(
            self::MEDIA,
            $this->url('media-field.js'),
            ['media-views'],
            ScreenAsset::version($this->path('media-field.js')),
            true,
        );
    }

    private function path(string $file): string
    {
        return dirname(__DIR__, 2) . '/assets/' . $file;
    }

    private function url(string $file): string
    {
        return plugins_url('assets/' . $file, dirname(__DIR__, 2) . '/corex-config.php');
    }
}
