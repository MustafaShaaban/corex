<?php

/**
 * What corex-config tells the admin frame (spec 133, FR-013 and FR-014).
 *
 * @package Corex\Tests\Unit\AdminUi
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Config\AdminUi\SiteFrameSignals;
use Corex\Config\Notifications\NotificationBell;
use Corex\Config\Operations\OperationsMode;
use Corex\Config\Operations\OperationsModeStore;
use Corex\Config\Submissions\SubmissionAccessPolicy;
use Corex\Config\Submissions\SubmissionAccessScope;
use Corex\Config\Submissions\SubmissionInboxQuery;
use Corex\Config\Submissions\SubmissionInboxReader;
use Corex\Config\Submissions\SubmissionQueryService;
use Corex\Security\Admin\AdminGuard;
use Corex\Tests\Support\RecordingNotificationService;

/** An inbox whose unread, visible submissions number seven, and everything else nothing. */
function frameInbox(): SubmissionInboxReader
{
    return new class() implements SubmissionInboxReader {
        public function queryInbox(SubmissionInboxQuery $query, SubmissionAccessScope $scope): array
        {
            $counted = $query->unread === true && ! $query->includeTest && ! $query->trashed;

            return ['items' => [], 'total' => $counted ? 7 : 0];
        }

        public function flowIdsIn(SubmissionAccessScope $scope): array
        {
            return [];
        }

        public function findInbox(int $id, SubmissionAccessScope $scope): ?array
        {
            return null;
        }
    };
}

function frameInboxPolicy(bool $maySee): SubmissionAccessPolicy
{
    return new class($maySee) implements SubmissionAccessPolicy {
        public function __construct(private bool $maySee)
        {
        }

        public function scopeFor(int $actorId): ?SubmissionAccessScope
        {
            return $this->maySee ? new SubmissionAccessScope($actorId, true) : null;
        }
    };
}

function siteFrameSignals(bool $seesInbox = true, int $notifications = 0): SiteFrameSignals
{
    $service = new RecordingNotificationService();
    $service->unreadCount = $notifications;

    return new SiteFrameSignals(
        new SubmissionQueryService(frameInbox(), frameInboxPolicy($seesInbox)),
        new NotificationBell($service),
        new OperationsModeStore(new OperationsMode()),
        new OperationsMode(),
        new AdminGuard(),
    );
}

beforeEach(function () {
    Functions\when('__')->returnArg();
    Functions\when('_n')->returnArg();
    Functions\when('esc_attr')->returnArg();
    Functions\when('esc_html')->returnArg();
    Functions\when('sanitize_key')->returnArg();
    Functions\when('get_current_user_id')->justReturn(3);
    Functions\when('admin_url')->alias(static fn (string $path = ''): string => 'https://site.test/wp-admin/' . $path);
    Functions\when('current_user_can')->justReturn(true);
    Functions\when('get_option')->justReturn('production');
});

it('counts the unread submissions the person may see, without tests and trash (FR-013)', function () {
    expect(siteFrameSignals()->unreadOn('corex-submissions'))->toBe(7);
});

it('counts nothing for a person who may not see the inbox (FR-013)', function () {
    expect(siteFrameSignals(seesInbox: false)->unreadOn('corex-submissions'))->toBe(0);
});

it('gives Notifications the number the bell shows (FR-013)', function () {
    $signals = siteFrameSignals(notifications: 4);

    expect($signals->unreadOn('corex-notifications'))->toBe(4)
        ->and($signals->bell())->toContain('Notifications, 4 unread');
});

it('counts nothing on a screen that has nothing to count (FR-013)', function () {
    expect(siteFrameSignals()->unreadOn('corex-settings-config'))->toBe(0);
});

it('says nothing about the mode in Production (FR-014)', function () {
    expect(siteFrameSignals()->mode())->toBeNull();
});

it('names any other mode with its tone, and links to it for whoever may change it (FR-014)', function (string $mode, string $label, string $tone) {
    Functions\when('get_option')->justReturn($mode);

    $badge = siteFrameSignals()->mode();

    expect($badge?->label)->toBe($label)
        ->and($badge?->tone)->toBe($tone)
        ->and($badge?->url)->toBe('https://site.test/wp-admin/admin.php?page=corex-operations-security&tab=environment');
})->with([
    'development' => ['development', 'Development', 'info'],
    'staging' => ['staging', 'Staging', 'warning'],
    'forms paused' => [OperationsMode::FORMS_PAUSED, 'Forms paused', 'warning'],
    'maintenance' => ['maintenance', 'Maintenance', 'danger'],
    'coming soon' => [OperationsMode::COMING_SOON, 'Coming soon', 'warning'],
]);

it('gives the mode no link for a person who may not change it (FR-014)', function () {
    Functions\when('get_option')->justReturn('staging');
    Functions\when('current_user_can')->justReturn(false);

    expect(siteFrameSignals()->mode()?->label)->toBe('Staging')
        ->and(siteFrameSignals()->mode()?->url)->toBe('');
});
