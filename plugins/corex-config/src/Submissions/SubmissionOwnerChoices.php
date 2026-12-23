<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Submissions;

defined('ABSPATH') || exit;

/**
 * The owners a person picks from, by name: to filter the inbox by, and to give submissions to
 * (spec 133, US-INB-01). A value is what the filter and the assignment already take: `none`,
 * `flow_owner`, or `user:7`, `team:sales`, `role:editor`.
 */
final readonly class SubmissionOwnerChoices
{
    private const KINDS = ['user', 'team', 'role'];

    public function __construct(
        private SubmissionOwnerReader $reader,
        private SubmissionOwnerDirectory $directory,
        private SubmissionOwnerNames $people,
    ) {
    }

    /**
     * Everybody who owns something this person can see, and nobody else. Someone who sees only what
     * was given to them never sees one that belongs to nobody, so those two are not offered.
     *
     * @return list<array{value:string,label:string}>
     */
    public function toFilterBy(SubmissionAccessScope $scope): array
    {
        $me     = 'user:' . $scope->actorId;
        try {
            $owners = $this->reader->ownersIn($scope);
        } catch (SubmissionsNotRead) {
            // The rows were read: they are worth more than the names to narrow them by.
            $owners = [];
        }
        $this->directory->prepare($owners);

        $named = [];
        foreach ($owners as $owner) {
            $value = $owner['type'] . ':' . $owner['key'];
            if ($value !== $me) {
                $named[$owner['type']][$value] = $this->directory->nameOf($owner['type'], $owner['key']);
            }
        }

        return [
            $this->choice($me, __('Assigned to me', 'corex')),
            ...($scope->manageAll ? [
                $this->choice('none', $this->directory->nameOf('none', '')),
                $this->choice('flow_owner', $this->directory->nameOf('flow_owner', '')),
            ] : []),
            ...$this->inOrder($named),
        ];
    }

    /**
     * Everybody a submission can be given to. Someone who does not manage every submission is
     * offered their own teams and roles only.
     *
     * @return list<array{value:string,label:string}>
     */
    public function toAssignTo(SubmissionAccessScope $scope): array
    {
        $me    = 'user:' . $scope->actorId;
        $named = $this->assignable($scope);
        unset($named['user'][$me]);

        return [
            $this->choice($me, __('Assign to me', 'corex')),
            $this->choice('none', $this->directory->nameOf('none', '')),
            ...$this->inOrder($named),
        ];
    }

    /**
     * The same owners, for the list that shows whose one submission is: nobody first, and the
     * reader by their own name.
     *
     * @return list<array{value:string,label:string}>
     */
    public function toOwn(SubmissionAccessScope $scope): array
    {
        $named = $this->assignable($scope);
        $named['user']['user:' . $scope->actorId] ??= $this->directory->nameOf('user', (string) $scope->actorId);

        return [
            $this->choice('none', $this->directory->nameOf('none', '')),
            ...$this->inOrder($named),
        ];
    }

    /** @return array<string,array<string,string>> each kind's names, by value */
    private function assignable(SubmissionAccessScope $scope): array
    {
        $named = ['user' => [], 'team' => [], 'role' => []];
        foreach ($this->people->people() as $person) {
            $named['user']['user:' . $person['key']] = $person['label'];
        }
        foreach (['team' => $this->directory->teams(), 'role' => $this->directory->roles()] as $kind => $names) {
            $theirs = $kind === 'team' ? $scope->teamKeys : $scope->roleKeys;
            foreach ($names as $key => $name) {
                if ($scope->manageAll || in_array((string) $key, $theirs, true)) {
                    $named[$kind][$kind . ':' . $key] = $name;
                }
            }
        }

        return $named;
    }

    /**
     * People, then teams, then roles, each by name. A team and a role say what they are: they may
     * have the name of a person, or of each other.
     *
     * @param array<string,array<string,string>> $named each kind's names, by value
     *
     * @return list<array{value:string,label:string}>
     */
    private function inOrder(array $named): array
    {
        $choices = [];
        foreach (self::KINDS as $kind) {
            $names = $named[$kind] ?? [];
            natcasesort($names);
            foreach ($names as $value => $name) {
                $choices[] = $this->choice($value, match ($kind) {
                    /* translators: %s: a team's name. */
                    'team' => sprintf(__('%s (team)', 'corex'), $name),
                    /* translators: %s: a role's name. */
                    'role' => sprintf(__('%s (role)', 'corex'), $name),
                    default => $name,
                });
            }
        }

        return $choices;
    }

    /** @return array{value:string,label:string} */
    private function choice(string $value, string $label): array
    {
        return ['value' => $value, 'label' => $label];
    }
}
