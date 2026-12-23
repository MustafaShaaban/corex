<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

/**
 * The picture beside an accordion item's question (spec 136, FR-043; design D-4).
 *
 * WordPress prints it from its attachment, so one deleted from the media library prints nothing. It is decoration
 * unless an editor describes it, because the words in a `<summary>` become part of the question's name.
 *
 * The accordion's sheet draws it as a square, cut from the middle. `sizes` says how wide that makes it, so a browser
 * asks for a small file, sharp on a dense screen.
 */
final class AccordionPicture
{
    /** The side of the square: the theme's token, and its value in a theme without one (as in `accordion/style.scss`). */
    private const TOKEN = ['custom', 'accordion', 'pictureSize'];
    private const SIDE = '3rem';

    public function __construct(private readonly OwnSizes $sizes)
    {
    }

    /**
     * @param mixed  $picture     the item's attribute ({id, url})
     * @param string $description what its editor wrote of it, '' for decoration
     */
    public function draw(mixed $picture, string $description): string
    {
        $id  = is_array($picture) && is_numeric($picture['id'] ?? null) ? (int) $picture['id'] : 0;
        $now = $id > 0 ? (string) wp_get_attachment_url($id) : '';

        if ($now === '') {
            return '';
        }

        $chosen = is_string($picture['url'] ?? null) ? trim($picture['url']) : '';

        // Content that came from another site has that site's number, which is another picture here. Its address was kept.
        if ($chosen !== '' && $this->fileOf($chosen) !== $this->fileOf($now)) {
            return sprintf(
                '<img class="corex-accordion__picture" src="%s" alt="%s" loading="lazy" decoding="async" />',
                esc_url($chosen),
                esc_attr(trim($description)),
            );
        }

        // The medium size, so a browser that reads no `srcset` is not sent the original.
        return (string) $this->sizes->keep(wp_get_attachment_image($id, 'medium', false, [
            'class'    => 'corex-accordion__picture',
            'alt'      => trim($description),
            'sizes'    => $this->drawnWidth($id),
            'loading'  => 'lazy',
            'decoding' => 'async',
        ]));
    }

    /**
     * The file an address is of, whatever size or edit of it: `2026/12/office` of `…/2026/12/office-300x150.jpg`. The
     * same rule as `fileOf()` in `accordion-item/picture.js`.
     */
    private function fileOf(string $url): string
    {
        $file = implode('/', array_slice(explode('/', (string) preg_replace('/[?#].*$/', '', $url)), -3));

        return (string) preg_replace(['/\.\w+$/', '/(?:-(?:\d+x\d+|scaled|rotated|e\d{10,}))+$/'], '', $file);
    }

    /** A picture wider than it is tall fills the height of the square, so it is drawn that much wider than its side. */
    private function drawnWidth(int $id): string
    {
        $meta   = wp_get_attachment_metadata($id);
        $width  = (int) ($meta['width'] ?? 0);
        $height = (int) ($meta['height'] ?? 0);
        $side   = $this->side();

        return $height > 0 && $width > $height ? sprintf('calc(%s * %s)', $side, round($width / $height, 2)) : $side;
    }

    /**
     * The theme's size, where `sizes` can say it: a browser reads it before any style, so a custom property, a
     * percentage or a container unit there means nothing, and the picture would be asked for as wide as the page.
     */
    private function side(): string
    {
        $size = wp_get_global_settings(self::TOKEN);

        return is_string($size)
            && preg_match('/^(?:\d*\.?\d+[a-z]+|(?:calc|clamp|max|min)\(.+\))$/iD', $size) === 1
            && preg_match('/%|cq|(?:var|env)\(/i', $size) === 0
                ? $size
                : self::SIDE;
    }
}
