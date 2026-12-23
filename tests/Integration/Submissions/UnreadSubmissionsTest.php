<?php

/**
 * The number beside Inbox is the number of unread submissions the inbox itself lists (spec 133,
 * FR-013), for each kind of person, on real records.
 *
 * @package Corex\Tests\Integration\Submissions
 */

declare(strict_types=1);

use Corex\Config\Data\WpSubmissionsReader;
use Corex\Config\Submissions\SubmissionAccessScope;
use Corex\Config\Submissions\SubmissionInboxQuery;

beforeEach(function () {
    $this->reader = new WpSubmissionsReader();
    $this->stored = [];

    $this->store = function (array $meta, string $status = 'private'): void {
        $this->stored[] = (int) wp_insert_post([
            'post_type' => 'corex_submission',
            'post_status' => $status,
            'post_title' => 'Unread count',
            'meta_input' => $meta,
        ]);
    };
});

afterEach(function () {
    foreach ($this->stored as $id) {
        wp_delete_post($id, true);
    }
});

it('counts what the inbox lists as unread', function (SubmissionAccessScope $scope, int $expected) {
    $before = $this->reader->countUnread($scope);
    $team = ['corex_owner_type' => 'team', 'corex_owner_key' => 'cx-unread-team'];

    // A form defined in code stores its answers and no field of the workflow.
    ($this->store)(['corex_form_slug' => 'cx-unread']);
    ($this->store)(['corex_form_slug' => 'cx-unread', 'corex_is_test' => '0', 'corex_flow_id' => 90] + $team);
    // Marked unread again: the field is there, and empty.
    ($this->store)(['corex_form_slug' => 'cx-unread', 'corex_read_at' => ''] + $team);
    ($this->store)(['corex_form_slug' => 'cx-unread', 'corex_read_at' => '2026-12-01T10:00:00+00:00'] + $team);
    ($this->store)(['corex_form_slug' => 'cx-unread', 'corex_is_test' => '1'] + $team);
    ($this->store)(['corex_form_slug' => 'cx-unread'] + $team, 'trash');

    $listed = $this->reader->queryInbox(SubmissionInboxQuery::from(['unread' => '1']), $scope)['total'];

    expect($this->reader->countUnread($scope) - $before)->toBe($expected)
        ->and($this->reader->countUnread($scope))->toBe($listed);
})->with([
    'a manager of every submission' => [fn () => new SubmissionAccessScope(1, true), 3],
    'a member of the team' => [fn () => new SubmissionAccessScope(987654, false, ['cx-unread-team']), 2],
    'a member with flow submissions only' => [fn () => new SubmissionAccessScope(987654, false, ['cx-unread-team'], flowsOnly: true), 1],
    'somebody else' => [fn () => new SubmissionAccessScope(987654, false, ['cx-other-team']), 0],
]);

it('finds a submission with no status among the new and the open ones', function (string $status, array $expected) {
    $form = 'cx-unread-status';
    foreach (['none' => [], 'new' => ['new'], 'in progress' => ['in_progress'], 'closed' => ['closed']] as $held) {
        ($this->store)(['corex_form_slug' => $form] + ($held === [] ? [] : ['corex_submission_status' => $held[0]]));
    }

    $page = $this->reader->queryInbox(
        SubmissionInboxQuery::from(['flow' => 'slug:' . $form, 'status' => $status]),
        new SubmissionAccessScope(1, true),
    );

    expect(array_map(fn (array $item): int => array_search($item['id'], $this->stored, true), $page['items']))
        ->toEqualCanonicalizing($expected);
})->with([
    'new' => ['new', [0, 1]],
    'open' => ['open', [0, 1, 2]],
    'in progress' => ['in_progress', [2]],
]);

// With 500 submissions of a form defined in code the open ones were not counted in twelve seconds:
// each "absent, or this value" was a join of a submission with every field it has.
it('joins no submission with all of its fields', function (SubmissionAccessScope $scope) {
    global $wpdb;

    $asked = '';
    $record = function (string $sql) use (&$asked): string {
        $asked = $sql;

        return $sql;
    };
    add_filter('posts_request', $record);
    $this->reader->queryInbox(SubmissionInboxQuery::from(['status' => 'open', 'unread' => '1']), $scope);
    remove_filter('posts_request', $record);

    // Nothing stands between the table's name and the conditions: no join.
    expect($asked)->toContain('NOT EXISTS')->toMatch('/FROM ' . $wpdb->posts . '\s+WHERE/');
})->with([
    'a manager of every submission' => [fn () => new SubmissionAccessScope(1, true)],
    'a member of a team, with a role' => [fn () => new SubmissionAccessScope(987654, false, ['cx-unread-team'], ['editor'], flowsOnly: true)],
]);
