<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

use Corex\Blocks\BlockRenderer;

/**
 * Renders the corex/carousel block (spec 068, US9 / FR-154, FR-162; spec 136, FR-036, FR-039), the one
 * slider primitive the design asks for: a CSS scroll-snap row that is swipeable and keyboard-scrollable
 * with NO JavaScript, progressively enhanced by its viewScript with prev/next/dot buttons and opt-in
 * autoplay. Autoplay is off by default and, when enabled, pauses on hover/focus/blur and is disabled
 * under reduced motion. Configurable slides-per-view (1 to 6), on each screen its own if the editor wants it
 * ({@see CarouselSizes}), powers the 1-up testimonial, 2-up project, 4-up product, and 6-up logo layouts from
 * one engine. Token-only, logical properties (RTL-correct),
 * escaped, i18n. Every slide is present in the DOM as a scrollable row, so nothing is lost before
 * hydration or if JS fails.
 *
 * A carousel holds `corex/slide` blocks, which draw themselves; this prints the row and the controls
 * around what they drew and numbers the slides that printed. One saved in the old shape (no inner
 * blocks, its slides' text in `slides`) is drawn from that attribute, in the same markup, until an
 * editor opens it and the editor migrates it. No slide to show renders nothing.
 *
 * In place of slides it may hold one Query Loop or one Gallery (spec 149, FR-010), which arrives with its
 * row of slides in it ({@see CarouselSources}). A loop that lists nothing still says so, with no carousel
 * around the words.
 */
final class CarouselRenderer implements BlockRenderer
{
    public function __construct(
        private readonly CarouselSlideMarkup $markup,
        private readonly InnerContent $inner,
        private readonly CarouselRow $row,
        private readonly CarouselSources $sources,
        private readonly CarouselSizes $sizes,
    ) {
    }

    /**
     * @param array<string,mixed> $attributes
     */
    public function render(array $attributes, string $content, object $block): string
    {
        $source = $this->sources->of($block);
        $isRow = $source === CarouselSources::RECORDS || $source === CarouselSources::IMAGES;
        $slides = $this->inner->holdsBlocks($block) ? $content : $this->oldSlides($attributes);
        $total  = $this->markup->count($slides);

        if ($total === 0) {
            return $source === CarouselSources::RECORDS ? $this->withNoRecord($attributes, $content) : '';
        }

        $row = $isRow ? $slides : $this->row->viewport(
            '<ul class="corex-carousel__track" role="list">'
                . $this->markup->lazyPastNext($slides, $this->sizes->mostInView($attributes)) . '</ul>',
            $attributes,
        );

        $style = $this->sizes->style($attributes);

        return sprintf(
            '<section class="%1$s"%7$s role="region"'
            . ' aria-roledescription="%2$s" aria-label="%3$s" data-corex-carousel%4$s>%5$s%6$s</section>',
            esc_attr(implode(' ', [
                'corex-carousel',
                'corex-carousel--per-' . $this->sizes->perView($attributes),
                ...$this->sizes->classes($attributes, $total),
            ])),
            esc_attr__('carousel', 'corex'),
            esc_attr($this->row->label($attributes)),
            ($attributes['autoplay'] ?? false) === true ? ' data-corex-carousel-autoplay' : '',
            $this->markup->number($row, $this->sizes->stack($attributes)),
            $this->controls($total),
            $style === '' ? '' : ' style="' . esc_attr($style) . '"',
        );
    }

    /**
     * What a Query Loop that lists nothing drew: its "No results", and any block beside it.
     *
     * @param array<string,mixed> $attributes
     */
    private function withNoRecord(array $attributes, string $content): string
    {
        return trim($content) === '' ? '' : sprintf(
            '<section class="corex-carousel corex-carousel--per-%1$d">%2$s</section>',
            $this->sizes->perView($attributes),
            $content,
        );
    }

    private function controls(int $total): string
    {
        $dots = '';
        for ($i = 0; $i < $total; $i++) {
            $dots .= sprintf(
                '<button type="button" class="corex-carousel__dot" data-corex-carousel-goto="%1$d"'
                . ' aria-label="%2$s"%3$s></button>',
                $i,
                /* translators: %d: slide number. */
                esc_attr(sprintf(__('Go to slide %d', 'corex'), $i + 1)),
                $i === 0 ? ' aria-current="true"' : '',
            );
        }

        return sprintf(
            '<div class="corex-carousel__controls">'
            . '<button type="button" class="corex-carousel__arrow corex-carousel__arrow--prev"'
            . ' data-corex-carousel-prev aria-label="%1$s">&lsaquo;</button>'
            . '<div class="corex-carousel__dots" role="group" aria-label="%3$s">%4$s</div>'
            . '<button type="button" class="corex-carousel__arrow corex-carousel__arrow--next"'
            . ' data-corex-carousel-next aria-label="%2$s">&rsaquo;</button>'
            . '</div>',
            esc_attr__('Previous slide', 'corex'),
            esc_attr__('Next slide', 'corex'),
            esc_attr__('Choose slide', 'corex'),
            $dots,
        );
    }

    /**
     * The slides of a carousel saved in the old shape (`[{content}]`), skipping any with no text.
     *
     * @param array<string,mixed> $attributes
     */
    private function oldSlides(array $attributes): string
    {
        $raw  = is_array($attributes['slides'] ?? null) ? $attributes['slides'] : [];
        $html = '';

        foreach ($raw as $slide) {
            $slide = is_array($slide) ? $slide : [];
            $body  = trim((string) ($slide['content'] ?? ''));

            if ($body !== '') {
                // Inline RichText when it was saved: safe inline HTML, scrubbed by wp_kses_post.
                $html .= $this->markup->slide(wp_kses_post($body));
            }
        }

        return $html;
    }
}
