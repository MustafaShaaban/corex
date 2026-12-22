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
 * alone knows how many slides print, so it is drawn with its label and index empty and the carousel
 * fills them in with {@see number()}. A carousel inside a slide has numbered its own slides by the time
 * the outer one is drawn, so the slides with no number are always the carousel's own.
 */
final class CarouselSlideMarkup
{
    /** What `slide()` prints for a slide with no number yet. */
    private const UNNUMBERED = ' aria-label="" data-corex-carousel-slide=""';

    /**
     * A slide with no number, inside its opening tag only: WordPress may have added an anchor, a class
     * or a style to it, and text that names the attributes has its angle brackets escaped.
     */
    private const UNNUMBERED_TAG = '~(<li\b[^>]*)' . self::UNNUMBERED . '~';

    /**
     * A slide with no number.
     *
     * @param string $contentHtml its content, already safe: what the slide's blocks drew, or an old
     *                            slide's text its caller passed through `wp_kses_post`
     */
    public function slide(string $contentHtml): string
    {
        return '<li class="corex-carousel__slide" role="group" aria-roledescription="' . esc_attr__('slide', 'corex') . '"'
            . self::UNNUMBERED . '>' . $contentHtml . '</li>';
    }

    /**
     * How many slides of this markup have no number yet: the carousel's own.
     */
    public function count(string $slidesHtml): int
    {
        return (int) preg_match_all(self::UNNUMBERED_TAG, $slidesHtml);
    }

    /**
     * Gives each slide with no number its position label and its index, in order.
     */
    public function number(string $slidesHtml): string
    {
        $total = $this->count($slidesHtml);
        $index = 0;

        return (string) preg_replace_callback(
            self::UNNUMBERED_TAG,
            static function (array $slide) use (&$index, $total): string {
                /* translators: 1: current slide number, 2: total slides. */
                $label = sprintf(__('%1$d of %2$d', 'corex'), $index + 1, $total);

                return $slide[1] . sprintf(' aria-label="%s" data-corex-carousel-slide="%d"', esc_attr($label), $index++);
            },
            $slidesHtml,
        );
    }
}
