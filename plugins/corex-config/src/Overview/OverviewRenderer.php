<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview;

defined('ABSPATH') || exit;

use Corex\Config\Overview\Facts\OverviewReading;

/**
 * Lays out the CoreX Overview (spec 133, FR-030): the site's state, what needs the person beside
 * the submissions, then three rows of cards. The order is the reading order at every width; what
 * needs the person is before the submissions, and only the stylesheet sets it beside them.
 *
 * Each card is drawn on its own (US-OVR-06). A card that throws is replaced by a "Could not load"
 * card from {@see OverviewCardFailure}, which logs a reference; every other card still renders and
 * the page never becomes a critical error. A card the person does not have leaves no hole: its row
 * is laid out for the cards it holds.
 */
final class OverviewRenderer
{
    private const ROWS = [
        'lead'   => ['needs', 'submissions'],
        'thirds' => ['forms', 'email', 'signIns'],
        'halves' => ['readiness', 'activity'],
        'last'   => ['performance', 'data'],
    ];

    /**
     * @param array<string,OverviewCard> $cards keyed by place: `tiles` and the places of {@see ROWS}
     */
    public function __construct(private readonly OverviewCardFailure $failure, private readonly array $cards)
    {
    }

    public function render(OverviewReading $reading): string
    {
        $rows = '';
        foreach (self::ROWS as $name => $places) {
            $drawn = array_filter(array_map(fn (string $place): string => $this->drawn($place, $reading), $places));
            $rows .= $drawn === []
                ? ''
                : '<div class="corex-overview__row corex-overview__row--' . $name . '">' . implode('', $drawn) . '</div>';
        }

        // Outside the cards, so what it says survives the script putting a new card in place.
        return '<div class="corex-overview">' . $this->drawn('tiles', $reading) . $rows
            . '<p class="screen-reader-text" role="status" data-overview-status></p></div>';
    }

    private function drawn(string $place, OverviewReading $reading): string
    {
        $card = $this->cards[$place] ?? null;
        if ($card === null) {
            return '';
        }

        try {
            return $card->render($reading);
        } catch (\Throwable $error) {
            return $this->failure->report($card, $error);
        }
    }
}
