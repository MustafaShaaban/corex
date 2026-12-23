<?php

/**
 * Deleting a submission for good, in WordPress (spec 105, US2; plan D9 and D11).
 *
 * What only WordPress can show: that a file uploaded with a submission is found by the answer
 * that points at it and goes from disk with the submission, that only a trashed submission can
 * be deleted, and that the route is guarded and asks for the permission of its own.
 *
 * @package Corex\Tests\Integration\Submissions
 */

declare(strict_types=1);

use Corex\Boot;
use Corex\Config\Data\WpSubmissionsReader;
use Corex\Config\Submissions\SubmissionsController;
use Corex\Config\Submissions\SubmissionTrashStore;
use Corex\Config\Submissions\WpSubmissionTrashStore;
use Corex\Security\Upload\ProtectedUploads;

beforeEach(function () {
    if (! post_type_exists('corex_submission')) {
        register_post_type('corex_submission', ['public' => false]);
    }
    $this->made = [];
    $this->trash = new WpSubmissionTrashStore(new WpSubmissionsReader());
    $this->administrator = (int) get_users(['role' => 'administrator', 'number' => 1, 'fields' => 'ID'])[0];
    wp_set_current_user($this->administrator);
});

afterEach(function () {
    foreach ($this->made as $id) {
        get_post_type($id) === 'attachment' ? wp_delete_attachment($id, true) : wp_delete_post($id, true);
    }
    remove_all_filters('corex_submission_delete_permanently');
    wp_set_current_user(0);
});

/**
 * A file as a form upload leaves it: in the protected uploads directory, as a private attachment
 * with no parent, marked protected and with the form's upload context.
 */
function uploadedWithAForm(string $context = 'form-cv'): int
{
    $path = ProtectedUploads::ensure() . '/corex-delete-test-' . wp_generate_password(8, false) . '.txt';
    file_put_contents($path, 'A curriculum vitae.');
    $attachment = (int) wp_insert_attachment(['post_title' => 'CV', 'post_status' => 'private', 'post_mime_type' => 'text/plain'], $path);
    update_post_meta($attachment, '_corex_protected', '1');
    update_post_meta($attachment, '_corex_upload_context', $context);

    return $attachment;
}

/** @param array<string,mixed> $meta */
function deletableSubmission(array $meta = []): int
{
    return (int) wp_insert_post([
        'post_type' => 'corex_submission',
        'post_status' => 'private',
        'post_title' => 'Careers submission',
        'meta_input' => $meta + [
            'corex_form_slug' => 'corex-delete-test',
            'corex_submission_status' => 'new',
            'corex_owner_type' => 'none',
            'corex_field_email' => 'salma@example.com',
            'corex_submission_updated_at' => '2026-10-01T09:30:00+00:00',
        ],
    ]);
}

it('finds the files uploaded with a submission by the answers that point at them, and nothing else', function () {
    $this->made[] = $cv = uploadedWithAForm();
    // An answer that is a number and happens to be the id of some other attachment or post.
    $this->made[] = $logo = (int) wp_insert_attachment(['post_title' => 'Site logo', 'post_status' => 'inherit']);
    $this->made[] = $notForm = uploadedWithAForm('careers-cv');
    $this->made[] = $id = deletableSubmission([
        'corex_field_cv' => (string) $cv,
        'corex_field_team_size' => (string) $logo,
        'corex_field_other' => (string) $notForm,
    ]);

    expect($this->trash->uploadsOf($id))->toBe([$cv])
        ->and($this->trash->forgetUpload($logo))->toBeFalse()
        ->and(get_post($logo))->not->toBeNull();
});

/**
 * A file is a submission's own when the answer that names it answers the field the file came
 * through. A number typed into another question is a number (reported on 2026-10-13).
 */
it('leaves a form upload that a number in another answer happens to name', function () {
    $this->made[] = $cv = uploadedWithAForm();
    $this->made[] = $id = deletableSubmission(['corex_field_years' => (string) $cv]);

    expect($this->trash->uploadsOf($id))->toBe([]);
});

/**
 * A file is uploaded with one submission. Where two name it, one of them was not sent it, and
 * which one is not recorded: the file stays for as long as either does.
 */
it('leaves a file that another submission names too, until the last of them is deleted', function () {
    $this->made[] = $cv = uploadedWithAForm();
    $this->made[] = $first = deletableSubmission(['corex_field_cv' => (string) $cv]);
    $this->made[] = $second = deletableSubmission(['corex_field_cv' => (string) $cv]);
    $this->trash->trash($first, $this->administrator, SubmissionTrashStore::VIA_INBOX);

    expect($this->trash->uploadsOf($second))->toBe([]);

    wp_delete_post($second, true);

    expect(get_post_type($cv))->toBe('attachment')
        ->and($this->trash->uploadsOf($first))->toBe([$cv]);
});

/**
 * "Names it" is the same number, digit for digit. The database's collation reads the digits of
 * another script as equal to these, and an answer written in them is not this file's number.
 */
it('does not take an answer in another script’s digits for a file’s number', function () {
    $this->made[] = $cv = uploadedWithAForm();
    $this->made[] = $id = deletableSubmission(['corex_field_cv' => (string) $cv]);
    $inArabicIndic = strtr((string) $cv, array_combine(range(0, 9), ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩']));
    $this->made[] = deletableSubmission(['corex_field_cv' => $inArabicIndic]);

    expect($this->trash->uploadsOf($id))->toBe([$cv]);
});

it('finds the email attempts made for a submission, wherever it recorded them', function () {
    $this->made[] = $id = deletableSubmission([
        'corex_email_json' => ['state' => 'sent', 'bindings' => [
            'notify' => ['attempt_id' => 'aaaa-1'],
            'autoreply' => ['attempt_id' => 'aaaa-2'],
        ]],
        'corex_notification_delivery' => ['status' => 'sent', 'attempt_id' => 'aaaa-1'],
        'corex_submission_timeline' => [
            ['stage' => 'status', 'summary' => ['to' => 'closed']],
            ['stage' => 'email', 'summary' => ['action' => 'reply', 'attempt_id' => 'aaaa-3']],
        ],
    ]);

    expect($this->trash->emailAttemptsOf($id))->toEqualCanonicalizing(['aaaa-1', 'aaaa-2', 'aaaa-3']);
});

it('deletes a trashed submission, and only a trashed one', function () {
    $this->made[] = $id = deletableSubmission();

    expect(fn () => $this->trash->delete($id))->toThrow(DomainException::class)
        ->and(get_post_status($id))->toBe('private');

    $this->trash->trash($id, $this->administrator, SubmissionTrashStore::VIA_INBOX);
    $this->trash->delete($id);

    expect(get_post($id))->toBeNull()
        ->and(get_post_meta($id, 'corex_field_email', true))->toBe('');
});

it('deletes a submission through its route with the file uploaded with it, and records it without what it held', function () {
    $this->made[] = $cv = uploadedWithAForm();
    $file = (string) get_attached_file($cv);
    $this->made[] = $id = deletableSubmission(['corex_field_cv' => (string) $cv]);
    $controller = Boot::app()->container()->make(SubmissionsController::class);
    $request = static function (string $method, string $path, array $body = []) use ($id): WP_REST_Request {
        $request = new WP_REST_Request($method, '/corex/v1/submissions/' . $id . $path);
        $request->set_url_params(['id' => $id]);
        $request->set_header('X-WP-Nonce', wp_create_nonce('wp_rest'));
        $request->set_header('Content-Type', 'application/json');
        $request->set_body((string) wp_json_encode($body));

        return $request;
    };

    // A submission is trashed first (FR-009): from the inbox it is "not found in the trash".
    $fromInbox = $controller->destroy($request('DELETE', ''));
    $controller->trash($request('POST', '/trash', ['expected_updated_at' => '2026-10-01T09:30:00+00:00']));

    // Somebody who manages submissions and may not delete them (FR-010).
    add_filter('corex_submission_delete_permanently', '__return_false');
    $refused = $controller->destroy($request('DELETE', ''));
    remove_all_filters('corex_submission_delete_permanently');

    $deleted = $controller->destroy($request('DELETE', ''));

    $activity = Boot::app()->container()->make(Corex\Activity\ActivityRepository::class)
        ->query(['kind' => 'submission.deleted'], 1, 1)[0] ?? null;

    expect($fromInbox->get_status())->toBe(404)
        ->and($refused->get_status())->toBe(403)
        ->and(is_file($file))->toBeFalse()
        ->and($deleted->get_status())->toBe(200)
        ->and(get_post($id))->toBeNull()
        ->and(get_post($cv))->toBeNull()
        ->and($activity)->not->toBeNull()
        ->and(wp_json_encode([$activity->context, $activity->summary, $activity->targetLabel]))->not->toContain('salma@example.com')
        ->and($activity->context['forms'])->toBe(['corex-delete-test']);
});

it('declares the delete route with the inbox’s guard', function () {
    $routes = rest_get_server()->get_routes();
    $delete = array_values(array_filter(
        $routes['/corex/v1/submissions/(?P<id>\d+)'] ?? [],
        static fn (array $handler): bool => isset($handler['methods']['DELETE']),
    ));

    // Not a count of one: another test in the same run may have had the routes registered again.
    expect($delete)->not->toBeEmpty();
    foreach ($delete as $handler) {
        expect($handler['permission_callback'])->not->toBe('__return_true');
    }
});

/** @param array<string,mixed> $body */
function anonymizeThroughItsRoute(int $id, array $body): WP_REST_Response
{
    $request = new WP_REST_Request('POST', '/corex/v1/submissions/' . $id . '/anonymize');
    $request->set_url_params(['id' => $id]);
    $request->set_header('X-WP-Nonce', wp_create_nonce('wp_rest'));
    $request->set_header('Content-Type', 'application/json');
    $request->set_body((string) wp_json_encode($body));

    return Boot::app()->container()->make(SubmissionsController::class)->anonymize($request);
}

it('spec 133 FR-030: anonymizes one submission through its route, only as it was read and only for who may delete for good', function () {
    $this->made[] = $cv = uploadedWithAForm();
    $file = (string) get_attached_file($cv);
    $this->made[] = $id = deletableSubmission(['corex_field_cv' => (string) $cv]);
    $version = ['expected_updated_at' => '2026-10-01T09:30:00+00:00'];

    $stale = anonymizeThroughItsRoute($id, ['expected_updated_at' => '2026-10-01T09:00:00+00:00']);
    add_filter('corex_submission_delete_permanently', '__return_false');
    $refused = anonymizeThroughItsRoute($id, $version);
    remove_all_filters('corex_submission_delete_permanently');
    $stillThere = is_file($file);

    $done = anonymizeThroughItsRoute($id, $version);
    $again = anonymizeThroughItsRoute($id, ['expected_updated_at' => (string) get_post_meta($id, 'corex_submission_updated_at', true)]);
    $event = array_slice((array) get_post_meta($id, 'corex_submission_timeline', true), -1)[0];

    expect([$stale->get_status(), $refused->get_status()])->toBe([409, 403])
        ->and($stillThere)->toBeTrue()
        ->and($done->get_status())->toBe(200)
        ->and(is_file($file))->toBeFalse()
        ->and(get_post_meta($id, 'corex_field_email', true))->toBe('')
        ->and($event['summary'])->toBe(['state' => 'anonymized', 'actor_id' => get_current_user_id()])
        ->and($again->get_status())->toBe(409);
});

it('spec 133: blames a file only when a file stayed', function () {
    $this->made[] = $cv = uploadedWithAForm();
    $this->made[] = $id = deletableSubmission(['corex_field_cv' => (string) $cv]);
    // The submission is gone from under it between its files and its answers.
    $gone = static fn () => set_post_type($id, 'post');
    add_action('delete_attachment', $gone);
    $refused = anonymizeThroughItsRoute($id, ['expected_updated_at' => '2026-10-01T09:30:00+00:00']);
    remove_action('delete_attachment', $gone);

    expect($refused->get_status())->toBe(422)
        ->and(wp_json_encode($refused->get_data()))->toContain('The submission could not be anonymized. Try again.');
});

it('spec 133: names the form owner in the panel and its history with the words of the list', function () {
    $this->made[] = $id = deletableSubmission([
        'corex_owner_type' => 'flow_owner',
        'corex_submission_timeline' => [
            ['id' => 1, 'stage' => 'assignment', 'outcome' => 'success', 'summary' => ['from' => 'user:99887766', 'to' => 'flow_owner:'], 'created_at' => '2026-10-01T10:00:00+00:00'],
        ],
    ]);
    $request = new WP_REST_Request('GET', '/corex/v1/submissions/' . $id);
    $request->set_url_params(['id' => $id]);
    $request->set_header('X-WP-Nonce', wp_create_nonce('wp_rest'));

    $shown = Boot::app()->container()->make(SubmissionsController::class)->show($request)->get_data()['data']['submission'];

    expect($shown['owner_names'])->toBe(['flow_owner:' => 'Form owner (not set)', 'user:99887766' => 'Former user'])
        ->and(array_column($shown['assignable'], 'value'))->toContain('none', 'user:' . get_current_user_id());
});

it('spec 133 FR-030: does not anonymize a submission in the trash, nor one that is not there', function () {
    $this->made[] = $id = deletableSubmission();
    wp_trash_post($id);

    expect(anonymizeThroughItsRoute($id, ['expected_updated_at' => '2026-10-01T09:30:00+00:00'])->get_status())->toBe(409)
        ->and(anonymizeThroughItsRoute(PHP_INT_MAX, ['expected_updated_at' => ''])->get_status())->toBe(404);
});

it('spec 133 FR-030: gives the panel the people of the history by name, the owner’s name and how long it is kept', function () {
    $me = wp_get_current_user();
    $this->made[] = $id = deletableSubmission([
        'corex_owner_type' => 'user',
        'corex_owner_key' => (string) $me->ID,
        'corex_flow_id' => 987654321,
        'corex_flow_version_id' => 987654322,
        'corex_submission_timeline' => [
            ['id' => 1, 'stage' => 'read', 'outcome' => 'success', 'summary' => ['actor_id' => $me->ID], 'created_at' => '2026-10-01T10:00:00+00:00'],
            ['id' => 2, 'stage' => 'status', 'outcome' => 'success', 'summary' => ['from' => 'new', 'to' => 'spam', 'actor_id' => 987654321], 'created_at' => '2026-10-01T11:00:00+00:00'],
        ],
    ]);
    $days = get_option('corex_retention_submissions_days');
    $read = static function () use ($id): array {
        $request = new WP_REST_Request('GET', '/corex/v1/submissions/' . $id);
        $request->set_url_params(['id' => $id]);
        $request->set_header('X-WP-Nonce', wp_create_nonce('wp_rest'));

        return Boot::app()->container()->make(SubmissionsController::class)->show($request)->get_data()['data']['submission'];
    };

    try {
        update_option('corex_retention_submissions_days', 0);
        $forever = $read();
        update_option('corex_retention_submissions_days', 365);
        $dated = $read();
    } finally {
        update_option('corex_retention_submissions_days', $days);
    }

    expect($forever['actors'])->toBe([$me->ID => $me->display_name, 987654321 => ''])
        ->and($forever['owner_names'])->toBe(['user:' . $me->ID => $me->display_name])
        // A form that is not there has no version to name.
        ->and($forever['form_version'])->toBeNull()
        ->and($forever['retention'])->toBe(['days' => 0, 'due_at' => null])
        ->and($dated['retention']['days'])->toBe(365)
        ->and(strtotime($dated['retention']['due_at']) - strtotime(get_post($id)->post_date_gmt . ' UTC'))->toBe(365 * DAY_IN_SECONDS);
});
