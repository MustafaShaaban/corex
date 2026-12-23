<?php

/**
 * The Overview as each person sees it (spec 133, user story 2, FR-030, FR-031 and FR-050): the
 * whole page as WordPress draws it, for an administrator, for somebody who has only the inbox and
 * for somebody who may only read CoreX's screens.
 *
 * @package Corex\Tests\Integration\Overview
 */

declare(strict_types=1);

use Corex\Access\CorexAbility;
use Corex\Boot;
use Corex\Config\Overview\Facts\OverviewReader;
use Corex\Config\Overview\OverviewRenderer;
use Corex\Config\Settings\AdminDashboard;
use Corex\Forms\Catalog\FormCatalog;
use Corex\Forms\Flow\FlowController;
use Corex\Forms\Flow\FlowRepository;
use Corex\Forms\Flow\WpFlowStore;
use Corex\Forms\FormRegistry;
use Corex\Tests\Support\CreatedPosts;

beforeEach(function () {
    $this->person = 0;
    $this->become = function (string ...$abilities): void {
        $this->person = (int) wp_insert_user([
            'user_login' => 'corex-overview-' . strtolower(wp_generate_password(6, false)),
            'user_pass'  => wp_generate_password(),
            'user_email' => uniqid('corex-overview-', true) . '@example.test',
            'role'       => 'subscriber',
        ]);
        foreach ($abilities as $ability) {
            (new WP_User($this->person))->add_cap($ability);
        }
        wp_set_current_user($this->person);
    };
    $this->page = static function (array $asked = []): string {
        $_GET = $asked;
        ob_start();
        Boot::app()->container()->make(AdminDashboard::class)->render();

        return (string) ob_get_clean();
    };
});

afterEach(function () {
    $_GET = [];
    wp_set_current_user(0);
    if ($this->person > 0) {
        require_once ABSPATH . 'wp-admin/includes/user.php';
        wp_delete_user($this->person);
    }
});

/** The catalogue is read once in a request, and a test is one long request. */
function overviewFreshCatalog(): void
{
    $container = Boot::app()->container();
    $container->instance(FormCatalog::class, new FormCatalog(
        $container->make(FlowRepository::class),
        $container->make(FormRegistry::class),
    ));
}

/** A form made in the builder; its id. */
function overviewFlow(string $slug, string $name): int
{
    $request = new WP_REST_Request('POST', '/corex/v1/flows');
    $request->set_header('X-WP-Nonce', wp_create_nonce('wp_rest'));
    $request->set_header('Content-Type', 'application/json');
    $request->set_body((string) wp_json_encode(['slug' => $slug, 'name' => $name, 'configuration' => [
        'schema'             => [['uuid' => 'f-email', 'key' => 'email', 'label' => 'Email', 'type' => 'email', 'required' => true]],
        'validation'         => ['email' => ['required', 'email']],
        'routing'            => [],
        'email_routes'       => [],
        'success'            => ['type' => 'inline', 'message' => 'Received.'],
        'placement_snapshot' => ['type' => 'block'],
    ]]));

    return (int) Boot::app()->container()->make(FlowController::class)->create($request)->get_data()['data']['flow']['id'];
}

/** @return list<string> the cards of the page in reading order */
function overviewPageCards(string $html): array
{
    preg_match_all('/data-card="([^"]+)"/', $html, $found);

    return $found[1];
}

it('FR-030, FR-031: draws every card for an administrator, one heading and the version', function () {
    wp_set_current_user((int) (get_users(['role' => 'administrator', 'number' => 1, 'fields' => 'ID'])[0] ?? 0));

    $html = ($this->page)();

    expect(overviewPageCards($html))
        ->toBe(['tiles', 'needs', 'submissions', 'forms', 'email', 'signIns', 'readiness', 'activity', 'performance', 'data'])
        ->and(substr_count($html, '<h1'))->toBe(1)
        ->and($html)->toMatch('/<h1[^>]*>Your site is /')
        ->and($html)->toMatch('/CoreX v\d+\.\d+\.\d+/')
        ->and($html)->not->toContain('Could not load');
});

it('FR-030: opens the period and the form the address asks for, and 30 days for anything else', function () {
    wp_set_current_user((int) (get_users(['role' => 'administrator', 'number' => 1, 'fields' => 'ID'])[0] ?? 0));
    $current = static function (string $html): string {
        preg_match('/<a[^>]*aria-current="true"[^>]*>([^<]+)</', substr($html, (int) strpos($html, 'corex-overview-period')), $found);

        return $found[1] ?? '';
    };

    $week = ($this->page)(['period' => '7', 'form' => 'contact']);

    expect($current($week))->toBe('7 days')
        ->and($week)->toMatch('/period=90&(amp;|#038;)form=contact/')
        ->and($current(($this->page)()))->toBe('30 days')
        ->and($current(($this->page)(['period' => '4000'])))->toBe('30 days');
});

it('FR-031: is refused to somebody who has only the inbox, as before', function () {
    ($this->become)(CorexAbility::MANAGE_SUBMISSIONS);

    expect(overviewPageCards(($this->page)()))->toBe([]);
});

it('FR-050: closes the rows for somebody who reads CoreX and has no inbox, no email and no login screen', function () {
    ($this->become)(CorexAbility::VIEW_SCREENS);

    $html = ($this->page)();

    expect(overviewPageCards($html))->toBe(['tiles', 'needs', 'readiness', 'activity', 'performance', 'data'])
        ->and($html)->not->toContain('corex-overview__row--thirds')
        ->and($html)->toContain('data-corex-readonly')
        // A tile is a link only for somebody its screen opens for.
        ->and($html)->toContain('data-tile="login"')
        ->and($html)->not->toMatch('/<a[^>]*data-tile=/')
        ->and($html)->not->toContain('Could not load');
});

it('FR-031: gives somebody who reads CoreX and works in the inbox their submissions, and nothing about email', function () {
    ($this->become)(CorexAbility::VIEW_SCREENS, CorexAbility::MANAGE_SUBMISSIONS);

    expect(overviewPageCards(($this->page)()))
        ->toBe(['tiles', 'needs', 'submissions', 'forms', 'readiness', 'activity', 'performance', 'data']);
});

it('FR-033: names only the forms somebody has work in, in the filter and for a form the address asks for', function () {
    wp_set_current_user((int) (get_users(['role' => 'administrator', 'number' => 1, 'fields' => 'ID'])[0] ?? 0));
    Boot::app()->container()->make(WpFlowStore::class)->registerPostType();
    $posts = CreatedPosts::watch(WpFlowStore::POST_TYPE, 'corex_submission');

    try {
        $theirs = overviewFlow('corex-overview-theirs', 'Overview form of theirs');
        overviewFlow('corex-overview-other', 'Overview form of others');
        ($this->become)(CorexAbility::VIEW_SCREENS);
        wp_insert_post(['post_type' => 'corex_submission', 'post_status' => 'private', 'post_title' => 'Theirs', 'meta_input' => [
            'corex_form_slug'  => 'corex-overview-theirs',
            'corex_flow_id'    => $theirs,
            'corex_owner_type' => 'user',
            'corex_owner_key'  => (string) $this->person,
        ]]);

        overviewFreshCatalog();
        $html = ($this->page)(['form' => 'corex-overview-other']);

        expect(overviewPageCards($html))->toContain('submissions')
            ->and($html)->toContain('Overview form of theirs')
            ->and($html)->not->toContain('Overview form of others');
    } finally {
        $posts->delete();
        overviewFreshCatalog();
    }
});

it('asks each question of the database once in a page', function () {
    wp_set_current_user((int) (get_users(['role' => 'administrator', 'number' => 1, 'fields' => 'ID'])[0] ?? 0));
    $asked  = [];
    $listen = static function (string $sql) use (&$asked): string {
        if (preg_match('/^\s*SELECT.*(corex_submission|corex_email|login_attempts)/is', $sql)) {
            $asked[] = $sql;
        }

        return $sql;
    };

    add_filter('query', $listen);
    $container = Boot::app()->container();
    $container->make(OverviewRenderer::class)->render($container->make(OverviewReader::class)->open('30', '', current_datetime()));
    remove_filter('query', $listen);

    $twice = array_keys(array_filter(array_count_values($asked), static fn (int $times): bool => $times > 1));

    expect($asked)->not->toBe([])->and($twice)->toBe([]);
});
