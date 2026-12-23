<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Submissions;

use Corex\Container\ContainerInterface;
use Corex\Forms\Routing\Teams\TeamService;
use Throwable;
use WP_User;

defined('ABSPATH') || exit;

/**
 * Names whoever a submission can belong to, a person, a team, a role or nobody, in words and never
 * by a stored type or key (spec 133, US-INB-01).
 *
 * The names of many are read at once. Teams belong to corex-forms, which is optional (Principle IX),
 * so they are asked for when a name is wanted and inside a try/catch.
 */
final class SubmissionOwnerDirectory
{
    /** @var array<string,string>|null by the team's key, read once */
    private ?array $teamNames = null;

    public function __construct(private readonly ContainerInterface $container)
    {
    }

    /**
     * Reads the people among these owners in one query, for {@see nameOf()} to name them.
     *
     * @param list<array{type:string,key:string}> $owners
     */
    public function prepare(array $owners): void
    {
        $people = array_filter($owners, static fn (array $owner): bool => $owner['type'] === 'user');

        cache_users(array_values(array_unique(array_map('intval', array_column($people, 'key')))));
    }

    public function nameOf(string $type, string $key): string
    {
        return match ($type) {
            'user' => $this->person($key),
            'team' => $this->teams()[$key] ?? self::unnamed($type),
            'role' => $this->roles()[$key] ?? self::unnamed($type),
            default => self::unnamed($type),
        };
    }

    /** What is said of an owner nobody can name, or who has no name: never a stored type or key. */
    public static function unnamed(string $type): string
    {
        return match ($type) {
            'user' => __('Former user', 'corex'),
            'team' => __('Unnamed team', 'corex'),
            'role' => __('Former role', 'corex'),
            'flow_owner' => __('Form owner (not set)', 'corex'),
            default => __('Unassigned', 'corex'),
        };
    }

    /** @return array<string,string> every team's name, by its key */
    public function teams(): array
    {
        if ($this->teamNames === null) {
            try {
                $this->teamNames = array_column($this->container->make(TeamService::class)->all(), 'name', 'key');
            } catch (Throwable) {
                $this->teamNames = [];
            }
        }

        return $this->teamNames;
    }

    /** @return array<string,string> every role's name in the reader's language, by its key */
    public function roles(): array
    {
        return array_map('translate_user_role', wp_roles()->get_names());
    }

    private function person(string $key): string
    {
        $user = get_userdata((int) $key);

        return $user instanceof WP_User ? (string) $user->display_name : self::unnamed('user');
    }
}
