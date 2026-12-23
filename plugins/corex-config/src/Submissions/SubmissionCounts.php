<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Submissions;

use Corex\Config\Overview\Facts\OverviewPeriod;
use Throwable;

defined('ABSPATH') || exit;

/**
 * The line of counts under the inbox's name (spec 133, user story 3): what is open, what nobody has
 * read, and what arrived in the last 30 days, each within what this person can see. A count that
 * could not be read is left out of the line and is never a zero.
 */
final readonly class SubmissionCounts
{
    private const DAYS = 30;

    public function __construct(private SubmissionFigures $figures, private UnreadSubmissions $unread)
    {
    }

    /** @return array{line:string,unread:int|null} the sentence, and the number that stands in the menu */
    public function of(SubmissionAccessScope $scope): array
    {
        $period  = OverviewPeriod::of(self::DAYS, current_datetime());
        $open    = $this->counted(fn (): int => $this->figures->countWaiting($scope, $period->dayAfter() . ' 00:00:00')['total']);
        $unread  = $this->counted(fn (): int => $this->unread->countUnread($scope));
        $arrived = $this->counted(fn (): int => array_sum(
            $this->figures->countByDay($scope, $period->firstDay(), $period->dayAfter()),
        ));

        return ['line' => trim($this->standing($open, $unread) . ' ' . $this->arrived($arrived)), 'unread' => $unread];
    }

    private function standing(?int $open, ?int $unread): string
    {
        /* translators: %s: how many submissions are open, meaning new or in progress. */
        $openWords = $open === null ? '' : sprintf(_n('%s open', '%s open', $open, 'corex'), number_format_i18n($open));
        /* translators: %s: how many submissions nobody has read. */
        $unreadWords = $unread === null ? '' : sprintf(_n('%s unread', '%s unread', $unread, 'corex'), number_format_i18n($unread));

        return match (true) {
            $openWords === '' && $unreadWords === '' => '',
            $openWords === '' || $unreadWords === '' => sprintf(
                /* translators: %s: one count of submissions, for example "12 open". */
                __('%s.', 'corex'),
                $openWords . $unreadWords,
            ),
            /* translators: 1: a count of submissions, for example "12 open". 2: another, for example "3 unread". */
            default => sprintf(__('%1$s, %2$s.', 'corex'), $openWords, $unreadWords),
        };
    }

    private function arrived(?int $count): string
    {
        return $count === null ? '' : sprintf(
            /* translators: %s: how many submissions arrived. */
            _n('%s arrived in the last 30 days.', '%s arrived in the last 30 days.', $count, 'corex'),
            number_format_i18n($count),
        );
    }

    /** @param callable():int $count */
    private function counted(callable $count): ?int
    {
        try {
            return $count();
        } catch (Throwable) {
            return null;
        }
    }
}
