<?php

/**
 * @package Corex\Tests\Fixtures\Operations
 */

declare(strict_types=1);

namespace Corex\Tests\Fixtures\Operations;

use Corex\Config\Readiness\HardeningFactSource;

/**
 * Hardening facts a test decides: every check passes except the ones it names, so a launch can be
 * tried on a clean site and on a blocked one.
 */
final class FixedHardeningFacts extends HardeningFactSource
{
    private const PASSING = [
        'ssl'                 => true,
        'fileEditDisabled'    => true,
        'debugDisplayOff'     => true,
        'defaultAdminAbsent'  => true,
        'indexingAllowed'     => true,
        'authSaltsConfigured' => true,
    ];

    /** @var array<string,bool> */
    private readonly array $facts;

    public function __construct(string ...$failing)
    {
        $this->facts = [...self::PASSING, ...array_fill_keys($failing, false)];
    }

    public function gather(): array
    {
        return $this->facts;
    }
}
