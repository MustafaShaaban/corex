<?php

/**
 * What the notification service promises the code that publishes through it: the event being
 * announced has already happened, so a notification that cannot be stored never undoes it.
 *
 * @package Corex\Tests\Unit\Notifications
 */

declare(strict_types=1);

use Corex\Config\Notifications\NotificationServiceImpl;
use Corex\Notifications\Notification;
use Corex\Notifications\NotificationCategory;
use Corex\Notifications\NotificationRecipient;
use Corex\Notifications\NotificationRepository;
use Corex\Notifications\NotificationSeverity;

beforeEach(function () {
    $this->log = (string) tempnam(sys_get_temp_dir(), 'corex-log');
    $this->previousLog = (string) ini_get('error_log');
    ini_set('error_log', $this->log);
});

afterEach(function () {
    ini_set('error_log', $this->previousLog);
    unlink($this->log);
});

it('gives back a notification that could not be stored and says so in the error log, without what it says', function () {
    $notification = Notification::create(
        type: 'submission.new',
        category: NotificationCategory::SUBMISSIONS,
        severity: NotificationSeverity::ACTION,
        sourceModule: 'forms',
        titleKey: 'title',
        messageKey: 'body',
        rendered: ['title' => 'New submission', 'body' => 'From Amira'],
        dedupKey: 'submission.new:12',
        recipient: NotificationRecipient::forUser(7),
        occurredAt: new DateTimeImmutable('2026-12-25 10:00:00'),
    );
    $storage = Mockery::mock(NotificationRepository::class);
    $storage->shouldReceive('upsertByDedupKey')->andThrow(new RuntimeException('The table is gone.'));

    $published = (new NotificationServiceImpl($storage))->publish($notification);

    expect($published)->toBe($notification)
        ->and($published->id)->toBeNull()
        ->and((string) file_get_contents($this->log))
        ->toContain('submission.new from forms was not stored', 'The table is gone.')
        ->not->toContain('Amira');
});
