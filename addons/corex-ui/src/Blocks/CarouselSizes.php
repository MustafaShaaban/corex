<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

/**
 * How many slides a carousel shows on a desktop, a tablet and a phone, or how wide each is (spec 149, FR-020 to FR-021a),
 * and what its root says of it: classes and custom properties that `carousel/style.scss` and `assets/carousel-widths.css`
 * read. `carousel/sizes.js` is the editor's copy, held to this one by `tests/Fixtures/Blocks/carousel-sizes.json`.
 *
 * A carousel with none of these settings saved is one saved before them: it says nothing, and prints what it printed
 * (FR-029). Any of them makes it a new one, marked `corex-carousel--kit`.
 */
final class CarouselSizes
{
    private const MIN_PER_VIEW = 1;
    private const MAX_PER_VIEW = 6;

    /** The slides on a tablet and on a phone for each number on a desktop (design 149-D1). */
    private const FIT = [1 => [1, 1], 2 => [2, 1], 3 => [2, 1], 4 => [3, 1], 5 => [4, 2], 6 => [4, 2]];

    /** The numbers on a desktop that show a phone one slide and part of the next. */
    private const PEEK = [2, 3, 4];

    private const SLIDE_WIDTH = '20rem';

    /** What a width is reckoned against to tell how many slides are in view: CoreX's wide row, in px. */
    private const ROW = 1200;

    /** The widest a slide of a spacing size is taken for, in rem: CoreX's largest space. */
    private const WIDEST_SPACE = 6;

    public function __construct(private readonly CarouselOptions $options)
    {
    }

    /** @param array<string,mixed> $attributes */
    public function perView(array $attributes): int
    {
        return $this->count($attributes['perView'] ?? self::MIN_PER_VIEW);
    }

    /**
     * Whether any of the settings is on, a size or one of {@see CarouselOptions}, so the carousel is not one saved before
     * them.
     *
     * @param array<string,mixed> $attributes
     */
    public function areSet(array $attributes): bool
    {
        return $this->hasWidth($attributes) || $this->fits($attributes) || $this->stack($attributes) > 0
            || $this->options->areSet($attributes);
    }

    /**
     * The root's classes past those every carousel has.
     *
     * @param array<string,mixed> $attributes
     * @param int                 $total      how many slides it holds
     * @return list<string>
     */
    public function classes(array $attributes, int $total): array
    {
        if (! $this->areSet($attributes)) {
            return [];
        }

        $isStacked = $this->stack($attributes) > 0;
        $isCounted = ! $this->hasWidth($attributes);
        [$tablet, $phone] = $this->smaller($attributes);

        return array_keys(array_filter([
            'corex-carousel--kit' => true,
            'corex-carousel--stack' => $isStacked,
            'corex-carousel--peek' => ! $isStacked && $total > 1 && $this->peeks($attributes),
            // Where all of them fit nothing moves, so no control is shown. With a width only the page can tell.
            'corex-carousel--still-desktop' => $isCounted && $total <= $this->perView($attributes),
            'corex-carousel--still-tablet' => $isCounted && $total <= $tablet,
            'corex-carousel--still-phone' => $isStacked || ($isCounted && $total <= $phone),
        ]));
    }

    /**
     * The root's custom properties, as its `style`.
     *
     * @param array<string,mixed> $attributes
     */
    public function style(array $attributes): string
    {
        if (! $this->areSet($attributes)) {
            return '';
        }
        if ($this->hasWidth($attributes)) {
            return '--corex-carousel-slide-width:' . $this->width($attributes);
        }

        return vsprintf('--corex-carousel-tablet:%d;--corex-carousel-phone:%d', $this->smaller($attributes));
    }

    /**
     * The most slides in view at once on any screen (FR-013). With a width it is reckoned, and never too few on a row as
     * wide as CoreX's.
     *
     * @param array<string,mixed> $attributes
     */
    public function mostInView(array $attributes): int
    {
        if (! $this->hasWidth($attributes)) {
            return max($this->perView($attributes), ...$this->smaller($attributes));
        }

        $width = $this->width($attributes);
        $px = match (true) {
            str_starts_with($width, 'var(') => self::WIDEST_SPACE * 16,
            str_ends_with($width, 'vw') => (float) $width * self::ROW / 100,
            str_ends_with($width, 'em') => (float) $width * 16,
            default => (float) $width,
        };

        return (int) ceil(self::ROW / $px);
    }

    /**
     * How many places the row can stop at on a desktop, a tablet and a phone: near its end several slides share the last.
     * A slide that stands clear of a fade at the start leaves one more, where it is not as wide as the row; a phone has no
     * such fade. Nothing where each slide in the middle has its own, or where only the page can tell.
     *
     * @param array<string,mixed> $attributes
     * @param int                 $total      how many slides it holds
     * @return array{desktop?:int,tablet?:int,phone?:int}
     */
    public function stops(array $attributes, int $total): array
    {
        if ($this->hasWidth($attributes) || $this->options->isCentred($attributes)) {
            return [];
        }

        [$tablet, $phone] = $this->smaller($attributes);
        $isClear = $this->options->fadesAt('start', $attributes);
        $stops = static function (int $inView, bool $isClear) use ($total): int {
            $past = $total - $inView;

            return $past < 1 ? 1 : min($total, $past + ($isClear ? 2 : 1));
        };

        return [
            'desktop' => $stops($this->perView($attributes), $isClear),
            'tablet' => $stops($tablet, $isClear),
            'phone' => $this->peeks($attributes) ? $total : $stops($phone, false),
        ];
    }

    /**
     * How many slides stand under each other on a phone, the only ones it shows (FR-021a). None by default.
     *
     * @param array<string,mixed> $attributes
     */
    public function stack(array $attributes): int
    {
        return max(0, (int) ($attributes['stackPhone'] ?? 0));
    }

    /** @param array<string,mixed> $attributes */
    private function hasWidth(array $attributes): bool
    {
        return ($attributes['sizeBy'] ?? null) === 'width';
    }

    /**
     * Whether a tablet or a phone has a number of its own, set or taken from the table.
     *
     * @param array<string,mixed> $attributes
     */
    private function fits(array $attributes): bool
    {
        return ($attributes['fitScreen'] ?? false) === true
            || is_numeric($attributes['perViewTablet'] ?? null)
            || is_numeric($attributes['perViewPhone'] ?? null);
    }

    /**
     * @param array<string,mixed> $attributes
     * @return array{0:int,1:int} the slides in view on a tablet and on a phone
     */
    private function smaller(array $attributes): array
    {
        $perView = $this->perView($attributes);
        $table = $this->fits($attributes) ? self::FIT[$perView] : [$perView, $perView];

        return [
            $this->count($attributes['perViewTablet'] ?? $table[0]),
            $this->count($attributes['perViewPhone'] ?? $table[1]),
        ];
    }

    /** @param array<string,mixed> $attributes */
    private function peeks(array $attributes): bool
    {
        return ! $this->hasWidth($attributes)
            && $this->fits($attributes)
            && ! is_numeric($attributes['perViewPhone'] ?? null)
            && in_array($this->perView($attributes), self::PEEK, true);
    }

    /**
     * A length above nothing, or a spacing size of the theme; anything else is the width drawn.
     *
     * @param array<string,mixed> $attributes
     */
    private function width(array $attributes): string
    {
        $width = $attributes['slideWidth'] ?? '';
        $width = is_string($width) ? $width : '';

        if (preg_match('/^var:(preset\|spacing\|[a-z0-9-]+)$/D', $width, $space) === 1) {
            return sprintf('var(--wp--%s, %s)', str_replace('|', '--', $space[1]), self::SLIDE_WIDTH);
        }

        return preg_match('/^(?:\d*\.)?\d+(?:px|rem|em|vw)$/D', $width) === 1 && (float) $width > 0 ? $width : self::SLIDE_WIDTH;
    }

    private function count(mixed $number): int
    {
        return max(self::MIN_PER_VIEW, min(self::MAX_PER_VIEW, (int) $number));
    }
}
