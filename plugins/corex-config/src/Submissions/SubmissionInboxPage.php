<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Submissions;

defined('ABSPATH') || exit;

/**
 * One page of the inbox as the screen draws it (spec 133, user story 3): the rows
 * {@see SubmissionQueryService} answers, each with its owner's name and its message, and beside them
 * the counts and the owners to pick from. Everything here is added; a field that was there is not
 * changed.
 */
final readonly class SubmissionInboxPage
{
    public function __construct(
        private SubmissionQueryService $queries,
        private SubmissionAccessPolicy $access,
        private SubmissionOwnerDirectory $directory,
        private SubmissionOwnerChoices $choices,
        private SubmissionCounts $counts,
        private SubmissionQuestions $questions,
        private SubmissionMessage $message,
    ) {
    }

    /** @return array<string,mixed> */
    public function page(int $actorId, SubmissionInboxQuery $query): array
    {
        // Refuses whoever has no inbox, before anything is read.
        $page  = $this->queries->query($actorId, $query);
        $scope = $this->access->scopeFor($actorId);
        if ($scope === null) {
            return $page;
        }

        return ['items' => $this->described($page['items'])] + $page + [
            'counts' => $this->counts->of($scope),
            'owners' => $this->choices->toFilterBy($scope),
            'assignable' => $this->choices->toAssignTo($scope),
        ];
    }

    /**
     * Whom the panel offers one submission to: the same as the bulk action.
     *
     * @return list<array{value:string,label:string}>
     */
    public function ownersToGive(int $actorId): array
    {
        $scope = $this->access->scopeFor($actorId);

        return $scope === null ? [] : $this->choices->toOwn($scope);
    }

    /**
     * The people are read at once and a form's questions once, however many rows name them.
     *
     * @param list<array<string,mixed>> $items
     *
     * @return list<array<string,mixed>>
     */
    private function described(array $items): array
    {
        $this->directory->prepare(array_map(static fn (array $item): array => [
            'type' => (string) $item['owner_type'],
            'key' => (string) $item['owner_key'],
        ], $items));

        $asked = [];
        foreach ($items as $at => $item) {
            $form = (string) $item['form'];
            $asked[$form] ??= $this->questions->for($form);
            $items[$at] += [
                'owner_name' => $this->directory->nameOf((string) $item['owner_type'], (string) $item['owner_key']),
                'message' => $this->message->of($item, $asked[$form]),
            ];
        }

        return $items;
    }
}
