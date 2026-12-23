<?php

/**
 * Inbox REST contract and security tests for spec 068 T102 / FR-046-FR-058.
 *
 * @package Corex\Tests\Integration\Submissions
 */

declare(strict_types=1);

use Corex\Boot;
use Corex\Config\Submissions\SubmissionsController;

function submissionsRequest(string $method, string $route, array $payload = []): WP_REST_Request
{
    $request = new WP_REST_Request($method, $route);
    $request->set_header('X-WP-Nonce', wp_create_nonce('wp_rest'));
    if ($method === 'GET') {
        $request->set_query_params($payload);
    } else {
        $request->set_body_params($payload);
    }

    return $request;
}

beforeEach(function () {
    if (! post_type_exists('corex_submission')) {
        register_post_type('corex_submission', ['public' => false]);
    }
    // The submissions this test inserts, deleted by id afterwards. Comparing the newest 500 ids
    // before and after deleted whatever else arrived on the install meanwhile.
    $this->submissionIds = [];
    // A submitter nothing else on the install can share. The list below is asked for one flow, and
    // flow 90 is only a number: a developer's real install had 23 submissions in it.
    $this->submitterEmail = 'sam.' . strtolower(wp_generate_password(12, false)) . '@example.com';
    $administrators = get_users(['role' => 'administrator', 'number' => 1, 'fields' => 'ID']);
    wp_set_current_user((int) ($administrators[0] ?? 0));
    $this->submissionsController = Boot::app()->container()->make(SubmissionsController::class);
});

afterEach(function () {
    foreach ($this->submissionIds as $id) {
        wp_delete_post($id, true);
    }
});

it('registers the complete Inbox query workflow bulk email and export routes', function () {
    add_action('rest_api_init', [$this->submissionsController, 'register']);
    do_action('rest_api_init', rest_get_server());
    $routes = rest_get_server()->get_routes();

    expect($routes)->toHaveKeys([
        '/corex/v1/submissions',
        '/corex/v1/submissions/(?P<id>\d+)',
        '/corex/v1/submissions/(?P<id>\d+)/notes',
        '/corex/v1/submissions/(?P<id>\d+)/reply',
        '/corex/v1/submissions/(?P<id>\d+)/resend',
        '/corex/v1/submissions/(?P<id>\d+)/anonymize',
        '/corex/v1/submissions/(?P<id>\d+)/email-log',
        '/corex/v1/submissions/bulk/preview',
        '/corex/v1/submissions/bulk/apply',
        '/corex/v1/submissions/exports',
        '/corex/v1/submissions/exports/(?P<export>\d+)/download',
    ]);
});

it('queries details mutates status and adds notes through canonical envelopes', function () {
    $this->submissionIds[] = $submissionId = wp_insert_post([
        'post_type' => 'corex_submission',
        'post_status' => 'private',
        'post_title' => 'REST submission',
        'meta_input' => [
            'corex_flow_id' => 90,
            'corex_form_slug' => 'contact',
            'corex_flow_label_snapshot' => 'Contact',
            'corex_submission_status' => 'new',
            'corex_owner_type' => 'none',
            'corex_owner_key' => '',
            'corex_is_test' => 0,
            'corex_submitter_name' => 'Sam',
            'corex_submitter_email' => $this->submitterEmail,
            'corex_values_json' => ['name' => 'Sam', 'email' => $this->submitterEmail],
            'corex_submission_updated_at' => '2026-07-04T12:00:00+00:00',
        ],
    ]);

    $list = $this->submissionsController->index(submissionsRequest('GET', '/corex/v1/submissions', [
        'flow' => 90,
        'search' => $this->submitterEmail,
    ]));
    $detailRequest = submissionsRequest('GET', '/corex/v1/submissions/' . $submissionId);
    $detailRequest->set_url_params(['id' => $submissionId]);
    $detail = $this->submissionsController->show($detailRequest);
    $patch = submissionsRequest('PATCH', '/corex/v1/submissions/' . $submissionId, [
        'status' => 'in_progress',
        'expected_updated_at' => '2026-07-04T12:00:00+00:00',
    ]);
    $patch->set_url_params(['id' => $submissionId]);
    $updated = $this->submissionsController->update($patch);
    $note = submissionsRequest('POST', '/corex/v1/submissions/' . $submissionId . '/notes', [
        'body' => 'Follow up tomorrow.',
        'visibility' => 'corex-team',
    ]);
    $note->set_url_params(['id' => $submissionId]);
    $noted = $this->submissionsController->addNote($note);

    expect($list->get_status())->toBe(200)
        ->and($list->get_data()['data']['total'])->toBe(1)
        ->and($detail->get_data()['data']['submission'])->toMatchArray(['id' => $submissionId, 'submitter_name' => 'Sam'])
        ->and($updated->get_data()['data']['submission']['status'])->toBe('in_progress')
        ->and($noted->get_data()['data']['note'])->toMatchArray(['body' => 'Follow up tomorrow.', 'author_id' => get_current_user_id()])
        ->and(get_post_meta($submissionId, 'corex_submission_timeline', true))->toHaveCount(2);
});

it('rejects mutation without a valid REST nonce before changing state', function () {
    $this->submissionIds[] = $submissionId = wp_insert_post([
        'post_type' => 'corex_submission',
        'post_status' => 'private',
        'post_title' => 'Protected submission',
        'meta_input' => [
            'corex_submission_status' => 'new',
            'corex_owner_type' => 'none',
            'corex_owner_key' => '',
            'corex_submission_updated_at' => 'v1',
        ],
    ]);
    $request = new WP_REST_Request('PATCH', '/corex/v1/submissions/' . $submissionId);
    $request->set_url_params(['id' => $submissionId]);
    $request->set_body_params(['status' => 'closed', 'expected_updated_at' => 'v1']);

    $response = $this->submissionsController->update($request);

    expect($response->get_status())->toBe(403)
        ->and(get_post_meta($submissionId, 'corex_submission_status', true))->toBe('new');
});

// WordPress finds the ids of a page of posts and then reads each one. A submission deleted
// between the two, by a colleague or by retention, comes back as nothing where a post was:
// the list answered with an error for everybody who was loading it at that moment. Met in the
// browser suite, where one test deletes submissions for good while another opens the inbox.
it('lists the inbox when a submission is deleted while the list is being read', function () {
    $this->submissionIds[] = wp_insert_post([
        'post_type' => 'corex_submission',
        'post_status' => 'private',
        'post_title' => 'Still here',
        'meta_input' => [
            'corex_form_slug' => 'contact',
            'corex_submission_status' => 'new',
            'corex_owner_type' => 'none',
            'corex_submitter_name' => 'Sam',
            'corex_submitter_email' => $this->submitterEmail,
        ],
    ]);
    // What WordPress hands back for the one that went: nothing, among the posts. Put there
    // by a filter, which is later than where WordPress itself would have, so WordPress's own
    // complaint about being handed it is not this test's to hear.
    $oneWentMissing = static fn (array $posts): array => [null, ...$posts];
    add_filter('the_posts', $oneWentMissing);
    add_filter('doing_it_wrong_trigger_error', '__return_false');

    try {
        $listed = $this->submissionsController->index(submissionsRequest('GET', '/corex/v1/submissions', ['search' => $this->submitterEmail]));
    } finally {
        remove_filter('the_posts', $oneWentMissing);
        remove_filter('doing_it_wrong_trigger_error', '__return_false');
    }
    $page = $listed->get_data();

    expect($listed->get_status())->toBe(200)
        ->and($page['ok'])->toBeTrue()
        ->and(array_column($page['data']['items'], 'submitter_email'))->toBe([$this->submitterEmail]);
});

it('answers a list the database would not give as a failure, never as an empty inbox (FR-036)', function () {
    $refused = static fn (string $sql): string => str_contains($sql, "post_type = 'corex_submission'")
        ? str_replace('SELECT', 'SELECT no_such_column,', $sql)
        : $sql;
    $quiet = $GLOBALS['wpdb']->suppress_errors(true);
    add_filter('query', $refused);

    try {
        $listed = $this->submissionsController->index(submissionsRequest('GET', '/corex/v1/submissions'));
    } finally {
        remove_filter('query', $refused);
        $GLOBALS['wpdb']->suppress_errors($quiet);
    }

    expect($listed->get_status())->toBe(500)
        ->and($listed->get_data()['ok'])->toBeFalse()
        ->and($listed->get_data()['message'])->toBe('The submissions could not be read. Try again in a moment.');
});
