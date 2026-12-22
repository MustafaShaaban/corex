<?php

/**
 * Anonymizing a submission, in WordPress (spec 105, US5; FR-024 to FR-024d).
 *
 * What only WordPress can show: that nothing a person sent, and nothing written to them or about
 * them, is left in any row of the submission, and that a file which cannot be removed leaves the
 * submission whole. The rows are read from the database, and not through the keys CoreX knows, so
 * a kind of data nobody thought of here is found too.
 *
 * Only the submissions a test makes are anonymized: they are named by id.
 *
 * @package Corex\Tests\Integration\Submissions
 */

declare(strict_types=1);

use Corex\Activity\ActivityService;
use Corex\Boot;
use Corex\Config\Data\WpSubmissionsReader;
use Corex\Config\Retention\SubmissionRetentionRun;
use Corex\Config\Submissions\SubmissionAccessScope;
use Corex\Config\Submissions\SubmissionActivity;
use Corex\Config\Submissions\SubmissionAnonymizer;
use Corex\Config\Submissions\SubmissionReplyDraft;
use Corex\Config\Submissions\SubmissionReplyRecord;
use Corex\Config\Submissions\SubmissionReplyStore;
use Corex\Config\Submissions\SubmissionTimelineStore;
use Corex\Config\Submissions\SubmissionTrashService;
use Corex\Config\Submissions\WpSubmissionReplyDraftStore;
use Corex\Config\Submissions\WpSubmissionTrashStore;
use Corex\Forms\Submission\FlowSubmissionRecord;
use Corex\Forms\Submission\SubmissionRepository;
use Corex\Security\Upload\ProtectedUploads;
use Corex\Security\Upload\StoredUpload;
use Corex\Tests\Support\CreatedPosts;
use Corex\Tests\Support\RecordingActivityRepository;
use Corex\Tests\Support\RecordingSubmissionEmailRecords;

/** Every value of the test's submission that a person sent, or that names them. */
const ANONYMIZE_PERSONAL_VALUES = [
    'Zubaida Quillfeather',
    'zubaida.quillfeather@example.com',
    'An answer only she wrote',
    'hidden-landing-value',
    'utm-spring-letter',
    'I agree to the terms of the test',
];

beforeEach(function () {
    if (! post_type_exists('corex_submission')) {
        register_post_type('corex_submission', ['public' => false]);
    }
    $this->posts = CreatedPosts::watch('corex_submission', 'attachment');
    $this->files = [];
    $this->keptNames = [];
    $this->keep = fn (string $path): string => in_array(basename($path), $this->keptNames, true) ? '' : $path;
    add_filter('wp_delete_file', $this->keep);

    $container = Boot::app()->container();
    $reader = new WpSubmissionsReader();
    $this->reader = $reader;
    $this->activity = new RecordingActivityRepository();
    $this->emails = new RecordingSubmissionEmailRecords();
    $activity = new SubmissionActivity(new ActivityService($this->activity));
    $this->trash = new WpSubmissionTrashStore($reader);
    $this->anonymizer = new SubmissionAnonymizer(
        $reader,
        new SubmissionTrashService(
            $reader,
            $this->trash,
            $container->make(SubmissionTimelineStore::class),
            $activity,
            $this->emails,
        ),
        $reader,
        $activity,
    );
    $this->everyone = new SubmissionAccessScope(1, true);
});

afterEach(function () {
    remove_filter('wp_delete_file', $this->keep);
    $this->posts->delete();
    foreach ($this->files as $file) {
        if (is_file($file)) {
            wp_delete_file($file);
        }
    }
});

/** A file as a form upload leaves it, for the form's `cv` question. */
function anonymizeUpload(): int
{
    $path = ProtectedUploads::ensure() . '/corex-anonymize-' . strtolower(wp_generate_password(8, false)) . '.txt';
    file_put_contents($path, 'A curriculum vitae.');
    $id = (int) wp_insert_attachment(['post_title' => 'CV', 'post_status' => 'private', 'post_mime_type' => 'text/plain'], $path);
    update_post_meta($id, StoredUpload::MARKER, '1');
    update_post_meta($id, StoredUpload::CONTEXT, 'form-cv');

    return $id;
}

/** A flow submission stored as the pipeline stores one, with everything a team can add to it. */
function anonymizeFlowSubmission(int $upload): int
{
    [$name, $email, $answer, $hidden, $utm, $consent] = ANONYMIZE_PERSONAL_VALUES;
    $container = Boot::app()->container();
    $repository = $container->make(SubmissionRepository::class);

    $id = $repository->storeFlow(new FlowSubmissionRecord(
        flowSlug: 'careers',
        flowId: 91,
        flowVersionId: 17,
        flowLabel: 'Careers',
        isTest: false,
        values: ['name' => $name, 'email' => $email, 'about' => $answer, 'cv' => $upload],
        metadata: [
            'hidden' => ['landing' => $hidden],
            'utm' => ['utm_campaign' => $utm],
            'consent' => ['terms' => ['label' => $consent, 'accepted' => true]],
            'spam' => ['outcome' => 'passed', 'matched' => $answer],
            'routing' => ['recipients' => [$email], 'owner' => ['type' => 'team', 'key' => 'people']],
            'email' => ['state' => 'sent', 'bindings' => ['autoreply' => [
                'template_id' => 'thanks', 'state' => 'sent', 'attempt_id' => 'anonymize-attempt-1',
                'provider' => 'wp_mail', 'retryable' => false, 'recipients' => [$email], 'note' => 'Sent to ' . $name,
            ]]],
            'notification_delivery' => [
                'status' => 'sent', 'attempt_id' => 'anonymize-attempt-1', 'provider' => 'wp_mail',
                'safe_reason' => 'Refused for ' . $email,
            ],
            'inbox' => ['status' => 'new', 'owner_type' => 'team', 'owner_key' => 'people', 'title' => $name],
        ],
    ));
    $repository->appendTimeline($id, 'validation', 'passed', ['is_test' => false, 'flow_version_id' => 17]);
    $repository->appendTimeline($id, 'email', 'sent', [
        'action' => 'reply', 'attempt_id' => 'anonymize-attempt-2', 'actor_id' => 1,
        'message' => 'Dear ' . $name, 'recipients' => [$email], 'detail' => ['answer' => $answer],
    ]);

    $container->make(SubmissionReplyStore::class)->add($id, new SubmissionReplyRecord(
        'anonymize-reply',
        'Re: ' . $answer,
        '<p>Dear ' . $name . '</p>',
        1,
        '2026-12-01T10:00:00+00:00',
        [],
    ));
    (new WpSubmissionReplyDraftStore())->keep(
        $id,
        1,
        new SubmissionReplyDraft('To ' . $name, '<p>' . $answer . '</p>', '2026-12-01T10:00:00+00:00'),
    );
    (new WpSubmissionsReader())->addWorkflowNote($id, 1, 'Call ' . $name, 'team');
    // A kind of data nobody has thought of yet, and one that is another plugin's.
    update_post_meta($id, 'corex_something_new', ['about' => $email]);
    update_post_meta($id, 'another_plugin_key', 'kept as it is');

    return $id;
}

/** Every row the database holds of a submission, as one string: its posts and all of its meta. */
function anonymizeStoredRows(int $id): string
{
    global $wpdb;

    $posts = $wpdb->get_results($wpdb->prepare("SELECT * FROM {$wpdb->posts} WHERE ID = %d OR post_parent = %d", $id, $id), ARRAY_A);
    $meta = $wpdb->get_results($wpdb->prepare("SELECT meta_key, meta_value FROM {$wpdb->postmeta} WHERE post_id = %d", $id), ARRAY_A);

    return print_r([$posts, $meta], true);
}

it('FR-024, FR-024a, FR-024b: leaves nothing of the person in any row of the submission', function (bool $trashed) {
    $upload = anonymizeUpload();
    $this->files[] = $file = (string) get_attached_file($upload);
    $id = anonymizeFlowSubmission($upload);
    if ($trashed) {
        $this->trash->trash($id, 1, WpSubmissionTrashStore::VIA_INBOX);
    }
    foreach (ANONYMIZE_PERSONAL_VALUES as $value) {
        // Each is there to begin with, or its absence below would say nothing.
        expect(anonymizeStoredRows($id))->toContain($value);
    }

    expect($this->anonymizer->anonymizeForRetention($this->everyone, [$id]))->toEqual(new SubmissionRetentionRun(1));

    $rows = anonymizeStoredRows($id);
    foreach (ANONYMIZE_PERSONAL_VALUES as $value) {
        expect($rows)->not->toContain($value);
    }
    expect($rows)->not->toContain('corex_something_new')
        ->and($file)->not->toBeFile()
        ->and(get_post($upload))->toBeNull()
        ->and($this->emails->forgotten)->toEqualCanonicalizing([['anonymize-attempt-1', 'anonymize-attempt-2']])
        ->and(get_post_meta($id, 'another_plugin_key', true))->toBe('kept as it is')
        ->and(get_post_status($id))->toBe($trashed ? 'trash' : 'private');
})->with(['in the inbox' => [false], 'in the trash' => [true]]);

it('FR-024a: keeps the form, the status, the owner and a history of states, and the inbox still reads it', function () {
    $id = anonymizeFlowSubmission(anonymizeUpload());

    $this->anonymizer->anonymizeForRetention($this->everyone, [$id]);

    $history = (array) get_post_meta($id, 'corex_submission_timeline', true);
    $email = array_values(array_filter($history, static fn (array $event): bool => $event['stage'] === 'email'))[0];
    $row = $this->reader->findInbox($id, $this->everyone);

    expect(get_post_meta($id, 'corex_form_slug', true))->toBe('careers')
        ->and((int) get_post_meta($id, 'corex_flow_id', true))->toBe(91)
        ->and(get_post_meta($id, 'corex_flow_label_snapshot', true))->toBe('Careers')
        ->and(get_post_meta($id, 'corex_submission_status', true))->toBe('new')
        ->and(get_post_meta($id, 'corex_owner_type', true))->toBe('team')
        ->and(get_post_meta($id, 'corex_owner_key', true))->toBe('people')
        ->and(get_post_meta($id, 'corex_values_json', true))->toBe(['anonymized' => true])
        ->and(get_post_meta($id, 'corex_inbox_json', true))
            ->toBe(['status' => 'new', 'owner_type' => 'team', 'owner_key' => 'people'])
        ->and($email['outcome'])->toBe('sent')
        ->and($email['created_at'])->not->toBe('')
        ->and($email['summary'])->toBe(['action' => 'reply', 'actor_id' => 1])
        ->and(array_column($history, 'stage'))->toContain('validation', 'email', 'retention')
        ->and($row)->not->toBeNull()
        // The records of its emails are gone, so nothing offers to open one or to send it again.
        ->and(anonymizeStoredRows($id))->not->toContain('anonymize-attempt');
});

/** An older submission's owner could be the value of an answer, or an address, and not a person or a team. */
it('FR-024a: does not keep an owner that is an answer or an address', function () {
    $id = anonymizeFlowSubmission(anonymizeUpload());
    update_post_meta($id, 'corex_owner_type', 'field_value');
    update_post_meta($id, 'corex_owner_key', ANONYMIZE_PERSONAL_VALUES[1]);
    update_post_meta($id, 'corex_inbox_json', ['owner_type' => 'field_value', 'owner_key' => ANONYMIZE_PERSONAL_VALUES[1]]);
    Boot::app()->container()->make(SubmissionRepository::class)->appendTimeline($id, 'assignment', 'success', [
        'from' => 'field_value:' . ANONYMIZE_PERSONAL_VALUES[1],
        'to' => 'team:people',
    ]);

    $this->anonymizer->anonymizeForRetention($this->everyone, [$id]);

    $assignment = array_column((array) get_post_meta($id, 'corex_submission_timeline', true), 'summary', 'stage')['assignment'];

    expect(anonymizeStoredRows($id))->not->toContain(ANONYMIZE_PERSONAL_VALUES[1])
        ->and($assignment)->toBe(['from' => 'field_value', 'to' => 'team:people'])
        ->and(get_post_meta($id, 'corex_owner_type', true))->toBe('field_value')
        ->and(get_post_meta($id, 'corex_inbox_json', true))->toBe(['owner_type' => 'field_value']);
});

it('FR-024a: leaves nothing in a second row of a key it keeps', function () {
    $id = anonymizeFlowSubmission(anonymizeUpload());
    add_post_meta($id, 'corex_form_slug', ANONYMIZE_PERSONAL_VALUES[1]);

    $this->anonymizer->anonymizeForRetention($this->everyone, [$id]);

    expect(anonymizeStoredRows($id))->not->toContain(ANONYMIZE_PERSONAL_VALUES[1])
        ->and(get_post_meta($id, 'corex_form_slug', true))->toBe('careers');
});

it('FR-024c: leaves a submission exactly as it is while its file is on disk, and finishes it once the file can go', function () {
    $upload = anonymizeUpload();
    $this->files[] = $file = (string) get_attached_file($upload);
    $id = anonymizeFlowSubmission($upload);
    $other = anonymizeFlowSubmission(anonymizeUpload());
    $before = anonymizeStoredRows($id);
    $this->keptNames = [basename($file)];

    expect($this->anonymizer->anonymizeForRetention($this->everyone, [$id, $other]))->toEqual(new SubmissionRetentionRun(1, 1))
        ->and(anonymizeStoredRows($id))->toBe($before)
        ->and($file)->toBeFile()
        ->and(get_post($upload))->toBeInstanceOf(WP_Post::class)
        ->and(get_post_meta($other, 'corex_retention_state', true))->toBe('anonymized');

    $this->keptNames = [];

    expect($this->anonymizer->anonymizeForRetention($this->everyone, [$id]))->toEqual(new SubmissionRetentionRun(1))
        ->and($file)->not->toBeFile()
        ->and(get_post_meta($id, 'corex_retention_state', true))->toBe('anonymized');
});
