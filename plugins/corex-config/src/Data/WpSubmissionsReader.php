<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Data;

defined('ABSPATH') || exit;

use Corex\Config\Submissions\SubmissionAccessScope;
use Corex\Config\Submissions\SubmissionExportSource;
use Corex\Config\Submissions\SubmissionFigures;
use Corex\Config\Submissions\SubmissionOwnerReader;
use Corex\Config\Submissions\SubmissionInboxQuery;
use Corex\Config\Submissions\SubmissionWorkflowStore;
use Corex\Config\Submissions\SubmissionsNotRead;
use Corex\Config\Submissions\UnreadSubmissions;
use Corex\Config\Retention\AnonymizedMeta;
use Corex\Config\Retention\SubmissionRetentionStore;
use DomainException;
use WP_Query;

/**
 * The WordPress boundary for reading form submissions: queries `corex_submission` posts
 * (newest first, paginated) and reads their `corex_form_slug` + `corex_field_*` meta. The
 * row-shaping lives in SubmissionsSource; this is the only class here that touches WP_Query.
 */
final class WpSubmissionsReader implements SubmissionsReader, SubmissionWorkflowStore, SubmissionExportSource, SubmissionRetentionStore, UnreadSubmissions, SubmissionFigures, SubmissionOwnerReader
{
    /**
     * The answers a row reads the sender from when the submission holds no projection of them:
     * a form defined in code stores its answers and nothing else. The search looks in the same
     * answers, so what a row shows is what finds it.
     */
    private const NAME_ANSWERS = ['name', 'full_name', 'first_name'];
    private const EMAIL_ANSWERS = ['email', 'email_address'];

    /** A submission somebody sent: a form defined in code writes no field that says so. */
    private const NOT_A_TEST = ['corex_is_test' => ['0']];

    /** Marking a submission unread empties the field; one never opened has none. */
    private const NOT_READ = ['corex_read_at' => ['']];

    /**
     * @return list<array{id:int,date:string,form:string,fields:array<string,mixed>}>
     */
    public function page(int $page, int $perPage): array
    {
        $query = $this->found([
            'post_type'      => 'corex_submission',
            'post_status'    => 'private',
            'posts_per_page' => min(max($perPage, 1), 100),
            'paged'          => max($page, 1),
            'orderby'        => 'date',
            'order'          => 'DESC',
            'no_found_rows'  => false,
        ], $this->noOtherValue(self::NOT_A_TEST));

        $rows = [];
        foreach ($query->posts as $post) {
            $meta   = get_post_meta($post->ID);
            $fields = [];
            foreach ($meta as $key => $value) {
                if (str_starts_with($key, 'corex_field_')) {
                    $fields[substr($key, strlen('corex_field_'))] = maybe_unserialize($value[0] ?? '');
                }
            }

            $rows[] = [
                'id'     => (int) $post->ID,
                'date'   => (string) $post->post_date,
                'form'   => (string) ($meta['corex_form_slug'][0] ?? ''),
                'fields' => $fields,
            ];
        }

        return $rows;
    }

    public function total(): int
    {
        $query = $this->found([
            'post_type'      => 'corex_submission',
            'post_status'    => 'private',
            'posts_per_page' => 1,
            'fields'         => 'ids',
        ], $this->noOtherValue(self::NOT_A_TEST));

        return (int) $query->found_posts;
    }

    public function archiveForRetention(int $id): bool
    {
        if (get_post_type($id) !== 'corex_submission') {
            return false;
        }
        update_post_meta($id, 'corex_submission_status', 'archived');
        update_post_meta($id, 'corex_retention_state', 'archived');
        update_post_meta($id, 'corex_submission_updated_at', gmdate(DATE_ATOM));
        $this->appendRetentionEvent($id, 'archived');

        return true;
    }

    /**
     * Removes everything CoreX stores on the submission but what {@see AnonymizedMeta} keeps: the
     * answers and every copy of them, the hidden fields, campaign data and consent, the notes, the
     * replies and the free text of the history (spec 105, FR-024 and FR-024a). What another plugin
     * stored on it is left alone. Its files and the records of its emails are not here: they go
     * first ({@see \Corex\Config\Submissions\SubmissionAnonymizer}).
     */
    public function anonymizeForRetention(int $id): bool
    {
        if (get_post_type($id) !== 'corex_submission') {
            return false;
        }
        $this->keepOnly($id, AnonymizedMeta::of($this->corexMeta($id)));
        update_post_meta($id, 'corex_values_json', ['anonymized' => true]);
        update_post_meta($id, 'corex_retention_state', 'anonymized');
        update_post_meta($id, 'corex_submission_updated_at', gmdate(DATE_ATOM));
        wp_update_post(['ID' => $id, 'post_title' => sprintf('Anonymized submission #%d', $id)]);
        $this->appendRetentionEvent($id, 'anonymized');

        return true;
    }

    /** @return array<string,mixed> what CoreX stores on the submission, each key's first value */
    private function corexMeta(int $id): array
    {
        $stored = array_filter(get_post_meta($id), AnonymizedMeta::isCorex(...), ARRAY_FILTER_USE_KEY);

        return array_map(static fn (array $values): mixed => maybe_unserialize($values[0] ?? ''), $stored);
    }

    /** @param array<string,mixed> $left what stays of CoreX's data on the submission, by key */
    private function keepOnly(int $id, array $left): void
    {
        foreach (array_keys($this->corexMeta($id)) as $key) {
            // WordPress takes a level of slashes off a key and a value on their way in. A key kept
            // is written again even when it reads the same, so a second row of it says the same too.
            if (! array_key_exists($key, $left)) {
                delete_post_meta($id, wp_slash($key));
            } else {
                update_post_meta($id, $key, wp_slash($left[$key]));
            }
        }
    }

    /**
     * @return list<array{id:int,date:string,form:string,fields:array<string,mixed>}>
     */
    public function query(DataQuery $query): array
    {
        $found = $this->found($this->args($query, false), $this->noOtherValue(self::NOT_A_TEST));

        $rows = [];
        foreach (self::thePostsOf($found) as $post) {
            $rows[] = $this->shape($post);
        }

        return $rows;
    }

    /**
     * The posts a query found that are still there.
     *
     * WordPress finds the ids of a page and then reads each post. One deleted between the two,
     * by a colleague or by retention, is handed back as nothing where a post was. The list
     * then answered with an error for everybody loading it at that moment: it is a page with
     * one row fewer.
     *
     * @return list<\WP_Post>
     */
    private static function thePostsOf(WP_Query $found): array
    {
        return array_values(array_filter($found->posts, static fn (mixed $post): bool => $post instanceof \WP_Post));
    }

    public function count(DataQuery $query): int
    {
        $args                   = $this->args($query, true);
        $args['fields']         = 'ids';
        $args['posts_per_page'] = 1;

        return (int) $this->found($args, $this->noOtherValue(self::NOT_A_TEST))->found_posts;
    }

    /**
     * @return array{id:int,date:string,form:string,fields:array<string,mixed>}|null
     */
    public function find(int $id): ?array
    {
        $post = get_post($id);

        if ($post === null || $post->post_type !== 'corex_submission') {
            return null;
        }

        return $this->shape($post);
    }

    /**
     * @return list<string>
     */
    public function fieldKeys(int $sample): array
    {
        $query = $this->found([
            'post_type'      => 'corex_submission',
            'post_status'    => 'private',
            'posts_per_page' => min(max($sample, 1), 100),
            'orderby'        => 'date',
            'order'          => 'DESC',
            'fields'         => 'ids',
            'no_found_rows'  => true,
        ], $this->noOtherValue(self::NOT_A_TEST));

        // One query for every sampled submission's meta, where reading each in turn was one query
        // each. A query for ids alone does not load meta, and an export asks for these keys with
        // every batch it writes.
        update_postmeta_cache($query->posts);

        $keys = [];
        foreach ($query->posts as $id) {
            foreach (array_keys(get_post_meta((int) $id)) as $metaKey) {
                if (str_starts_with((string) $metaKey, 'corex_field_')) {
                    $keys[substr((string) $metaKey, strlen('corex_field_'))] = true;
                }
            }
        }

        return array_keys($keys);
    }

    /**
     * @return array<string,int>
     */
    public function dailyCounts(int $days): array
    {
        global $wpdb;

        $since = gmdate('Y-m-d 00:00:00', time() - (max($days, 1) - 1) * DAY_IN_SECONDS);

        /** @var list<array{d:string,c:string}> $rows */
        $rows = $wpdb->get_results(
            $wpdb->prepare(
                "SELECT DATE(p.post_date) AS d, COUNT(*) AS c FROM {$wpdb->posts} p"
                . ' WHERE p.post_type = %s AND p.post_status = %s AND p.post_date >= %s'
                . " AND NOT EXISTS (SELECT 1 FROM {$wpdb->postmeta} pm"
                . " WHERE pm.post_id = p.ID AND pm.meta_key = 'corex_is_test' AND pm.meta_value = '1')"
                . ' GROUP BY DATE(p.post_date)',
                'corex_submission',
                'private',
                $since,
            ),
            ARRAY_A,
        ) ?: [];

        $counts = [];
        foreach ($rows as $row) {
            $counts[(string) $row['d']] = (int) $row['c'];
        }

        return $counts;
    }

    public function queryInbox(SubmissionInboxQuery $query, SubmissionAccessScope $scope): array
    {
        $found = $this->found($this->inboxArgs($query), [
            ...$this->noOtherValue($this->inboxFields($query)),
            ...$this->ownedBy($query->owner),
            ...$this->scopeConditions($scope),
        ]);

        return [
            'items' => array_map(
                fn (\WP_Post $post): array => $this->shapeInbox($post, $scope->canViewRestrictedNotes),
                self::thePostsOf($found),
            ),
            'total' => (int) $found->found_posts,
        ];
    }

    /**
     * The total {@see queryInbox()} gives for unread submissions, without reading one of them.
     */
    public function countUnread(SubmissionAccessScope $scope): int
    {
        global $wpdb;

        [$row] = $this->figures("SELECT COUNT(*) AS total FROM {$wpdb->posts} WHERE " . implode(' AND ', [
            "post_type = 'corex_submission'",
            "post_status = 'private'",
            ...$this->noOtherValue(self::NOT_A_TEST + self::NOT_READ),
            ...$this->scopeConditions($scope),
        ]));

        return (int) $row['total'];
    }

    public function countByDay(SubmissionAccessScope $scope, string $from, string $before, string $form = ''): array
    {
        global $wpdb;

        $rows = $this->figures("SELECT DATE(post_date) AS counted, COUNT(*) AS total FROM {$wpdb->posts} WHERE " . implode(' AND ', [
            "post_status = 'private'",
            $wpdb->prepare('post_date >= %s AND post_date < %s', $from, $before),
            ...$this->figureConditions($scope, $form),
        ]) . ' GROUP BY DATE(post_date) ORDER BY counted');

        return array_map('intval', array_column($rows, 'total', 'counted'));
    }

    public function countByForm(SubmissionAccessScope $scope, string $from, string $before): array
    {
        global $wpdb;

        $rows = $this->figures("SELECT COALESCE(field.value, '') AS counted, COUNT(*) AS total FROM {$wpdb->posts}"
            . $this->withField('corex_form_slug') . ' WHERE ' . implode(' AND ', [
                "post_status = 'private'",
                $wpdb->prepare('post_date >= %s AND post_date < %s', $from, $before),
                ...$this->figureConditions($scope),
            ]) . ' GROUP BY counted ORDER BY total DESC, counted ASC');

        return array_map('intval', array_column($rows, 'total', 'counted'));
    }

    public function countWaiting(SubmissionAccessScope $scope, string $before): array
    {
        global $wpdb;

        $open  = ['corex_submission_status' => SubmissionInboxQuery::OPEN_STATUSES];
        [$row] = $this->figures("SELECT COUNT(*) AS total, SUM(COALESCE(field.value, '') IN ('', 'none')) AS unowned"
            . " FROM {$wpdb->posts}" . $this->withField('corex_owner_type') . ' WHERE ' . implode(' AND ', [
                "post_type = 'corex_submission'",
                "post_status = 'private'",
                $wpdb->prepare('post_date < %s', $before),
                ...$this->noOtherValue(self::NOT_A_TEST + $open),
                ...$this->scopeConditions($scope),
            ]));

        return ['total' => (int) $row['total'], 'unowned' => (int) $row['unowned']];
    }

    public function kept(SubmissionAccessScope $scope, string $from, string $form = ''): array
    {
        global $wpdb;

        [$row] = $this->figures('SELECT DATE(MIN(post_date)) AS first, '
            . $wpdb->prepare("SUM(post_status = 'trash' AND post_date >= %s) AS trashed", $from)
            . " FROM {$wpdb->posts} WHERE " . implode(' AND ', [
                "post_status IN ('private', 'trash')",
                ...$this->figureConditions($scope, $form),
            ]));

        return ['first' => $row['first'] === null ? null : (string) $row['first'], 'trashed' => (int) $row['trashed']];
    }

    /**
     * A field beside each submission, as `field.value`, null where it has none. It is read once for
     * all of them and by its name, never by going through the fields of one submission after another,
     * which took ten times as long with 2,000 submissions of 24 fields. One value for each, cut to
     * the length of a slug, so nothing is counted twice and the database groups it in memory.
     */
    private function withField(string $key): string
    {
        global $wpdb;

        return $wpdb->prepare(
            " LEFT JOIN (SELECT post_id, MIN(LEFT(meta_value, 200)) AS value FROM {$wpdb->postmeta}"
            . " WHERE meta_key = %s GROUP BY post_id) field ON field.post_id = {$wpdb->posts}.ID",
            $key,
        );
    }

    /**
     * The submissions the Overview counts. Spam is left out here and not by the Inbox's whole list,
     * which shows a submission marked as spam with its status: the Inbox leaves it out of what is
     * open, and a chart of what people sent has the same reason to.
     *
     * @return list<string> prepared SQL conditions on the posts table
     */
    private function figureConditions(SubmissionAccessScope $scope, string $form = ''): array
    {
        global $wpdb;

        $holds = "EXISTS (SELECT 1 FROM {$wpdb->postmeta} held WHERE held.post_id = {$wpdb->posts}.ID"
            . ' AND held.meta_key = %s AND held.meta_value = %s)';

        return [
            "post_type = 'corex_submission'",
            ...$this->noOtherValue(self::NOT_A_TEST),
            $wpdb->prepare('NOT ' . $holds, 'corex_submission_status', 'spam'),
            ...($form === '' ? [] : [$wpdb->prepare($holds, 'corex_form_slug', $form)]),
            ...$this->scopeConditions($scope),
        ];
    }

    /**
     * The rows of a count. One the database refused is an error and never a zero, which a chart
     * would draw as a quiet month.
     *
     * @param string $sql prepared
     *
     * @return list<array<string,string|null>>
     */
    private function figures(string $sql): array
    {
        global $wpdb;

        $rows = $wpdb->get_results($sql, ARRAY_A);
        if (! is_array($rows) || $wpdb->last_error !== '') {
            throw new SubmissionsNotRead('CoreX could not count the submissions.');
        }

        return $rows;
    }

    public function findInbox(int $id, SubmissionAccessScope $scope): ?array
    {
        $post = get_post($id);
        // A trashed submission can be read, and found here to be restored. Whatever changes one
        // asks findWorkflow(), which answers only for a submission that is in the inbox.
        if (! $post instanceof \WP_Post || $post->post_type !== 'corex_submission'
            || ! in_array($post->post_status, ['private', 'trash'], true)) {
            return null;
        }

        $record = $this->shapeInbox($post, $scope->canViewRestrictedNotes);

        return $scope->allows($record) ? $record : null;
    }

    public function findWorkflow(int $id): ?array
    {
        $post = get_post($id);

        return $post instanceof \WP_Post && $post->post_type === 'corex_submission' && $post->post_status === 'private'
            ? $this->shapeInbox($post, true)
            : null;
    }

    public function updateWorkflow(int $id, array $changes, string $expectedUpdatedAt): array
    {
        $record = $this->findWorkflow($id);
        if ($record === null) {
            throw new DomainException(__('Submission was not found.', 'corex'));
        }
        if (! hash_equals((string) $record['updated_at'], $expectedUpdatedAt)) {
            throw new DomainException(__('The submission changed after it was loaded.', 'corex'));
        }

        $metaKeys = [
            'status' => 'corex_submission_status',
            'read_at' => 'corex_read_at',
            'read_by' => 'corex_read_by',
            'owner_type' => 'corex_owner_type',
            'owner_key' => 'corex_owner_key',
            'retention_state' => 'corex_retention_state',
            'exported_at' => 'corex_exported_at',
        ];
        foreach ($changes as $key => $value) {
            if (isset($metaKeys[$key])) {
                // WordPress takes one level of slashes off a meta value on its way in, and a
                // team's key is the site's to choose.
                update_post_meta($id, $metaKeys[$key], wp_slash($value));
            }
        }
        update_post_meta($id, 'corex_submission_updated_at', gmdate(DATE_ATOM));

        return $this->findWorkflow($id) ?? throw new DomainException(__('Submission was not found.', 'corex'));
    }

    public function addWorkflowNote(int $id, int $authorId, string $body, string $visibility): array
    {
        if ($this->findWorkflow($id) === null) {
            throw new DomainException(__('Submission was not found.', 'corex'));
        }

        $notes = get_post_meta($id, 'corex_submission_notes', true);
        $notes = is_array($notes) ? array_values($notes) : [];
        $note = [
            'id' => $this->nextNoteId($notes),
            'submission_id' => $id,
            'author_id' => $authorId,
            'body' => $body,
            'visibility' => $visibility,
            'created_at' => gmdate(DATE_ATOM),
            'updated_at' => gmdate(DATE_ATOM),
        ];
        $notes[] = $note;
        // Every note is written again with each new one, and WordPress takes one level of
        // slashes off them each time: handed over as they are, an earlier note loses one more.
        update_post_meta($id, 'corex_submission_notes', wp_slash($notes));
        update_post_meta($id, 'corex_submission_updated_at', gmdate(DATE_ATOM));

        return $note;
    }

    public function markExported(array $submissionIds, string $exportedAt): void
    {
        foreach (array_unique(array_map('intval', $submissionIds)) as $id) {
            if ($id > 0 && get_post_type($id) === 'corex_submission') {
                update_post_meta($id, 'corex_exported_at', $exportedAt);
            }
        }
    }

    /**
     * Build the WP_Query args for a DataQuery: a `form` filter via the slug meta, a date
     * sort, and pagination. The free-text search is the inbox's ({@see searchClause()}): the
     * sender, the form and the flow, and no other answer. All values are passed as args (no
     * SQL string-building).
     *
     * @return array<string,mixed>
     */
    private function args(DataQuery $query, bool $forCount): array
    {
        $args = [
            'post_type'      => 'corex_submission',
            'post_status'    => 'private',
            'posts_per_page' => $forCount ? 1 : $query->perPage,
            'paged'          => $query->page,
            'orderby'        => 'date',
            'order'          => $query->sortColumn === 'date' && $query->sortDir === 'asc' ? 'ASC' : 'DESC',
            'no_found_rows'  => false,
        ];

        $metaQuery = ['relation' => 'AND'];
        if ($query->search !== '') {
            $metaQuery[] = $this->searchClause($query->search);
        }
        $form = $query->filters['form'] ?? '';
        if ($form !== '') {
            $metaQuery[] = ['key' => 'corex_form_slug', 'value' => $form, 'compare' => '='];
        }
        $args['meta_query'] = $metaQuery;

        return $args;
    }

    /**
     * The submissions these arguments find, among those that meet every condition given.
     *
     * What a submission does not hold, and who it was given to, are conditions of our own and not a
     * `meta_query`. WordPress writes "absent, or this value", and a choice between owners, as joins of
     * a submission with every one of its fields. Two or three such joins multiply: with 500
     * submissions the open ones were not counted in twelve seconds. These are looked up by key.
     *
     * A query the database refused is no answer: WP_Query would hand it on as "none found".
     *
     * @param array<string,mixed> $args
     * @param list<string>        $conditions prepared SQL conditions on the posts table
     */
    private function found(array $args, array $conditions): WP_Query
    {
        // Kept by WordPress for every failed query. `$wpdb->last_error` holds the last query's
        // alone, and WP_Query runs several.
        $failures = count($GLOBALS['EZSQL_ERROR'] ?? []);
        $query = new WP_Query();
        $where = static fn (string $sql, WP_Query $running): string => $running === $query && $conditions !== []
            ? $sql . ' AND ' . implode(' AND ', $conditions)
            : $sql;

        // Told apart as WordPress wrote them, and remembered as they were sent: a plugin may change
        // any query on its way to the database.
        $isOurs = false;
        $sent = [];
        $recognise = function (string $sql) use ($query, &$isOurs): string {
            $isOurs = $this->isOfRead($query, $sql);

            return $sql;
        };
        $remember = static function (string $sql) use (&$isOurs, &$sent): string {
            if ($isOurs) {
                $sent[] = trim($sql);
            }

            return $sql;
        };

        add_filter('posts_where', $where, 10, 2);
        add_filter('query', $recognise, PHP_INT_MIN);
        add_filter('query', $remember, PHP_INT_MAX);
        try {
            $query->query($args);
        } finally {
            remove_filter('posts_where', $where);
            remove_filter('query', $recognise, PHP_INT_MIN);
            remove_filter('query', $remember, PHP_INT_MAX);
        }
        $failed = array_map(
            static fn (mixed $failure): string => trim((string) ($failure['query'] ?? '')),
            array_slice($GLOBALS['EZSQL_ERROR'] ?? [], $failures),
        );
        if (array_intersect($failed, $sent) !== []) {
            throw new SubmissionsNotRead('CoreX could not read the submissions.');
        }

        return $query;
    }

    /**
     * Whether a query is this read's own: the posts it asked for, how many there are, or their
     * fields. What another plugin runs on one of its hooks is not.
     */
    private function isOfRead(WP_Query $read, string $sql): bool
    {
        global $wpdb;

        $sql = trim($sql);
        if ($sql === trim((string) $read->request)) {
            return true;
        }
        foreach ([
            'SELECT FOUND_ROWS()',
            "SELECT {$wpdb->posts}.* FROM {$wpdb->posts} WHERE ID IN",
            "SELECT post_id, meta_key, meta_value FROM {$wpdb->postmeta} WHERE post_id IN",
        ] as $follows) {
            if (str_starts_with($sql, $follows)) {
                return true;
            }
        }

        return false;
    }

    /**
     * That each field is absent or holds one of the values given: no other value is there.
     *
     * @param array<string,list<string>> $fields
     *
     * @return list<string> prepared SQL conditions on the posts table
     */
    private function noOtherValue(array $fields): array
    {
        global $wpdb;

        $conditions = [];
        foreach ($fields as $key => $values) {
            $conditions[] = $wpdb->prepare(
                "NOT EXISTS (SELECT 1 FROM {$wpdb->postmeta} other WHERE other.post_id = {$wpdb->posts}.ID"
                . ' AND other.meta_key = %s AND other.meta_value NOT IN (' . implode(', ', array_fill(0, count($values), '%s')) . '))',
                $key,
                ...$values,
            );
        }

        return $conditions;
    }

    /**
     * The fields a query leaves out submissions by, whether they are absent or hold a value.
     *
     * @return array<string,list<string>>
     */
    private function inboxFields(SubmissionInboxQuery $query): array
    {
        $statuses = match ($query->status) {
            SubmissionInboxQuery::OPEN => SubmissionInboxQuery::OPEN_STATUSES,
            'new' => ['new'],
            default => [],
        };

        return ($query->includeTest ? [] : self::NOT_A_TEST)
            + ($query->unread ? self::NOT_READ : [])
            // A submission nobody has worked on has no status, and is new.
            + ($statuses === [] ? [] : ['corex_submission_status' => $statuses]);
    }

    /** @return array<string,mixed> */
    private function inboxArgs(SubmissionInboxQuery $query): array
    {
        $args = [
            'post_type' => 'corex_submission',
            'post_status' => $query->trashed ? 'trash' : 'private',
            'posts_per_page' => $query->perPage,
            'paged' => $query->page,
            'orderby' => 'date',
            'order' => 'DESC',
            'no_found_rows' => false,
            'meta_query' => $this->inboxMetaQuery($query),
        ];

        $dateQuery = [];
        if ($query->dateFrom !== '') {
            $dateQuery['after'] = $query->dateFrom . ' 00:00:00';
            $dateQuery['inclusive'] = true;
        }
        if ($query->dateTo !== '') {
            $dateQuery['before'] = $query->dateTo . ' 23:59:59';
            $dateQuery['inclusive'] = true;
        }
        if ($dateQuery !== []) {
            $args['date_query'] = [$dateQuery];
        }

        return $args;
    }

    /** @return array<string,mixed> */
    private function inboxMetaQuery(SubmissionInboxQuery $query): array
    {
        $clauses = ['relation' => 'AND'];

        if ($query->flowId > 0) {
            $clauses[] = ['key' => 'corex_flow_id', 'value' => $query->flowId, 'compare' => '=', 'type' => 'NUMERIC'];
        }
        // A form registered in code has no flow row, so its submissions carry only the slug. Same
        // key the records explorer already filters on.
        if ($query->formSlug !== '') {
            $clauses[] = ['key' => 'corex_form_slug', 'value' => $query->formSlug, 'compare' => '='];
        }
        // The statuses a submission may have without holding one are in {@see inboxFields()}.
        if (! in_array($query->status, ['', 'new', SubmissionInboxQuery::OPEN], true)) {
            $clauses[] = ['key' => 'corex_submission_status', 'value' => $query->status, 'compare' => '='];
        }
        if ($query->search !== '') {
            $clauses[] = $query->senderOnly
                ? $this->anyOf($this->senderKeys(), $query->search)
                : $this->searchClause($query->search);
        }
        return $clauses;
    }

    /**
     * @return list<string> the owner asked for, as `type:key` or as one that names nobody, as a
     *                      prepared SQL condition on the posts table
     */
    private function ownedBy(string $owner): array
    {
        global $wpdb;

        if ($owner === '') {
            return [];
        }
        if ($owner === SubmissionInboxQuery::OWNED_BY_NOBODY) {
            return $this->noOtherValue(['corex_owner_type' => ['', $owner]]);
        }

        return ["{$wpdb->posts}.ID IN (SELECT held.post_id FROM {$this->assignments()} WHERE "
            . ($owner === SubmissionInboxQuery::OWNED_BY_FORM_OWNER
                ? $wpdb->prepare('held.owner_type = %s)', $owner)
                : $wpdb->prepare('held.owner_type = %s AND held.owner_key = %s)', ...explode(':', $owner, 2)))];
    }

    /**
     * A submission is found by what its row shows: the sender, the form and the flow. The sender
     * is looked for where the row reads it ({@see submitter()}): in the projection a flow's
     * submission holds, and in the answers, which are all a form defined in code stores.
     *
     * A key more is a condition more on one join, and not a join more: WordPress gives the
     * clauses of an OR group one alias. Every answer is not searched, because that reads every
     * answer of every submission.
     *
     * @return array<string,mixed>
     */
    private function searchClause(string $search): array
    {
        return $this->anyOf([...$this->senderKeys(), 'corex_form_slug', 'corex_flow_label_snapshot'], $search);
    }

    /** @return list<string> */
    private function senderKeys(): array
    {
        return ['corex_submitter_name', 'corex_submitter_email', ...array_map(
            static fn (string $answer): string => 'corex_field_' . $answer,
            [...self::NAME_ANSWERS, ...self::EMAIL_ANSWERS],
        )];
    }

    /**
     * @param list<string> $keys
     *
     * @return array<string,mixed>
     */
    private function anyOf(array $keys, string $search): array
    {
        return ['relation' => 'OR', ...array_map(
            static fn (string $key): array => ['key' => $key, 'value' => $search, 'compare' => 'LIKE'],
            $keys,
        )];
    }

    /**
     * That this person may see the submission: it was given to them, to a team of theirs or to a role
     * they hold.
     *
     * The owners are put together once for the whole question. Asked of each submission in turn,
     * they took three to four times as long with 2,000 of them (spec 133, slice 4). An owner's key
     * is an ID or a slug, so the cut is only to let the database group them in memory.
     *
     * @return list<string> prepared SQL conditions on the posts table, none for who manages them all
     */
    private function scopeConditions(SubmissionAccessScope $scope): array
    {
        global $wpdb;

        if ($scope->manageAll) {
            return [];
        }

        $where = '(' . implode(' OR ', $this->ownerConditions($scope)) . ')'
            // An assigned-only inbox holds flow submissions only (spec 122, FR-013).
            . ($scope->flowsOnly ? ' AND CAST(held.flow_id AS UNSIGNED) > 0' : '');

        return ["{$wpdb->posts}.ID IN (SELECT held.post_id FROM {$this->assignments()} WHERE {$where})"];
    }

    /** Each submission's owner and flow, read in one pass: a join for each field multiplies. */
    private function assignments(): string
    {
        global $wpdb;

        $value = static fn (string $key): string => "MIN(CASE WHEN meta_key = '{$key}' THEN LEFT(meta_value, 201) END)";

        return "(SELECT post_id, {$value('corex_owner_type')} AS owner_type, {$value('corex_owner_key')} AS owner_key,"
            . " {$value('corex_flow_id')} AS flow_id FROM {$wpdb->postmeta}"
            . " WHERE meta_key IN ('corex_owner_type', 'corex_owner_key', 'corex_flow_id') GROUP BY post_id) held";
    }

    /**
     * The flows whose submissions this scope reaches, so an assigned-only inbox offers only those
     * forms to filter by and names no other (spec 122, FR-013). One query, read on every load of
     * the Submissions screen: the distinct flow IDs, never the submissions themselves.
     *
     * @return list<int>
     */
    public function flowIdsIn(SubmissionAccessScope $scope): array
    {
        global $wpdb;

        $where = [
            "p.post_type = 'corex_submission'",
            "p.post_status IN ('private', 'trash')",
            'CAST(held.flow_id AS UNSIGNED) > 0',
        ];
        if (! $scope->manageAll) {
            $where[] = '(' . implode(' OR ', $this->ownerConditions($scope)) . ')';
        }

        return array_map('intval', $wpdb->get_col(
            "SELECT DISTINCT CAST(held.flow_id AS UNSIGNED) FROM {$this->assignments()}"
            . " INNER JOIN {$wpdb->posts} p ON p.ID = held.post_id WHERE " . implode(' AND ', $where),
        ));
    }

    /** One query, as {@see flowIdsIn()} is: the distinct owners, never the submissions themselves. */
    public function ownersIn(SubmissionAccessScope $scope): array
    {
        global $wpdb;

        $where = [
            "p.post_type = 'corex_submission'",
            "p.post_status IN ('private', 'trash')",
            "held.owner_type IN ('user', 'team', 'role')",
            "held.owner_key <> ''",
        ];
        if (! $scope->manageAll) {
            $where[] = '(' . implode(' OR ', $this->ownerConditions($scope)) . ')';
        }
        if ($scope->flowsOnly) {
            $where[] = 'CAST(held.flow_id AS UNSIGNED) > 0';
        }

        return array_map(
            static fn (array $row): array => ['type' => (string) $row['type'], 'key' => (string) $row['key']],
            $this->figures("SELECT DISTINCT held.owner_type AS `type`, held.owner_key AS `key` FROM {$this->assignments()}"
                . " INNER JOIN {$wpdb->posts} p ON p.ID = held.post_id WHERE " . implode(' AND ', $where)),
        );
    }

    /**
     * The scope's owners, a user, their teams and their roles, as prepared SQL conditions on
     * {@see assignments()}.
     *
     * @return list<string>
     */
    private function ownerConditions(SubmissionAccessScope $scope): array
    {
        global $wpdb;

        $conditions = [$wpdb->prepare("(held.owner_type = 'user' AND held.owner_key = %s)", (string) $scope->actorId)];
        foreach (['team' => $scope->teamKeys, 'role' => $scope->roleKeys] as $kind => $keys) {
            if ($keys !== []) {
                $conditions[] = $wpdb->prepare(
                    '(held.owner_type = %s AND held.owner_key IN (' . implode(', ', array_fill(0, count($keys), '%s')) . '))',
                    $kind,
                    ...$keys,
                );
            }
        }

        return $conditions;
    }

    /**
     * @return array{id:int,date:string,form:string,fields:array<string,mixed>}
     */
    private function shape(\WP_Post $post): array
    {
        $meta   = get_post_meta($post->ID);
        $fields = [];
        foreach ($meta as $key => $value) {
            if (str_starts_with($key, 'corex_field_')) {
                $fields[substr($key, strlen('corex_field_'))] = maybe_unserialize($value[0] ?? '');
            }
        }

        return [
            'id'     => (int) $post->ID,
            'date'   => (string) $post->post_date,
            'form'   => (string) ($meta['corex_form_slug'][0] ?? ''),
            'fields' => $fields,
        ];
    }

    /** @return array<string,mixed> */
    private function shapeInbox(\WP_Post $post, bool $includeRestrictedNotes): array
    {
        $meta = get_post_meta($post->ID);
        $values = $this->metaArray($meta, 'corex_values_json');
        if ($values === []) {
            $values = $this->fields($meta);
        }
        $inbox = $this->metaArray($meta, 'corex_inbox_json');
        $notes = $this->metaArray($meta, 'corex_submission_notes');
        if (! $includeRestrictedNotes) {
            $notes = array_values(array_filter(
                $notes,
                static fn (mixed $note): bool => is_array($note) && ($note['visibility'] ?? '') !== 'restricted',
            ));
        }

        return [
            'id' => (int) $post->ID,
            'uuid' => (string) ($this->metaValue($meta, 'corex_submission_uuid') ?: 'submission-' . $post->ID),
            'flow_id' => (int) $this->metaValue($meta, 'corex_flow_id'),
            'flow_version_id' => (int) $this->metaValue($meta, 'corex_flow_version_id'),
            'flow' => (string) ($this->metaValue($meta, 'corex_flow_label_snapshot') ?: $this->metaValue($meta, 'corex_form_slug')),
            'form' => (string) $this->metaValue($meta, 'corex_form_slug'),
            'is_test' => (bool) $this->metaValue($meta, 'corex_is_test'),
            'status' => (string) ($this->metaValue($meta, 'corex_submission_status') ?: 'new'),
            'read_at' => $this->nullableMeta($meta, 'corex_read_at'),
            'read_by' => $this->nullableInt($meta, 'corex_read_by'),
            'owner_type' => (string) ($this->metaValue($meta, 'corex_owner_type') ?: ($inbox['owner_type'] ?? 'none')),
            'owner_key' => (string) ($this->metaValue($meta, 'corex_owner_key') ?: ($inbox['owner_key'] ?? '')),
            'submitter_name' => $this->submitter($meta, $values, 'corex_submitter_name', self::NAME_ANSWERS),
            'submitter_email' => $this->submitter($meta, $values, 'corex_submitter_email', self::EMAIL_ANSWERS),
            'values' => $values,
            'hidden_metadata' => $this->metaArray($meta, 'corex_hidden_metadata_json'),
            'utm' => $this->metaArray($meta, 'corex_utm_json'),
            'consent_snapshot' => $this->metaArray($meta, 'corex_consent_snapshot_json'),
            'spam' => $this->metaArray($meta, 'corex_spam_json'),
            'related_emails' => $this->metaArray($meta, 'corex_email_json'),
            'notes' => $notes,
            'timeline' => $includeRestrictedNotes
                ? $this->timelineEvents($meta)
                : array_values(array_filter($this->timelineEvents($meta), self::isOpenToAll(...))),
            'delivery' => $this->deliveryProjection($meta),
            'retention_state' => (string) ($this->metaValue($meta, 'corex_retention_state') ?: 'active'),
            'exported_at' => $this->nullableMeta($meta, 'corex_exported_at'),
            'created_at' => (string) $post->post_date_gmt,
            'updated_at' => (string) ($this->metaValue($meta, 'corex_submission_updated_at') ?: $post->post_modified_gmt),
        ] + $this->trashRecord($post, $meta);
    }

    /**
     * Whether the submission is in the trash, and who put it there and when. A submission the
     * retention panel trashed before spec 105 has no record of either.
     *
     * @param array<string,list<mixed>> $meta
     *
     * @return array{trashed:bool,trashed_at:string|null,trashed_by:int|null,trashed_by_name:string,trashed_via:string}
     */
    private function trashRecord(\WP_Post $post, array $meta): array
    {
        $by = $this->nullableInt($meta, 'corex_trashed_by');
        $user = $by !== null ? get_userdata($by) : false;

        return [
            'trashed' => $post->post_status === 'trash',
            'trashed_at' => $this->nullableMeta($meta, 'corex_trashed_at'),
            'trashed_by' => $by,
            'trashed_by_name' => $user instanceof \WP_User ? (string) $user->display_name : '',
            'trashed_via' => (string) $this->metaValue($meta, 'corex_trashed_via'),
        ];
    }

    /** @param array<string,list<mixed>> $meta @return array<string,mixed> */
    private function fields(array $meta): array
    {
        $fields = [];
        foreach ($meta as $key => $value) {
            if (str_starts_with($key, 'corex_field_')) {
                $fields[substr($key, strlen('corex_field_'))] = maybe_unserialize($value[0] ?? '');
            }
        }

        return $fields;
    }

    /** @param array<string,list<mixed>> $meta @return array<mixed> */
    private function metaArray(array $meta, string $key): array
    {
        $value = maybe_unserialize($meta[$key][0] ?? []);

        return is_array($value) ? $value : [];
    }

    /** @param array<string,list<mixed>> $meta */
    private function metaValue(array $meta, string $key): mixed
    {
        return maybe_unserialize($meta[$key][0] ?? '');
    }

    /** @param array<string,list<mixed>> $meta */
    private function nullableMeta(array $meta, string $key): ?string
    {
        $value = (string) $this->metaValue($meta, $key);

        return $value === '' ? null : $value;
    }

    /** @param array<string,list<mixed>> $meta */
    private function nullableInt(array $meta, string $key): ?int
    {
        $value = (int) $this->metaValue($meta, $key);

        return $value > 0 ? $value : null;
    }

    /**
     * @param array<string,list<mixed>> $meta
     * @param array<string,mixed> $values
     * @param list<string> $answers
     */
    private function submitter(array $meta, array $values, string $projectionKey, array $answers): string
    {
        $projection = (string) $this->metaValue($meta, $projectionKey);
        if ($projection !== '') {
            return $projection;
        }
        foreach ($answers as $key) {
            if (is_scalar($values[$key] ?? null)) {
                return (string) $values[$key];
            }
        }

        return '';
    }

    /** @param list<array<string,mixed>> $notes */
    private function nextNoteId(array $notes): int
    {
        $ids = array_map(static fn (array $note): int => (int) ($note['id'] ?? 0), $notes);

        return $ids === [] ? 1 : max($ids) + 1;
    }

    /**
     * The timeline in one canonical shape. Events written by earlier versions used the pipeline's
     * old `{kind, state, occurred_at}` form; they are hydrated here rather than dropped, so a legacy
     * submission's history still reads correctly.
     *
     * @param array<string,list<mixed>> $meta
     * @return list<array<string,mixed>>
     */
    private function timelineEvents(array $meta): array
    {
        $events = $this->metaArray($meta, 'corex_submission_timeline');

        return array_values(array_map(
            function (mixed $event): array {
                if (! is_array($event)) {
                    return [];
                }
                if (! isset($event['stage']) && isset($event['kind'])) {
                    return [
                        'id' => (int) ($event['id'] ?? 0),
                        'submission_id' => (int) ($event['submission_id'] ?? 0),
                        'stage' => 'submitted',
                        'outcome' => (string) ($event['state'] ?? 'success'),
                        'summary' => ['kind' => (string) $event['kind']],
                        'created_at' => (string) ($event['occurred_at'] ?? ($event['created_at'] ?? '')),
                    ];
                }

                return $event;
            },
            $events,
        ));
    }

    /**
     * That a line of the history is not a restricted note's: it says that there is one.
     *
     * @param array<string,mixed> $event
     */
    private static function isOpenToAll(array $event): bool
    {
        return ($event['stage'] ?? '') !== 'note' || ($event['summary']['visibility'] ?? '') !== 'restricted';
    }

    /**
     * The notification-delivery projection, or an honest "unavailable" for a submission saved before
     * delivery was tracked — never presented as successful (FR-018).
     *
     * @param array<string,list<mixed>> $meta
     * @return array<string,mixed>
     */
    private function deliveryProjection(array $meta): array
    {
        $delivery = $this->metaArray($meta, 'corex_notification_delivery');
        if (! isset($delivery['status'])) {
            return [
                'status' => 'unavailable',
                'attempt_id' => null,
                'provider' => null,
                'attempted_at' => null,
                'retryable' => false,
                'safe_reason' => '',
                'reason_code' => 'unavailable',
            ];
        }

        return $delivery;
    }

    private function appendRetentionEvent(int $submissionId, string $state): void
    {
        $timeline = get_post_meta($submissionId, 'corex_submission_timeline', true);
        $timeline = is_array($timeline) ? array_values($timeline) : [];
        $timeline[] = [
            'id' => count($timeline) + 1,
            'submission_id' => $submissionId,
            'stage' => 'retention',
            'outcome' => 'success',
            // Who did it, when a person did: a scheduled run has nobody signed in.
            'summary' => ['state' => $state] + array_filter(['actor_id' => get_current_user_id()]),
            'created_at' => gmdate(DATE_ATOM),
        ];
        // As in {@see \Corex\Config\Submissions\SubmissionTimelineRepository::append()}.
        update_post_meta($submissionId, 'corex_submission_timeline', wp_slash($timeline));
    }
}
