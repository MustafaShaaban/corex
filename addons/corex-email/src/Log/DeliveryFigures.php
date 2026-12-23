<?php

/**
 * @package Corex\Email
 */

declare(strict_types=1);

namespace Corex\Email\Log;

defined('ABSPATH') || exit;

use Corex\Email\Queue\MailQueueDispatcher;
use RuntimeException;

/**
 * Email delivery as counts alone, for the Overview (spec 133, user story 2). Read-only, and it never
 * returns an address.
 *
 * An email is recorded in one of two places and never in both: a send through Email Studio as one
 * attempt for each person it went to, any other as one line of the log. Both are added up. Failed is
 * what the Email screen counts as failed: failed, rejected or bounced.
 *
 * Days are the site's own, as `Y-m-d`: `$from` is in the count and `$before` is not.
 */
final class DeliveryFigures
{
    private const SENT   = ['sent', 'opened'];
    private const FAILED = ['failed', 'rejected', 'bounced'];

    /** Where {@see \Corex\Email\Queue\CronMailDispatcher} keeps each message WP-Cron has yet to send. */
    private const QUEUED_OPTIONS = 'corex_mail_queued_';

    /**
     * An attempt is one serialized value, and its subject may be a visitor's words. So each part is
     * read from the side the subject is not on: the state comes after it and the digest before it.
     */
    private const STATE = "SUBSTRING_INDEX(SUBSTRING_INDEX(SUBSTRING_INDEX(payload.meta_value, 's:5:\"state\";s:', -1), '\"', 2), '\"', -1)";

    private const DIGEST = "SUBSTRING(SUBSTRING_INDEX(SUBSTRING_INDEX(payload.meta_value, 's:14:\"recipient_hash\";s:64:\"', 2), 's:14:\"recipient_hash\";s:64:\"', -1), 1, 64)";

    /** @return array{sent:int,failed:int,captured:int} */
    public function between(string $from, string $before): array
    {
        $states = [];
        foreach ([$this->attempts(self::STATE . ' AS state', $from, $before), $this->lines('status.meta_value AS state', $from, $before)] as $sql) {
            foreach ($this->rows($sql . ' GROUP BY state') as $row) {
                $states[(string) $row['state']] = ($states[(string) $row['state']] ?? 0) + (int) $row['total'];
            }
        }
        $sum = static fn (array $of): int => (int) array_sum(array_intersect_key($states, array_flip($of)));

        return ['sent' => $sum(self::SENT), 'failed' => $sum(self::FAILED), 'captured' => $sum(['captured'])];
    }

    /**
     * How many emails failed, and to how many different addresses.
     *
     * The addresses are null when they cannot be told apart by counting: an attempt keeps only a
     * digest and the log only the address, so failures in both may be to the same person, and one
     * line of the log can be to several people.
     *
     * @return array{failed:int,addresses:int|null,unlisted:int} `unlisted` of the failed are in the older log only,
     *   which the email log screen does not list
     */
    public function failures(string $from, string $before): array
    {
        $attempts = $this->failed(self::STATE, $this->attempts('COUNT(DISTINCT ' . self::DIGEST . ') AS addresses, 0 AS several', $from, $before));
        $lines    = $this->failed('status.meta_value', $this->lines(
            "COUNT(DISTINCT recipient.meta_value) AS addresses, SUM(recipient.meta_value LIKE '%,%') AS several",
            $from,
            $before,
        ));
        $countable = ($attempts['total'] === 0 || $lines['total'] === 0) && $lines['several'] === 0;

        return [
            'failed'    => $attempts['total'] + $lines['total'],
            'addresses' => $countable ? $attempts['addresses'] + $lines['addresses'] : null,
            'unlisted'  => $lines['total'],
        ];
    }

    /** How many emails are waiting to be sent now, whichever of the two queues the site has. */
    public function waiting(): int
    {
        global $wpdb;

        [$row] = $this->rows($wpdb->prepare(
            "SELECT COUNT(*) AS total FROM {$wpdb->options} WHERE option_name LIKE %s",
            $wpdb->esc_like(self::QUEUED_OPTIONS) . '%',
        ));

        return (int) $row['total'] + $this->scheduled();
    }

    /** Those Action Scheduler holds, on a site that has it (Principle IX: it is never required). */
    private function scheduled(): int
    {
        if (! class_exists('ActionScheduler') || ! \ActionScheduler::is_initialized()) {
            return 0;
        }

        return (int) \ActionScheduler::store()->query_actions(
            ['hook' => MailQueueDispatcher::HOOK, 'status' => 'pending'],
            'count',
        );
    }

    /** @param string $columns what to read beside the total, never anything a person typed */
    private function attempts(string $columns, string $from, string $before): string
    {
        global $wpdb;

        return "SELECT COUNT(*) AS total, {$columns} FROM {$wpdb->posts} email"
            . " INNER JOIN {$wpdb->postmeta} kind ON kind.post_id = email.ID"
            . " AND kind.meta_key = '_corex_email_asset_type' AND kind.meta_value = 'email_attempt'"
            . " INNER JOIN {$wpdb->postmeta} payload ON payload.post_id = email.ID"
            . " AND payload.meta_key = '_corex_email_asset_payload'"
            . $this->dated('corex_email_asset', $from, $before);
    }

    /** @param string $columns what to read beside the total, never anything a person typed */
    private function lines(string $columns, string $from, string $before): string
    {
        global $wpdb;

        return "SELECT COUNT(*) AS total, {$columns} FROM {$wpdb->posts} email"
            . " INNER JOIN {$wpdb->postmeta} status ON status.post_id = email.ID AND status.meta_key = 'corex_mail_status'"
            . " LEFT JOIN {$wpdb->postmeta} recipient ON recipient.post_id = email.ID AND recipient.meta_key = 'corex_mail_to'"
            . $this->dated(EmailLog::postType(), $from, $before);
    }

    private function dated(string $postType, string $from, string $before): string
    {
        global $wpdb;

        return $wpdb->prepare(
            " WHERE email.post_type = %s AND email.post_status = 'private' AND email.post_date >= %s AND email.post_date < %s",
            $postType,
            $from,
            $before,
        );
    }

    /**
     * The failed ones, in one row: an address that failed in two ways is still one address.
     *
     * @return array{total:int,addresses:int,several:int}
     */
    private function failed(string $state, string $sql): array
    {
        [$row] = $this->rows($sql . " AND {$state} IN ('" . implode("', '", self::FAILED) . "')");

        return array_map('intval', $row);
    }

    /**
     * @param string $sql prepared
     *
     * @return list<array<string,string|null>>
     */
    private function rows(string $sql): array
    {
        global $wpdb;

        $rows = $wpdb->get_results($sql, ARRAY_A);
        if (! is_array($rows) || $wpdb->last_error !== '') {
            throw new RuntimeException('CoreX could not count the emails.');
        }

        return $rows;
    }
}
