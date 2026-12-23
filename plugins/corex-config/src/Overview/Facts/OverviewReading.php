<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Facts;

defined('ABSPATH') || exit;

use Throwable;

/**
 * The answers one drawing of the Overview is made from (spec 133, FR-030 to FR-037). The headline,
 * the tiles and the cards ask for the same figures, and a figure can take a while on a busy site,
 * so each is read once, when it is first asked for. One that failed fails again for whoever asks
 * next, so each card still says on its own that it could not load.
 */
final class OverviewReading
{
    /** @var array<string,mixed> */
    private array $answers = [];

    /** @var array<string,Throwable> */
    private array $failures = [];

    /**
     * @param string $form the slug of the one form the submissions are shown for, '' for every form
     * @param array<string,callable(self):mixed> $sources how to read each answer, by the name asked for below
     */
    public function __construct(
        public readonly OverviewPeriod $period,
        public readonly string $form,
        private readonly array $sources,
    ) {
    }

    /** @return array<string,mixed> what {@see \Corex\Config\Overview\OverviewTileFacts::gather()} gives */
    public function tiles(): array
    {
        return $this->once(__FUNCTION__);
    }

    /** @return array<string,mixed> what {@see SubmissionFacts::gather()} gives */
    public function submissions(): array
    {
        return $this->once(__FUNCTION__);
    }

    /** @return array{open:int,yours:int,unread:int} */
    public function inbox(): array
    {
        return $this->once(__FUNCTION__);
    }

    /** @return array{total:int,unowned:int} */
    public function waiting(): array
    {
        return $this->once(__FUNCTION__);
    }

    /** @return array<string,mixed> what {@see EmailFacts::gather()} gives */
    public function email(): array
    {
        return $this->once(__FUNCTION__);
    }

    /** @return array{failed:int,addresses:int|null,unlisted:int} those of the period */
    public function failedEmails(): array
    {
        return $this->once(__FUNCTION__);
    }

    /** @return array{failed:int,addresses:int|null,unlisted:int} those of the last seven days */
    public function failedThisWeek(): array
    {
        return $this->once(__FUNCTION__);
    }

    /** @return array<string,mixed> what {@see SignInFacts::gather()} gives */
    public function signIns(): array
    {
        return $this->once(__FUNCTION__);
    }

    /** @return array<string,mixed> what {@see PerformanceFacts::gather()} gives */
    public function performance(): array
    {
        return $this->once(__FUNCTION__);
    }

    /** @return array{items:list<array<string,string>>,unchecked:list<array{key:string,name:string}>} */
    public function needs(): array
    {
        return $this->once(__FUNCTION__);
    }

    private function once(string $name): mixed
    {
        if (isset($this->failures[$name])) {
            throw $this->failures[$name];
        }

        if (! array_key_exists($name, $this->answers)) {
            try {
                $this->answers[$name] = ($this->sources[$name])($this);
            } catch (Throwable $failure) {
                throw $this->failures[$name] = $failure;
            }
        }

        return $this->answers[$name];
    }
}
