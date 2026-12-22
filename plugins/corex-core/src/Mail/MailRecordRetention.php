<?php

/**
 * @package Corex
 */

declare(strict_types=1);

namespace Corex\Mail;

defined('ABSPATH') || exit;

/**
 * How long a site keeps its records of the emails it sent: the mail log and Email Studio's
 * delivery records (DECISIONS #794). They name recipients and subjects, so they are deleted, for
 * good, once this many days have passed. A captured email's content goes sooner, after its 30.
 */
final class MailRecordRetention
{
    public const DAYS = 180;
}
