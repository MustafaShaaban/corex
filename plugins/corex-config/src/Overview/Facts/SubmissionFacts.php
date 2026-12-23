<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Facts;

defined('ABSPATH') || exit;

use Corex\Config\Submissions\SubmissionAccessScope;
use Corex\Config\Submissions\SubmissionFigures;
use Corex\Config\Submissions\SubmissionInboxReader;
use Corex\Container\ContainerInterface;
use Corex\Forms\Catalog\FormCatalog;

/**
 * The submissions of a period: for each day, by form, and against the period before (spec 133, user
 * story 2, FR-050). Counted within the person's own scope.
 *
 * The forms add-on is optional (Principle IX), so its catalog is read through the container and
 * only when the add-on is on. A count that fails is not caught here: it is no zero.
 */
final class SubmissionFacts
{
    public function __construct(
        private readonly SubmissionFigures $figures,
        private readonly SubmissionInboxReader $inbox,
        private readonly InboxReach $reach,
        private readonly SubmissionKeeping $keeping,
        private readonly SubmissionChange $change,
        private readonly ContainerInterface $container,
    ) {
    }

    /**
     * @param string $form a form's slug, or '' for every form
     *
     * @return array{
     *   state: 'off'|'hidden'
     * }|array{
     *   state: 'ready',
     *   form: string,
     *   days: DayCounts,
     *   change: int|null,
     *   removed: bool,
     *   forms: list<array{slug:string,title:string,count:int}>,
     *   choices: list<array{slug:string,title:string}>
     * } `removed` is whether any was deleted or is in the trash, which the counts leave out;
     *   `forms` counts every form, whichever one `days` is for; `choices` is every form the days can
     *   be shown for
     */
    public function gather(OverviewPeriod $period, string $form = ''): array
    {
        $state = $this->reach->state();
        $scope = $this->reach->scope();
        if ($state !== InboxReach::READY || $scope === null) {
            return ['state' => $state];
        }

        // The days before the first are the earlier period, but for its last day after this hour.
        $counted = $this->figures->countByDay($scope, $period->earlierFirstDay(), $period->dayAfter(), $form);
        $days    = DayCounts::of($period->dayList(), $counted);
        $later   = $this->figures->countByDay($scope, $period->earlierNow(), $period->firstDay(), $form);
        $kept    = $this->keeping->read($scope, $period, $form);
        $byForm  = $this->figures->countByForm($scope, $period->firstDay(), $period->dayAfter());
        $titles  = $this->titles($scope, $byForm);
        $forms   = $this->forms($byForm, $titles);

        return [
            'state'  => $state,
            'form'   => $form,
            'days'   => $days,
            'change' => $kept === null ? null : $this->change->percent(
                $period,
                $days->total,
                (int) array_sum($counted) - $days->total - (int) array_sum($later),
                $kept,
            ),
            'removed' => $kept !== null && $kept['trashed'] + $kept['deleted'] > 0,
            'forms'  => $forms,
            'choices' => $this->choices($titles, $forms, $form),
        ];
    }

    /**
     * The forms' names by their slugs. Somebody who sees only what was given to them reads the names
     * of the forms they have work in and no others, as in the Inbox (spec 122, FR-013). A form made
     * in code has no id to ask by, so it is known by its submissions in the period.
     *
     * @param array<array-key,int> $byForm this person's submissions by form
     *
     * @return array<string,string>
     */
    private function titles(SubmissionAccessScope $scope, array $byForm): array
    {
        $theirs = $scope->manageAll ? [] : $this->inbox->flowIdsIn($scope);
        $titles = [];
        foreach ($this->container->make(FormCatalog::class)->all() as $entry) {
            if ($scope->manageAll || in_array($entry->flowId, $theirs, true) || isset($byForm[$entry->slug])) {
                $titles[$entry->slug] = $entry->label;
            }
        }

        return $titles;
    }

    /**
     * @param array<array-key,int>  $byForm
     * @param array<string,string> $titles
     *
     * @return list<array{slug:string,title:string,count:int}>
     */
    private function forms(array $byForm, array $titles): array
    {
        $forms = [];
        foreach ($byForm as $slug => $count) {
            $slug    = (string) $slug;
            $forms[] = ['slug' => $slug, 'title' => $titles[$slug] ?? $this->untitled($slug), 'count' => $count];
        }

        return $forms;
    }

    /**
     * Every form this person may name, a deleted one that has submissions in the period, and the one asked for.
     *
     * @param array<string,string> $titles
     * @param list<array{slug:string,title:string,count:int}> $forms
     *
     * @return list<array{slug:string,title:string}>
     */
    private function choices(array $titles, array $forms, string $form): array
    {
        $titles += array_column($forms, 'title', 'slug') + [$form => $form];
        unset($titles['']);

        $choices = [];
        foreach ($titles as $slug => $title) {
            $choices[] = ['slug' => (string) $slug, 'title' => $title];
        }

        return $choices;
    }

    /** A form that was deleted leaves its submissions, and its slug is all that names it. */
    private function untitled(string $slug): string
    {
        return $slug === '' ? __('No form', 'corex') : $slug;
    }
}
