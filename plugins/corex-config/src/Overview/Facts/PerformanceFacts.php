<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Facts;

defined('ABSPATH') || exit;

use Corex\Config\Insights\InsightStore;

/**
 * The front page's speed on a phone, from the checks the Insights screen kept (spec 133, FR-052).
 * PageSpeed is asked for the mobile score, so that is what every score here is. Read from the
 * store alone: the Overview never starts a check.
 */
final class PerformanceFacts
{
    /** No check was ever run. */
    public const NONE = 'none';

    public const READY = 'ready';

    private const PROVIDER = 'performance';

    private const OPTION = 'corex_insights';

    private const CHECKS = 5;

    public function __construct(private readonly InsightStore $insights)
    {
    }

    /**
     * @return array{state:'none'}|array{
     *   state: 'ready',
     *   score: int|null,
     *   grade: string,
     *   summary: string,
     *   scoredAt: int|null,
     *   lastFailed: bool,
     *   checks: list<array{score:int|null,checkedAt:int}>
     * } `score`, `grade`, `summary` and `scoredAt` are of the latest check that gave a score, null or
     *   '' when none did; `lastFailed` says a later one did not finish; `checks` is newest first,
     *   with a null score for a check that did not finish. Times are Unix times.
     */
    public function gather(): array
    {
        $checks = array_slice(array_values(array_filter(
            $this->insights->history((array) get_option(self::OPTION, []), self::PROVIDER),
            'is_array',
        )), 0, self::CHECKS);
        if ($checks === []) {
            return ['state' => self::NONE];
        }

        $scored = array_values(array_filter($checks, static fn (array $check): bool => is_numeric($check['score'] ?? null)));
        $latest = $scored[0] ?? [];

        return [
            'state'      => self::READY,
            'score'      => $this->score($latest),
            'grade'      => (string) ($latest['grade'] ?? ''),
            'summary'    => (string) ($latest['summary'] ?? ''),
            'scoredAt'   => isset($latest['checkedAt']) ? (int) $latest['checkedAt'] : null,
            'lastFailed' => $this->score($checks[0]) === null,
            'checks'     => array_map(fn (array $check): array => [
                'score'     => $this->score($check),
                'checkedAt' => (int) ($check['checkedAt'] ?? 0),
            ], $checks),
        ];
    }

    /** @param array<string,mixed> $check */
    private function score(array $check): ?int
    {
        return is_numeric($check['score'] ?? null) ? (int) $check['score'] : null;
    }
}
