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

use Corex\Activity\ActivityService;
use Corex\Boot;
use Corex\Config\Activity\ActivitySentences;
use Corex\Config\Activity\SecurityActivityRecorder;
use Corex\Config\Activity\SecurityEventsSince;
use Corex\Config\Operations\MaintenanceGuard;
use Corex\Config\Operations\OperationsMode;
use Corex\Config\Operations\OperationsModeStore;
use Corex\Config\Operations\PublicSubmissionGuard;
use Corex\Config\VisitorMessages\MaintenancePage;
use Corex\Config\VisitorMessages\OwnMaintenancePage;
use Corex\Config\VisitorMessages\VisitorMessagesCard;
use Corex\Config\VisitorMessages\VisitorMessagesController;
use Corex\Config\VisitorMessages\VisitorMessageStore;
use Corex\Http\PublicSubmissionPause;
use Corex\Tests\Support\SavedOption;

const COREX_TEST_OWN_PAGE = WP_CONTENT_DIR . '/maintenance.php';

/** Thrown in place of the redirect that ends a save, so the test goes on after it. */
final class VisitorMessagesRedirect extends RuntimeException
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

beforeEach(function () {
    if (file_exists(COREX_TEST_OWN_PAGE)) {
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
    if (file_exists(COREX_TEST_OWN_PAGE)) {
        unlink(COREX_TEST_OWN_PAGE);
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
    $post       = fn (string $text) => corexPostVisitorMessages($controller, [
        PublicSubmissionPause::MAINTENANCE => ['text' => [corexSiteTag() => $text], 'date' => '', 'time' => ''],
    ]);

    $post('First.');
    $whileOpen = $this->purges;

    $this->mode = OperationsMode::MAINTENANCE;
    $post('Second.');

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

it('FR-010: answers the preview for a person who manages operations and nobody else, in any mode', function () {
    $guard = corexVisitorMessagesMake(MaintenanceGuard::class);
    $_GET[MaintenanceGuard::PREVIEW] = '1';

    $asAdministrator = $guard->isPreview();
    wp_set_current_user(0);

    expect($asAdministrator)->toBeTrue()
        ->and($guard->isPreview())->toBeFalse()
        ->and($guard->shouldBlock())->toBeFalse();
});

it('FR-009: hands the answer to the site\'s own page, and a save keeps the message stored before', function () {
    $controller = corexVisitorMessagesMake(VisitorMessagesController::class);
    $post       = fn (string $maintenance, string $paused) => corexPostVisitorMessages($controller, [
        PublicSubmissionPause::MAINTENANCE  => ['text' => [corexSiteTag() => $maintenance], 'date' => '', 'time' => ''],
        PublicSubmissionPause::FORMS_PAUSED => ['text' => [corexSiteTag() => $paused], 'date' => '', 'time' => ''],
    ]);
    $post('Stored before.', '');

    file_put_contents(COREX_TEST_OWN_PAGE, '<?php echo "The page of the site itself.";');
    clearstatcache();
    $card = corexVisitorMessagesMake(VisitorMessagesCard::class)->render(null, new DateTimeImmutable('now'));
    ob_start();
    corexVisitorMessagesMake(OwnMaintenancePage::class)->show();
    $shown = (string) ob_get_clean();
    $post('Posted by hand.', 'Forms are closed.');

    $store = corexVisitorMessagesMake(VisitorMessageStore::class);
    expect($shown)->toBe('The page of the site itself.')
        ->and($card)->toContain('wp-content/maintenance.php')
        ->and($card)->not->toContain('name="corex_visitor_messages[maintenance]')
        ->and($store->for(PublicSubmissionPause::MAINTENANCE)->in(corexSiteTag()))->toBe('Stored before.')
        ->and($store->for(PublicSubmissionPause::FORMS_PAUSED)->in(corexSiteTag()))->toBe('Forms are closed.');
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
