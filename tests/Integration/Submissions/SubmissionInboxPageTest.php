<?php

/**
 * What the inbox is told beside its rows (spec 133, user story 3 and US-INB-01): the counts, the
 * owners to filter by and to give work to, each owner's name and the message, on real records and
 * within what the person can see.
 *
 * @package Corex\Tests\Integration\Submissions
 */

declare(strict_types=1);

use Corex\Boot;
use Corex\Config\Data\WpSubmissionsReader;
use Corex\Config\Submissions\SubmissionAccessScope;
use Corex\Config\Submissions\SubmissionCounts;
use Corex\Config\Submissions\SubmissionFigures;
use Corex\Config\Submissions\SubmissionInboxPage;
use Corex\Config\Submissions\SubmissionInboxQuery;
use Corex\Config\Submissions\SubmissionOwnerChoices;
use Corex\Config\Submissions\SubmissionOwnerDirectory;
use Corex\Config\Submissions\UnreadSubmissions;

beforeEach(function () {
    $this->container = Boot::app()->container();
    $this->reader = new WpSubmissionsReader();
    $this->stored = [];
    $this->people = [];
    $this->store = function (array $meta, string $status = 'private', string $form = 'cx-page'): int {
        return $this->stored[] = (int) wp_insert_post([
            'post_type' => 'corex_submission',
            'post_status' => $status,
            'post_title' => 'Inbox page',
            'meta_input' => $meta + ['corex_form_slug' => $form],
        ]);
    };
    $this->person = function (string $name, string $role = 'subscriber'): int {
        $login = 'cx-' . strtolower(wp_generate_password(10, false));

        return $this->people[] = (int) wp_insert_user([
            'user_login' => $login,
            'user_pass' => wp_generate_password(),
            'user_email' => $login . '@example.com',
            'display_name' => $name,
            'role' => $role,
        ]);
    };
});

afterEach(function () {
    remove_filter('corex_submission_assigned_access', '__return_true');
    wp_set_current_user(0);
    foreach ($this->stored as $id) {
        wp_delete_post($id, true);
    }
    require_once ABSPATH . 'wp-admin/includes/user.php';
    foreach ($this->people as $id) {
        wp_delete_user($id);
    }
});

function ownedByUser(int $id): array
{
    return ['corex_owner_type' => 'user', 'corex_owner_key' => (string) $id];
}

/** The counts of a scope, as numbers: open, unread, arrived. */
function inboxFigures(SubmissionAccessScope $scope): array
{
    preg_match_all('/\d[\d,]*/', Boot::app()->container()->make(SubmissionCounts::class)->of($scope)['line'], $found);
    [$open, $unread, $arrived] = array_map(static fn (string $number): int => (int) str_replace(',', '', $number), $found[0]);

    return [$open, $unread, $arrived];
}

it('US3: counts what is open, unread and new in 30 days, within what the person sees', function (string $who, array $expected) {
    $member = ($this->person)('Mona Member');
    $scope = match ($who) {
        'manager' => new SubmissionAccessScope(1, true),
        'assigned' => new SubmissionAccessScope($member, false),
        'nobody' => new SubmissionAccessScope(987654, false),
    };
    $before = inboxFigures($scope);
    $read = ['corex_read_at' => '2026-12-01T10:00:00+00:00'];

    ($this->store)([]);
    ($this->store)(ownedByUser($member) + ['corex_submission_status' => 'in_progress'] + $read);
    ($this->store)(ownedByUser($member) + ['corex_submission_status' => 'closed'] + $read);
    // Neither a test nor what is in the trash is counted.
    ($this->store)(ownedByUser($member) + ['corex_is_test' => '1']);
    ($this->store)(ownedByUser($member), 'trash');

    // The last number of the sentence is the period's own 30.
    $after = inboxFigures($scope);
    expect(array_map(static fn (int $now, int $then): int => $now - $then, $after, $before))->toBe($expected);
})->with([
    'a manager' => ['manager', [2, 1, 3]],
    'a person with an assigned inbox' => ['assigned', [1, 0, 2]],
    'somebody with nothing' => ['nobody', [0, 0, 0]],
]);

it('US3: leaves out a count that failed and never says zero for it', function (bool $figuresFail, bool $unreadFails, string $line, ?int $unread) {
    $figures = new class ($figuresFail) implements SubmissionFigures {
        public function __construct(private bool $fail)
        {
        }

        public function countByDay(SubmissionAccessScope $scope, string $from, string $before, string $form = ''): array
        {
            return $this->fail ? throw new RuntimeException('no database') : ['2026-12-20' => 1200, '2026-12-21' => 23];
        }

        public function countByForm(SubmissionAccessScope $scope, string $from, string $before): array
        {
            return [];
        }

        public function countWaiting(SubmissionAccessScope $scope, string $before): array
        {
            return $this->fail ? throw new RuntimeException('no database') : ['total' => 12, 'unowned' => 0];
        }

        public function kept(SubmissionAccessScope $scope, string $from, string $form = ''): array
        {
            return [];
        }
    };
    $unreadCount = new class ($unreadFails) implements UnreadSubmissions {
        public function __construct(private bool $fail)
        {
        }

        public function countUnread(SubmissionAccessScope $scope): int
        {
            return $this->fail ? throw new RuntimeException('no database') : 3;
        }
    };

    expect((new SubmissionCounts($figures, $unreadCount))->of(new SubmissionAccessScope(1, true)))
        ->toBe(['line' => $line, 'unread' => $unread]);
})->with([
    'none failed' => [false, false, '12 open, 3 unread. 1,223 arrived in the last 30 days.', 3],
    'unread failed' => [false, true, '12 open. 1,223 arrived in the last 30 days.', null],
    'the figures failed' => [true, false, '3 unread.', 3],
    'all failed' => [true, true, '', null],
]);

it('US-INB-01: offers the owners of what the person can see, by name, and no other', function () {
    $mine = ($this->person)('Mona Member');
    $other = ($this->person)('Omar Other');
    $gone = ($this->person)('Gone Person');
    ($this->store)(ownedByUser($mine));
    ($this->store)(ownedByUser($other));
    ($this->store)(['corex_owner_type' => 'role', 'corex_owner_key' => 'editor']);
    ($this->store)(['corex_owner_type' => 'team', 'corex_owner_key' => 'cx-no-such-team']);
    ($this->store)(ownedByUser($gone));
    require_once ABSPATH . 'wp-admin/includes/user.php';
    wp_delete_user($gone);
    $choices = $this->container->make(SubmissionOwnerChoices::class);

    $manager = array_column($choices->toFilterBy(new SubmissionAccessScope(1, true)), 'label', 'value');
    $assigned = array_column($choices->toFilterBy(new SubmissionAccessScope($mine, false)), 'label', 'value');
    $editor = array_column($choices->toFilterBy(new SubmissionAccessScope($mine, false, [], ['editor'])), 'label', 'value');

    expect(array_slice($manager, 0, 3, true))->toBe([
        'user:1' => 'Assigned to me',
        'none' => 'Unassigned',
        'flow_owner' => 'Form owner (not set)',
    ])
        ->and($manager)->toMatchArray([
            'user:' . $mine => 'Mona Member',
            'user:' . $other => 'Omar Other',
            'user:' . $gone => 'Former user',
            'role:editor' => 'Editor (role)',
            'team:cx-no-such-team' => 'Unnamed team (team)',
        ])
        ->and($assigned)->toBe(['user:' . $mine => 'Assigned to me'])
        ->and($editor)->toBe(['user:' . $mine => 'Assigned to me', 'role:editor' => 'Editor (role)']);
});

it('US-INB-01: offers an assigned-only person with flow submissions only the owners of those', function () {
    $mine = ($this->person)('Mona Member');
    ($this->store)(['corex_owner_type' => 'role', 'corex_owner_key' => 'editor']);
    $scope = new SubmissionAccessScope($mine, false, [], ['editor'], flowsOnly: true);

    expect($this->reader->ownersIn($scope))->toBe([]);

    ($this->store)(['corex_owner_type' => 'role', 'corex_owner_key' => 'editor', 'corex_flow_id' => 90]);

    expect($this->reader->ownersIn($scope))->toBe([['type' => 'role', 'key' => 'editor']]);
});

it('US-INB-01: each choice finds exactly the submissions with that owner', function () {
    $person = ($this->person)('Mona Member');
    $form = 'cx-owner-filter';
    $made = [
        'none' => [
            ($this->store)([], form: $form),
            ($this->store)(['corex_owner_type' => 'none', 'corex_owner_key' => ''], form: $form),
        ],
        'flow_owner' => [($this->store)(['corex_owner_type' => 'flow_owner', 'corex_owner_key' => ''], form: $form)],
        'user:' . $person => [($this->store)(ownedByUser($person), form: $form)],
        'role:editor' => [($this->store)(['corex_owner_type' => 'role', 'corex_owner_key' => 'editor'], form: $form)],
    ];

    foreach ($made as $owner => $ids) {
        $page = $this->reader->queryInbox(
            SubmissionInboxQuery::from(['flow' => 'slug:' . $form, 'owner' => $owner]),
            new SubmissionAccessScope(1, true),
        );
        expect(array_column($page['items'], 'id'))->toEqualCanonicalizing($ids);
    }

    // Nothing without an owner is anybody's, so an assigned inbox finds none of them.
    expect($this->reader->queryInbox(
        SubmissionInboxQuery::from(['flow' => 'slug:' . $form, 'owner' => 'none']),
        new SubmissionAccessScope($person, false),
    )['total'])->toBe(0);
});

it('US-INB-01: gives work to anybody for a manager, and to their own teams and roles for another', function () {
    $choices = $this->container->make(SubmissionOwnerChoices::class);
    $manager = array_column($choices->toAssignTo(new SubmissionAccessScope(1, true)), 'value');
    $member = array_column($choices->toAssignTo(new SubmissionAccessScope(987654, false, [], ['editor'])), 'value');

    expect($manager)->toContain('user:1', 'none', 'role:editor', 'role:administrator')
        ->and(array_count_values($manager)['user:1'])->toBe(1)
        ->and($member)->toContain('user:987654', 'role:editor')
        ->and($member)->not->toContain('role:administrator');
});

it('US-INB-01: offers the people whose inbox holds what is assigned to them, beside the managers', function () {
    $teams = $this->container->make(\Corex\Forms\Routing\Teams\TeamService::class);
    $member = ($this->person)('Cx Team Member');
    $worker = ($this->person)('Cx Has Work');
    $other = ($this->person)('Cx Has Nothing');
    $team = $teams->create('Cx offered team', [$member]);
    ($this->store)(ownedByUser($worker) + ['corex_flow_id' => 987654]);
    ($this->store)(ownedByUser($other));
    $choices = $this->container->make(SubmissionOwnerChoices::class);
    $scope = new SubmissionAccessScope(1, true);

    try {
        $bulk = $choices->toAssignTo($scope);
        $panel = $choices->toOwn($scope);
    } finally {
        $teams->delete($team->key);
    }

    expect(array_column($bulk, 'value'))->toContain('user:' . $member, 'user:' . $worker)
        ->not->toContain('user:' . $other)
        ->and($panel[0])->toBe(['value' => 'none', 'label' => 'Unassigned'])
        ->and(array_column($panel, 'label', 'value')['user:1'])->toBe(get_userdata(1)->display_name);
    $sorted = static function (array $values): array {
        sort($values);

        return $values;
    };
    expect($sorted(array_column($panel, 'value')))->toBe($sorted(array_column($bulk, 'value')));
});

/** Runs what is given with one of WordPress's own hooks breaking a query. */
function withABrokenQuery(string $hook, callable $break, callable $read): mixed
{
    global $wpdb;
    $shown = $wpdb->suppress_errors(true);
    add_filter($hook, $break);
    try {
        return $read();
    } finally {
        remove_filter($hook, $break);
        $wpdb->suppress_errors($shown);
    }
}

it('says the submissions could not be read only when it was their own query that failed', function () {
    ($this->store)([]);
    $scope = new SubmissionAccessScope(1, true);
    $read = fn (): array => $this->reader->queryInbox(SubmissionInboxQuery::from([]), $scope);
    $another = static function (array $posts): array {
        $GLOBALS['wpdb']->query('SELECT nothing FROM a_table_of_another_plugin');

        return $posts;
    };

    expect(withABrokenQuery('the_posts', $another, $read)['items'])->not->toBeEmpty()
        ->and(fn () => withABrokenQuery('posts_request', static fn (string $sql): string => str_replace('SELECT', 'SELECTED', $sql), $read))
        ->toThrow(Corex\Config\Submissions\SubmissionsNotRead::class);
});

it('keeps the rows when the owners to filter by could not be read', function () {
    ($this->store)([]);
    $admin = (int) get_users(['role' => 'administrator', 'fields' => 'ID', 'number' => 1])[0];
    wp_set_current_user($admin);
    $page = withABrokenQuery(
        'query',
        static fn (string $sql): string => str_replace('SELECT DISTINCT held.owner_type', 'SELECTED held.owner_type', $sql),
        fn (): array => $this->container->make(SubmissionInboxPage::class)->page($admin, SubmissionInboxQuery::from([])),
    );

    expect($page['items'])->not->toBeEmpty()
        ->and(array_column($page['owners'], 'value'))->toBe(["user:{$admin}", 'none', 'flow_owner']);
});

it('shows a restricted note and its line in the history only to who may read it', function () {
    $id = ($this->store)([
        'corex_submission_notes' => [
            ['id' => 1, 'author_id' => 1, 'body' => 'For everybody', 'visibility' => 'team'],
            ['id' => 2, 'author_id' => 1, 'body' => 'For a few', 'visibility' => 'restricted'],
        ],
        'corex_submission_timeline' => [
            ['id' => 1, 'stage' => 'note', 'outcome' => 'success', 'summary' => ['note_id' => 1, 'visibility' => 'team', 'actor_id' => 1], 'created_at' => '2026-10-01T10:00:00+00:00'],
            ['id' => 2, 'stage' => 'note', 'outcome' => 'success', 'summary' => ['note_id' => 2, 'visibility' => 'restricted', 'actor_id' => 1], 'created_at' => '2026-10-01T11:00:00+00:00'],
        ],
    ]);
    $linesFor = fn (bool $restricted): array => array_column(
        $this->reader->findInbox($id, new SubmissionAccessScope(1, true, canViewRestrictedNotes: $restricted))['timeline'],
        'id',
    );

    expect($linesFor(true))->toBe([1, 2])->and($linesFor(false))->toBe([1]);
});

it('US3: names each owner in words and never by a type or a key', function (string $type, string $key, string $name) {
    expect($this->container->make(SubmissionOwnerDirectory::class)->nameOf($type, $key))->toBe($name);
})->with([
    'nobody' => ['none', '', 'Unassigned'],
    'a form owner' => ['flow_owner', '', 'Form owner (not set)'],
    'an account that is gone' => ['user', '99887766', 'Former user'],
    'a role' => ['role', 'editor', 'Editor'],
    'a role that is gone' => ['role', 'cx_gone', 'Former role'],
    'a team that is gone' => ['team', 'cx-gone', 'Unnamed team'],
]);

it('US3: answers each row with its message and its owner, and keeps every field of before', function () {
    global $wpdb;

    $manager = ($this->person)('Mona Manager', 'administrator');
    foreach (range(1, 6) as $at) {
        ($this->store)(ownedByUser(($this->person)('Owner ' . $at)) + [
            'corex_values_json' => ['name' => 'Sam', 'message' => '<b>Hello</b> ' . $at],
        ]);
    }
    wp_set_current_user($manager);
    $page = $this->container->make(SubmissionInboxPage::class);
    $ask = SubmissionInboxQuery::from(['flow' => 'slug:cx-page']);
    $first = SubmissionInboxQuery::from(['flow' => 'slug:cx-page', 'per_page' => 1]);

    $queriesFor = function (SubmissionInboxQuery $query) use ($page, $manager, $wpdb): array {
        wp_cache_flush();
        $page->page($manager, $query);
        wp_cache_flush();
        $before = $wpdb->num_queries;
        $answer = $page->page($manager, $query);

        return [$wpdb->num_queries - $before, $answer];
    };
    [$forOne] = $queriesFor($first);
    [$forSix, $answer] = $queriesFor($ask);
    $names = array_column($answer['items'], 'owner_name');

    expect($answer)->toHaveKeys(['items', 'total', 'page', 'per_page', 'can_delete_permanently', 'trash_days', 'counts', 'owners', 'assignable'])
        ->and($answer['items'][0])->toHaveKeys(['owner_type', 'owner_key', 'delivery', 'values', 'created_at'])
        ->and($names)->toEqualCanonicalizing(array_map(static fn (int $at): string => 'Owner ' . $at, range(1, 6)))
        // As it was written: the client prints it as text.
        ->and($answer['items'][0]['message'])->toStartWith('<b>Hello</b>')
        // No query for a row.
        ->and($forSix)->toBeLessThanOrEqual($forOne);
});

it('US3: refuses whoever has no inbox', function () {
    $this->container->make(SubmissionInboxPage::class)->page(($this->person)('Nobody'), SubmissionInboxQuery::from([]));
})->throws(Exception::class);

it('US3: gives an assigned-only person their own rows, counts and owners', function () {
    $mine = ($this->person)('Mona Member');
    ($this->store)(ownedByUser($mine) + ['corex_flow_id' => 90]);
    ($this->store)(ownedByUser(1) + ['corex_flow_id' => 90]);
    wp_set_current_user($mine);
    add_filter('corex_submission_assigned_access', '__return_true');
    $answer = $this->container->make(SubmissionInboxPage::class)->page($mine, SubmissionInboxQuery::from([]));

    expect(array_column($answer['items'], 'owner_name'))->toBe(['Mona Member'])
        ->and($answer['counts'])->toBe(['line' => '1 open, 1 unread. 1 arrived in the last 30 days.', 'unread' => 1])
        ->and($answer['owners'])->toBe([['value' => 'user:' . $mine, 'label' => 'Assigned to me']]);
});
