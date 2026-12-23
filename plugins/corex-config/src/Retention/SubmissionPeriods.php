<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Retention;

use Corex\Config\Submissions\SubmissionTrashRetention;

defined('ABSPATH') || exit;

/**
 * The two periods of the Settings page Data retention (spec 133): how long submissions are kept, and
 * how long a deleted one stays in the trash. Read and written through the services that apply them,
 * so Settings, the Inbox and the clean-up always speak of the same numbers.
 */
final class SubmissionPeriods
{
    public const KEEP  = 'retention.submissions_days';
    public const TRASH = 'trash.submissions_days';

    public function __construct(
        private readonly SubmissionRetention $retention,
        private readonly SubmissionTrashRetention $trash,
    ) {
    }

    public function owns(string $key): bool
    {
        return in_array($key, [self::KEEP, self::TRASH], true);
    }

    public function get(string $key): string
    {
        return (string) ($key === self::KEEP ? $this->retention->days() : $this->trash->retentionDays());
    }

    public function set(string $key, int $days): void
    {
        $key === self::KEEP ? $this->retention->setDays($days) : $this->trash->setDays($days);
    }
}
