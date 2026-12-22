<?php

/**
 * @package Corex\Tests\Support
 */

declare(strict_types=1);

namespace Corex\Tests\Support;

use Corex\Boot;
use Corex\Support\BootLogger;

/**
 * A boot log of one test's own, for a test that makes a listener fail on purpose: the shared log must stay
 * empty of errors, since `BootContextsTest` reads it for a provider that did not boot.
 */
final class OwnBootLog
{
    private function __construct(private readonly BootLogger $shared, private readonly BootLogger $own)
    {
    }

    public static function start(): self
    {
        $container = Boot::app()->container();
        $log = new self($container->make(BootLogger::class), new BootLogger(false));
        $container->instance(BootLogger::class, $log->own);

        return $log;
    }

    /** @return list<string> */
    public function messages(): array
    {
        return array_column($this->own->messages(), 'message');
    }

    public function stop(): void
    {
        Boot::app()->container()->instance(BootLogger::class, $this->shared);
    }
}
