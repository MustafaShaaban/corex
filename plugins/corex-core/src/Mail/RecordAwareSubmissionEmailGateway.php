<?php

/**
 * @package Corex
 */

declare(strict_types=1);

namespace Corex\Mail;

defined('ABSPATH') || exit;

/**
 * What a submission email gateway can add when it deletes its delivery records after a time
 * (DECISIONS #794). A submission can be kept longer than the record of an email it sent, and an
 * email whose record is gone can be neither sent again nor opened. Optional: a gateway that
 * implements only {@see SubmissionEmailGateway}, as a client site's may, keeps working as before.
 */
interface RecordAwareSubmissionEmailGateway extends SubmissionEmailGateway
{
    /** Whether the delivery record of this attempt is still kept. */
    public function hasRecordOf(string $attemptId): bool;
}
