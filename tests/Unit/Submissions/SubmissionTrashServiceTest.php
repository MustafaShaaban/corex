<?php

/**
 * Moving submissions to the trash and back (spec 105, US1; FR-005, FR-007, FR-008).
 *
 * The inbox had no way to remove a submission: reported from a client's production site, where a
 * test lead could not be taken out. The service is tested here over stores that keep their
 * records in memory; the trash as WordPress stores it is tested against WordPress.
 *
 * @package Corex\Tests\Unit\Submissions
 */

declare(strict_types=1);

use Corex\Activity\ActivityService;
use Corex\Config\Submissions\SubmissionAccessScope;
use Corex\Config\Submissions\SubmissionActivity;
use Corex\Config\Submissions\SubmissionTimelineStore;
use Corex\Config\Submissions\SubmissionTrashService;
use Corex\Config\Submissions\SubmissionWorkflowStore;
use Corex\Tests\Support\InMemorySubmissionTrash;
use Corex\Tests\Support\RecordingActivityRepository;
use Corex\Tests\Support\RecordingSubmissionEmailRecords;

/**
 * An inbox and a trash that are two lists, and what stands on them.
 *
 * @return object{inbox:object,trash:InMemorySubmissionTrash,timeline:object,activity:RecordingActivityRepository,emails:RecordingSubmissionEmailRecords,service:SubmissionTrashService}
 */
function trashBench(): object
{
    $inbox = new class() implements SubmissionWorkflowStore {
        /** @var array<int,array<string,mixed>> */
        public array $records = [
            10 => ['id' => 10, 'status' => 'in_progress', 'owner_type' => 'team', 'owner_key' => 'sales', 'updated_at' => 'v1', 'submitter_email' => 'salma@example.com', 'values' => ['message' => 'Call me']],
            11 => ['id' => 11, 'status' => 'new', 'owner_type' => 'team', 'owner_key' => 'legal', 'updated_at' => 'v2', 'submitter_email' => 'omar@example.com', 'values' => ['message' => 'Hello']],
        ];

        public function findWorkflow(int $id): ?array
        {
            return $this->records[$id] ?? null;
        }

        public function updateWorkflow(int $id, array $changes, string $expectedUpdatedAt): array
        {
            throw new BadMethodCallException('The trash does not change a submission.');
        }

        public function addWorkflowNote(int $id, int $authorId, string $body, string $visibility): array
        {
            throw new BadMethodCallException('The trash does not add notes.');
        }
    };
    $trash = new InMemorySubmissionTrash($inbox);
    $timeline = new class() implements SubmissionTimelineStore {
        /** @var list<array<string,mixed>> */
        public array $events = [];

        public function append(int $submissionId, string $stage, string $outcome, array $summary): array
        {
            return $this->events[] = compact('submissionId', 'stage', 'outcome', 'summary');
        }

        public function forSubmission(int $submissionId, bool $includeRestricted): array
        {
            return [];
        }
    };
    $activity = new RecordingActivityRepository();
    $emails = new RecordingSubmissionEmailRecords();

    return (object) [
        'inbox' => $inbox,
        'trash' => $trash,
        'timeline' => $timeline,
        'activity' => $activity,
        'emails' => $emails,
        'service' => new SubmissionTrashService($inbox, $trash, $timeline, new SubmissionActivity(new ActivityService($activity)), $emails),
    ];
}

it('moves a submission to the trash and writes who did it into its history', function () {
    $bench = trashBench();

    $bench->service->trash(new SubmissionAccessScope(7, false, ['sales']), [10 => 'v1']);

    expect($bench->inbox->findWorkflow(10))->toBeNull()
        ->and($bench->trash->findTrashed(10)['status'])->toBe('in_progress')
        ->and($bench->timeline->events)->toBe([[
            'submissionId' => 10,
            'stage' => 'trash',
            'outcome' => 'success',
            'summary' => ['actor_id' => 7, 'via' => 'inbox'],
        ]]);
});

it('restores a trashed submission as it was, and writes that into its history too', function () {
    $bench = trashBench();
    $scope = new SubmissionAccessScope(7, false, ['sales']);
    $before = $bench->inbox->findWorkflow(10);
    $bench->service->trash($scope, [10 => 'v1']);

    $bench->service->restore($scope, [10]);

    expect($bench->inbox->findWorkflow(10))->toBe($before)
        ->and($bench->trash->findTrashed(10))->toBeNull()
        ->and(array_column($bench->timeline->events, 'stage'))->toBe(['trash', 'restore']);
});

it('records each action once in the activity stream, with nothing a visitor submitted', function () {
    $bench = trashBench();
    $scope = new SubmissionAccessScope(7, true);

    $bench->service->trash($scope, [10 => 'v1', 11 => 'v2']);
    $bench->service->restore($scope, [10]);

    [$trashed, $restored] = $bench->activity->events;
    $recorded = (string) json_encode([$trashed->context, $trashed->summary, $trashed->targetLabel, $restored->context, $restored->targetLabel]);

    expect($bench->activity->events)->toHaveCount(2)
        ->and($trashed->kind)->toBe('submission.trashed')
        ->and($trashed->actorId)->toBe(7)
        ->and($trashed->context)->toBe(['count' => 2, 'submission_ids' => [10, 11], 'via' => 'inbox'])
        ->and($trashed->targetId)->toBe('')
        ->and($restored->kind)->toBe('submission.restored')
        ->and($restored->targetId)->toBe('10')
        ->and($recorded)->not->toContain('salma@example.com')
        ->and($recorded)->not->toContain('Call me');
});

it('trashes nothing when one of them is not the person’s to see', function () {
    $bench = trashBench();

    expect(fn () => $bench->service->trash(new SubmissionAccessScope(7, false, ['sales']), [10 => 'v1', 11 => 'v2']))
        ->toThrow(DomainException::class, 'unavailable')
        ->and(array_keys($bench->inbox->records))->toBe([10, 11])
        ->and($bench->activity->events)->toBe([]);
});

it('trashes nothing when one of them changed after it was shown', function () {
    $bench = trashBench();

    expect(fn () => $bench->service->trash(new SubmissionAccessScope(7, true), [10 => 'v1', 11 => 'stale']))
        ->toThrow(DomainException::class, 'changed')
        ->and(array_keys($bench->inbox->records))->toBe([10, 11]);
});

it('does not show or restore another team’s trashed submission', function () {
    $bench = trashBench();
    $bench->service->trash(new SubmissionAccessScope(1, true), [11 => 'v2']);
    $sales = new SubmissionAccessScope(7, false, ['sales']);

    expect($bench->service->trashed($sales, 11))->toBeNull()
        ->and(fn () => $bench->service->restore($sales, [11]))->toThrow(DomainException::class, 'unavailable')
        ->and($bench->trash->findTrashed(11))->not->toBeNull();
});

// ---- Deleting for good (spec 105, US2) ----

/** Somebody who may see everything and delete it. */
function trashAdministrator(): SubmissionAccessScope
{
    return new SubmissionAccessScope(1, true, canDeletePermanently: true);
}

it('deletes a trashed submission with its files and the copies of its emails, in that order', function () {
    $bench = trashBench();
    $bench->service->trash(trashAdministrator(), [10 => 'v1']);
    $bench->trash->uploads = [10 => [501, 502]];
    $bench->trash->attempts = [10 => ['aaaa-1', 'aaaa-2']];

    $result = $bench->service->delete(trashAdministrator(), [10]);

    expect($result)->toBe(['deleted' => [10], 'failed' => []])
        ->and($bench->trash->forgotten)->toBe([501, 502])
        ->and($bench->emails->forgotten)->toBe([['aaaa-1', 'aaaa-2']])
        ->and($bench->trash->deleted)->toBe([10])
        ->and($bench->trash->findTrashed(10))->toBeNull();
});

it('leaves a submission in the trash when one of its files cannot be removed, and says so', function () {
    // Deleting it anyway would lose the only record of where that file is (FR-016).
    $bench = trashBench();
    $bench->service->trash(trashAdministrator(), [10 => 'v1']);
    $bench->trash->uploads = [10 => [501, 502]];
    $bench->trash->unremovable = [502];

    $result = $bench->service->delete(trashAdministrator(), [10]);

    expect($result)->toBe(['deleted' => [], 'failed' => [['id' => 10, 'reason' => 'file_remains']]])
        ->and($bench->trash->findTrashed(10))->not->toBeNull()
        ->and($bench->emails->forgotten)->toBe([])
        ->and($bench->activity->events)->toHaveCount(1); // the trashing, and nothing for a delete that did not happen
});

it('FR-016, FR-024c: removes no file of a submission when one of them can be seen to stay', function () {
    $bench = trashBench();
    $bench->service->trash(trashAdministrator(), [10 => 'v1']);
    $bench->trash->uploads = [10 => [501, 502]];
    $bench->trash->locked = [502];

    $result = $bench->service->delete(trashAdministrator(), [10]);

    expect($result['failed'])->toBe([['id' => 10, 'reason' => 'file_remains']])
        ->and($bench->trash->forgotten)->toBe([])
        ->and($bench->emails->forgotten)->toBe([]);
});

it('FR-016, FR-024c: goes no further when a file turns out not to be removable', function () {
    $bench = trashBench();
    $bench->trash->uploads = [10 => [501, 502, 503]];
    $bench->trash->unremovable = [502];

    expect($bench->service->forgetTiedData(10))->toBeFalse()
        ->and($bench->trash->forgotten)->toBe([501])
        ->and($bench->emails->forgotten)->toBe([]);
});

it('goes on past one it cannot delete, and reports each', function () {
    $bench = trashBench();
    $bench->service->trash(trashAdministrator(), [10 => 'v1', 11 => 'v2']);
    $bench->trash->uploads = [10 => [501]];
    $bench->trash->unremovable = [501];

    $result = $bench->service->delete(trashAdministrator(), [10, 11, 99]);

    expect($result['deleted'])->toBe([11])
        ->and($result['failed'])->toBe([
            ['id' => 10, 'reason' => 'file_remains'],
            ['id' => 99, 'reason' => 'not_in_trash'],
        ]);
});

it('records a deletion once, with which forms and how many, and nothing a visitor submitted', function () {
    $bench = trashBench();
    $bench->service->trash(trashAdministrator(), [10 => 'v1', 11 => 'v2']);

    $bench->service->delete(trashAdministrator(), [10, 11]);

    $deleted = $bench->activity->events[1];
    $recorded = (string) json_encode([$deleted->context, $deleted->summary, $deleted->targetLabel]);

    expect($bench->activity->events)->toHaveCount(2)
        ->and($deleted->kind)->toBe('submission.deleted')
        ->and($deleted->actorId)->toBe(1)
        ->and($deleted->context)->toMatchArray(['count' => 2, 'by' => 'person', 'not_deleted' => 0])
        ->and($recorded)->not->toContain('salma@example.com')
        ->and($recorded)->not->toContain('omar@example.com')
        ->and($recorded)->not->toContain('Call me');
});

it('deletes nothing for somebody who manages submissions and may not delete them', function () {
    $bench = trashBench();
    $manager = new SubmissionAccessScope(7, true);
    $bench->service->trash($manager, [10 => 'v1']);

    expect(fn () => $bench->service->delete($manager, [10]))->toThrow(DomainException::class, 'may not')
        ->and($bench->trash->findTrashed(10))->not->toBeNull()
        ->and($bench->trash->deleted)->toBe([]);
});

it('does not delete a submission that is still in the inbox, or another team’s', function () {
    $bench = trashBench();
    $bench->service->trash(trashAdministrator(), [11 => 'v2']);
    $sales = new SubmissionAccessScope(7, false, ['sales'], canDeletePermanently: true);

    $result = $bench->service->delete($sales, [10, 11]);

    expect($result['deleted'])->toBe([])
        ->and(array_column($result['failed'], 'reason'))->toBe(['not_in_trash', 'not_in_trash'])
        ->and($bench->inbox->findWorkflow(10))->not->toBeNull()
        ->and($bench->trash->findTrashed(11))->not->toBeNull();
});

// ---- The trash's own clock (spec 105, US3) ----

it('deletes what the trash has kept long enough, and records it as the trash’s own doing', function () {
    $bench = trashBench();
    $bench->service->trash(trashAdministrator(), [10 => 'v1', 11 => 'v2']);
    $bench->trash->uploads = [10 => [501]];
    $bench->trash->attempts = [10 => ['aaaa-1']];
    $bench->trash->trashedAt = [10 => '2026-08-01', 11 => '2026-08-02'];

    $deleted = $bench->service->expire(new DateTimeImmutable('2026-09-01'), 100);

    $entry = $bench->activity->events[1];

    expect($deleted)->toBe(2)
        ->and($bench->trash->deleted)->toBe([10, 11])
        ->and($bench->trash->forgotten)->toBe([501])
        ->and($bench->emails->forgotten[0])->toBe(['aaaa-1'])
        ->and($entry->kind)->toBe('submission.deleted')
        ->and($entry->actorKind)->toBe('cron')
        ->and($entry->actorId)->toBe(0)
        ->and($entry->outcome)->toBe('success')
        ->and($entry->context)->toMatchArray(['count' => 2, 'by' => 'expiry', 'not_deleted' => 0]);
});

it('FR-016, FR-017: records a sweep that had to leave submissions as a warning, also when it deleted none', function (array $locked, int $deleted, array $left) {
    $bench = trashBench();
    $bench->service->trash(trashAdministrator(), [10 => 'v1', 11 => 'v2']);
    $bench->trash->uploads = [10 => [501], 11 => [502]];
    $bench->trash->locked = $locked;
    $bench->trash->trashedAt = [10 => '2026-08-01', 11 => '2026-08-02'];

    expect($bench->service->expire(new DateTimeImmutable('2026-09-01'), 100))->toBe($deleted)
        ->and($bench->activity->events)->toHaveCount(2)
        ->and($bench->activity->events[1]->kind)->toBe('submission.deleted')
        ->and($bench->activity->events[1]->outcome)->toBe('warning')
        ->and($bench->activity->events[1]->context)->toMatchArray([
            'count' => $deleted, 'by' => 'expiry', 'not_deleted' => count($left), 'not_deleted_ids' => $left,
        ]);
})->with([
    'one of them' => [[501], 1, [10]],
    'every one' => [[501, 502], 0, [10, 11]],
]);

it('FR-017: passes over the ones it cannot delete to those behind them, in one sweep with one entry', function () {
    $bench = trashBench();
    $bench->service->trash(trashAdministrator(), [10 => 'v1', 11 => 'v2']);
    $bench->trash->uploads = [10 => [501]];
    $bench->trash->locked = [501];
    $bench->trash->trashedAt = [10 => '2026-08-01', 11 => '2026-08-02'];

    // A sweep of one at a time: the first one found is refused, and it must not stop there.
    expect($bench->service->expire(new DateTimeImmutable('2026-09-01'), 1))->toBe(1)
        ->and($bench->trash->deleted)->toBe([11])
        ->and($bench->activity->events)->toHaveCount(2);
});

it('FR-017: goes on past a submission WordPress refuses to delete, and records the ones that went', function () {
    $bench = trashBench();
    $bench->service->trash(trashAdministrator(), [10 => 'v1', 11 => 'v2']);
    $bench->trash->refused = [10];
    $bench->trash->trashedAt = [10 => '2026-08-01', 11 => '2026-08-02'];

    expect($bench->service->expire(new DateTimeImmutable('2026-09-01'), 100))->toBe(1)
        ->and($bench->trash->deleted)->toBe([11])
        ->and($bench->activity->events[1]->outcome)->toBe('warning')
        ->and($bench->activity->events[1]->context)->toMatchArray(['count' => 1, 'not_deleted_ids' => [10]]);
});

it('FR-017: looks at a bounded number of submissions in one sweep, and deletes no more than it was told to', function () {
    $bench = trashBench();
    foreach (range(1, 60) as $id) {
        $bench->trash->records[$id] = ['id' => $id, 'form' => 'contact'];
        $bench->trash->trashedAt[$id] = '2026-08-01';
        $bench->trash->uploads[$id] = [$id];
    }
    $bench->trash->locked = range(1, 60);

    expect($bench->service->expire(new DateTimeImmutable('2026-09-01'), 2))->toBe(0)
        ->and(count($bench->activity->events[0]->context['not_deleted_ids']))->toBeLessThan(60);

    $bench->trash->locked = [];

    expect($bench->service->expire(new DateTimeImmutable('2026-09-01'), 2))->toBe(2);
});

it('records nothing when the trash had nothing old enough', function () {
    $bench = trashBench();

    expect($bench->service->expire(new DateTimeImmutable('2026-09-01'), 100))->toBe(0)
        ->and($bench->activity->events)->toBe([]);
});

it('removes what is tied to a submission that something else is deleting', function () {
    $bench = trashBench();
    $bench->trash->uploads = [10 => [501, 502]];
    $bench->trash->attempts = [10 => ['aaaa-1']];

    expect($bench->service->forgetTiedData(10))->toBeTrue()
        ->and($bench->trash->forgotten)->toBe([501, 502])
        ->and($bench->emails->forgotten)->toBe([['aaaa-1']])
        // The submission is whoever is deleting it's to delete.
        ->and($bench->inbox->findWorkflow(10))->not->toBeNull();
});

it('FR-020: tries every file of a submission something else is deleting, and always forgets its emails', function () {
    // Nothing will name either once the submission is gone, and its deletion cannot be refused.
    $bench = trashBench();
    $bench->trash->uploads = [10 => [501, 502, 503]];
    $bench->trash->locked = [501];
    $bench->trash->unremovable = [502];
    $bench->trash->attempts = [10 => ['aaaa-1']];

    $bench->service->forgetWhatCanGo(10);

    expect($bench->trash->forgotten)->toBe([503])
        ->and($bench->emails->forgotten)->toBe([['aaaa-1']]);
});

/**
 * The retention panel's "Move to trash" (spec 105, US4; FR-021, FR-023).
 *
 * It called `wp_trash_post()` on every due submission: nothing in a submission's history, nothing
 * in the activity stream, whoever the person was and whatever they could see, and on a site that
 * sets `EMPTY_TRASH_DAYS` to 0 a deletion on the spot. It goes through the service like the inbox.
 */
it('moves what retention found due to the trash as the retention run, with one entry for the run', function () {
    $bench = trashBench();

    $moved = $bench->service->trashForRetention(new SubmissionAccessScope(7, true), [10, 11]);

    expect($moved)->toBe(2)
        ->and($bench->inbox->records)->toBe([])
        ->and($bench->trash->findTrashed(10)['trashed_via'])->toBe('retention')
        ->and($bench->trash->findTrashed(11)['trashed_by'])->toBe(7)
        ->and(array_column($bench->timeline->events, 'summary'))->toBe([
            ['actor_id' => 7, 'via' => 'retention'],
            ['actor_id' => 7, 'via' => 'retention'],
        ])
        ->and($bench->activity->events)->toHaveCount(1)
        ->and($bench->activity->events[0]->kind)->toBe('submission.trashed')
        ->and($bench->activity->events[0]->actorId)->toBe(7)
        ->and($bench->activity->events[0]->context)->toBe(['count' => 2, 'submission_ids' => [10, 11], 'via' => 'retention']);
});

/**
 * Not refused as a whole, the way a selection in the inbox is: the person chose "everything that
 * is due", not these rows, and what is due and theirs is still theirs to move.
 */
it('leaves a due submission the person may not see where it is, and one that is gone', function () {
    $bench = trashBench();

    $moved = $bench->service->trashForRetention(new SubmissionAccessScope(7, false, ['sales']), [10, 11, 99]);

    expect($moved)->toBe(1)
        ->and($bench->trash->findTrashed(10))->not->toBeNull()
        ->and($bench->inbox->findWorkflow(11))->not->toBeNull()
        ->and($bench->activity->events[0]->context)->toBe(['count' => 1, 'submission_ids' => [10], 'via' => 'retention']);
});

it('records nothing for a retention run that moved nothing', function () {
    $bench = trashBench();

    expect($bench->service->trashForRetention(new SubmissionAccessScope(7, false, ['press']), [10, 11]))->toBe(0)
        ->and($bench->timeline->events)->toBe([])
        ->and($bench->activity->events)->toBe([]);
});
