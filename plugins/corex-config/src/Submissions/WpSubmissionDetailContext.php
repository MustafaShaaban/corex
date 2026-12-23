<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Submissions;

defined('ABSPATH') || exit;

use Corex\Config\Retention\SubmissionRetention;
use Corex\Container\ContainerInterface;
use Corex\Forms\Flow\FlowRepository;
use DateTimeImmutable;
use DateTimeZone;
use Throwable;
use WP_User;

/**
 * Reads what surrounds one submission from WordPress, the retention setting and corex-forms.
 *
 * Forms is an optional plugin (Principle IX), so it is looked for when asked and inside a
 * try/catch, as {@see \Corex\Config\Forms\FormQuestions} does.
 */
final readonly class WpSubmissionDetailContext implements SubmissionDetailContext
{
    public function __construct(
        private ContainerInterface $container,
        private SubmissionOwnerDirectory $owners,
        private SubmissionRetention $retention,
    ) {
    }

    public function of(array $record): array
    {
        $summaries = array_map(
            static fn (array $event): array => (array) ($event['summary'] ?? []),
            array_values(array_filter((array) ($record['timeline'] ?? []), is_array(...))),
        );
        $actorIds = $this->actorIds($summaries);
        $owners = $this->ownersNamed($record, $summaries);
        // Every account in one read, and not one query a line.
        $this->owners->prepare([
            ...array_values($owners),
            ...array_map(static fn (int $id): array => ['type' => 'user', 'key' => (string) $id], $actorIds),
        ]);

        return [
            'actors' => array_combine($actorIds, array_map($this->person(...), $actorIds)),
            'owner_names' => array_map(fn (array $owner): string => $this->owners->nameOf($owner['type'], $owner['key']), $owners),
            'form_version' => $this->formVersion((int) ($record['flow_id'] ?? 0), (int) ($record['flow_version_id'] ?? 0)),
            'retention' => $this->kept((string) ($record['created_at'] ?? '')),
        ];
    }

    /**
     * @param list<array<string,mixed>> $summaries
     *
     * @return list<int>
     */
    private function actorIds(array $summaries): array
    {
        $ids = array_map(static fn (array $summary): int => (int) ($summary['actor_id'] ?? 0), $summaries);

        return array_values(array_unique(array_filter($ids, static fn (int $id): bool => $id > 0)));
    }

    /**
     * @param array<string,mixed>       $record
     * @param list<array<string,mixed>> $summaries
     *
     * @return array<string,array{type:string,key:string}>
     */
    private function ownersNamed(array $record, array $summaries): array
    {
        $labels = [($record['owner_type'] ?? 'none') . ':' . ($record['owner_key'] ?? '')];
        foreach ($summaries as $summary) {
            foreach (['from', 'to'] as $side) {
                $labels[] = is_scalar($summary[$side] ?? null) ? (string) $summary[$side] : '';
            }
        }

        $owners = [];
        foreach ($labels as $label) {
            [$type, $key] = array_pad(explode(':', $label, 2), 2, '');
            if ($type === 'flow_owner' || ($key !== '' && in_array($type, ['user', 'team', 'role'], true))) {
                $owners[$label] = ['type' => $type, 'key' => $key];
            }
        }

        return $owners;
    }

    private function person(int $id): string
    {
        $user = get_userdata($id);

        return $user instanceof WP_User ? (string) $user->display_name : '';
    }

    /** @return array{number:int,saved_at:string}|null */
    private function formVersion(int $flowId, int $versionId): ?array
    {
        if ($flowId < 1 || $versionId < 1) {
            return null;
        }

        try {
            foreach ($this->container->make(FlowRepository::class)->versions($flowId) as $version) {
                if ($version->id === $versionId) {
                    return ['number' => $version->versionNumber, 'saved_at' => $version->createdAt->format(DATE_ATOM)];
                }
            }
        } catch (Throwable) {
            return null;
        }

        return null;
    }

    /** @return array{days:int,due_at:string|null} */
    private function kept(string $receivedAt): array
    {
        $days = $this->retention->days();
        if ($days < 1 || $receivedAt === '') {
            return ['days' => $days, 'due_at' => null];
        }

        try {
            $received = new DateTimeImmutable($receivedAt, new DateTimeZone('UTC'));
        } catch (Throwable) {
            return ['days' => $days, 'due_at' => null];
        }

        return ['days' => $days, 'due_at' => $received->modify('+' . $days . ' days')->format(DATE_ATOM)];
    }
}
