<?php

/**
 * The Insights security events card shows the security events that happened (spec 114,
 * US-SAFE-13), on real WordPress.
 *
 * Mode changes, refusals and lockouts were kept only in their own logs, and the card read the
 * twenty newest activity events of every area and kept the security ones: it said "No security
 * events recorded" on a site that had them, and twenty trashed submissions hid the rest.
 *
 * @package Corex\Tests\Integration\Insights
 */

declare(strict_types=1);

use Corex\Access\AccessRefusalRecorder;
use Corex\Activity\ActivityEvent;
use Corex\Activity\ActivityService;
use Corex\Boot;
use Corex\Config\Access\AccessAuditLog;
use Corex\Config\Activity\SecurityActivityRecorder;
use Corex\Config\Activity\SecurityEventsSince;
use Corex\Config\Insights\InsightWidgetFacts;
use Corex\Config\Notifications\Lockouts\LoginLockoutNotice;
use Corex\Config\Notifications\NotificationTable;
use Corex\Config\Operations\OperationsMode;
use Corex\Config\Operations\OperationsModeStore;
use Corex\Database\Schema\Migrator;
use Corex\Events\EventDispatcher;
use Corex\Security\LoginLockoutEvent;
use Corex\Support\DateTime\AdminDateTime;

beforeEach(function () {
    $this->modeWas  = get_option(OperationsModeStore::OPTION, null);
    $this->logWas   = get_option('corex_operations_mode_log', null);
    $this->auditWas = get_option('corex_access_audit_log', null);
    $administrators = get_users(['role' => 'administrator', 'number' => 1, 'fields' => 'ID']);
    $this->admin    = (int) ($administrators[0] ?? 0);
    $this->activity = Boot::app()->container()->make(ActivityService::class);
});

afterEach(function () {
    foreach ([OperationsModeStore::OPTION => $this->modeWas, 'corex_operations_mode_log' => $this->logWas, 'corex_access_audit_log' => $this->auditWas] as $option => $value) {
        $value === null ? delete_option($option) : update_option($option, $value);
    }

    // The notice the lockout opened. It used to be left, with the made-up username and address in it.
    global $wpdb;
    $wpdb->delete(
        (new Migrator())->fullName(NotificationTable::NAME),
        ['dedup_key' => LoginLockoutNotice::identityKey(SECURITY_EVENTS_TEST_FINGERPRINT)],
    );
});

/** The fingerprint of the made-up lockout these tests announce. */
const SECURITY_EVENTS_TEST_FINGERPRINT = 'c0ffee124e10';

/** The kinds the card shows, newest first. */
function cardKinds(): array
{
    $events = Boot::app()->container()->make(ActivityService::class)->query(['area' => [
        ActivityEvent::AREA_SECURITY,
        ActivityEvent::AREA_ACCESS,
        ActivityEvent::AREA_OPERATIONS,
    ]], 1, 5);

    return array_map(static fn (ActivityEvent $event): string => $event->kind, $events);
}

/** Something that happened somewhere else in CoreX: a trashed submission. */
function unrelatedEvent(ActivityService $activity): void
{
    $now = new DateTimeImmutable('now');
    $activity->record(1, ActivityEvent::ACTOR_USER, 'admin', ActivityEvent::AREA_SUBMISSIONS, 'submission.trashed', 'submission', '1', 'Contact', ActivityEvent::OUTCOME_SUCCESS, ['key' => 'submission.trashed', 'args' => []], [], ActivityEvent::SENSITIVITY_PUBLIC_ADMIN, $now->modify('+1 day'), $now);
}

it('records a mode change, a refusal, a lockout and an access decision, and keeps them on the card after thirty other events', function () {
    $store = Boot::app()->container()->make(OperationsModeStore::class);
    $store->set($store->current() === OperationsMode::STAGING ? OperationsMode::DEVELOPMENT : OperationsMode::STAGING, $this->admin);
    Boot::app()->container()->make(AccessRefusalRecorder::class)->refused($this->admin + 1000, 'denied', 'corex-data');
    // A lockout carries fingerprints since spec 124 (FR-020), never the typed username or the address.
    Boot::app()->container()->make(EventDispatcher::class)->dispatch(new LoginLockoutEvent(null, SECURITY_EVENTS_TEST_FINGERPRINT, 'c0ffee124e11', new DateTimeImmutable('+15 minutes')));
    $now = new DateTimeImmutable('now');
    $this->activity->record($this->admin, ActivityEvent::ACTOR_USER, 'admin', ActivityEvent::AREA_ACCESS, 'access.request.approved', 'access_request', '7', 'Data', ActivityEvent::OUTCOME_SUCCESS, ['key' => 'access.request.approved', 'args' => []], [], ActivityEvent::SENSITIVITY_SECURITY, $now->modify('+1 day'), $now);

    for ($i = 0; $i < 30; $i++) {
        unrelatedEvent($this->activity);
    }

    expect(cardKinds())->toContain(SecurityActivityRecorder::MODE_CHANGED)
        ->and(cardKinds())->toContain(SecurityActivityRecorder::ACCESS_DENIED)
        ->and(cardKinds())->toContain(SecurityActivityRecorder::LOGIN_LOCKED)
        ->and(cardKinds())->toContain('access.request.approved');

    $lockout = Boot::app()->container()->make(ActivityService::class)->query(['kind' => SecurityActivityRecorder::LOGIN_LOCKED], 1, 1)[0];
    // When the lock ends, and not the username typed or the visitor's address.
    expect(array_keys($lockout->context))->toBe(['locked_until'])
        ->and($lockout->targetLabel)->toBe('Sign-in')
        ->and(wp_json_encode($lockout))->not->toContain(SECURITY_EVENTS_TEST_FINGERPRINT);

    $card  = Boot::app()->container()->make(InsightWidgetFacts::class)->gather()['securityEvents'];
    $lines = array_column($card, 'text');
    expect($card)->toHaveCount(5)
        ->and($lines[0])->toBe('admin approved an access request')
        // The refused screen by its name, not its page slug.
        // A person who no longer exists is said so (spec 118, US-OVR-07).
        ->and($lines)->toContain('A deleted user was refused access to Data');
});

// Each line is one sentence, so a language that puts the person last can say it that way.
it('says each event as one sentence a translation can reorder', function () {
    $reordered = static fn (string $translation, string $text, string $domain): string =>
        $domain === 'corex' && $text === '%1$s was refused access to %2$s' ? '%2$s ← %1$s' : $translation;
    add_filter('gettext', $reordered, 10, 3);
    Boot::app()->container()->make(AccessAuditLog::class)->record('denied', 'corex-insights', $this->admin + 3000);

    $lines = array_column(Boot::app()->container()->make(InsightWidgetFacts::class)->gather()['securityEvents'], 'text');
    remove_filter('gettext', $reordered, 10);

    expect($lines)->toContain('Performance ← A deleted user');
});

it('adds one event for a counted refusal, not one per repeat inside its hour', function () {
    // This person's only: a page of the whole log stops at 100, which a long-lived site passes.
    $person   = $this->admin + 2000;
    $refusals = static fn (): int => count(Boot::app()->container()->make(ActivityService::class)->query(
        ['kind' => SecurityActivityRecorder::ACCESS_DENIED, 'actor_id' => $person],
        1,
        100,
    ));
    $before   = $refusals();
    $log      = Boot::app()->container()->make(AccessAuditLog::class);

    for ($i = 0; $i < 5; $i++) {
        $log->record('denied', 'corex-insights', $person);
    }

    expect($refusals())->toBe($before + 1);
});

// Entries are deleted after 180 days, so "None has happened since" may only name a date inside them.
it('never says it has records from before the period they are kept', function () {
    $stored = get_option(SecurityEventsSince::OPTION, null);
    update_option(SecurityEventsSince::OPTION, (string) strtotime('2001-01-01 00:00:00 UTC'));

    $since = Boot::app()->container()->make(SecurityEventsSince::class)->since();
    $stored === null ? delete_option(SecurityEventsSince::OPTION) : update_option(SecurityEventsSince::OPTION, $stored);

    expect($since)->toEqualWithDelta(time() - 180 * DAY_IN_SECONDS, 5);
});

it('says from when it has records, written once', function () {
    $since = Boot::app()->container()->make(SecurityEventsSince::class);
    $since->mark(time());
    $first = $since->since();

    $since->mark(time() + 3600);

    expect($first)->toBeGreaterThan(0)->toBeLessThanOrEqual(time())
        ->and($since->since())->toBe($first);
});

// A person reads the date in the site's words and timezone, as on the Overview; the card showed
// `2026-11-10 07:36` in UTC.
it('dates each event as every CoreX screen does, with its ISO value for the time element', function () {
    Boot::app()->container()->make(AccessAuditLog::class)->record('denied', 'corex-insights', $this->admin + 4000);
    $event = Boot::app()->container()->make(ActivityService::class)->query(['kind' => SecurityActivityRecorder::ACCESS_DENIED], 1, 1)[0];
    $card  = Boot::app()->container()->make(InsightWidgetFacts::class)->gather()['securityEvents'][0];
    $want  = Boot::app()->container()->make(AdminDateTime::class)->format($event->occurredAt, AdminDateTime::FULL);

    expect($card['meta'])->toBe($want->human)
        ->and($card['meta'])->not->toMatch('/\d{4}-\d{2}-\d{2} \d{2}:\d{2}/')
        ->and($card['datetime'])->toBe($want->machine);
});
