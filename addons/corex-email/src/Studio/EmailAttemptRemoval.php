<?php

/**
 * @package Corex\Email
 */

declare(strict_types=1);

namespace Corex\Email\Studio;

defined('ABSPATH') || exit;

/**
 * Removes what Email Studio keeps of one attempt to send an email.
 *
 * Apart from {@see EmailStudioStore}, which creates, updates and finds: attempts and captures are
 * written once and never changed. One goes when the submission it was sent for is deleted for good
 * (spec 105, FR-011) or anonymized (FR-024b), or by its age ({@see EmailRecordPruning}).
 */
interface EmailAttemptRemoval
{
    /**
     * Remove the record of an attempt, those of everybody else the same request was sent to, any
     * attempt made again from them, and any captured copy of their messages: also when the attempts
     * themselves are already deleted by age. A captured copy whose email had no attempt is removed
     * by its own id.
     *
     * @return int How many records were removed.
     */
    public function forgetAttempt(string $attemptId): int;
}
