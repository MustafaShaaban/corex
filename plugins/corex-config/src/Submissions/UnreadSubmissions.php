<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Submissions;

defined('ABSPATH') || exit;

/**
 * How many submissions a person has not read. The number stands beside Inbox on every CoreX screen
 * (spec 133, FR-013), so it is a count alone and reads no submission.
 */
interface UnreadSubmissions
{
    /** The submissions the inbox lists as unread for this scope: no tests, and nothing in the trash. */
    public function countUnread(SubmissionAccessScope $scope): int;
}
