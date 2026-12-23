<?php

/**
 * Anonymizing submissions from the retention panel (spec 105, US5; FR-024 to FR-024d).
 *
 * The rules: what goes first, whose submissions, what a file that cannot be removed does, and what
 * is recorded. What is left of a submission in the database is tested against WordPress.
 *
 * @package Corex\Tests\Unit\Submissions
 */

declare(strict_types=1);

use Corex\Activity\ActivityEvent;
use Corex\Activity\ActivityService;
use Corex\Config\Retention\SubmissionRetentionRun;
use Corex\Config\Retention\SubmissionRetentionStore;
use Corex\Config\Submissions\SubmissionAccessScope;
use Corex\Config\Submissions\SubmissionActivity;
use Corex\Config\Submissions\SubmissionAnonymizer;
use Corex\Config\Submissions\SubmissionInboxQuery;
use Corex\Config\Submissions\SubmissionInboxReader;
use Corex\Config\Submissions\SubmissionTimelineStore;
use Corex\Config\Submissions\SubmissionTrashService;
use Corex\Config\Submissions\SubmissionWorkflowStore;
use Corex\Tests\Support\InMemorySubmissionTrash;
use Corex\Tests\Support\RecordingActivityRepository;
use Corex\Tests\Support\RecordingSubmissionEmailRecords;

/**
 * Three submissions, the last one in the trash, and an anonymizer standing on them.
 *
 * @return object{trash:InMemorySubmissionTrash,store:object,activity:RecordingActivityRepository,emails:RecordingSubmissionEmailRecords,service:SubmissionAnonymizer}
 */
function anonymizerBench(): object
{
    $reader = new class() implements SubmissionInboxReader {
        /** @var array<int,array<string,mixed>> */
        public array $records = [
            10 => ['id' => 10, 'owner_type' => 'team', 'owner_key' => 'sales', 'submitter_email' => 'salma@example.com', 'updated_at' => 'v1'],
            11 => ['id' => 11, 'owner_type' => 'team', 'owner_key' => 'legal', 'submitter_email' => 'omar@example.com', 'updated_at' => 'v1', 'retention_state' => 'anonymized'],
            12 => ['id' => 12, 'owner_type' => 'team', 'owner_key' => 'sales', 'submitter_email' => 'mona@example.com', 'trashed' => true],
        ];

        public function queryInbox(SubmissionInboxQuery $query, SubmissionAccessScope $scope): array
        {
            throw new BadMethodCallException('Anonymizing reads one submission at a time.');
        }

        public function findInbox(int $id, SubmissionAccessScope $scope): ?array
        {
            $record = $this->records[$id] ?? null;

            return $record !== null && $scope->allows($record) ? $record : null;
        }

        public function flowIdsIn(SubmissionAccessScope $scope): array
        {
            throw new BadMethodCallException('Anonymizing does not list flows.');
        }
    };
    $trash = new InMemorySubmissionTrash($reader);
    $emails = new RecordingSubmissionEmailRecords();
    $store = new class($trash, $emails) implements SubmissionRetentionStore {
        /** @var list<array{id:int,files_gone:list<int>,emails_gone:list<list<string>>}> What was already gone each time. */
        public array $anonymized = [];

        public function __construct(private InMemorySubmissionTrash $trash, private RecordingSubmissionEmailRecords $emails)
        {
        }

        public function archiveForRetention(int $id): bool
        {
            throw new BadMethodCallException('Anonymizing does not archive.');
        }

        public function anonymizeForRetention(int $id): bool
        {
            $this->anonymized[] = ['id' => $id, 'files_gone' => $this->trash->forgotten, 'emails_gone' => $this->emails->forgotten];

            return true;
        }
    };
    $activity = new RecordingActivityRepository();
    $records = new SubmissionActivity(new ActivityService($activity));

    return (object) [
        'trash' => $trash,
        'store' => $store,
        'activity' => $activity,
        'emails' => $emails,
        'service' => new SubmissionAnonymizer(
            $reader,
            new SubmissionTrashService(
                Mockery::mock(SubmissionWorkflowStore::class),
                $trash,
                Mockery::mock(SubmissionTimelineStore::class),
                $records,
                $emails,
            ),
            $store,
            $records,
        ),
    ];
}

it('FR-024, FR-024b: removes the files, then the records of the emails, then what is stored on the submission', function () {
    $bench = anonymizerBench();
    $bench->trash->uploads = [10 => [501, 502]];
    $bench->trash->attempts = [10 => ['attempt-a', 'attempt-b']];

    $run = $bench->service->anonymizeForRetention(new SubmissionAccessScope(7, true), [10]);

    expect($run)->toEqual(new SubmissionRetentionRun(applied: 1))
        ->and($bench->store->anonymized)->toBe([[
            'id' => 10,
            'files_gone' => [501, 502],
            'emails_gone' => [['attempt-a', 'attempt-b']],
        ]]);
});

it('FR-024c: leaves a submission whole when a file of it cannot be removed, goes on with the rest, and says how many', function () {
    $bench = anonymizerBench();
    $bench->trash->uploads = [10 => [501], 11 => [502]];
    $bench->trash->attempts = [10 => ['attempt-a'], 11 => ['attempt-b']];
    $bench->trash->unremovable = [501];

    $run = $bench->service->anonymizeForRetention(new SubmissionAccessScope(7, true), [10, 11]);

    expect($run)->toEqual(new SubmissionRetentionRun(applied: 1, leftForAFile: 1))
        ->and(array_column($bench->store->anonymized, 'id'))->toBe([11])
        // The emails of the one that was left are still recorded too.
        ->and($bench->emails->forgotten)->toBe([['attempt-b']]);
});

it('FR-024d: passes over what the person may not see, and touches nothing of it', function () {
    $bench = anonymizerBench();
    $bench->trash->uploads = [10 => [501], 11 => [502]];

    $run = $bench->service->anonymizeForRetention(new SubmissionAccessScope(7, false, ['sales']), [10, 11, 99]);

    expect($run)->toEqual(new SubmissionRetentionRun(applied: 1))
        ->and(array_column($bench->store->anonymized, 'id'))->toBe([10])
        ->and($bench->trash->forgotten)->toBe([501]);
});

it('FR-024: anonymizes a submission that is in the trash', function () {
    $bench = anonymizerBench();

    $run = $bench->service->anonymizeForRetention(new SubmissionAccessScope(7, false, ['sales']), [12]);

    expect($run->applied)->toBe(1)
        ->and(array_column($bench->store->anonymized, 'id'))->toBe([12]);
});

it('FR-024d: records a run once in the activity stream, with who, which and how many, and nothing personal', function () {
    $bench = anonymizerBench();
    $bench->trash->uploads = [11 => [502]];
    $bench->trash->unremovable = [502];

    $bench->service->anonymizeForRetention(new SubmissionAccessScope(7, true), [10, 11, 12]);

    expect($bench->activity->events)->toHaveCount(1);
    $event = $bench->activity->events[0];

    expect($event->kind)->toBe('submission.anonymized')
        ->and($event->actorId)->toBe(7)
        ->and($event->sensitivity)->toBe(ActivityEvent::SENSITIVITY_RESTRICTED)
        ->and($event->targetLabel)->toBe('2 submissions')
        ->and($event->context)->toBe([
            'count' => 2,
            'submission_ids' => [10, 12],
            'not_anonymized' => 1,
            'not_anonymized_ids' => [11],
        ])
        ->and((string) json_encode([$event->context, $event->summary, $event->targetLabel, $event->actorLabel]))
        ->not->toContain('example.com');
});

it('FR-024d: records a run that could anonymize nothing because of files', function () {
    $bench = anonymizerBench();
    $bench->trash->uploads = [10 => [501]];
    $bench->trash->unremovable = [501];

    $bench->service->anonymizeForRetention(new SubmissionAccessScope(7, true), [10]);

    expect($bench->activity->events)->toHaveCount(1)
        ->and($bench->activity->events[0]->outcome)->toBe(ActivityEvent::OUTCOME_WARNING)
        ->and($bench->activity->events[0]->context['count'])->toBe(0)
        ->and($bench->activity->events[0]->context['not_anonymized_ids'])->toBe([10]);
});

it('FR-024d: records nothing for a run that had nothing to do', function (array $ids) {
    $bench = anonymizerBench();

    $run = $bench->service->anonymizeForRetention(new SubmissionAccessScope(7, false, ['sales']), $ids);

    expect($run)->toEqual(new SubmissionRetentionRun())
        ->and($bench->activity->events)->toBe([]);
})->with([
    'nothing was due' => [[]],
    'what was due is not theirs to see' => [[11]],
]);

it('spec 133 FR-030: anonymizes one submission for a person who may delete for good, and records it once', function () {
    $bench = anonymizerBench();
    $bench->trash->uploads = [10 => [501]];

    $run = $bench->service->anonymizeOne(new SubmissionAccessScope(7, true, canDeletePermanently: true), 10, 'v1');

    expect($run)->toEqual(new SubmissionRetentionRun(applied: 1))
        ->and(array_column($bench->store->anonymized, 'id'))->toBe([10])
        ->and($bench->trash->forgotten)->toBe([501])
        ->and($bench->activity->events)->toHaveCount(1)
        ->and($bench->activity->events[0]->actorId)->toBe(7);
});

it('spec 133 FR-030: refuses to anonymize one and touches nothing', function (SubmissionAccessScope $scope, int $id, string $version, string $why) {
    $bench = anonymizerBench();
    $bench->trash->uploads = [10 => [501], 11 => [502]];
    Brain\Monkey\Functions\when('__')->returnArg();

    expect(fn () => $bench->service->anonymizeOne($scope, $id, $version))->toThrow(DomainException::class, $why);

    expect($bench->store->anonymized)->toBe([])
        ->and($bench->trash->forgotten)->toBe([])
        ->and($bench->activity->events)->toBe([]);
})->with([
    'a person who may not delete for good' => [new SubmissionAccessScope(7, true, canDeletePermanently: false), 10, 'v1', 'may not'],
    'outside their scope' => [new SubmissionAccessScope(7, false, ['legal'], canDeletePermanently: true), 10, 'v1', 'not found'],
    'changed since it was read' => [new SubmissionAccessScope(7, true, canDeletePermanently: true), 10, 'v0', 'changed'],
    'already anonymized' => [new SubmissionAccessScope(7, true, canDeletePermanently: true), 11, 'v1', 'already'],
]);

it('spec 133 FR-030: leaves the submission whole when a file of it stays, and says so', function () {
    $bench = anonymizerBench();
    $bench->trash->uploads = [10 => [501]];
    $bench->trash->unremovable = [501];

    $run = $bench->service->anonymizeOne(new SubmissionAccessScope(7, true, canDeletePermanently: true), 10, 'v1');

    expect($run)->toEqual(new SubmissionRetentionRun(leftForAFile: 1))
        ->and($bench->store->anonymized)->toBe([]);
});
