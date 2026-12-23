<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

/**
 * One slide of a carousel (spec 136, FR-036, FR-039; spec 149, FR-011): the element around its content, its position
 * label ("1 of 3") and the index its dot points to.
 *
 * Drawn for a slide block (`SlideRenderer`), for each slide of a carousel saved in the old shape (`CarouselRenderer`),
 * and for each record or image of a carousel's one Query Loop or Gallery (`CarouselSources`), so all are marked the same
 * way. A slide is drawn before its carousel, which alone knows how many slides print, so it is drawn with a marker where
 * its label and index go, and the carousel fills them in with {@see number()}. A carousel inside a slide has numbered its
 * own slides by the time the outer one is drawn, so the markers left are always the carousel's own.
 */
final class CarouselSlideMarkup
{
    public const CSS_CLASS = 'corex-carousel__slide';

    /**
     * The end of the opening tag of a slide with no number yet. An author cannot write it:
     * `wp_kses_post` drops the attribute and escapes a `>` in text. It is found as plain text, so no
     * length of a tag or of a slide makes the search fail.
     */
    private const UNNUMBERED = ' corex-unnumbered-slide>';

    public function __construct(private readonly LazyImages $images)
    {
    }

    /**
     * A slide with no number.
     *
     * @param string $contentHtml its content, already safe: what the slide's blocks drew, or an old
     *                            slide's text its caller passed through `wp_kses_post`
     * @param string $tag         its element: `li` in a list of slides, `div` elsewhere
     */
    public function slide(string $contentHtml, string $tag = 'li'): string
    {
        return "<{$tag} class=\"" . self::CSS_CLASS . '"' . $this->role() . self::UNNUMBERED . $contentHtml . "</{$tag}>";
    }

    /**
     * Makes a slide with no number of an element WordPress drew: its opening tag, marked.
     *
     * @param string $openingTag such as `<li class="wp-block-post">`, with no role of its own
     */
    public function mark(string $openingTag): string
    {
        $tag = new \WP_HTML_Tag_Processor($openingTag);
        $tag->next_tag();
        $tag->add_class(self::CSS_CLASS);

        return substr($tag->get_updated_html(), 0, -1) . $this->role() . self::UNNUMBERED;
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
     *
     * @param int $stack how many of them a phone stacks (spec 149, FR-021a): the rest are marked, as it shows none of
     *                   them. 0 when it stacks none.
     */
    public function number(string $slidesHtml, int $stack = 0): string
    {
        $total = $this->count($slidesHtml);

        return $this->eachSlide($slidesHtml, static function (string $content, int $index) use ($total, $stack): string {
            /* translators: 1: current slide number, 2: total slides. */
            $label = sprintf(__('%1$d of %2$d', 'corex'), $index + 1, $total);

            return sprintf(
                ' aria-label="%s" data-corex-carousel-slide="%d"%s>',
                esc_attr($label),
                $index,
                $stack > 0 && $index >= $stack ? ' data-corex-carousel-past-stack' : '',
            ) . $content;
        });
    }

    /**
     * Makes the images of the slides past the ones in view and the next one lazy (spec 149, FR-013). Those before
     * them keep the decision WordPress makes for any image.
     *
     * @param string $slidesHtml slides with no number, and nothing after the last one that holds an image of its own
     * @param int    $inView     how many slides the carousel shows at once
     */
    public function lazyPastNext(string $slidesHtml, int $inView): string
    {
        return $this->eachSlide($slidesHtml, fn (string $content, int $index): string => self::UNNUMBERED
            . ($index > $inView ? $this->images->lazy($content) : $content));
    }

    /**
     * @param callable(string,int):string $draw given what follows a slide's marker, up to the next slide's, and the
     *                                          slide's index; returns what takes the place of both
     */
    private function eachSlide(string $slidesHtml, callable $draw): string
    {
        $parts = explode(self::UNNUMBERED, $slidesHtml);
        $html = array_shift($parts);

        foreach ($parts as $index => $part) {
            $html .= $draw($part, $index);
        }

        return $html;
    }

    private function role(): string
    {
        return ' role="group" aria-roledescription="' . esc_attr__('slide', 'corex') . '"';
    }
}
