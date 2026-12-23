<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

/**
 * What a carousel's settings make of its row, whatever its slides come from (spec 068, US9; spec 149, FR-011): the
 * element that scrolls, and the name a screen reader gives it. How many slides it shows is `CarouselSizes`'.
 */
final class CarouselRow
{
    /**
     * @param string              $trackHtml  the element that holds the slides
     * @param array<string,mixed> $attributes the carousel's
     */
    public function viewport(string $trackHtml, array $attributes): string
    {
        return sprintf(
            '<div id="%1$s" class="corex-carousel__viewport" tabindex="0" role="group" aria-label="%2$s">%3$s</div>',
            esc_attr(uniqid('corex-carousel-')),
            esc_attr($this->label($attributes)),
            $trackHtml,
        );
    }

    /** @param array<string,mixed> $attributes */
    public function label(array $attributes): string
    {
        $label = trim((string) ($attributes['label'] ?? ''));

        return $label === '' ? __('Carousel', 'corex') : $label;
    }
}
