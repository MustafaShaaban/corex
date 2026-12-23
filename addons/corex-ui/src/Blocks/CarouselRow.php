<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

/**
 * What a carousel's settings make of its row, whatever its slides come from (spec 068, US9; spec 149, FR-011): the
 * element that scrolls, the name a screen reader gives it, and which of its images wait to load (FR-013). How many slides
 * it shows is `CarouselSizes`', and which it opens on `CarouselOptions`'.
 */
final class CarouselRow
{
    public function __construct(
        private readonly CarouselSlideMarkup $markup,
        private readonly CarouselSizes $sizes,
        private readonly CarouselOptions $options,
    ) {
    }

    /**
     * @param string              $trackHtml  the element that holds the slides, which have no number yet
     * @param array<string,mixed> $attributes the carousel's
     */
    public function viewport(string $trackHtml, array $attributes): string
    {
        $near = $this->options->near($attributes, $this->markup->count($trackHtml), $this->sizes->mostInView($attributes));

        return sprintf(
            '<div id="%1$s" class="corex-carousel__viewport%4$s" tabindex="0" role="group" aria-label="%2$s">%3$s</div>',
            esc_attr(uniqid('corex-carousel-')),
            esc_attr($this->label($attributes)),
            $this->markup->lazyOutside($trackHtml, ...$near),
            $this->options->fades($attributes) ? ' corex-carousel__fade' : '',
        );
    }

    /** @param array<string,mixed> $attributes */
    public function label(array $attributes): string
    {
        $label = trim((string) ($attributes['label'] ?? ''));

        return $label === '' ? __('Carousel', 'corex') : $label;
    }
}
