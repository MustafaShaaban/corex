<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Retention;

use Corex\Config\Submissions\SubmissionAccessScope;

defined('ABSPATH') || exit;

/**
 * What the retention panel's "Anonymize personal data" asks to do it (spec 105, US5).
 *
 * A submission's files and the records of its emails are stored apart from it, and go before what
 * is stored on it does. Retention asks for the whole of that here and removes nothing itself.
 */
interface SubmissionRetentionAnonymizer
{
    /**
     * Anonymize the due submissions this person may act on, as one retention run.
     *
     * One the person may not see, or that is gone, is passed over. One with a file that cannot be
     * removed is left, still due, and counted as left.
     *
     * @param list<int> $ids
     */
    public function anonymizeForRetention(SubmissionAccessScope $scope, array $ids): SubmissionRetentionRun;
}
