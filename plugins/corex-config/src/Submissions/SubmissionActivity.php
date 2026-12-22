<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Submissions;

defined('ABSPATH') || exit;

use Corex\Activity\ActivityEvent;
use Corex\Activity\ActivityService;
use DateInterval;
use DateTimeImmutable;

/**
 * The activity stream's one record of an action on submissions: who, when, which and how many
 * (spec 105, FR-008, FR-013 and FR-024d). Restricted, and kept for a year.
 *
 * Nothing a visitor submitted belongs in it. What a caller adds as context is counts, ids and codes.
 */
final readonly class SubmissionActivity
{
    public function __construct(private ActivityService $activity)
    {
    }

    /**
     * An action a person took.
     *
     * @param list<int>           $ids
     * @param array<string,mixed> $context
     */
    public function byPerson(
        SubmissionAccessScope $scope,
        string $kind,
        array $ids,
        array $context = [],
        string $outcome = ActivityEvent::OUTCOME_SUCCESS,
    ): void {
        $this->record(ActivityEvent::ACTOR_USER, $scope->actorId, 'User #' . $scope->actorId, $kind, $ids, $context, $outcome);
    }

    /**
     * An action the clock took, with nobody signed in.
     *
     * @param list<int>           $ids
     * @param array<string,mixed> $context
     */
    public function bySchedule(
        string $kind,
        array $ids,
        array $context = [],
        string $outcome = ActivityEvent::OUTCOME_SUCCESS,
    ): void {
        $this->record(ActivityEvent::ACTOR_CRON, 0, 'CoreX retention', $kind, $ids, $context, $outcome);
    }

    /**
     * @param list<int>           $ids
     * @param array<string,mixed> $context
     */
    private function record(
        string $actorKind,
        int $actorId,
        string $actorLabel,
        string $kind,
        array $ids,
        array $context,
        string $outcome,
    ): void {
        $one = count($ids) === 1;
        $now = new DateTimeImmutable('now');

        $this->activity->record(
            actorId: $actorId,
            actorKind: $actorKind,
            actorLabel: $actorLabel,
            area: ActivityEvent::AREA_SUBMISSIONS,
            kind: $kind,
            targetType: 'submission',
            targetId: $one ? (string) $ids[0] : '',
            targetLabel: $one ? 'Submission #' . $ids[0] : count($ids) . ' submissions',
            outcome: $outcome,
            summary: ['key' => $kind, 'args' => ['count' => count($ids)]],
            context: ['count' => count($ids), 'submission_ids' => $ids] + $context,
            sensitivity: ActivityEvent::SENSITIVITY_RESTRICTED,
            retentionUntil: $now->add(new DateInterval('P1Y')),
            occurredAt: $now,
        );
    }
}
