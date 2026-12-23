<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

/**
 * A carousel's arrows and dots (spec 068, US9; spec 149, FR-023, FR-025). They are real buttons, moved by the view script;
 * with scripts off the style sheet shows none of them (FR-027). A new carousel has what its settings ask for: the dots,
 * then the two arrows, with the kit's icons. One saved before the options keeps the markup it printed (FR-029).
 * `carousel/controls.js` draws the same in the editor.
 */
final class CarouselControls
{
    /** The kit's chevrons, for a page read from left to right; the style sheet turns them the other way. */
    private const ICONS = ['prev' => 'm15 18-6-6 6-6', 'next' => 'm9 18 6-6-6-6'];

    public function __construct(
        private readonly CarouselSizes $sizes,
        private readonly CarouselOptions $options,
    ) {
    }

    /**
     * @param array<string,mixed> $attributes the carousel's
     * @param int                 $total      how many slides it holds
     */
    public function render(array $attributes, int $total): string
    {
        if (! $this->sizes->areSet($attributes)) {
            return $this->line($this->arrow('prev', '&lsaquo;') . $this->dots($total, 0) . $this->arrow('next', '&rsaquo;'));
        }

        $opening = $this->options->opening($attributes, $total);
        $stops = ! $this->options->loops($attributes);
        $html = $this->options->hasDots($attributes) ? $this->dots($total, $opening) : '';

        if ($this->options->hasArrows($attributes)) {
            $html .= '<div class="corex-carousel__buttons">'
                . $this->arrow('prev', $this->icon('prev'), $stops && $opening === 0)
                . $this->arrow('next', $this->icon('next'), $stops && $opening === $total - 1)
                . '</div>';
        }

        return $html === '' ? '' : $this->line($html);
    }

    private function line(string $controlsHtml): string
    {
        return '<div class="corex-carousel__controls">' . $controlsHtml . '</div>';
    }

    /** @param bool $isAtEnd whether there is no slide that way: it says so and keeps the focus, so it is never `disabled` */
    private function arrow(string $way, string $markHtml, bool $isAtEnd = false): string
    {
        return sprintf(
            '<button type="button" class="corex-carousel__arrow corex-carousel__arrow--%1$s"'
            . ' data-corex-carousel-%1$s aria-label="%2$s"%3$s>%4$s</button>',
            $way,
            $way === 'prev' ? esc_attr__('Previous slide', 'corex') : esc_attr__('Next slide', 'corex'),
            $isAtEnd ? ' aria-disabled="true"' : '',
            $markHtml,
        );
    }

    private function icon(string $way): string
    {
        return '<svg class="corex-carousel__arrow-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
            . '<path d="' . self::ICONS[$way] . '" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"></path></svg>';
    }

    /** One for each slide: which of them the row can stop at, only the page can tell, and its script leaves out the rest. */
    private function dots(int $total, int $current): string
    {
        $dots = '';
        for ($i = 0; $i < $total; $i++) {
            $dots .= sprintf(
                '<button type="button" class="corex-carousel__dot" data-corex-carousel-goto="%1$d"'
                . ' aria-label="%2$s"%3$s></button>',
                $i,
                /* translators: %d: slide number. */
                esc_attr(sprintf(__('Go to slide %d', 'corex'), $i + 1)),
                $i === $current ? ' aria-current="true"' : '',
            );
        }

        return sprintf(
            '<div class="corex-carousel__dots" role="group" aria-label="%1$s">%2$s</div>',
            esc_attr__('Choose slide', 'corex'),
            $dots,
        );
    }
}
