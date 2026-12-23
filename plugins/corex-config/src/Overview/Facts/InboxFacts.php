<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Facts;

defined('ABSPATH') || exit;

use Corex\Config\Submissions\SubmissionFigures;
use Corex\Config\Submissions\SubmissionInboxQuery;
use Corex\Config\Submissions\SubmissionQueryService;
use DateTimeImmutable;

/**
 * What stands in this person's inbox now, whatever the period: open, given to them, unread, and
 * waiting (spec 133, user story 2). The first three are the Inbox's own query, so a number is what
 * its link opens; it leaves out tests, the trash and spam because what is open holds none.
 *
 * Asked only when {@see InboxReach} is ready. A count that fails is not caught here: it is no zero.
 */
final class InboxFacts
{
    private const WAITING_DAYS = 2;

    public function __construct(
        private readonly SubmissionQueryService $queries,
        private readonly SubmissionFigures $figures,
        private readonly InboxReach $reach,
    ) {
    }

    /** @return array{open:int,yours:int,unread:int} */
    public function counts(): array
    {
        return [
            'open'   => $this->count([]),
            'yours'  => $this->count(['owner' => 'user:' . get_current_user_id()]),
            'unread' => $this->count(['unread' => '1']),
        ];
    }

    /**
     * The open submissions that arrived more than two days ago, and those of them nobody owns.
     *
     * @param DateTimeImmutable $now in the site's zone, which is the zone submissions are dated in
     *
     * @return array{total:int,unowned:int}
     */
    public function waiting(DateTimeImmutable $now): array
    {
        $scope = $this->reach->scope();

        return $scope === null
            ? ['total' => 0, 'unowned' => 0]
            : $this->figures->countWaiting($scope, $now->modify('-' . self::WAITING_DAYS . ' days')->format('Y-m-d H:i:s'));
    }

    /** @param array<string,string> $filter */
    private function count(array $filter): int
    {
        $query = SubmissionInboxQuery::from($filter + ['status' => SubmissionInboxQuery::OPEN, 'per_page' => 1]);

        return $this->queries->query(get_current_user_id(), $query)['total'];
    }
}
