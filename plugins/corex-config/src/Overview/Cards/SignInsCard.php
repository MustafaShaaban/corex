<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Cards;

defined('ABSPATH') || exit;

use Corex\Config\Overview\Drawing\DayBars;
use Corex\Config\Overview\Drawing\DayTable;
use Corex\Config\Overview\Drawing\DayWords;
use Corex\Config\Overview\Drawing\OverviewCardMarkup;
use Corex\Config\Overview\Facts\DayCounts;
use Corex\Config\Overview\Facts\OverviewReading;
use Corex\Config\Overview\Facts\SignInFacts;
use Corex\Config\Overview\OverviewCard;

/**
 * The sign-ins login protection refused in the period, and what its busiest day was: one network
 * guessing, or many (spec 133, FR-034, FR-050). A day before the record begins is no zero.
 */
final class SignInsCard implements OverviewCard
{
    public function __construct(
        private readonly OverviewCardMarkup $markup,
        private readonly DayBars $bars,
        private readonly DayTable $table,
        private readonly DayWords $words,
    ) {
    }

    public function key(): string
    {
        return 'signIns';
    }

    public function title(): string
    {
        return __('Sign-ins refused', 'corex');
    }

    public function render(OverviewReading $reading): string
    {
        $facts = $reading->signIns();

        return match ($facts['state']) {
            SignInFacts::HIDDEN => '',
            SignInFacts::OFF    => $this->markup->nothing(
                $this,
                __('Failed sign-ins are not limited on this site, so none is refused or counted.', 'corex'),
                'corex-operations-security',
                __('Open login protection', 'corex'),
                '&tab=login',
            ),
            SignInFacts::NEVER  => $this->markup->card($this, '<p class="corex-overview__note">'
                . esc_html__('No refused sign-in has been recorded yet.', 'corex') . '</p>'),
            default             => $this->markup->card($this, $this->figures($facts['days'], $facts['recordedDays'], $facts['busiest'])),
        };
    }

    /** @param array{networks:int,locked:int}|null $busiest */
    private function figures(DayCounts $days, int $recorded, ?array $busiest): string
    {
        $period = count($days->days);
        $lines  = [$days->busiestDay === null
            ? __('No sign-in was refused in this period.', 'corex')
            : $this->busiest($days->busiestCount, $days->busiestDay, $busiest)];
        if ($recorded < $period) {
            $lines[] = sprintf(
                /* translators: 1: the days there is a record of, 2: the days of the period, 7, 30 or 90. */
                _n('Recorded for %1$s of the %2$s days.', 'Recorded for %1$s of the %2$s days.', $recorded, 'corex'),
                number_format_i18n($recorded),
                number_format_i18n($period),
            );
        }

        return '<strong class="corex-overview__number">' . esc_html(number_format_i18n($days->total)) . '</strong>'
            . ($days->busiestDay === null ? '' : $this->bars->draw($days, $this->name($days, $days->busiestDay)))
            . '<p class="corex-overview__small">' . esc_html(implode(' ', $lines)) . '</p>'
            . $this->table->draw($days, $this->title());
    }

    private function name(DayCounts $days, string $busiest): string
    {
        $period = count($days->days);

        return sprintf(
            /* translators: 1: the days of the period, 7, 30 or 90, 2: the most on one day, 3: that day, e.g. 9 December. */
            _n(
                'Refused sign-ins per day over %1$s day, with %2$s on %3$s',
                'Refused sign-ins per day over %1$s days, with %2$s on %3$s',
                $period,
                'corex',
            ),
            number_format_i18n($period),
            number_format_i18n($days->busiestCount),
            $this->words->inSentence($busiest),
        );
    }

    /** @param array{networks:int,locked:int}|null $from */
    private function busiest(int $count, string $day, ?array $from): string
    {
        if ($from === null || $from['networks'] < 1) {
            return sprintf(
                /* translators: 1: the most refused sign-ins on one day, 2: that day, e.g. 9 December. */
                __('%1$s on %2$s.', 'corex'),
                number_format_i18n($count),
                $this->words->inSentence($day),
            );
        }

        return sprintf(
            /* translators: 1: the most refused sign-ins on one day, 2: that day, e.g. 9 December, 3: from how many networks they came. */
            _n('%1$s on %2$s, from %3$s network.', '%1$s on %2$s, from %3$s networks.', $from['networks'], 'corex'),
            number_format_i18n($count),
            $this->words->inSentence($day),
            number_format_i18n($from['networks']),
        ) . ' ' . $this->lockedOut($from['networks'], $from['locked']);
    }

    private function lockedOut(int $networks, int $locked): string
    {
        return match (true) {
            $locked <= 0        => __('None was locked out.', 'corex'),
            $networks === 1     => __('It was locked out.', 'corex'),
            $locked >= $networks => __('All of them were locked out.', 'corex'),
            default             => sprintf(
                /* translators: %s: how many of the networks were locked out. */
                _n('%s of them was locked out.', '%s of them were locked out.', $locked, 'corex'),
                number_format_i18n($locked),
            ),
        };
    }
}
