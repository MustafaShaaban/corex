<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Retention;

defined('ABSPATH') || exit;

/**
 * What one retention run did: how many submissions the action was applied to, and how many it left
 * as they were because a file uploaded with them could not be removed (spec 105, FR-024c).
 */
final readonly class SubmissionRetentionRun
{
    public function __construct(
        public int $applied = 0,
        public int $leftForAFile = 0,
    ) {
    }
}
