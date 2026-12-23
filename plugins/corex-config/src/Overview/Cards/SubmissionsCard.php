<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Cards;

defined('ABSPATH') || exit;

use Corex\Config\Overview\Drawing\DayAreaChart;
use Corex\Config\Overview\Drawing\DayTable;
use Corex\Config\Overview\Drawing\DayWords;
use Corex\Config\Overview\Drawing\OverviewCardMarkup;
use Corex\Config\Overview\Drawing\OverviewIcon;
use Corex\Config\Overview\Facts\DayCounts;
use Corex\Config\Overview\Facts\InboxReach;
use Corex\Config\Overview\Facts\OverviewReading;
use Corex\Config\Overview\OverviewCard;
use Corex\Config\Overview\OverviewHeader;
use Corex\Config\Submissions\SubmissionInboxQuery;

/**
 * The submissions of the period, day by day, for every form or one (spec 133, FR-033, FR-050),
 * and what is open in the inbox now. Its filter is a plain form; `assets/overview.js` asks for the
 * same page and puts this card in place of the old one.
 */
final class SubmissionsCard implements OverviewCard
{
    public function __construct(
        private readonly OverviewCardMarkup $markup,
        private readonly DayAreaChart $chart,
        private readonly DayTable $table,
        private readonly DayWords $words,
    ) {
    }

    public function key(): string
    {
        return 'submissions';
    }

    public function title(): string
    {
        return __('Submissions', 'corex');
    }

    public function render(OverviewReading $reading): string
    {
        $facts = $reading->submissions();
        if ($facts['state'] === InboxReach::OFF) {
            return $this->markup->nothing(
                $this,
                __('The forms add-on is off, so there are no submissions to count.', 'corex'),
                'corex-addons',
                __('Open Add-ons', 'corex'),
            );
        }
        if ($facts['state'] !== InboxReach::READY) {
            return '';
        }

        $days  = $facts['days'];
        $total = $this->total($days);
        // With none at all, the sentence is drawn where the chart would be.
        $beside = $this->change($facts['change'], count($days->days)) ?? ($days->total === 0 ? '' : $this->span(count($days->days)));
        $body   = '<div class="corex-overview__figures"><p class="corex-overview__sum"><strong>'
            . esc_html(number_format_i18n($days->total)) . '</strong><span class="corex-overview__small">'
            . esc_html($beside) . '</span></p>'
            . $this->inbox($reading->inbox(), $reading->form !== '') . '</div>'
            . ($days->total === 0
                ? '<p class="corex-overview__note">' . esc_html($total) . '</p>'
                : $this->chart->draw($days, $this->name($days), $this->peak($days)))
            . $this->table->draw($days, $this->title())
            . ($facts['removed'] ? '<p class="corex-overview__small">'
                . esc_html__('Deleted submissions and those in the trash are not counted.', 'corex') . '</p>' : '');

        return $this->markup->card(
            $this,
            '<p class="corex-overview__problem" data-overview-problem hidden></p>'
                . '<div class="corex-overview__shown" data-overview-said="' . esc_attr($total) . '">' . $body . '</div>',
            $this->filter($reading, $facts['choices']),
            'corex-overview__submissions',
        );
    }

    /** @param list<array{slug:string,title:string}> $choices */
    private function filter(OverviewReading $reading, array $choices): string
    {
        $options = '';
        foreach ([['slug' => '', 'title' => __('All forms', 'corex')], ...$choices] as $choice) {
            $options .= '<option dir="auto" value="' . esc_attr($choice['slug']) . '"' . selected($choice['slug'], $reading->form, false) . '>'
                . esc_html($choice['title']) . '</option>';
        }

        return '<form class="corex-overview__filter" method="get" action="' . esc_url(admin_url('admin.php')) . '" data-overview-filter>'
            . '<input type="hidden" name="page" value="' . esc_attr(OverviewHeader::SCREEN) . '">'
            . '<input type="hidden" name="period" value="' . esc_attr((string) $reading->period->days) . '">'
            . '<label class="screen-reader-text" for="corex-overview-form">' . esc_html__('Form', 'corex') . '</label>'
            . '<span class="corex-overview__select"><select id="corex-overview-form" name="form">' . $options . '</select>'
            . OverviewIcon::svg('chevron') . '</span>'
            // The script takes it away, so without the script the form can still be sent.
            . '<button type="submit" class="button" data-overview-show>' . esc_html__('Show', 'corex') . '</button></form>';
    }

    /**
     * What is in the inbox now, each number a link to the list it counted.
     *
     * @param array{open:int,yours:int,unread:int} $counts
     */
    private function inbox(array $counts, bool $oneForm): string
    {
        $links = [
            [$counts['open'], _x('Open', 'submissions still to be dealt with', 'corex'), []],
            [$counts['yours'], __('Yours', 'corex'), ['owner' => 'user:' . get_current_user_id()]],
            [$counts['unread'], _x('Unread', 'submissions not read yet', 'corex'), ['unread' => '1']],
        ];
        $html = '';
        foreach ($links as [$count, $word, $filter]) {
            $href  = add_query_arg(['page' => 'corex-submissions', 'status' => SubmissionInboxQuery::OPEN] + $filter, admin_url('admin.php'));
            $html .= '<li><a href="' . esc_url($href) . '"><strong>' . esc_html(number_format_i18n($count)) . '</strong><span>'
                . esc_html($word) . '</span></a></li>';
        }

        return '<div class="corex-overview__inbox"><ul>' . $html . '</ul>' . ($oneForm
            ? '<p class="corex-overview__small">' . esc_html__('These three count every form.', 'corex') . '</p>'
            : '') . '</div>';
    }

    private function total(DayCounts $days): string
    {
        $period = count($days->days);
        if ($days->total === 0) {
            return sprintf(
                /* translators: %s: the days of the period, 7, 30 or 90. */
                _n('No submissions in this %s day.', 'No submissions in these %s days.', $period, 'corex'),
                number_format_i18n($period),
            );
        }

        return sprintf(
            /* translators: 1: how many submissions, 2: the days of the period, 7, 30 or 90. */
            _n('%1$s submission in the last %2$s days', '%1$s submissions in the last %2$s days', $days->total, 'corex'),
            number_format_i18n($days->total),
            number_format_i18n($period),
        );
    }

    /** Which days the number beside it is of, when there is nothing to compare it with. */
    private function span(int $period): string
    {
        return sprintf(
            /* translators: %s: the days of the period, 7, 30 or 90. */
            _n('In the last %s day', 'In the last %s days', $period, 'corex'),
            number_format_i18n($period),
        );
    }

    /** Against the same number of days before, or null when that cannot be said. */
    private function change(?int $percent, int $period): ?string
    {
        if ($percent === null) {
            return null;
        }

        return sprintf(
            match (true) {
                /* translators: 1: a percentage, 2: the days of the period, 7, 30 or 90. */
                $percent > 0 => _n('%1$s%% more than the %2$s day before', '%1$s%% more than the %2$s days before', $period, 'corex'),
                /* translators: 1: a percentage, 2: the days of the period, 7, 30 or 90. */
                $percent < 0 => _n('%1$s%% fewer than the %2$s day before', '%1$s%% fewer than the %2$s days before', $period, 'corex'),
                /* translators: %2$s: the days of the period, 7, 30 or 90. */
                default      => _n('The same as the %2$s day before', 'The same as the %2$s days before', $period, 'corex'),
            },
            number_format_i18n(abs($percent)),
            number_format_i18n($period),
        );
    }

    private function name(DayCounts $days): string
    {
        $period = count($days->days);

        return sprintf(
            /* translators: 1: the days of the period, 7, 30 or 90, 2: the fewest on one day, 3: the most on one day, 4: that day, e.g. Tuesday 15 December. */
            _n(
                'Submissions per day over %1$s day: between %2$s and %3$s, highest on %4$s',
                'Submissions per day over %1$s days: between %2$s and %3$s, highest on %4$s',
                $period,
                'corex',
            ),
            number_format_i18n($period),
            number_format_i18n((int) min($days->days)),
            number_format_i18n($days->busiestCount),
            $this->words->named((string) $days->busiestDay),
        );
    }

    private function peak(DayCounts $days): string
    {
        return $days->busiestDay === null ? '' : sprintf(
            /* translators: 1: the most submissions on one day, 2: that day, e.g. Tue 15 Dec. */
            _x('%1$s on %2$s', 'a number and its day', 'corex'),
            number_format_i18n($days->busiestCount),
            $this->words->withWeekday($days->busiestDay),
        );
    }
}
