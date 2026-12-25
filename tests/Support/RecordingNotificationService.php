<?php

/**
 * Shared test double for {@see NotificationService} that records every published notification and
 * treats the current-actor operations as inert. Producer tests only care about what gets published,
 * so the read/mutation surface returns harmless defaults.
 *
 * @package Corex\Tests\Support
 */

declare(strict_types=1);

namespace Corex\Tests\Support;

use Corex\Notifications\Notification;
use Corex\Notifications\NotificationQuery;
use Corex\Notifications\NotificationService;
use DateTimeImmutable;

final class RecordingNotificationService implements NotificationService
{
    /** @var list<Notification> */
    public array $published = [];

    /** @var list<string> dedup keys passed to resolve() */
    public array $resolved = [];

    /** @var list<string> Why each of {@see $resolved} was resolved, in the same order. */
    public array $reasons = [];

    /** Unread count returned to callers; set per test. */
    public int $unreadCount = 0;

    /** How many of the next notifications cannot be stored: each comes back as it was given. */
    public int $notStored = 0;

    public function publish(Notification $notification): Notification
    {
        $this->published[] = $notification;

        if ($this->notStored > 0) {
            $this->notStored--;

            return $notification;
        }

        return $notification->withId(count($this->published));
    }

    public function resolve(string $dedupKey, string $reason): int
    {
        $this->resolved[] = $dedupKey;
        $this->reasons[]  = $reason;

        return 0;
    }

    /** @var list<Notification> notifications passed to reword() */
    public array $reworded = [];

    public function reword(Notification $notification): int
    {
        $this->reworded[] = $notification;

        return 0;
    }

    public function forCurrentActor(NotificationQuery $query): array
    {
        return ['items' => [], 'total' => 0, 'page' => 1, 'per_page' => 20];
    }

    public function unreadCountForCurrentActor(): int
    {
        return $this->unreadCount;
    }

    public function findForCurrentActor(int $notificationId): ?array
    {
        return null;
    }

    public function markReadForCurrentActor(int $notificationId): bool
    {
        return false;
    }

    public function markUnreadForCurrentActor(int $notificationId): bool
    {
        return false;
    }

    public function dismissForCurrentActor(int $notificationId): bool
    {
        return false;
    }

    public function snoozeForCurrentActor(int $notificationId, DateTimeImmutable $until): bool
    {
        return false;
    }

    public function markAllReadForCurrentActor(): int
    {
        return 0;
    }

    public function resolveById(int $notificationId, string $reason): bool
    {
        return false;
    }
}
