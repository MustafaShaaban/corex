<?php

/**
 * The Overview's submission counts, on real records: the same submissions the Inbox lists for each
 * kind of person, by the site's own days (spec 133, user story 2; DECISIONS #821 on their speed).
 *
 * What these tests store is dated in 2001 and carries its own form, so no real submission counts.
 *
 * @package Corex\Tests\Integration\Overview
 */

declare(strict_types=1);

use Corex\Config\Data\WpSubmissionsReader;
use Corex\Config\Submissions\SubmissionAccessScope;

const FIGURES_TEAM = ['corex_owner_type' => 'team', 'corex_owner_key' => 'cx-figures-team'];

beforeEach(function () {
    $this->reader = new WpSubmissionsReader();
    $this->stored = [];

    $this->store = function (string $date, array $meta = [], string $status = 'private'): void {
        $this->stored[] = (int) wp_insert_post([
            'post_type'   => 'corex_submission',
            'post_status' => $status,
            'post_title'  => 'Overview figures',
            'post_date'   => $date,
            'meta_input'  => $meta + ['corex_form_slug' => 'cx-figures'],
        ]);
    };
});

afterEach(function () {
    foreach ($this->stored as $id) {
        wp_delete_post($id, true);
    }
});

it('counts for each day what the person may see, without tests, spam and the trash', function (SubmissionAccessScope $scope, array $expected) {
    ($this->store)('2001-03-01 00:00:00');
    ($this->store)('2001-03-01 23:59:59', FIGURES_TEAM);
    ($this->store)('2001-03-02 09:00:00', FIGURES_TEAM + ['corex_flow_id' => 90, 'corex_is_test' => '0', 'corex_submission_status' => 'closed']);
    ($this->store)('2001-03-02 09:00:00', FIGURES_TEAM + ['corex_is_test' => '1']);
    ($this->store)('2001-03-02 09:00:00', FIGURES_TEAM + ['corex_submission_status' => 'spam']);
    ($this->store)('2001-03-02 09:00:00', FIGURES_TEAM, 'trash');
    // Either side of the days asked for.
    ($this->store)('2001-02-28 23:59:59', FIGURES_TEAM);
    ($this->store)('2001-03-03 00:00:00', FIGURES_TEAM);

    expect($this->reader->countByDay($scope, '2001-03-01', '2001-03-03'))->toBe($expected);
})->with([
    'a manager of every submission'        => [fn () => new SubmissionAccessScope(1, true), ['2001-03-01' => 2, '2001-03-02' => 1]],
    'a member of the team'                 => [fn () => new SubmissionAccessScope(987654, false, ['cx-figures-team']), ['2001-03-01' => 1, '2001-03-02' => 1]],
    'a member with flow submissions only'  => [fn () => new SubmissionAccessScope(987654, false, ['cx-figures-team'], flowsOnly: true), ['2001-03-02' => 1]],
    'somebody else'                        => [fn () => new SubmissionAccessScope(987654, false, ['cx-other-team']), []],
]);

it('counts a submission near midnight on the day it was at the site', function () {
    $zone = static fn (): string => 'Africa/Cairo';
    add_filter('pre_option_timezone_string', $zone);
    try {
        $this->stored[] = (int) wp_insert_post([
            'post_type'     => 'corex_submission',
            'post_status'   => 'private',
            'post_title'    => 'Overview figures',
            // Half past midnight in Cairo, still the day before in UTC.
            'post_date_gmt' => '2001-03-01 22:30:00',
            'meta_input'    => ['corex_form_slug' => 'cx-figures'],
        ]);
    } finally {
        remove_filter('pre_option_timezone_string', $zone);
    }

    expect($this->reader->countByDay(new SubmissionAccessScope(1, true), '2001-03-01', '2001-03-04'))
        ->toBe(['2001-03-02' => 1]);
});

it('counts one form when it is asked for one', function () {
    ($this->store)('2001-03-01 09:00:00');
    ($this->store)('2001-03-01 09:00:00', ['corex_form_slug' => "cx-o'ther"]);

    $everything = new SubmissionAccessScope(1, true);

    expect($this->reader->countByDay($everything, '2001-03-01', '2001-03-02', "cx-o'ther"))->toBe(['2001-03-01' => 1])
        ->and($this->reader->countByDay($everything, '2001-03-01', '2001-03-02', 'cx-none'))->toBe([]);
});

it('counts by form, most first', function (SubmissionAccessScope $scope, array $expected) {
    ($this->store)('2001-03-01 09:00:00', FIGURES_TEAM);
    ($this->store)('2001-03-01 09:00:00', ['corex_form_slug' => 'cx-busy']);
    ($this->store)('2001-03-02 09:00:00', ['corex_form_slug' => 'cx-busy'] + FIGURES_TEAM);
    ($this->store)('2001-03-02 09:00:00', ['corex_form_slug' => 'cx-busy', 'corex_is_test' => '1'] + FIGURES_TEAM);
    ($this->store)('2001-03-03 09:00:00', ['corex_form_slug' => 'cx-busy'] + FIGURES_TEAM);

    expect($this->reader->countByForm($scope, '2001-03-01', '2001-03-03'))->toBe($expected);
})->with([
    'a manager of every submission' => [fn () => new SubmissionAccessScope(1, true), ['cx-busy' => 2, 'cx-figures' => 1]],
    'a member of the team'          => [fn () => new SubmissionAccessScope(987654, false, ['cx-figures-team']), ['cx-busy' => 1, 'cx-figures' => 1]],
]);

it('counts the open submissions from before a moment, and those nobody owns', function (SubmissionAccessScope $scope, array $expected) {
    ($this->store)('2001-03-01 09:00:00');
    ($this->store)('2001-03-01 09:00:00', ['corex_submission_status' => 'new', 'corex_owner_type' => 'none', 'corex_owner_key' => '']);
    ($this->store)('2001-03-01 09:00:00', FIGURES_TEAM + ['corex_submission_status' => 'in_progress']);
    foreach (['closed', 'archived', 'spam'] as $settled) {
        ($this->store)('2001-03-01 09:00:00', ['corex_submission_status' => $settled]);
    }
    ($this->store)('2001-03-01 09:00:00', ['corex_is_test' => '1']);
    ($this->store)('2001-03-01 09:00:00', [], 'trash');
    ($this->store)('2001-03-03 09:00:01');

    // Nothing real is this old, so what these tests stored is all there is.
    expect($this->reader->countWaiting($scope, '2001-03-03 09:00:00'))->toBe($expected);
})->with([
    'a manager of every submission' => [fn () => new SubmissionAccessScope(1, true), ['total' => 3, 'unowned' => 2]],
    'a member of the team'          => [fn () => new SubmissionAccessScope(987654, false, ['cx-figures-team']), ['total' => 1, 'unowned' => 0]],
    'somebody else'                 => [fn () => new SubmissionAccessScope(987654, false, ['cx-other-team']), ['total' => 0, 'unowned' => 0]],
]);

it('says the first submission kept, and how many of the days asked for are in the trash', function () {
    $form = ['corex_form_slug' => 'cx-kept'];
    ($this->store)('2001-03-01 23:30:00', $form + ['corex_is_test' => '1']);
    ($this->store)('2001-03-02 23:30:00', $form);
    ($this->store)('2001-03-05 09:00:00', $form, 'trash');
    ($this->store)('2001-03-09 09:00:00', $form, 'trash');
    ($this->store)('2001-03-09 09:00:00', $form + ['corex_is_test' => '1'], 'trash');

    $everything = new SubmissionAccessScope(1, true);

    expect($this->reader->kept($everything, '2001-03-08', 'cx-kept'))->toBe(['first' => '2001-03-02', 'trashed' => 1])
        ->and($this->reader->kept($everything, '2001-03-08', 'cx-none'))->toBe(['first' => null, 'trashed' => 0]);
});

it('asks one question of each count, and joins no submission with all of its fields', function () {
    global $wpdb;

    $asked  = [];
    $record = static function (string $sql) use (&$asked): string {
        $asked[] = $sql;

        return $sql;
    };
    $scope = new SubmissionAccessScope(987654, false, ['cx-figures-team'], ['editor'], flowsOnly: true);
    add_filter('query', $record);
    $this->reader->countByDay($scope, '2001-03-01', '2001-03-03', 'cx-figures');
    $this->reader->countWaiting($scope, '2001-03-03 09:00:00');
    $this->reader->kept($scope, '2001-03-01', 'cx-figures');
    $this->reader->countByForm($scope, '2001-03-01', '2001-03-03');
    remove_filter('query', $record);

    // A field a count needs is joined as one value for each submission, read by the field's name.
    expect($asked)->toHaveCount(4);
    foreach ($asked as $sql) {
        expect($sql)->toMatch('/FROM ' . $wpdb->posts . '( LEFT JOIN \\(SELECT post_id, .+ GROUP BY post_id\\) field ON field\\.post_id = ' . $wpdb->posts . '\\.ID)?\\s+WHERE/');
    }
});
