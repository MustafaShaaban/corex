<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

use WP_HTML_Tag_Processor;

/**
 * Makes every image of some markup load only when it comes near the screen (spec 149, FR-013).
 *
 * A lazy image must keep its space, so its size is written on it, read from the library by WordPress's own function where
 * the block did not save it. An image whose size nothing knows is left as it is: WordPress never makes one lazy, because
 * the page would jump when it arrives.
 */
final class LazyImages
{
    public function lazy(string $html): string
    {
        if (! str_contains($html, '<img') || ! wp_lazy_loading_enabled('img', 'corex/carousel')) {
            return $html;
        }

        // The pattern WordPress finds the images of a page's content with (`wp_filter_content_tags`).
        return preg_replace_callback('/<img\s[^>]+>/', fn (array $found): string => $this->lazyTag($found[0]), $html) ?? $html;
    }

    private function lazyTag(string $img): string
    {
        $sized = $this->withSize($img);
        $tag = new WP_HTML_Tag_Processor($sized);

        if (! $tag->next_tag('IMG') || $tag->get_attribute('width') === null || $tag->get_attribute('height') === null) {
            return $img;
        }

        $tag->set_attribute('loading', 'lazy');
        // WordPress may have taken it for the picture a page loads first; an image cannot be both.
        if ($tag->get_attribute('fetchpriority') === 'high') {
            $tag->remove_attribute('fetchpriority');
        }

        return $tag->get_updated_html();
    }

    private function withSize(string $img): string
    {
        if (str_contains($img, ' width=') || preg_match('/wp-image-([0-9]+)/i', $img, $id) !== 1) {
            return $img;
        }

        return wp_img_tag_add_width_and_height_attr($img, 'corex/carousel', (int) $id[1]);
    }
}
