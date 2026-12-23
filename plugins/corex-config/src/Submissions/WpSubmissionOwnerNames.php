<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Submissions;

defined('ABSPATH') || exit;

use Corex\Access\CorexAbility;
use Corex\Container\ContainerInterface;
use Corex\Forms\Routing\Teams\TeamService;
use Throwable;
use WP_User;

/**
 * Names a submission's owner from WordPress: a user by their display name, a team and a role by theirs.
 */
final class WpSubmissionOwnerNames implements SubmissionOwnerNames
{
    private const MOST_PEOPLE_LISTED = 500;

    public function __construct(private ContainerInterface $container)
    {
    }

    public function nameOf(string $ownerType, string $ownerKey): string
    {
        if (in_array($ownerType, ['team', 'role'], true)) {
            return $this->container->make(SubmissionOwnerDirectory::class)->nameOf($ownerType, $ownerKey);
        }
        if ($ownerType !== 'user') {
            return '';
        }

        $user = get_userdata((int) $ownerKey);

        return $user instanceof WP_User ? (string) $user->display_name : '';
    }

    /**
     * Everybody whose inbox can hold a submission given to them, by name: who manages submissions,
     * and who has an inbox of what is assigned to them (spec 122, FR-013). Capped, managers first:
     * this fills a list a person picks from, and a larger site assigns by team or by role.
     */
    public function people(): array
    {
        $names = $this->named(['capability__in' => [CorexAbility::MANAGE_SUBMISSIONS, 'manage_options']]);
        [$ids, $roles] = $this->withAssignedInbox();
        $names += $ids === [] ? [] : $this->named(['include' => $ids]);
        $names += $roles === [] ? [] : $this->named(['role__in' => $roles]);
        $names = array_slice($names, 0, self::MOST_PEOPLE_LISTED, true);
        natcasesort($names);

        return array_map(
            static fn (int $id, string $name): array => ['key' => (string) $id, 'label' => $name],
            array_keys($names),
            array_values($names),
        );
    }

    /**
     * Who has an inbox without managing submissions: the members of a team, and the people and the
     * roles a flow's submission is assigned to. Nobody more where that cannot be read, or where
     * the forms that route work are not there.
     *
     * @return array{0:list<int>,1:list<string>} user IDs, and roles
     */
    private function withAssignedInbox(): array
    {
        $ids = [];
        $roles = [];
        try {
            foreach ($this->container->make(TeamService::class)->all() as $team) {
                $ids = [...$ids, ...$team->members];
            }
            $everyFlow = new SubmissionAccessScope(max(1, get_current_user_id()), true, flowsOnly: true);
            foreach ($this->container->make(SubmissionOwnerReader::class)->ownersIn($everyFlow) as $owner) {
                if ($owner['type'] === 'user') {
                    $ids[] = (int) $owner['key'];
                } elseif ($owner['type'] === 'role') {
                    $roles[] = $owner['key'];
                }
            }
        } catch (Throwable) {
            // What was read before it stands.
        }

        return [array_values(array_unique($ids)), $roles];
    }

    /**
     * @param array<string,mixed> $who
     *
     * @return array<int,string> display names, by user ID
     */
    private function named(array $who): array
    {
        $users = get_users($who + [
            'fields' => ['ID', 'display_name'],
            'orderby' => 'display_name',
            'number' => self::MOST_PEOPLE_LISTED,
        ]);

        return array_column(array_map(static fn (object $user): array => [
            'id' => (int) $user->ID,
            'name' => (string) $user->display_name,
        ], $users), 'name', 'id');
    }
}
