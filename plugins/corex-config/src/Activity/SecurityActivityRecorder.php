<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Activity;

defined('ABSPATH') || exit;

use Corex\Access\AccessUserDirectory;
use Corex\Activity\ActivityEvent;
use Corex\Activity\ActivityService;
use Corex\Config\Access\ScreenNames;
use Corex\Config\Operations\OperationsMode;
use Corex\Config\Operations\PageCachePurge;
use Corex\Config\Security\LoginProtection\LockoutReleaser;
use Corex\Config\VisitorMessages\VisitorMessagesService;
use Corex\Events\ListenerProvider;
use Corex\Security\LoginLockoutEvent;
use DateTimeImmutable;

/**
 * Writes the security events the activity log was missing (spec 114, US-SAFE-13, FR-014).
 *
 * Mode changes, refusals of CoreX screens and sign-in lockouts were kept only in their own logs,
 * so the Insights card that reads the activity log said "No security events recorded" on a site
 * that had them. Each now adds one activity event:
 *
 * - `operations.mode.changed` (operations), when the mode store records a real change, from any
 *   route: the screen, the command line, a production launch. Since spec 124 (FR-004b) it also
 *   keeps, as `page_caches`, which page-cache plugins the change asked to clear and which failed: the
 *   purge listens to the same change just before this does ({@see PageCachePurge::PRIORITY});
 * - `operations.messages.changed` (operations), when the messages for visitors change (spec 124,
 *   FR-007): which part of which mode, never the text. Turning a mode on writes it too, when that
 *   cleared a back-by time that had passed;
 * - `access.denied` (access), when the access log opens a new counted entry: a page reloaded a
 *   thousand times in an hour is one entry there (spec 112) and one event here;
 * - `security.login.locked` (security), when login protection locks a sign-in out. It keeps when
 *   the lock ends, not the username that was typed nor the visitor's address;
 * - `security.login.released` (security), when someone releases one lockout from the screen
 *   (spec 124, FR-017). It keeps who released it, how many rows ended, the account's id (0 for an
 *   unknown username) and the identity and network fingerprints, never a stored value;
 * - `security.launch.overridden` (security), beside the mode change, when someone goes live over
 *   checks that block it, with each check's key and name (spec 124, FR-006);
 * - `security.login.released_all` (security), once when someone releases every active lockout, with
 *   how many rows ended.
 *
 * Access-request decisions were already written by the access service.
 *
 * Each write is the record of something another part of CoreX has already done, so one that
 * fails is let go: a mode change or a refusal never fails because its record could not be kept.
 */
final class SecurityActivityRecorder
{
    public const MODE_CHANGED  = 'operations.mode.changed';
    public const MESSAGES_CHANGED = 'operations.messages.changed';
    public const LAUNCH_OVERRIDDEN = 'security.launch.overridden';
    public const ACCESS_DENIED = 'access.denied';
    public const LOGIN_LOCKED  = 'security.login.locked';
    public const LOGIN_RELEASED = 'security.login.released';
    public const LOGIN_RELEASED_ALL = 'security.login.released_all';

    /** Each kind's area and outcome. */
    private const KINDS = [
        self::MODE_CHANGED  => [ActivityEvent::AREA_OPERATIONS, ActivityEvent::OUTCOME_SUCCESS],
        self::MESSAGES_CHANGED => [ActivityEvent::AREA_OPERATIONS, ActivityEvent::OUTCOME_SUCCESS],
        self::LAUNCH_OVERRIDDEN => [ActivityEvent::AREA_SECURITY, ActivityEvent::OUTCOME_SUCCESS],
        self::ACCESS_DENIED => [ActivityEvent::AREA_ACCESS, ActivityEvent::OUTCOME_DENIED],
        self::LOGIN_LOCKED  => [ActivityEvent::AREA_SECURITY, ActivityEvent::OUTCOME_DENIED],
        self::LOGIN_RELEASED => [ActivityEvent::AREA_SECURITY, ActivityEvent::OUTCOME_SUCCESS],
        self::LOGIN_RELEASED_ALL => [ActivityEvent::AREA_SECURITY, ActivityEvent::OUTCOME_SUCCESS],
    ];

    private const RETENTION = '+180 days';

    public function __construct(
        private readonly ActivityService $activity,
        private readonly AccessUserDirectory $users,
        private readonly ListenerProvider $listeners,
        private readonly SecurityEventsSince $since,
        private readonly OperationsMode $modes,
        private readonly PageCachePurge $pageCaches,
    ) {
    }

    public function register(): void
    {
        add_action('corex_operations_mode_changed', [$this, 'modeChanged'], 10, 4);
        add_action(VisitorMessagesService::CHANGED, [$this, 'messagesChanged'], 10, 2);
        add_action('corex_access_refusal_counted', [$this, 'refused'], 10, 3);
        add_action(LockoutReleaser::RELEASED, [$this, 'lockoutReleased'], 10, 5);
        add_action(LockoutReleaser::RELEASED_ALL, [$this, 'lockoutsReleased'], 10, 2);
        $this->listeners->listen(LoginLockoutEvent::class, function (object $event): void {
            if ($event instanceof LoginLockoutEvent) {
                $this->lockedOut($event);
            }
        });
    }

    /** @param list<array{key:string,label:string}> $overridden the checks a launch went ahead over */
    public function modeChanged(string $from, string $to, int $userId, array $overridden = []): void
    {
        $context  = ['from' => $from, 'to' => $to];
        $clearing = $this->pageCaches->lastClearing();
        if ($clearing !== null) {
            $context['page_caches'] = $clearing;
        }

        $this->write($userId, self::MODE_CHANGED, ['mode', $to, $this->modeLabel($to)], $context);

        if ($overridden !== []) {
            $this->write($userId, self::LAUNCH_OVERRIDDEN, ['mode', $to, $this->modeLabel($to)], ['overridden' => $overridden]);
        }
    }

    /**
     * The messages for visitors changed (spec 124, FR-007): which parts, never what they say.
     *
     * @param array<string,list<string>> $changes mode => the parts that changed
     */
    public function messagesChanged(int $userId, array $changes): void
    {
        $this->write($userId, self::MESSAGES_CHANGED, ['messages', 'visitors', __('Messages for visitors', 'corex')], ['changed' => $changes]);
    }

    /** The access log's new entry: recorded as it is opened, in the request that was refused. */
    public function refused(int $userId, string $kind, string $section): void
    {
        $this->write($userId, self::ACCESS_DENIED, ['screen', $section, ScreenNames::of($section)], ['refusal' => $kind]);
    }

    public function lockedOut(LoginLockoutEvent $event): void
    {
        $this->write(
            0,
            self::LOGIN_LOCKED,
            ['login', 'sign-in', __('Sign-in', 'corex')],
            ['locked_until' => $event->lockedUntil->format(DATE_ATOM)],
        );
    }

    /** One lockout released from the screen: who, how many rows, whose (spec 124, FR-017). */
    public function lockoutReleased(int $actorId, int $count, int $accountId, string $identity, string $network): void
    {
        $this->write(
            $actorId,
            self::LOGIN_RELEASED,
            ['login', 'sign-in', __('Sign-in', 'corex')],
            ['count' => $count, 'account_id' => $accountId, 'identity' => $identity, 'network' => $network],
        );
    }

    /** Every active lockout released from the screen, recorded once with how many rows ended. */
    public function lockoutsReleased(int $actorId, int $count): void
    {
        $this->write($actorId, self::LOGIN_RELEASED_ALL, ['login', 'sign-in', __('Sign-in', 'corex')], ['count' => $count]);
    }

    /**
     * @param array{0:string,1:string,2:string} $target type, id and label
     * @param array<string,mixed>               $context
     */
    private function write(int $actorId, string $kind, array $target, array $context): void
    {
        try {
            $this->record($actorId, $kind, $target, $context);
        } catch (\Throwable) {
            // Let go: see the class comment.
        }
    }

    /**
     * @param array{0:string,1:string,2:string} $target
     * @param array<string,mixed>               $context
     */
    private function record(int $actorId, string $kind, array $target, array $context): void
    {
        $now = new DateTimeImmutable('now');
        [$area, $outcome] = self::KINDS[$kind];
        $this->since->mark($now->getTimestamp());

        $this->activity->record(
            actorId: $actorId,
            actorKind: $actorId > 0 ? ActivityEvent::ACTOR_USER : ActivityEvent::ACTOR_SYSTEM,
            actorLabel: $actorId > 0 ? $this->users->displayName($actorId) : 'CoreX',
            area: $area,
            kind: $kind,
            targetType: $target[0],
            targetId: $target[1],
            targetLabel: $target[2],
            outcome: $outcome,
            summary: ['key' => $kind, 'args' => $context],
            context: $context,
            sensitivity: ActivityEvent::SENSITIVITY_SECURITY,
            retentionUntil: $now->modify(self::RETENTION),
            occurredAt: $now,
        );
    }

    private function modeLabel(string $mode): string
    {
        return $this->modes->describe($mode)['label'];
    }
}
