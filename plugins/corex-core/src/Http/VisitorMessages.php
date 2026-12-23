<?php

/**
 * @package Corex
 */

declare(strict_types=1);

namespace Corex\Http;

defined('ABSPATH') || exit;

use Closure;

/**
 * The messages for visitors of each mode that closes something (spec 124, FR-007), as
 * {@see PublicSubmissionPause} and the maintenance page read them.
 *
 * corex-config fills this from what the owner saved, through a function called only when a mode's
 * words are asked for, so building it at boot reads nothing. Without corex-config every mode says
 * CoreX's own words, with no back-by time.
 */
final readonly class VisitorMessages
{
    /** @param array<string,VisitorMessage>|Closure(string):VisitorMessage $messages by mode */
    public function __construct(private array|Closure $messages = [])
    {
    }

    public function for(string $mode): VisitorMessage
    {
        return $this->messages instanceof Closure
            ? ($this->messages)($mode)
            : $this->messages[$mode] ?? new VisitorMessage();
    }
}
