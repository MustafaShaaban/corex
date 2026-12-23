<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Submissions;

defined('ABSPATH') || exit;

use Corex\Activity\ActivityEvent;
use Corex\Config\Retention\SubmissionRetentionAnonymizer;
use Corex\Config\Retention\SubmissionRetentionRun;
use Corex\Config\Retention\SubmissionRetentionStore;
use DomainException;

/**
 * Takes a person out of their submissions and leaves the record that one was received (spec 105,
 * US5): the files they uploaded, then the records and captured copies of its emails, then
 * everything they sent and the team wrote that is stored on the submission.
 *
 * In that order, because the submission's own answers are what say which files and emails are its:
 * one whose file is still on disk keeps all of it, stays due, and the next run tries again
 * (FR-024c). A submission in the trash is anonymized as one in the inbox is.
 */
final readonly class SubmissionAnonymizer implements SubmissionRetentionAnonymizer
{
    public function __construct(
        private SubmissionInboxReader $submissions,
        private SubmissionTrashService $trash,
        private SubmissionRetentionStore $store,
        private SubmissionActivity $activity,
    ) {
    }

    public function anonymizeForRetention(SubmissionAccessScope $scope, array $ids): SubmissionRetentionRun
    {
        $anonymized = [];
        $left = [];
        foreach ($ids as $id) {
            if ($this->submissions->findInbox($id, $scope) === null) {
                continue;
            }
            if (! $this->trash->forgetTiedData($id)) {
                $left[] = $id;

                continue;
            }
            if ($this->store->anonymizeForRetention($id)) {
                $anonymized[] = $id;
            }
        }

        if ($anonymized !== [] || $left !== []) {
            $this->activity->byPerson(
                $scope,
                'submission.anonymized',
                $anonymized,
                ['not_anonymized' => count($left), 'not_anonymized_ids' => $left],
                $left === [] ? ActivityEvent::OUTCOME_SUCCESS : ActivityEvent::OUTCOME_WARNING,
            );
        }

        return new SubmissionRetentionRun(count($anonymized), count($left));
    }

    /**
     * Anonymize one submission from its panel (spec 133, FR-030): for a person who may delete one
     * for good, since what goes does not come back, and only as they last read it.
     *
     * @throws DomainException When the person may not, or the submission is not as they read it.
     */
    public function anonymizeOne(SubmissionAccessScope $scope, int $id, string $version): SubmissionRetentionRun
    {
        if (! $scope->canDeletePermanently) {
            throw new DomainException(__('You may not anonymize submissions.', 'corex'), 403);
        }
        $record = $this->submissions->findInbox($id, $scope);
        if ($record === null || ! $scope->allows($record)) {
            throw new DomainException(__('Submission was not found.', 'corex'), 404);
        }
        if (! hash_equals((string) ($record['updated_at'] ?? ''), $version)) {
            throw new DomainException(__('This submission was changed after you opened it. Reload it and try again.', 'corex'), 409);
        }
        if (($record['retention_state'] ?? '') === 'anonymized') {
            throw new DomainException(__('This submission is already anonymized.', 'corex'), 409);
        }

        return $this->anonymizeForRetention($scope, [$id]);
    }
}
