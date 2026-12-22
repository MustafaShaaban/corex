<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

/**
 * The hero's picture, behind its text or beside it (spec 136, FR-052, FR-053; US-BLK-14).
 *
 * A picture of the media library is printed by WordPress from its attachment, with its width, its height and its
 * sizes. One saved as an address alone is drawn from the address, and so is one whose id is another picture here,
 * as an import from another site leaves it. The page's first is loaded with the page and has the priority; a later
 * one is lazy.
 *
 * It fills its box, cut to fit (`object-fit: cover`), so it is drawn wider than the box where the box is the taller
 * shape. `sizes` says how wide it is drawn, not how wide the box is: a phone would otherwise be sent a picture too
 * small for a tall hero.
 */
final class HeroImage
{
    /** How tall a hero is taken to be, in hundredths of the window, for the width of a picture behind it. */
    private const HERO_HEIGHT = 75;

    /** The frame beside the text: its shape, and its width where the two stand side by side (design D-3). */
    private const FRAME_SHAPE = 4 / 3;
    private const FRAME_WIDTH = 576;
    private const SIDE_BY_SIDE_FROM = 928;

    public function __construct(private readonly HeroPriority $priority)
    {
    }

    public function register(): void
    {
        add_filter('wp_content_img_tag', [$this, 'ownSizes']);
    }

    /**
     * Takes out the `auto` WordPress puts before the sizes of a lazy image: a browser reads it as the width of the
     * image's box, and the hero's is drawn wider than that.
     *
     * @param mixed $img the tag; what another filter made no string of is returned as it came
     */
    public function ownSizes(mixed $img): mixed
    {
        return is_string($img) && str_contains($img, 'class="corex-hero__') ? str_replace('sizes="auto, ', 'sizes="', $img) : $img;
    }

    /** @param mixed $image the media attribute ({id, url, alt}) */
    public function isChosen(mixed $image): bool
    {
        return $this->address($image) !== '';
    }

    /** @param mixed $image the media attribute ({id, url, alt}) */
    public function behind(mixed $image): string
    {
        return $this->draw($image, 'corex-hero__bg', static fn (float $shape): string => sprintf(
            'max(100vw, %dvh)',
            ceil(self::HERO_HEIGHT * $shape),
        ));
    }

    /** @param mixed $image the media attribute ({id, url, alt}) */
    public function beside(mixed $image): string
    {
        return $this->draw($image, 'corex-hero__image', static function (float $shape): string {
            $wider = max(1, $shape / self::FRAME_SHAPE);

            return sprintf(
                '(min-width: %dpx) %dpx, %dvw',
                self::SIDE_BY_SIDE_FROM,
                ceil(self::FRAME_WIDTH * $wider),
                ceil(100 * $wider),
            );
        });
    }

    /**
     * @param mixed                   $image the media attribute ({id, url, alt})
     * @param callable(float): string $sizes the `sizes` of a picture of that shape, its width over its height
     */
    private function draw(mixed $image, string $class, callable $sizes): string
    {
        $url = $this->address($image);

        if ($url === '') {
            return '';
        }

        $alt     = (string) ($image['alt'] ?? '');
        $isFirst = $this->priority->take();
        $id      = (int) ($image['id'] ?? 0);
        $img     = $this->fromAttachment($id, $url, ['class' => $class, 'alt' => $alt], $sizes, $isFirst);

        if ($img !== '') {
            $url = (string) wp_get_attachment_url($id);
        } else {
            $id  = 0;
            $img = sprintf(
                '<img class="%s" src="%s" alt="%s" %s decoding="async" />',
                esc_attr($class),
                esc_url($url),
                esc_attr($alt),
                $isFirst ? 'fetchpriority="high"' : 'loading="lazy"',
            );
        }

        // Opt into optimized <picture> delivery when Corex Media is active (no hard dependency): it keeps the
        // class, the priority and, for an attachment, this very <img>.
        return (string) apply_filters('corex_media_optimize_image', $img, [
            'url'        => $url,
            'alt'        => $alt,
            'class'      => $class,
            'loading'    => $isFirst ? 'eager' : 'lazy',
            'lcp'        => $isFirst,
            'attachment' => $id,
        ]);
    }

    /**
     * The picture as WordPress prints it from the library; '' when the id is no picture, or is another one.
     *
     * @param array{class: string, alt: string} $attributes
     * @param callable(float): string           $sizes
     */
    private function fromAttachment(int $id, string $url, array $attributes, callable $sizes, bool $isFirst): string
    {
        $meta = $id > 0 ? wp_get_attachment_metadata($id) : false;

        if (! is_array($meta) || ! wp_image_file_matches_image_meta($url, $meta, $id)) {
            return '';
        }

        $width  = (int) ($meta['width'] ?? 0);
        $height = (int) ($meta['height'] ?? 0);

        return (string) $this->ownSizes(wp_get_attachment_image($id, 'full', false, $attributes + [
            'sizes'    => $sizes($width > 0 && $height > 0 ? $width / $height : self::FRAME_SHAPE),
            'decoding' => 'async',
        ] + ($isFirst ? ['loading' => false, 'fetchpriority' => 'high'] : ['loading' => 'lazy'])));
    }

    /** @param mixed $image the media attribute ({id, url, alt}) */
    private function address(mixed $image): string
    {
        return is_array($image) ? trim((string) ($image['url'] ?? '')) : '';
    }
}
