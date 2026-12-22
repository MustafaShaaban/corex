<?php

/**
 * The messages for visitors on real WordPress (spec 124, FR-007 to FR-010): a save, a refusal, the
 * preview by ability, the site's own maintenance page, and when the option is read.
 *
 * The mode is answered by a `pre_option_` filter, so the install's stored mode is never written.
 * What a save does write (the messages, an activity event) is put back.
 *
 * @package Corex\Tests\Integration\Operations
 */

declare(strict_types=1);

use Corex\Access\CorexAbility;
use Corex\Activity\ActivityService;
use Corex\Boot;
use Corex\Config\Activity\ActivitySentences;
use Corex\Config\Activity\SecurityActivityRecorder;
use Corex\Config\Activity\SecurityEventsSince;
use Corex\Config\Operations\MaintenanceDecision;
use Corex\Config\Operations\MaintenanceGuard;
use Corex\Config\Operations\ModeRobots;
use Corex\Config\Operations\OperationsMode;
use Corex\Config\Operations\OperationsModeStore;
use Corex\Config\Operations\PageCachePurge;
use Corex\Config\Operations\PublicSubmissionGuard;
use Corex\Config\VisitorMessages\MaintenancePage;
use Corex\Config\VisitorMessages\MessageDraft;
use Corex\Config\VisitorMessages\MessageLanguages;
use Corex\Config\VisitorMessages\OwnMaintenancePage;
use Corex\Config\VisitorMessages\VisitorMessagesCard;
use Corex\Config\VisitorMessages\VisitorMessagesController;
use Corex\Config\VisitorMessages\VisitorMessagesService;
use Corex\Config\VisitorMessages\VisitorMessageStore;
use Corex\Http\PublicSubmissionPause;
use Corex\Http\VisitorMessage;
use Corex\Security\Admin\AdminGuard;
use Corex\Tests\Support\SavedOption;

/** Thrown in place of the redirect that ends a save, so the test goes on after it. */
final class VisitorMessagesRedirect extends RuntimeException
{
}

/** Thrown where a refused request sends its status, so the test goes on after it. */
final class VisitorMessagesForbidden extends RuntimeException
{
}

/** Thrown by a site's own maintenance page, so the test goes on where the guard ends the request. */
final class OwnMaintenancePageServed extends RuntimeException
{
}

/**
 * @template T of object
 *
 * @param class-string<T> $class
 *
 * @return T
 */
function corexVisitorMessagesMake(string $class): object
{
    return Boot::app()->container()->make($class);
}

/** A site's own maintenance page, kept out of wp-content: a test never writes the install's file. */
function corexOwnPageFile(string $php): OwnMaintenancePage
{
    $path = (string) tempnam(get_temp_dir(), 'corex-own-page-');
    file_put_contents($path, $php);
    test()->ownPagePath = $path;

    return new OwnMaintenancePage($path);
}

function corexServiceWithOwnPage(OwnMaintenancePage $ownPage): VisitorMessagesService
{
    return new VisitorMessagesService(
        corexVisitorMessagesMake(VisitorMessageStore::class),
        corexVisitorMessagesMake(MessageLanguages::class),
        $ownPage,
        corexVisitorMessagesMake(OperationsModeStore::class),
        corexVisitorMessagesMake(PageCachePurge::class),
    );
}

/** The fingerprint a field drawn with this value posts. */
function corexDrawn(string $value): array
{
    return [corexSiteTag() => MessageDraft::fingerprint($value)];
}

/** The tag the site's own language is posted under. */
function corexSiteTag(): string
{
    return str_replace('_', '-', get_locale());
}

/**
 * Post the card's form and answer where it sent the browser, or '' when it drew the page.
 *
 * @param array<string,array<string,mixed>> $modes
 */
function corexPostVisitorMessages(VisitorMessagesController $controller, array $modes): string
{
    $_POST = [
        VisitorMessagesController::NONCE  => wp_create_nonce(VisitorMessagesController::ACTION),
        VisitorMessagesController::ACTION => wp_slash($modes),
    ];

    try {
        $controller->handle();
    } catch (VisitorMessagesRedirect $redirect) {
        return $redirect->getMessage();
    }

    return '';
}

function corexSubscriber(): int
{
    return (int) wp_insert_user([
        'user_login' => 'corex-messages-' . wp_generate_password(8, false),
        'user_pass'  => wp_generate_password(),
        'role'       => 'subscriber',
    ]);
}

beforeEach(function () {
    if (file_exists(WP_CONTENT_DIR . '/maintenance.php')) {
        $this->markTestSkipped('This install has its own wp-content/maintenance.php, which is not the test\'s to move.');
    }

    $this->savedMessages = get_option(VisitorMessageStore::OPTION, null);
    $this->savedSince    = get_option(SecurityEventsSince::OPTION, null);
    $this->newestEvent   = corexVisitorMessagesMake(ActivityService::class)
        ->query(['kind' => SecurityActivityRecorder::MESSAGES_CHANGED], 1, 1)[0]?->id ?? 0;
    $this->adminId       = (int) get_users(['role' => 'administrator', 'number' => 1, 'fields' => 'ID'])[0];

    $this->mode       = OperationsMode::DEVELOPMENT;
    $this->answerMode = fn (): string => $this->mode;
    add_filter('pre_option_' . OperationsModeStore::OPTION, $this->answerMode);

    $this->purges    = 0;
    $this->litespeed = function (): void {
        $this->purges++;
    };
    add_action('litespeed_purge', $this->litespeed);

    $this->stopRedirect = static fn (string $location) => throw new VisitorMessagesRedirect($location);
    add_filter('wp_redirect', $this->stopRedirect);

    delete_option(VisitorMessageStore::OPTION);
    wp_set_current_user($this->adminId);
});

afterEach(function () {
    global $wpdb;

    if (! isset($this->stopRedirect)) {
        return;
    }

    $_POST = [];
    unset($_GET[MaintenanceGuard::PREVIEW]);
    wp_set_current_user(0);
    if (isset($this->ownPagePath)) {
        unlink($this->ownPagePath);
    }
    if (isset($this->subscriberId)) {
        require_once ABSPATH . 'wp-admin/includes/user.php';
        wp_delete_user($this->subscriberId);
    }

    remove_filter('pre_option_' . OperationsModeStore::OPTION, $this->answerMode);
    remove_action('litespeed_purge', $this->litespeed);
    remove_filter('wp_redirect', $this->stopRedirect);
    SavedOption::restore(VisitorMessageStore::OPTION, $this->savedMessages);
    SavedOption::restore(SecurityEventsSince::OPTION, $this->savedSince);
    $wpdb->query($wpdb->prepare(
        "DELETE FROM {$wpdb->prefix}corex_activity_events WHERE kind = %s AND id > %d",
        SecurityActivityRecorder::MESSAGES_CHANGED,
        $this->newestEvent,
    ));
});

it('FR-007: saves a message and a time as typed, not autoloaded, and the page shows them', function () {
    global $wpdb;
    $text = "Back soon & better <than> \"before\", 100% \\o/\nCall us.";
    $day  = (new DateTimeImmutable('+2 days', wp_timezone()))->format('Y-m-d');

    $location = corexPostVisitorMessages(corexVisitorMessagesMake(VisitorMessagesController::class), [
        PublicSubmissionPause::MAINTENANCE => ['text' => [corexSiteTag() => $text], 'date' => $day, 'time' => '18:30'],
    ]);

    $stored = corexVisitorMessagesMake(VisitorMessageStore::class)->for(PublicSubmissionPause::MAINTENANCE);
    $page   = corexVisitorMessagesMake(MaintenancePage::class)->bodyHtml(new DateTimeImmutable('now'));

    expect($location)->toContain('corex_status=' . VisitorMessagesController::SAVED)
        ->and($stored->in(corexSiteTag()))->toBe($text)
        ->and($stored->backBy?->setTimezone(wp_timezone())->format('Y-m-d H:i'))->toBe($day . ' 18:30')
        ->and($wpdb->get_var($wpdb->prepare("SELECT autoload FROM {$wpdb->options} WHERE option_name = %s", VisitorMessageStore::OPTION)))->toBe('off')
        ->and($page)->toContain(esc_html($text));
});

it('FR-007: records who changed which part, and never the text', function () {
    corexPostVisitorMessages(corexVisitorMessagesMake(VisitorMessagesController::class), [
        PublicSubmissionPause::FORMS_PAUSED => ['text' => [corexSiteTag() => 'A private sentence.'], 'date' => '', 'time' => ''],
    ]);

    $event = corexVisitorMessagesMake(ActivityService::class)->query(['kind' => SecurityActivityRecorder::MESSAGES_CHANGED], 1, 1)[0] ?? null;

    expect($event?->id)->toBeGreaterThan($this->newestEvent)
        ->and(corexVisitorMessagesMake(ActivitySentences::class)->of($event)['text'])->toContain('changed what visitors read in')
        ->and(wp_json_encode($event))->not->toContain('A private sentence.');
});

it('FR-007: clears the page caches when the message of the mode in force changes, and only then', function () {
    $controller = corexVisitorMessagesMake(VisitorMessagesController::class);
    $post       = fn (string $text, string $over) => corexPostVisitorMessages($controller, [
        PublicSubmissionPause::MAINTENANCE => ['text' => [corexSiteTag() => $text], 'drawn' => corexDrawn($over), 'date' => '', 'time' => ''],
    ]);

    $post('First.', '');
    $whileOpen = $this->purges;

    $this->mode = OperationsMode::MAINTENANCE;
    $post('Second.', 'First.');

    expect($whileOpen)->toBe(0)->and($this->purges)->toBe(1);
});

it('FR-007: refuses a message that is too long, saves nothing and draws what was typed', function () {
    $tooLong    = str_repeat('م', 301);
    $controller = corexVisitorMessagesMake(VisitorMessagesController::class);

    $location = corexPostVisitorMessages($controller, [
        PublicSubmissionPause::MAINTENANCE  => ['text' => [corexSiteTag() => $tooLong], 'date' => '', 'time' => ''],
        PublicSubmissionPause::FORMS_PAUSED => ['text' => [corexSiteTag() => 'Kept in the field.'], 'date' => '', 'time' => ''],
    ]);
    $card = corexVisitorMessagesMake(VisitorMessagesCard::class)->render($controller->refusal(), new DateTimeImmutable('now'));

    expect($location)->toBe('')
        ->and(get_option(VisitorMessageStore::OPTION, null))->toBeNull()
        ->and($card)->toContain($tooLong)
        ->and($card)->toContain('Kept in the field.')
        ->and($card)->toContain('aria-invalid="true"')
        ->and($card)->toContain('role="alert"');
});

it('FR-007: answers 403 and stores nothing for a bad nonce, or without the ability', function (bool $isNonceGood, bool $isAdministrator) {
    $forbid = static fn (string $header, int $code): string => $code === 403 ? throw new VisitorMessagesForbidden() : $header;
    add_filter('status_header', $forbid, 10, 2);
    if (! $isAdministrator) {
        $this->subscriberId = corexSubscriber();
        wp_set_current_user($this->subscriberId);
    }
    $_POST = [
        VisitorMessagesController::NONCE  => $isNonceGood ? wp_create_nonce(VisitorMessagesController::ACTION) : 'not-a-nonce',
        VisitorMessagesController::ACTION => [PublicSubmissionPause::MAINTENANCE => ['text' => [corexSiteTag() => 'Not allowed.']]],
    ];

    try {
        expect(fn () => corexVisitorMessagesMake(VisitorMessagesController::class)->handle())->toThrow(VisitorMessagesForbidden::class);
    } finally {
        remove_filter('status_header', $forbid, 10);
    }

    expect(get_option(VisitorMessageStore::OPTION, null))->toBeNull();
})->with(['a bad nonce' => [false, true], 'no ability' => [true, false]]);

it('FR-007: says so when WordPress does not keep the messages, and draws what was typed', function () {
    $refuse = static fn (mixed $value, mixed $old): mixed => $old;
    add_filter('pre_update_option_' . VisitorMessageStore::OPTION, $refuse, 10, 2);
    $controller = corexVisitorMessagesMake(VisitorMessagesController::class);

    try {
        $location = corexPostVisitorMessages($controller, [PublicSubmissionPause::MAINTENANCE => ['text' => [corexSiteTag() => 'Typed.']]]);
    } finally {
        remove_filter('pre_update_option_' . VisitorMessageStore::OPTION, $refuse, 10);
    }
    $card  = corexVisitorMessagesMake(VisitorMessagesCard::class)->render($controller->refusal(), new DateTimeImmutable('now'));
    $event = corexVisitorMessagesMake(ActivityService::class)->query(['kind' => SecurityActivityRecorder::MESSAGES_CHANGED], 1, 1)[0] ?? null;

    expect($location)->toBe('')
        ->and($card)->toContain('WordPress could not store the messages')
        ->and($card)->toContain('Typed.</textarea>')
        ->and($event?->id ?? 0)->toBe($this->newestEvent);
});

it('FR-010: answers the preview for the ability to manage operations and nothing less, in any mode', function () {
    $guard = corexVisitorMessagesMake(MaintenanceGuard::class);
    $_GET[MaintenanceGuard::PREVIEW] = '1';
    $this->subscriberId = corexSubscriber();
    $previewWith = function (string ...$abilities) use ($guard): bool {
        $subscriber = new WP_User($this->subscriberId);
        array_map($subscriber->add_cap(...), $abilities);
        wp_set_current_user(0);
        wp_set_current_user($this->subscriberId);

        return $guard->isPreview();
    };

    $asAdministrator   = $guard->isPreview();
    $asSubscriber      = $previewWith();
    $withOtherAbility  = $previewWith(CorexAbility::VIEW_SCREENS);
    $withItsOwnAbility = $previewWith(CorexAbility::MANAGE_OPERATIONS);
    wp_set_current_user(0);

    expect($asAdministrator)->toBeTrue()
        ->and($asSubscriber)->toBeFalse()
        ->and($withOtherAbility)->toBeFalse()
        ->and($withItsOwnAbility)->toBeTrue()
        ->and($guard->isPreview())->toBeFalse()
        ->and($guard->shouldBlock())->toBeFalse();
});

it('FR-009: names the site\'s own page, and a save keeps the message stored before', function () {
    $modes = fn (string $maintenance, string $paused): array => [
        PublicSubmissionPause::MAINTENANCE  => ['text' => [corexSiteTag() => $maintenance], 'date' => '', 'time' => ''],
        PublicSubmissionPause::FORMS_PAUSED => ['text' => [corexSiteTag() => $paused], 'date' => '', 'time' => ''],
    ];
    corexPostVisitorMessages(corexVisitorMessagesMake(VisitorMessagesController::class), $modes('Stored before.', ''));

    $ownPage = corexOwnPageFile('<?php');
    $store   = corexVisitorMessagesMake(VisitorMessageStore::class);
    $card    = new VisitorMessagesCard($store, corexVisitorMessagesMake(MessageLanguages::class), $ownPage, corexVisitorMessagesMake(OperationsModeStore::class));
    corexPostVisitorMessages(
        new VisitorMessagesController(corexVisitorMessagesMake(AdminGuard::class), corexServiceWithOwnPage($ownPage)),
        $modes('Posted by hand.', 'Forms are closed.'),
    );

    $html = $card->render(null, new DateTimeImmutable('now'));
    expect($html)->toContain('wp-content/maintenance.php')
        ->and($html)->not->toContain('name="corex_visitor_messages[maintenance]')
        ->and($store->for(PublicSubmissionPause::MAINTENANCE)->in(corexSiteTag()))->toBe('Stored before.')
        ->and($store->for(PublicSubmissionPause::FORMS_PAUSED)->in(corexSiteTag()))->toBe('Forms are closed.');
});

it('FR-009: serves a visitor the site\'s own page, with the 503 sent before it', function () {
    $ownPage  = corexOwnPageFile('<?php throw new OwnMaintenancePageServed();');
    $guard    = new MaintenanceGuard(
        corexVisitorMessagesMake(MaintenanceDecision::class),
        corexVisitorMessagesMake(PublicSubmissionPause::class),
        corexVisitorMessagesMake(MaintenancePage::class),
        $ownPage,
        corexVisitorMessagesMake(ModeRobots::class),
    );
    $statuses = [];
    $watch    = static function (string $header, int $code) use (&$statuses): string {
        $statuses[] = $code;

        return $header;
    };
    add_filter('status_header', $watch, 10, 2);
    $this->mode = OperationsMode::MAINTENANCE;
    wp_set_current_user(0);

    // A guard that does not hand over exits instead, which would end the whole run with a code of 0.
    $handedOver = false;
    register_shutdown_function(static function () use (&$handedOver): void {
        if (! $handedOver) {
            fwrite(STDERR, "The guard ended the request without the site's own page.\n");
            exit(1);
        }
    });

    try {
        expect(fn () => $guard->maybeBlock())->toThrow(OwnMaintenancePageServed::class);
    } finally {
        $handedOver = true;
        remove_filter('status_header', $watch, 10);
    }

    expect($statuses)->toBe([503]);
});

it('FR-009: the hidden Maintenance message and time go out nowhere while the site has its own page', function () {
    $day = (new DateTimeImmutable('+2 days', wp_timezone()))->format('Y-m-d');
    corexPostVisitorMessages(corexVisitorMessagesMake(VisitorMessagesController::class), [
        PublicSubmissionPause::MAINTENANCE  => ['text' => [corexSiteTag() => 'Hidden.'], 'date' => $day, 'time' => '10:00'],
        PublicSubmissionPause::FORMS_PAUSED => ['text' => [corexSiteTag() => 'Still said.']],
    ]);
    $container = Boot::app()->container();
    $itsOwn    = $container->get(OwnMaintenancePage::class);
    $container->instance(OwnMaintenancePage::class, corexOwnPageFile('<?php'));

    try {
        $pause   = corexVisitorMessagesMake(PublicSubmissionPause::class);
        $refusal = $pause->message(PublicSubmissionPause::MAINTENANCE);
        $wait    = $pause->retryAfter(PublicSubmissionPause::MAINTENANCE, new DateTimeImmutable('now'));
        $paused  = $pause->message(PublicSubmissionPause::FORMS_PAUSED);
    } finally {
        $container->instance(OwnMaintenancePage::class, $itsOwn);
    }

    expect($refusal)->not->toContain('Hidden.')
        ->and($wait)->toBe(3600)
        ->and($paused)->toBe('Still said.')
        ->and(corexVisitorMessagesMake(VisitorMessageStore::class)->for(PublicSubmissionPause::MAINTENANCE)->in(corexSiteTag()))->toBe('Hidden.');
});

it('FR-008: turning a mode on clears the time that passed while it was off, before the page caches are', function () {
    $store  = corexVisitorMessagesMake(VisitorMessageStore::class);
    $passed = new VisitorMessage([corexSiteTag() => 'Kept.'], new DateTimeImmutable('-1 hour'));
    $store->write([PublicSubmissionPause::MAINTENANCE => $passed, PublicSubmissionPause::FORMS_PAUSED => $passed]);
    $atPurge = false;
    $look    = static function () use ($store, &$atPurge): void {
        $atPurge = $store->for(PublicSubmissionPause::MAINTENANCE)->backBy;
    };
    add_action('litespeed_purge', $look);

    try {
        // The hook every way of changing the mode ends in: the screen, the wizard and WP-CLI.
        do_action('corex_operations_mode_changed', OperationsMode::DEVELOPMENT, OperationsMode::MAINTENANCE, $this->adminId, []);
    } finally {
        remove_action('litespeed_purge', $look);
    }

    expect($atPurge)->toBeNull()
        ->and($store->for(PublicSubmissionPause::MAINTENANCE)->in(corexSiteTag()))->toBe('Kept.')
        ->and($store->for(PublicSubmissionPause::FORMS_PAUSED)->backBy)->not->toBeNull();
});

it('FR-008: reads the messages only when a mode closes something', function () {
    $reads = 0;
    $count = static function (mixed $value) use (&$reads): mixed {
        $reads++;

        return $value;
    };
    add_filter('pre_option_' . VisitorMessageStore::OPTION, $count);

    try {
        wp_set_current_user(0);
        corexVisitorMessagesMake(PublicSubmissionGuard::class);
        $guard = corexVisitorMessagesMake(MaintenanceGuard::class);
        $pause = corexVisitorMessagesMake(PublicSubmissionPause::class);
        $guard->shouldBlock();
        $whileOpen = $reads;
        $pause->retryAfter(PublicSubmissionPause::MAINTENANCE, new DateTimeImmutable('now'));
    } finally {
        remove_filter('pre_option_' . VisitorMessageStore::OPTION, $count);
    }

    expect($whileOpen)->toBe(0)->and($reads)->toBe(1);
});
