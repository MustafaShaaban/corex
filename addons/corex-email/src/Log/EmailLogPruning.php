<?php

/**
 * @package Corex\Email
 */

declare(strict_types=1);

namespace Corex\Email\Log;

defined('ABSPATH') || exit;

use Corex\Email\Capture\PrunedBatch;

/**
 * Removes the lines of the mail log written before a date (DECISIONS #794).
 */
interface EmailLogPruning
{
    /**
     * Take at most `$limit` lines written before `$cutoff`, oldest first, and delete them. A line
     * with no readable date is left alone.
     *
     * @return PrunedBatch Fewer found than `$limit` means none of that age is left after this batch,
     *                     except those it found and could not delete.
     */
    public function pruneLinesOlderThan(\DateTimeImmutable $cutoff, int $limit): PrunedBatch;
}
