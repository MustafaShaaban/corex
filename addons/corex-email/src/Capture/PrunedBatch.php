<?php

/**
 * @package Corex\Email
 */

declare(strict_types=1);

namespace Corex\Email\Capture;

defined('ABSPATH') || exit;

/**
 * What one batch of the daily clean-up did: how many old records it found, and how many of those it
 * deleted. The two differ when WordPress, or a plugin on its hooks, refuses a deletion.
 */
final readonly class PrunedBatch
{
    public function __construct(public int $found, public int $removed)
    {
    }
}
