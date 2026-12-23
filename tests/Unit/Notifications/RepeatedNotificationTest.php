<?php

/**
 * What each producer says a repeat of its notification is (DECISIONS #779): something that happened
 * again, which is unread again for whoever put the earlier one away, or something that is still so,
 * which is not. A producer that says the wrong one hides new leads and failures, or returns a
 * dismissed notice each time a screen is opened.
 *
 * @package Corex\Tests\Unit\Notifications
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Access\AccessGrantEndedEvent;
use Corex\Access\AccessRequestedEvent;
use Corex\Access\AccessRequestStore;
use Corex\Access\AccessUserDirectory;
use Corex\Access\CorexAbility;
use Corex\Config\Notifications\Producers\AccessGrantEndedNotificationProducer;
use Corex\Config\Notifications\Producers\AccessRequestNotificationProducer;
use Corex\Config\Notifications\Producers\EmailDesignFailureNotificationProducer;
use Corex\Config\Notifications\Producers\EmailStudioFailureNotificationProducer;
use Corex\Config\Notifications\Producers\ExportReadyNotificationProducer;
use Corex\Config\Notifications\Producers\JobFailureNotificationProducer;
use Corex\Config\Notifications\Producers\LoginLockoutNotificationProducer;
use Corex\Config\Notifications\Producers\ReadinessNotificationProducer;
use Corex\Config\Notifications\Producers\SubmissionAssignedNotificationProducer;
use Corex\Config\Notifications\Producers\SubmissionNotificationProducer;
use Corex\Config\Operations\ReadinessEvaluatedEvent;
use Corex\Config\Operations\ReadinessSnapshot;
use Corex\Config\Security\LoginProtection\LoginAccounts;
use Corex\Config\Submissions\SubmissionAssignedEvent;
use Corex\Email\Design\EmailDesignFailedEvent;
use Corex\Email\Studio\EmailStudioDeliveryFailedEvent;
use Corex\Events\Event;
use Corex\Events\ListenerProvider;
use Corex\Forms\Submission\NotificationDelivery;
use Corex\Forms\Submission\SubmissionProcessedEvent;
use Corex\Jobs\BoundedJob;
use Corex\Jobs\JobFinishedEvent;
use Corex\Mail\MailResult;
use Corex\Notifications\Notification;
use Corex\Notifications\NotificationProducer;
use Corex\Security\LoginLockoutEvent;
use Corex\Tests\Support\AdminUrlStubs;
use Corex\Tests\Support\RecordingNotificationService;

beforeEach(function () {
    Functions\stubTranslationFunctions();
    AdminUrlStubs::install();
    // Which readiness checks are raised is remembered in an option; none is here.
    Functions\when('get_option')->returnArg(2);
    Functions\when('update_option')->justReturn(true);
});

/**
 * Which of the notifications one event raises are conditions, by type.
 *
 * @param Closure(RecordingNotificationService,ListenerProvider):NotificationProducer $producer
 *
 * @return array<string,bool>
 */
function conditionsRaisedBy(Closure $producer, Event $event): array
{
    $service   = new RecordingNotificationService();
    $listeners = new ListenerProvider();
    $producer($service, $listeners)->register();
    foreach ($listeners->listenersFor($event) as $listener) {
        $listener($event);
    }

    return array_column(
        array_map(static fn (Notification $note): array => [$note->type, $note->isCondition], $service->published),
        1,
        0,
    );
}

it('raises something that happened as an event', function (Closure $producer, Event $event, array $types) {
    expect(conditionsRaisedBy($producer, $event))->toBe(array_fill_keys($types, false));
})->with([
    'a submission whose email failed' => [
        static fn ($s, $l) => new SubmissionNotificationProducer($s, $l),
        new SubmissionProcessedEvent(42, 7, 'contact', 3, NotificationDelivery::wpMail(false, '11111111-1111-4111-8111-111111111111', 'refused')),
        ['submission.new', 'submission.email_failed'],
    ],
    'an assignment' => [
        static fn ($s, $l) => new SubmissionAssignedNotificationProducer($s, $l),
        new SubmissionAssignedEvent(submissionId: 42, assigneeType: 'user', assigneeKey: '5', actorId: 3),
        ['submission.assigned'],
    ],
    'an approved access that ended' => [
        static function ($s, $l): NotificationProducer {
            $users = Mockery::mock(AccessUserDirectory::class);
            $users->allows(['exists' => true, 'displayName' => 'Sara Ahmed']);

            return new AccessGrantEndedNotificationProducer($s, $l, $users);
        },
        new AccessGrantEndedEvent(41, 12, 7, [CorexAbility::MANAGE_FORMS], AccessRequestStore::ENDED_EXPIRED),
        ['access.grant.expired'],
    ],
    'an access request' => [
        static fn ($s, $l) => new AccessRequestNotificationProducer($s, $l),
        new AccessRequestedEvent(55, 12, 'Dana Requester', CorexAbility::MANAGE_SUBMISSIONS, null),
        ['access.request'],
    ],
    'a lockout' => [
        static fn ($s, $l) => new LoginLockoutNotificationProducer($s, $l, new class () implements LoginAccounts {
            public function idFor(string $typed): ?int
            {
                return null;
            }

            public function nameOf(int $userId): string
            {
                return '';
            }
        }),
        new LoginLockoutEvent(null, 'a1b2c3d4e5f6', '0f1e2d3c4b5a', new DateTimeImmutable('2026-07-21T10:00:00Z')),
        ['security.lockout'],
    ],
    'a failed job' => [
        static fn ($s, $l) => new JobFailureNotificationProducer($s, $l),
        new JobFinishedEvent(88, 'data.import', 4, BoundedJob::STATE_FAILED, 'It stopped.'),
        ['job.failed'],
    ],
    'a finished export' => [
        static fn ($s, $l) => new ExportReadyNotificationProducer($s, $l),
        new JobFinishedEvent(90, 'data.export', 6, BoundedJob::STATE_COMPLETED),
        ['export.ready'],
    ],
    'an email its provider refused' => [
        static fn ($s, $l) => new EmailStudioFailureNotificationProducer($s, $l),
        new EmailStudioDeliveryFailedEvent('a-1', 'postmark', 'Provider rejected the message.', 'route', true),
        ['email.delivery_failed'],
    ],
]);

it('raises something that is still so as a condition', function (Closure $producer, Event $event, string $type) {
    expect(conditionsRaisedBy($producer, $event))->toBe([$type => true]);
})->with([
    'a readiness check that is not met' => [
        static fn ($s, $l) => new ReadinessNotificationProducer($s, $l),
        new ReadinessEvaluatedEvent(new ReadinessSnapshot([[
            'key'            => 'https',
            'label'          => 'HTTPS',
            'state'          => ReadinessSnapshot::BLOCKING,
            'summary'        => 'Not served over HTTPS.',
            'resolution_url' => '',
            'checked_at'     => '2026-07-21T10:00:00+00:00',
            'evidence_hash'  => hash('sha256', 'https'),
        ]])),
        'readiness.blocker',
    ],
    'an email design that cannot be used' => [
        static fn ($s, $l) => new EmailDesignFailureNotificationProducer($s, $l),
        new EmailDesignFailedEvent('Acme', EmailDesignFailedEvent::EMPTY),
        'email.design_failed',
    ],
    // Routing gives a submission an owner and tells nobody, so this may be the first they hear of it.
    'an assignment to the person who already has it' => [
        static fn ($s, $l) => new SubmissionAssignedNotificationProducer($s, $l),
        new SubmissionAssignedEvent(submissionId: 42, assigneeType: 'user', assigneeKey: '5', actorId: 3, alreadyTheirs: true),
        'submission.assigned',
    ],
    'a site not set up to send email' => [
        static fn ($s, $l) => new EmailStudioFailureNotificationProducer($s, $l),
        new EmailStudioDeliveryFailedEvent('a-2', MailResult::PROVIDER_NOT_SET_UP, 'No provider is chosen.', 'route', false),
        'email.delivery_failed',
    ],
]);
