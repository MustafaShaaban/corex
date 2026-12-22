<?php

/**
 * @package Corex\Email
 */

declare(strict_types=1);

namespace Corex\Email\Studio;

defined('ABSPATH') || exit;

use Corex\Email\Capture\PrunedBatch;

/**
 * Removes Email Studio records of a kind that were made before a date: captured and held emails
 * whose 30 days have passed (spec 113, FR-020), and delivery records whose 180 have
 * (DECISIONS #794).
 */
interface EmailRecordPruning
{
    /**
     * Take at most `$limit` records of `$type` made before `$cutoff`, oldest first, and delete them.
     * A record with no readable date is left alone.
     *
     * @return PrunedBatch Fewer found than `$limit` means none of that age is left after this batch,
     *                     except those it found and could not delete.
     */
    public function pruneOlderThan(string $type, \DateTimeImmutable $cutoff, int $limit): PrunedBatch;
}
