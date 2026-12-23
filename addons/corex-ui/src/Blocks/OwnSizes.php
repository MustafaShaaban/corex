<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

/**
 * Keeps the `sizes` a block wrote for a picture it crops to fill its box (`object-fit: cover`): the hero's, and the one
 * beside an accordion item's question (spec 136, FR-043, FR-052).
 *
 * WordPress puts `auto` before the sizes of a lazy image. A browser reads it as the width of the image's box, and a
 * cropped picture is drawn wider than that, so it would be sent one too small. WordPress does so when it prints an
 * image and again when it goes over the content, so the first is for the block to pass through `keep()`.
 */
final class OwnSizes
{
    /** How the class of each picture CoreX crops starts: a plugin may have added one of its own after it. */
    private const CROPPED = '/ class="corex-(?:hero__|accordion__picture[" ])/';

    public function register(): void
    {
        add_filter('wp_content_img_tag', [$this, 'keep']);
    }

    /**
     * @param mixed $img the tag; what another filter made no string of is returned as it came
     */
    public function keep(mixed $img): mixed
    {
        return is_string($img) && preg_match(self::CROPPED, $img) === 1 ? str_replace('sizes="auto, ', 'sizes="', $img) : $img;
    }
}
