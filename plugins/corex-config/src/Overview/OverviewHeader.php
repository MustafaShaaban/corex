<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview;

defined('ABSPATH') || exit;

use Corex\Admin\Frame\ScreenList;
use Corex\Config\Overview\Facts\OverviewHeadline;
use Corex\Config\Overview\Facts\OverviewPeriod;
use Corex\Config\Overview\Facts\OverviewReading;
use Throwable;

/** The words and links of the Overview's page header (spec 133, FR-030 to FR-032). */
final class OverviewHeader
{
    public const SCREEN = 'corex-settings';

    public function __construct(private readonly OverviewHeadline $headline)
    {
    }

    /** The site's state and how much needs the person; the screen's name when that cannot be read. */
    public function title(OverviewReading $reading): string
    {
        try {
            $mode  = $reading->tiles()['environment']['mode'] ?? null;
            $needs = $reading->needs();
        } catch (Throwable) {
            return ScreenList::titleOf('overview');
        }

        return $mode === null
            ? ScreenList::titleOf('overview')
            : $this->headline->say($mode, count($needs['items']), count($needs['unchecked']));
    }

    /** Which build runs here, so an operator can confirm it (spec 064). */
    public function version(): string
    {
        $version = defined('COREX_CORE_VERSION') ? (string) COREX_CORE_VERSION : '';

        return $version === '' ? '' : sprintf(
            /* translators: %s: the installed CoreX framework version, e.g. 0.33.0 */
            __('CoreX v%s', 'corex'),
            $version,
        );
    }

    /** The periods as links: the page is drawn again for the one chosen, with no script. */
    public function periods(OverviewReading $reading): string
    {
        $links = '';
        foreach (OverviewPeriod::CHOICES as $days) {
            $links .= '<a href="' . esc_url(self::address($days, $reading->form)) . '"'
                . ($days === $reading->period->days ? ' aria-current="true"' : '') . '>' . esc_html(sprintf(
                    /* translators: %s: the days of a period to look at, 7, 30 or 90. */
                    _n('%s day', '%s days', $days, 'corex'),
                    number_format_i18n($days),
                )) . '</a>';
        }

        return '<nav class="corex-overview-period" aria-label="' . esc_attr__('Period', 'corex') . '">' . $links . '</nav>';
    }

    /** The Overview's address for a period and a form, without what is the default anyway. */
    private static function address(int $days, string $form): string
    {
        return add_query_arg(array_filter([
            'page'   => self::SCREEN,
            'period' => $days === OverviewPeriod::DEFAULT_DAYS ? '' : (string) $days,
            'form'   => rawurlencode($form),
        ], static fn (string $value): bool => $value !== ''), admin_url('admin.php'));
    }
}
