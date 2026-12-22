<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Retention;

use Corex\Config\Submissions\SubmissionAccessScope;

defined('ABSPATH') || exit;

/**
 * Real submission retention (spec 065): stores the retention window, finds the submissions that are
 * due under it, previews how many there are (a real dry-run), and applies the chosen action to them —
 * only when asked, and, for the same marked-test choice, never to a record the preview did not count.
 * It never acts without a caller-supplied confirmation (enforced at {@see RetentionController}) and never bypasses the trash
 * (trashed records are recoverable). The loop is separated from the WordPress query so it stays
 * unit-testable.
 *
 * "Move to trash" is the inbox's trash, asked for through {@see SubmissionRetentionTrash}: the same
 * access rules, the same history on each submission and one entry in the activity stream for the
 * run (spec 105, US4). Nothing here trashes a submission itself.
 *
 * "Anonymize" is asked for the same way, through {@see SubmissionRetentionAnonymizer}: files, the
 * records of emails, then the submission (spec 105, US5). It can leave a submission as it was, so a
 * run answers with both counts.
 *
 * A submission is due while it is older than the window and still holds its personal data. Trashing
 * takes it out of the stored set and anonymizing finishes it, unless a file of it could not be
 * removed, which leaves it due; archiving does neither, so an archived
 * record stays due and can still be anonymized or trashed (DECISIONS #232).
 */
final class SubmissionRetention
{
    private const OPTION = 'corex_retention_submissions_days';

    private const STATE_META = 'corex_retention_state';

    public function __construct(
        private readonly RetentionSettings $settings,
        private readonly SubmissionRetentionStore $reader,
        private readonly SubmissionRetentionTrash $trash,
        private readonly SubmissionRetentionAnonymizer $anonymizer,
    ) {
    }

    public function days(): int
    {
        return $this->settings->sanitizeDays(get_option(self::OPTION, 0));
    }

    public function setDays(int $days): int
    {
        $clean = $this->settings->sanitizeDays($days);
        update_option(self::OPTION, $clean, false);

        return $clean;
    }

    /**
     * The dry-run preview for the current window: how many stored submissions are due right now,
     * before an action is chosen. With the same `$includeTest`, every action acts on these or on a
     * subset of them. Real count, never fabricated, and bounded by one run's size.
     *
     * @return array{days:int,enabled:bool,count:int,willPrune:bool}
     */
    public function preview(bool $includeTest = false): array
    {
        $days = $this->days();

        return $this->settings->preview(
            $days,
            count($this->oldIds($days, $includeTest, RetentionSettings::FINISHED_STATES)),
        );
    }

    /**
     * Apply the action to the due submissions it still has something to do for, oldest first.
     * Returns how many were handled and how many were left. The caller MUST have verified
     * capability + nonce + confirmation before calling this.
     */
    public function prune(SubmissionAccessScope $scope, string $action = 'trash', bool $includeTest = false): SubmissionRetentionRun
    {
        $skip = $this->settings->statesToSkip($action);

        return $this->applyIds($scope, $action, $this->oldIds($this->days(), $includeTest, $skip));
    }

    /**
     * Apply the action to the given submission ids; returns how many it was applied to and how
     * many were left. Separated from the query so it is unit-testable with a stub reader.
     *
     * The trash and the anonymizer are asked once for the whole run, as the person running it: each
     * records a run, and a call for each submission would record one each.
     *
     * @param list<int> $ids
     */
    public function applyIds(SubmissionAccessScope $scope, string $action, array $ids): SubmissionRetentionRun
    {
        $this->settings->assertAction($action);
        $ids = array_map('intval', $ids);
        if ($ids === []) {
            return new SubmissionRetentionRun();
        }

        return match ($action) {
            'trash'     => new SubmissionRetentionRun($this->trash->trashForRetention($scope, $ids)),
            'anonymize' => $this->anonymizer->anonymizeForRetention($scope, $ids),
            'archive'   => new SubmissionRetentionRun($this->archive($ids)),
        };
    }

    /** @param list<int> $ids */
    private function archive(array $ids): int
    {
        return count(array_filter($ids, $this->reader->archiveForRetention(...)));
    }

    /**
     * The ids of submissions older than the window whose retention state is not one to skip, oldest
     * first (bounded). Empty when retention is disabled.
     *
     * @param list<string> $skipStates
     * @return list<int>
     */
    private function oldIds(int $days, bool $includeTest, array $skipStates): array
    {
        if (! $this->settings->isEnabled($days)) {
            return [];
        }

        $query = new \WP_Query([
            'post_type'      => 'corex_submission',
            'post_status'    => 'private',
            'posts_per_page' => RetentionSettings::MAX_PRUNE,
            'fields'         => 'ids',
            'no_found_rows'  => true,
            // Oldest first: a bounded run takes the records that have been due longest.
            'orderby'        => ['date' => 'ASC', 'ID' => 'ASC'],
            'date_query'     => [[
                'column'    => 'post_date',
                'before'    => $days . ' days ago',
                'inclusive' => true,
            ]],
            'meta_query'     => $this->metaClauses($includeTest, $skipStates),
        ]);

        return array_map('intval', (array) $query->posts);
    }

    /**
     * @param list<string> $skipStates
     * @return list<array<int|string,mixed>>
     */
    private function metaClauses(bool $includeTest, array $skipStates): array
    {
        $clauses = [['relation' => 'OR',
            ['key' => self::STATE_META, 'compare' => 'NOT EXISTS'],
            ['key' => self::STATE_META, 'value' => $skipStates, 'compare' => 'NOT IN'],
        ]];
        if (! $includeTest) {
            $clauses[] = ['relation' => 'OR',
                ['key' => 'corex_is_test', 'compare' => 'NOT EXISTS'],
                ['key' => 'corex_is_test', 'value' => '0', 'compare' => '='],
            ];
        }

        return $clauses;
    }
}
