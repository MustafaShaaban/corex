<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

/**
 * A carousel's arrows, dots and Pause button (spec 068, US9; spec 149, FR-023 to FR-025). They are real buttons, moved by
 * the view script; with scripts off the style sheet shows none of them (FR-027). A new carousel has what its settings ask
 * for: the dots, Pause where it advances by itself, then the two arrows, with the kit's icons. One saved before the options
 * keeps the markup it printed, and takes its Pause from the script (FR-029). `carousel/controls.js` draws the arrows and the
 * dots in the editor, where nothing advances.
 */
final class CarouselControls
{
    /** The kit's chevrons, for a page read from left to right, which the style sheet turns the other way, and its pause mark. */
    private const ICONS = ['prev' => 'm15 18-6-6 6-6', 'next' => 'm9 18 6-6-6-6', 'pause' => 'M9 6v12M15 6v12'];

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
            return $this->controls($this->arrow('prev', '&lsaquo;') . $this->dots($total, 0) . $this->arrow('next', '&rsaquo;'));
        }

        $opening = $this->options->opening($attributes, $total);
        $stops = ! $this->options->loops($attributes);
        $dots = $this->options->hasDots($attributes) ? $this->dots($total, $opening, $this->sizes->stops($attributes, $total)) : '';
        $pause = $this->options->seconds($attributes) === null ? '' : $this->pause();
        $arrows = ! $this->options->hasArrows($attributes) ? '' : $this->arrow('prev', $this->icon('prev'), $stops && $opening === 0)
            . $this->arrow('next', $this->icon('next'), $stops && $opening === $total - 1);

        // Beside the arrows under the row; with the arrows at the sides, at the end of the dots' own line (149-D1).
        $html = $this->options->hasSideArrows($attributes)
            ? $this->box('line', $dots . $this->box('buttons', $pause)) . $this->box('buttons', $arrows)
            : $dots . $this->box('buttons', $pause . $arrows);

        return $html === '' ? '' : $this->controls($html);
    }

    /** A part of the controls that keeps together, or nothing where it holds nothing. */
    private function box(string $part, string $innerHtml): string
    {
        return $innerHtml === '' ? '' : '<div class="corex-carousel__' . $part . '">' . $innerHtml . '</div>';
    }

    /**
     * The kit's Pause button as `shared/play-pause.js` first draws it, which takes this one's place: printed so that nothing
     * moves as the script runs. It says its other word too, which the style sheet keeps room for.
     */
    private function pause(): string
    {
        return '<button type="button" class="wp-element-button is-style-corex-secondary corex-play-pause corex-carousel__pause"'
            . ' data-corex-carousel-word="' . esc_attr__('Play', 'corex') . '" aria-label="' . esc_attr__('Pause the slides', 'corex') . '">'
            . $this->icon('pause', 'corex-play-pause__icon') . esc_html__('Pause', 'corex') . '</button>';
    }

    private function controls(string $controlsHtml): string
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

    private function icon(string $mark, string $class = 'corex-carousel__arrow-icon'): string
    {
        return '<svg class="' . $class . '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
            . '<path d="' . self::ICONS[$mark] . '" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"></path></svg>';
    }

    /**
     * One for each slide. `carousel-widths.css` leaves out those past the row's last stop on each screen, so the script,
     * which measures where the row stops, takes none away as it runs (SC-003).
     *
     * @param array<string,int> $stops {@see CarouselSizes::stops()}
     */
    private function dots(int $total, int $current, array $stops = []): string
    {
        $dots = '';
        for ($i = 0; $i < $total; $i++) {
            $past = implode(' ', array_keys(array_filter($stops, static fn (int $last): bool => $i >= $last)));
            $dots .= sprintf(
                '<button type="button" class="corex-carousel__dot" data-corex-carousel-goto="%1$d"'
                . ' aria-label="%2$s"%3$s%4$s></button>',
                $i,
                /* translators: %d: slide number. */
                esc_attr(sprintf(__('Go to slide %d', 'corex'), $i + 1)),
                $i === $current ? ' aria-current="true"' : '',
                $past === '' ? '' : ' data-corex-carousel-past="' . $past . '"',
            );
        }

        return sprintf(
            '<div class="corex-carousel__dots" role="group" aria-label="%1$s">%2$s</div>',
            esc_attr__('Choose slide', 'corex'),
            $dots,
        );
    }
}
