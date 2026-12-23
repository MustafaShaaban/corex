<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Cards;

defined('ABSPATH') || exit;

use Corex\Access\CorexAbility;
use Corex\Admin\Frame\ScreenList;
use Corex\Config\Operations\OperationsModeStore;
use Corex\Config\Operations\ProductionReadinessSnapshotFactory;
use Corex\Config\Overview\Drawing\DayTable;
use Corex\Config\Overview\Drawing\OverviewCardMarkup;
use Corex\Config\Overview\Facts\OverviewReading;
use Corex\Config\Overview\OverviewCard;
use Corex\Config\Readiness\ChecklistMarkup;
use Corex\Config\Readiness\LaunchChecklist;
use Corex\Config\Readiness\ReadinessWords;
use Corex\Multisite\PluginActivationInspector;
use DateTimeImmutable;

/**
 * The Overview's launch checklist (spec 118, US-OVR-01/02) as a to-do list: "N of M done", a bar,
 * and only what is open, each row linked to its fix with a chip that says Pending, Blocked or Could
 * not check. The rest is folded under it in its groups (spec 133). While the kit add-on is active it
 * links to the Setup Wizard. In Development and Staging the checks that matter only on a live site
 * are a group of their own, in no count (spec 124, FR-018).
 */
final class ReadinessCard implements OverviewCard
{
    /** How many open checks stand on the card; the others are folded under them. */
    private const SHOWN = 5;

    public const WIZARD_PLUGIN = 'corex-kit-company/corex-kit-company.php';

    public function __construct(
        private readonly ProductionReadinessSnapshotFactory $readiness,
        private readonly LaunchChecklist $checklist,
        private readonly ChecklistMarkup $markup,
        private readonly PluginActivationInspector $plugins,
        private readonly OperationsModeStore $mode,
        private readonly OverviewCardMarkup $card,
    ) {
    }

    public function key(): string
    {
        return 'readiness';
    }

    public function title(): string
    {
        return __('Launch checklist', 'corex');
    }

    public function render(OverviewReading $reading): string
    {
        $launch = $this->checklist->forMode(
            $this->readiness->fromCurrentSite(new DateTimeImmutable('now')),
            ReadinessWords::TODO,
            $this->mode->current(),
        );

        $open    = [];
        $settled = '';
        $others  = 0;
        $later   = '';
        foreach ($launch['groups'] as $group) {
            if ($group['key'] === LaunchChecklist::GROUP_BEFORE_LIVE) {
                $later = $this->group($group['title'], $group['rows']);
                continue;
            }
            $open     = [...$open, ...array_filter($group['rows'], $this->isOpen(...))];
            $closed   = array_values(array_filter($group['rows'], fn (array $row): bool => ! $this->isOpen($row)));
            $others  += count($closed);
            $settled .= $this->group($group['title'], $closed);
        }

        $count = sprintf(
            /* translators: 1: checks done, 2: all checks. */
            _n('%1$s of %2$s done', '%1$s of %2$s done', $launch['total'], 'corex'),
            number_format_i18n($launch['done']),
            number_format_i18n($launch['total']),
        );

        return $this->card->card(
            $this,
            $this->markup->progress($this->title(), $launch['done'], $launch['total'], $count)
                . ($open === []
                    ? '<p class="corex-overview__note">' . esc_html__('Everything on the list is done.', 'corex') . '</p>'
                    : $this->markup->rows(array_slice($open, 0, self::SHOWN)))
                . $later
                . $this->card->foot($this->rest(array_slice($open, self::SHOWN)), $settled === '' ? '' : DayTable::folded(sprintf(
                    /* translators: %s: how many checks are done, or not needed on this site. */
                    _n('Show the other %s', 'Show the other %s', $others, 'corex'),
                    number_format_i18n($others),
                ), $settled), $this->wizardLink()),
            '<span class="corex-overview__count">' . esc_html($count) . '</span>',
            'corex-overview__readiness',
        );
    }

    /**
     * A site just started has most of the list to do, and the first few are enough to begin with.
     *
     * @param list<array{key:string,label:string,chip:string,word:string,note:string,href:string}> $rows
     */
    private function rest(array $rows): string
    {
        return $rows === [] ? '' : DayTable::folded(sprintf(
            /* translators: %s: how many more checks are left to do. */
            _n('Show %s more to do', 'Show %s more to do', count($rows), 'corex'),
            number_format_i18n(count($rows)),
        ), $this->markup->rows($rows));
    }

    /** @param array{chip:string} $row */
    private function isOpen(array $row): bool
    {
        return ! in_array($row['chip'], ['done', 'inapplicable'], true);
    }

    /** @param list<array{key:string,label:string,chip:string,word:string,note:string,href:string}> $rows */
    private function group(string $title, array $rows): string
    {
        return $rows === [] ? '' : '<div class="corex-overview__checks-group"><h3>' . esc_html($title) . '</h3>' . $this->markup->rows($rows) . '</div>';
    }

    private function wizardLink(): string
    {
        // Offered to the people the wizard opens for (spec 117).
        if (! $this->plugins->isActive(self::WIZARD_PLUGIN) || ! current_user_can(CorexAbility::MANAGE_SETUP)) {
            return '';
        }

        return $this->card->link('admin.php?page=corex-setup', ScreenList::titleOf('setup'));
    }
}
