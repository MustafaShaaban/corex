<?php

/**
 * @package Corex\Email
 */

declare(strict_types=1);

namespace Corex\Email\Delivery;

defined('ABSPATH') || exit;

/**
 * Finds the first attempt of a request, for attempts recorded before each kept it
 * (DECISIONS #794).
 *
 * Apart from {@see \Corex\Email\Studio\EmailStudioStore}, so that a store of somebody else's goes on
 * working without it: a retry of an old attempt there is led back to that attempt only.
 */
interface FirstAttemptLookup
{
    /** @return string|null The attempt's id, or null when nothing is kept of the request. */
    public function firstAttemptOf(string $requestId): ?string;
}
