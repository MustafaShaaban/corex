<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

/**
 * One slide of a carousel (spec 136, FR-036, FR-039): the element around its content, its position
 * label ("1 of 3") and the index its dot points to.
 *
 * Drawn for a slide block (`SlideRenderer`) and for each slide of a carousel saved in the old shape
 * (`CarouselRenderer`), so both print the same markup. A slide is drawn before its carousel, which
 * alone knows how many slides print, so it is drawn with a marker where its label and index go, and the
 * carousel fills them in with {@see number()}. A carousel inside a slide has numbered its own slides by
 * the time the outer one is drawn, so the markers left are always the carousel's own.
 */
final class CarouselSlideMarkup
{
    /**
     * The end of the opening tag of a slide with no number yet. An author cannot write it:
     * `wp_kses_post` drops the attribute and escapes a `>` in text. It is found as plain text, so no
     * length of a tag or of a slide makes the search fail.
     */
    private const UNNUMBERED = ' corex-unnumbered-slide>';

    /**
     * A slide with no number.
     *
     * @param string $contentHtml its content, already safe: what the slide's blocks drew, or an old
     *                            slide's text its caller passed through `wp_kses_post`
     */
    public function slide(string $contentHtml): string
    {
        return '<li class="corex-carousel__slide" role="group" aria-roledescription="' . esc_attr__('slide', 'corex') . '"'
            . self::UNNUMBERED . $contentHtml . '</li>';
    }

    /**
     * How many slides of this markup have no number yet: the carousel's own.
     */
    public function count(string $slidesHtml): int
    {
        return substr_count($slidesHtml, self::UNNUMBERED);
    }

    /**
     * Gives each slide with no number its position label and its index, in order.
     */
    public function number(string $slidesHtml): string
    {
        $parts = explode(self::UNNUMBERED, $slidesHtml);
        $html = array_shift($parts);
        $total = count($parts);

        foreach ($parts as $index => $part) {
            /* translators: 1: current slide number, 2: total slides. */
            $label = sprintf(__('%1$d of %2$d', 'corex'), $index + 1, $total);
            $html .= sprintf(' aria-label="%s" data-corex-carousel-slide="%d">', esc_attr($label), $index) . $part;
        }

        return $html;
    }
}
