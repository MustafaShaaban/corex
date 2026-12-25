<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

/**
 * Where a carousel's current slide stands, which slide it opens on, which controls it has, how it advances and where it
 * fades (spec 149, FR-022 to FR-026), as its settings say. `carousel/sizes.js` holds the editor's copy of what they make of the root.
 */
final class CarouselOptions
{
    /** The seconds each slide stays, when none are set: the default in `block.json` (FR-025). */
    private const DEFAULT_SECONDS = 5;

    /** The fewest (FR-024); the editor's field has the same floor and top. */
    private const MIN_SECONDS = 4;

    /** The most. A browser's timer runs at once when asked to wait longer than it can count. */
    private const MAX_SECONDS = 60;

    /**
     * Whether any of them is not as a carousel saved before them has it.
     *
     * @param array<string,mixed> $attributes
     */
    public function areSet(array $attributes): bool
    {
        return $this->isCentred($attributes)
            || $this->opening($attributes, PHP_INT_MAX) > 0
            || ! $this->hasArrows($attributes)
            || ! $this->hasDots($attributes)
            || $this->hasSideArrows($attributes)
            || $this->loops($attributes)
            || $this->fades($attributes)
            || ! in_array($this->seconds($attributes), [null, self::DEFAULT_SECONDS], true);
    }

    /**
     * The root's classes.
     *
     * @param array<string,mixed> $attributes
     * @return list<string>
     */
    public function classes(array $attributes): array
    {
        return array_keys(array_filter([
            'corex-carousel--center' => $this->isCentred($attributes),
            'corex-carousel--sides' => $this->hasSideArrows($attributes),
            'corex-carousel--fade-start' => $this->fadesAt('start', $attributes),
            'corex-carousel--fade-end' => $this->fadesAt('end', $attributes),
            // Nothing else says there are more slides, so its scrollbar shows.
            'corex-carousel--bar' => ! $this->hasArrows($attributes)
                && ! $this->hasDots($attributes)
                && ! $this->fadesAt('end', $attributes),
        ]));
    }

    /**
     * The index of the slide it opens on: its place among the items. Past the last one, the last.
     *
     * @param array<string,mixed> $attributes
     * @param int                 $total      how many slides it holds
     */
    public function opening(array $attributes, int $total): int
    {
        return max(0, min($total, (int) ($attributes['openingSlide'] ?? 1)) - 1);
    }

    /**
     * The slides that show as the page opens, on any screen, and the one beside them at each end (FR-013).
     *
     * @param array<string,mixed> $attributes
     * @param int                 $total      how many slides it holds
     * @param int                 $inView     the most it shows at once
     * @return array{0:int,1:int} the index of the first and of the last, which may lie past either end
     */
    public function near(array $attributes, int $total, int $inView): array
    {
        $opening = $this->opening($attributes, $total);

        if ($this->isCentred($attributes)) {
            $beside = intdiv($inView, 2) + 1;

            return [$opening - $beside, $opening + $beside];
        }

        // A row stops where its last slide stands at its end, so an opening slide near it shows those before it too.
        $first = max(0, min($opening, $total - $inView));

        return [$first - 1, $first + $inView];
    }

    /** @param array<string,mixed> $attributes */
    public function hasArrows(array $attributes): bool
    {
        return ($attributes['arrows'] ?? true) !== false;
    }

    /** @param array<string,mixed> $attributes */
    public function hasDots(array $attributes): bool
    {
        return ($attributes['dots'] ?? true) !== false;
    }

    /** @param array<string,mixed> $attributes */
    public function loops(array $attributes): bool
    {
        return ($attributes['loop'] ?? false) === true;
    }

    /**
     * The seconds each slide stays, or nothing for a carousel that does not advance by itself (FR-024).
     *
     * @param array<string,mixed> $attributes
     */
    public function seconds(array $attributes): ?int
    {
        if (($attributes['autoplay'] ?? false) !== true) {
            return null;
        }
        $seconds = $attributes['seconds'] ?? null;

        return is_numeric($seconds)
            ? (int) max(self::MIN_SECONDS, min(self::MAX_SECONDS, (float) $seconds))
            : self::DEFAULT_SECONDS;
    }

    /**
     * Whether the row fades at either end (FR-026).
     *
     * @param array<string,mixed> $attributes
     */
    public function fades(array $attributes): bool
    {
        return $this->fadesAt('start', $attributes) || $this->fadesAt('end', $attributes);
    }

    /** @param array<string,mixed> $attributes */
    public function hasSideArrows(array $attributes): bool
    {
        return ($attributes['arrowsAt'] ?? null) === 'sides' && $this->hasArrows($attributes);
    }

    /**
     * @param string              $end        `start` or `end`
     * @param array<string,mixed> $attributes
     */
    public function fadesAt(string $end, array $attributes): bool
    {
        return in_array($attributes['fade'] ?? null, [$end, 'both'], true);
    }

    /** @param array<string,mixed> $attributes */
    public function isCentred(array $attributes): bool
    {
        return ($attributes['slideAlign'] ?? null) === 'center';
    }
}
