<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Submissions;

defined('ABSPATH') || exit;

use Corex\Activity\ActivityEvent;
use Corex\Config\Retention\SubmissionRetentionTrash;
use Corex\Mail\SubmissionEmailRecords;
use DateTimeImmutable;
use DomainException;
use RuntimeException;

/**
 * Moves submissions to the trash and back, and deletes them for good from it (spec 105, US1 and
 * US2). It is the only thing that does.
 *
 * Each action is checked against what the person may see, written into every submission's own
 * history while it has one, and recorded once in the activity stream: who, when, how many.
 * Nothing a visitor submitted is put in that record.
 */
final readonly class SubmissionTrashService implements SubmissionRetentionTrash
{
    /** Why a submission was not deleted: it is not in the trash, or not this person's to see. */
    public const NOT_IN_TRASH = 'not_in_trash';

    /** Why a submission was not deleted: a file uploaded with it could not be removed. */
    public const FILE_REMAINS = 'file_remains';

    /**
     * How many times one sweep of the trash looks for more, past those it could not delete. A sweep
     * runs inside somebody's request, so it is bounded whatever is in the trash.
     */
    private const BATCHES_IN_ONE_SWEEP = 5;

    public function __construct(
        private SubmissionWorkflowStore $submissions,
        private SubmissionTrashStore $trash,
        private SubmissionTimelineStore $timeline,
        private SubmissionActivity $activity,
        private SubmissionEmailRecords $emails,
    ) {
    }

    /**
     * @param array<int,string> $versions Each submission's id, with the `updated_at` it was shown with.
     *
     * @throws DomainException When one is not the person's to act on, or changed since it was shown.
     *                         Nothing is trashed then.
     */
    public function trash(SubmissionAccessScope $scope, array $versions, string $via = SubmissionTrashStore::VIA_INBOX): void
    {
        foreach ($versions as $id => $version) {
            $this->assertCurrent($scope, $this->submissions->findWorkflow($id), $version);
        }
        foreach (array_keys($versions) as $id) {
            $this->moveToTrash($scope, $id, $via);
        }

        $this->activity->byPerson($scope, 'submission.trashed', array_keys($versions), ['via' => $via]);
    }

    /**
     * The retention panel's "Move to trash": what is due, and this person's to act on.
     *
     * One that is not theirs is left where it is and the rest are moved. A selection in the inbox
     * is refused as a whole for that, because the person chose those rows; here they chose
     * "everything that is due", and nothing was shown to them that could have changed since.
     */
    public function trashForRetention(SubmissionAccessScope $scope, array $ids): int
    {
        $moved = [];
        foreach ($ids as $id) {
            $record = $this->submissions->findWorkflow($id);
            if ($record === null || ! $scope->allows($record)) {
                continue;
            }
            $this->moveToTrash($scope, $id, SubmissionTrashStore::VIA_RETENTION);
            $moved[] = $id;
        }

        if ($moved !== []) {
            $this->activity->byPerson($scope, 'submission.trashed', $moved, ['via' => SubmissionTrashStore::VIA_RETENTION]);
        }

        return count($moved);
    }

    /**
     * @param list<int> $ids
     *
     * @throws DomainException When one is not in the trash, or not the person's to act on. Nothing
     *                         is restored then.
     */
    public function restore(SubmissionAccessScope $scope, array $ids): void
    {
        foreach ($ids as $id) {
            if ($this->trashed($scope, $id) === null) {
                throw new DomainException('The submission is unavailable to this actor.');
            }
        }
        foreach ($ids as $id) {
            $this->trash->restore($id);
            $this->timeline->append($id, 'restore', 'success', ['actor_id' => $scope->actorId]);
        }

        $this->activity->byPerson($scope, 'submission.restored', $ids);
    }

    /**
     * Delete trashed submissions for good: each one's uploaded files, then the copies of its
     * emails, then the submission and everything stored on it (FR-011).
     *
     * One that cannot be deleted does not stop the others (FR-015). A submission whose file could
     * not be removed is left in the trash: deleting it would lose the only record of where that
     * file is (FR-016).
     *
     * @param list<int> $ids
     *
     * @return array{deleted:list<int>,failed:list<array{id:int,reason:string}>}
     *
     * @throws DomainException When this person may not delete permanently. Nothing is deleted then.
     */
    public function delete(SubmissionAccessScope $scope, array $ids): array
    {
        if (! $scope->canDeletePermanently) {
            throw new DomainException('This actor may not delete submissions permanently.');
        }

        $deleted = [];
        $failed = [];
        $forms = [];
        foreach ($ids as $id) {
            $record = $this->trashed($scope, $id);
            $reason = $record === null ? self::NOT_IN_TRASH : $this->erase($id);
            if ($reason !== '') {
                $failed[] = ['id' => $id, 'reason' => $reason];

                continue;
            }
            $deleted[] = $id;
            $forms[] = (string) ($record['form'] ?? '');
        }

        if ($deleted !== []) {
            $this->activity->byPerson($scope, 'submission.deleted', $deleted, [
                'forms' => array_values(array_unique(array_filter($forms))),
                'by' => 'person',
                'not_deleted' => count($failed),
            ]);
        }

        return ['deleted' => $deleted, 'failed' => $failed];
    }

    /**
     * Delete the submissions the trash has kept since before a moment, oldest first, because it
     * keeps nothing longer (FR-017). The same removal as a person's, recorded as the trash's own.
     *
     * One that cannot be deleted stays, and is passed over to those behind it: it is older
     * than they are, so a sweep that began with it each time would never reach them. The whole
     * sweep is one entry, a warning when it left any, because nobody was there to be told.
     *
     * @param int $most How many to delete at most.
     *
     * @return int How many were deleted.
     */
    public function expire(DateTimeImmutable $cutoff, int $most): int
    {
        $deleted = [];
        $forms = [];
        $left = [];
        for ($batch = 0; $batch < self::BATCHES_IN_ONE_SWEEP && count($deleted) < $most; $batch++) {
            $due = $this->trash->trashedBefore($cutoff, $most - count($deleted), $left);
            if ($due === []) {
                break;
            }
            foreach ($due as $id) {
                $record = $this->trash->findTrashed($id);
                if ($record === null || ! $this->eraseUnattended($id)) {
                    $left[] = $id;

                    continue;
                }
                $deleted[] = $id;
                $forms[] = (string) ($record['form'] ?? '');
            }
        }
        if ($deleted !== [] || $left !== []) {
            $this->activity->bySchedule('submission.deleted', $deleted, [
                'forms' => array_values(array_unique(array_filter($forms))),
                'by' => 'expiry',
                'not_deleted' => count($left),
                'not_deleted_ids' => $left,
            ], $left === [] ? ActivityEvent::OUTCOME_SUCCESS : ActivityEvent::OUTCOME_WARNING);
        }

        return count($deleted);
    }

    /**
     * Remove what is tied to a submission and stored apart from it: its uploaded files, and the
     * copies of its emails. For a submission that is being deleted from the trash (FR-011), or
     * anonymized (FR-024).
     *
     * A submission that has to stay should stay whole, so every file is asked about before any is
     * removed. One that gives no sign and still cannot be removed stops the rest. Either way the
     * emails' copies stay too, and a later run finishes.
     *
     * @return bool False when a file could not be removed.
     */
    public function forgetTiedData(int $id): bool
    {
        $uploads = $this->trash->uploadsOf($id);
        foreach ($uploads as $attachmentId) {
            if (! $this->trash->canForgetUpload($attachmentId)) {
                return false;
            }
        }
        foreach ($uploads as $attachmentId) {
            if (! $this->trash->forgetUpload($attachmentId)) {
                return false;
            }
        }
        $this->emails->forget($this->trash->emailAttemptsOf($id));

        return true;
    }

    /**
     * Remove what is tied to a submission that something else is deleting, and that this cannot
     * stop (FR-020). Nothing will name its files or its emails afterwards, so each file is tried
     * whatever became of the one before, and the emails always go.
     */
    public function forgetWhatCanGo(int $id): void
    {
        foreach ($this->trash->uploadsOf($id) as $attachmentId) {
            $this->trash->forgetWhatCanGoOf($attachmentId);
        }
        $this->emails->forget($this->trash->emailAttemptsOf($id));
    }

    /**
     * Remove one trashed submission and what is tied to it. Returns why it was not, or ''.
     */
    private function erase(int $id): string
    {
        if (! $this->forgetTiedData($id)) {
            return self::FILE_REMAINS;
        }
        $this->trash->delete($id);

        return '';
    }

    /**
     * The same for the trash's own clock. WordPress refuses a deletion when another plugin says so,
     * and one such submission must not stop the sweep, nor the entry about those already gone.
     */
    private function eraseUnattended(int $id): bool
    {
        try {
            return $this->erase($id) === '';
        } catch (RuntimeException) {
            return false;
        }
    }

    /**
     * A trashed submission this person may see, or null.
     *
     * @return array<string,mixed>|null
     */
    public function trashed(SubmissionAccessScope $scope, int $id): ?array
    {
        $record = $this->trash->findTrashed($id);

        return $record !== null && $scope->allows($record) ? $record : null;
    }

    /** @param array<string,mixed>|null $record */
    private function assertCurrent(SubmissionAccessScope $scope, ?array $record, string $version): void
    {
        if ($record === null || ! $scope->allows($record)) {
            throw new DomainException('The submission is unavailable to this actor.');
        }
        if (! hash_equals((string) $record['updated_at'], $version)) {
            throw new DomainException('The submission changed after it was loaded.');
        }
    }

    private function moveToTrash(SubmissionAccessScope $scope, int $id, string $via): void
    {
        $this->trash->trash($id, $scope->actorId, $via);
        $this->timeline->append($id, 'trash', 'success', ['actor_id' => $scope->actorId, 'via' => $via]);
    }
}
