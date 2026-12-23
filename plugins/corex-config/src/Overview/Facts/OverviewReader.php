<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Facts;

defined('ABSPATH') || exit;

use Corex\Config\Overview\OverviewTileFacts;
use DateTimeImmutable;

/** Opens one {@see OverviewReading} for one drawing of the page. */
final class OverviewReader
{
    public function __construct(
        private readonly OverviewTileFacts $tiles,
        private readonly SubmissionFacts $submissions,
        private readonly InboxFacts $inbox,
        private readonly EmailFacts $email,
        private readonly SignInFacts $signIns,
        private readonly PerformanceFacts $performance,
        private readonly NeedsYouFacts $needsFacts,
        private readonly NeedsYou $needs,
    ) {
    }

    /**
     * @param mixed             $days the period asked for, as it came in the address
     * @param string            $form the slug of one form, '' for every form
     * @param DateTimeImmutable $now  in the site's zone (`current_datetime()`)
     */
    public function open(mixed $days, string $form, DateTimeImmutable $now): OverviewReading
    {
        $period = OverviewPeriod::of($days, $now);

        return new OverviewReading($period, $form, [
            'tiles'          => fn (): array => $this->tiles->gather($now->getTimestamp()),
            'submissions'    => fn (): array => $this->submissions->gather($period, $form),
            'inbox'          => $this->inbox->counts(...),
            'waiting'        => fn (): array => $this->inbox->waiting($now),
            'email'          => fn (): array => $this->email->gather($period),
            'failedEmails'   => fn (): array => $this->email->failures($period),
            'failedThisWeek' => fn (OverviewReading $reading): array => $period->days === EmailFacts::WEEK
                ? $reading->failedEmails()
                : $this->email->week($now),
            'signIns'        => fn (): array => $this->signIns->gather($period),
            'performance'    => $this->performance->gather(...),
            'needs'          => fn (OverviewReading $reading): array => $this->needs->build($this->needsFacts->gather($reading)),
        ]);
    }
}
