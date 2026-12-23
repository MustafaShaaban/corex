<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Cards;

defined('ABSPATH') || exit;

use Corex\Config\Overview\Drawing\DayTable;
use Corex\Config\Overview\Drawing\OverviewCardMarkup;
use Corex\Config\Overview\Facts\InboxReach;
use Corex\Config\Overview\Facts\OverviewReading;
use Corex\Config\Overview\OverviewCard;

/** The submissions of the period by form, the busiest first (spec 133, FR-034, FR-050). */
final class FormsCard implements OverviewCard
{
    private const SHOWN = 5;

    public function __construct(private readonly OverviewCardMarkup $markup)
    {
    }

    public function key(): string
    {
        return 'forms';
    }

    public function title(): string
    {
        return __('By form', 'corex');
    }

    public function render(OverviewReading $reading): string
    {
        $facts = $reading->submissions();
        // The Submissions card says that the add-on is off.
        if ($facts['state'] !== InboxReach::READY) {
            return '';
        }

        $forms = $facts['forms'];
        $link  = $this->markup->screenLink('corex-forms', __('Open Forms & Flows', 'corex'));
        if ($forms === []) {
            return $this->markup->card($this, '<p class="corex-overview__note">'
                . esc_html__('No form received anything in this period.', 'corex') . '</p>' . $this->markup->foot($link));
        }

        $most = max(array_column($forms, 'count'));
        $rest = array_slice($forms, self::SHOWN);

        return $this->markup->card($this, $this->table(array_slice($forms, 0, self::SHOWN), $most, $this->title())
            . $this->markup->foot($rest === [] ? '' : DayTable::folded(sprintf(
                /* translators: %s: how many forms received something, more than five. */
                _n('Show all %s form', 'Show all %s forms', count($forms), 'corex'),
                number_format_i18n(count($forms)),
            ), $this->table($rest, $most, __('The other forms', 'corex'))), $link));
    }

    /**
     * The roles are written out because rows laid out as a grid lose them in some browsers.
     *
     * @param list<array{slug:string,title:string,count:int}> $forms
     */
    private function table(array $forms, int $most, string $name): string
    {
        $rows = '';
        foreach ($forms as $form) {
            $rows .= '<tr role="row"><th role="rowheader" scope="row" translate="no">' . esc_html($form['title']) . '</th><td role="cell">'
                . esc_html(number_format_i18n($form['count'])) . '</td><td class="corex-overview__share" aria-hidden="true"><span style="inline-size:'
                . number_format($form['count'] / max(1, $most) * 100, 2, '.', '') . '%"></span></td></tr>';
        }

        return '<table class="corex-overview__forms" role="table" aria-label="' . esc_attr($name) . '"><thead role="rowgroup">'
            . '<tr role="row">' . $this->heading(__('Form', 'corex')) . $this->heading(__('Submissions', 'corex')) . '</tr></thead><tbody role="rowgroup">' . $rows . '</tbody></table>';
    }

    /** Its words are hidden one by one: a hidden row of them lies over the first form in large text. */
    private function heading(string $words): string
    {
        return '<th role="columnheader" scope="col"><span class="screen-reader-text">' . esc_html($words) . '</span></th>';
    }
}
