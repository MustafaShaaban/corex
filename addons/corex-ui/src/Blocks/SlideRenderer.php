<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

use Corex\Blocks\BlockRenderer;

/**
 * Renders a `corex/slide` (spec 136, FR-036): the carousel's slide element around whatever its inner
 * blocks drew. Its carousel gives it its position label and index ({@see CarouselSlideMarkup}). A slide
 * whose blocks drew nothing prints nothing, as an empty slide did before.
 */
final class SlideRenderer implements BlockRenderer
{
    public function __construct(
        private readonly CarouselSlideMarkup $markup,
        private readonly InnerContent $inner,
    ) {
    }

    /**
     * @param array<string,mixed> $attributes
     */
    public function render(array $attributes, string $content, object $block): string
    {
        return $this->inner->isBlank($content) ? '' : $this->markup->slide($content);
    }
}
