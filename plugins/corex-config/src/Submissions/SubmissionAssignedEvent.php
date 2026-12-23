<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Submissions;

defined('ABSPATH') || exit;

use Corex\Events\Event;

/**
 * Dispatched each time a submission is assigned, so the Notification Center can tell the assignee
 * without watching the inbox tables. Immutable: carries the submission, the new owner (type + key,
 * mirroring {@see SubmissionAssignment}), who made the change, and whether that owner already had it.
 * An owner who already had it may not know: routing sets one and tells nobody.
 */
final class SubmissionAssignedEvent implements Event
{
    public function __construct(
        public readonly int $submissionId,
        public readonly string $assigneeType,
        public readonly string $assigneeKey,
        public readonly int $actorId,
        public readonly bool $alreadyTheirs = false,
    ) {
    }
}
