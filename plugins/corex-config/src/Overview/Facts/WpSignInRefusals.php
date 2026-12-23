<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Facts;

defined('ABSPATH') || exit;

use Corex\Config\Security\LoginProtection\LoginAttemptRecord;
use Corex\Config\Security\LoginProtection\LoginAttemptTable;
use Corex\Database\Schema\Migrator;
use DateTimeImmutable;
use DateTimeZone;
use RuntimeException;

/**
 * Counts refused sign-ins in the login protection's own table. Read-only.
 *
 * A refusal is stored once: the attempt that brings a lockout as the lockout, every other as a
 * failure. The table is in UTC, so a day is worked out from the zone's offset at each moment; the
 * database's own zone names are not used, for many servers have none loaded.
 */
final class WpSignInRefusals implements SignInRefusals
{
    private const REFUSED = "outcome IN ('" . LoginAttemptRecord::FAILED . "', '" . LoginAttemptRecord::LOCKED . "')";

    public function __construct(private readonly Migrator $migrator)
    {
    }

    public function countByDay(DateTimeImmutable $from, DateTimeImmutable $before): array
    {
        $rows = $this->rows(
            'SELECT DATE(DATE_ADD(occurred_at, INTERVAL ' . $this->offset($from, $before) . ' SECOND)) AS counted, COUNT(*) AS total',
            $from,
            $before,
            'GROUP BY counted ORDER BY counted',
        );

        return array_map('intval', array_column($rows, 'total', 'counted'));
    }

    public function networksOn(DateTimeImmutable $day): array
    {
        $start = $day->setTime(0, 0);
        [$row] = $this->rows(
            'SELECT COUNT(DISTINCT network_hash) AS networks,'
            . " COUNT(DISTINCT CASE WHEN outcome = '" . LoginAttemptRecord::LOCKED . "' THEN network_hash END) AS locked",
            $start,
            $start->modify('+1 day'),
        );

        return ['networks' => (int) $row['networks'], 'locked' => (int) $row['locked']];
    }

    public function firstRecord(): ?DateTimeImmutable
    {
        global $wpdb;

        $first = $wpdb->get_var('SELECT MIN(occurred_at) FROM ' . $this->table() . ' WHERE ' . self::REFUSED);
        $this->assertAnswered();

        return $first === null ? null : new DateTimeImmutable((string) $first, new DateTimeZone('UTC'));
    }

    /** The seconds the site's clock is ahead of UTC at a row's moment, summer time and all. */
    private function offset(DateTimeImmutable $from, DateTimeImmutable $before): string
    {
        global $wpdb;

        $changes = $from->getTimezone()->getTransitions($from->getTimestamp(), $before->getTimestamp()) ?: [];
        // The first says what holds at the start. A zone that is a plain offset has none.
        $changes = array_slice($changes, 1);
        if ($changes === []) {
            return (string) $from->getOffset();
        }

        $cases = '';
        foreach (array_reverse($changes) as $change) {
            $cases .= $wpdb->prepare(' WHEN occurred_at >= %s THEN %d', gmdate('Y-m-d H:i:s', $change['ts']), $change['offset']);
        }

        return '(CASE' . $cases . ' ELSE ' . $from->getOffset() . ' END)';
    }

    /**
     * @param string $select what to read, prepared
     *
     * @return list<array<string,string|null>>
     */
    private function rows(string $select, DateTimeImmutable $from, DateTimeImmutable $before, string $after = ''): array
    {
        global $wpdb;

        $rows = $wpdb->get_results($select . ' FROM ' . $this->table() . $wpdb->prepare(
            ' WHERE occurred_at >= %s AND occurred_at < %s AND ',
            $this->utc($from),
            $this->utc($before),
        ) . self::REFUSED . ' ' . $after, ARRAY_A);
        $this->assertAnswered();

        return (array) $rows;
    }

    /** A count the database refused is an error and never a zero, which would read as a quiet month. */
    private function assertAnswered(): void
    {
        global $wpdb;

        if ($wpdb->last_error !== '') {
            throw new RuntimeException('CoreX could not count the sign-ins.');
        }
    }

    private function utc(DateTimeImmutable $moment): string
    {
        return gmdate('Y-m-d H:i:s', $moment->getTimestamp());
    }

    private function table(): string
    {
        return $this->migrator->fullName(LoginAttemptTable::NAME);
    }
}
