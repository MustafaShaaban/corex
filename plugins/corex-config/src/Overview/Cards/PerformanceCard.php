<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Cards;

defined('ABSPATH') || exit;

use Corex\Config\Access\ScreenAccess;
use Corex\Config\Overview\Drawing\DayTable;
use Corex\Config\Overview\Drawing\DayWords;
use Corex\Config\Overview\Drawing\OverviewCardMarkup;
use Corex\Config\Overview\Drawing\ScoreLine;
use Corex\Config\Overview\Facts\OverviewReading;
use Corex\Config\Overview\Facts\PerformanceFacts;
use Corex\Config\Overview\OverviewCard;
use Corex\Config\Readiness\ChecklistMarkup;
use Corex\Support\DateTime\AdminDateTime;
use DateTimeImmutable;

/** The front page's phone score and where its last checks took it (spec 133, FR-034). */
final class PerformanceCard implements OverviewCard
{
    private const SCREEN = 'corex-insights';

    public function __construct(
        private readonly OverviewCardMarkup $markup,
        private readonly ScreenAccess $access,
        private readonly ScoreLine $line,
        private readonly DayWords $words,
        private readonly AdminDateTime $dateTime,
    ) {
    }

    public function key(): string
    {
        return 'performance';
    }

    public function title(): string
    {
        return __('Performance', 'corex');
    }

    public function render(OverviewReading $reading): string
    {
        if (! $this->access->opens(self::SCREEN)) {
            return '';
        }

        $facts = $reading->performance();
        if ($facts['state'] === PerformanceFacts::NONE) {
            return $this->markup->nothing(
                $this,
                __('The speed of the site has not been checked yet.', 'corex'),
                self::SCREEN,
                __('Open Performance', 'corex'),
            );
        }

        return $this->markup->card(
            $this,
            ($facts['score'] === null
                ? '<p class="corex-overview__note">' . esc_html__('No check has given a score yet.', 'corex') . '</p>'
                : $this->score($facts, $reading->period->today))
                . ($facts['lastFailed']
                    ? '<p>' . ChecklistMarkup::chip('unavailable', __('Last check failed', 'corex')) . '</p>'
                    : '')
                . $this->markup->foot(
                    $this->table($facts['checks']),
                    $this->markup->link('admin.php?page=' . self::SCREEN, __('Open Performance', 'corex')),
                ),
            '',
            'corex-overview__performance',
        );
    }

    /** @param array{score:int|null,scoredAt:int|null,checks:list<array{score:int|null,checkedAt:int}>} $facts */
    private function score(array $facts, DateTimeImmutable $today): string
    {
        $scores = array_reverse(array_column($facts['checks'], 'score'));
        $given  = array_values(array_filter($scores, 'is_int'));
        $line   = '';
        // One score is a point, not a direction.
        if (count($given) > 1) {
            $line = '<div class="corex-overview__checks">' . $this->line->draw($scores, sprintf(
                /* translators: 1: how many checks, 2: the oldest one's score, 3: the latest one's score. */
                _n('The last %1$s check, from %2$s to %3$s', 'The last %1$s checks, from %2$s to %3$s', count($scores), 'corex'),
                number_format_i18n(count($scores)),
                number_format_i18n($given[0]),
                number_format_i18n($given[count($given) - 1]),
            )) . '<p class="corex-overview__small">' . esc_html(sprintf(
                /* translators: 1: how many checks, 2: the oldest one's score out of 100. */
                _n('Last %1$s check, from %2$s', 'Last %1$s checks, from %2$s', count($scores), 'corex'),
                number_format_i18n(count($scores)),
                number_format_i18n($given[0]),
            )) . '</p></div>';
        }

        return '<div class="corex-overview__score"><p class="corex-overview__sum"><strong>'
            . esc_html(number_format_i18n((int) $facts['score'])) . '</strong><span class="corex-overview__small">'
            . esc_html($this->when($facts['scoredAt'], $today)) . '</span></p>' . $line . '</div>';
    }

    private function when(?int $time, DateTimeImmutable $today): string
    {
        $day = $time === null ? '' : (string) wp_date('Y-m-d', $time, $today->getTimezone());

        return match ($day) {
            ''                                             => __('Phone score', 'corex'),
            $today->format('Y-m-d')                        => __('Phone score, today', 'corex'),
            $today->modify('-1 day')->format('Y-m-d')      => __('Phone score, yesterday', 'corex'),
            default                                        => sprintf(
                /* translators: %s: the day of the check, e.g. 9 Dec. */
                __('Phone score, %s', 'corex'),
                $this->words->moment((int) $time, $today),
            ),
        };
    }

    /** @param list<array{score:int|null,checkedAt:int}> $checks */
    private function table(array $checks): string
    {
        $rows = '';
        foreach ($checks as $check) {
            $rows .= '<tr><th scope="row">' . $this->dateTime->format($check['checkedAt'], AdminDateTime::FULL, __('Not recorded', 'corex'))->toHtml()
                . '</th><td>' . esc_html($check['score'] === null ? __('Failed', 'corex') : number_format_i18n($check['score'])) . '</td></tr>';
        }

        return DayTable::folded(__('Show as a table', 'corex'), '<table class="corex-overview__table"><thead><tr><th scope="col">'
            . esc_html__('Checked', 'corex') . '</th><th scope="col">' . esc_html__('Phone score', 'corex') . '</th></tr></thead><tbody>'
            . $rows . '</tbody></table>', __('Last checks', 'corex'));
    }
}
