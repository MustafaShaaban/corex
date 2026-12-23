<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\AdminUi\Search;

defined('ABSPATH') || exit;

use Corex\Admin\Frame\ScreenList;
use Corex\Admin\Frame\SearchText;
use Corex\Config\Submissions\InboxSubmissionAddress;
use Corex\Config\Submissions\SubmissionAccessPolicy;
use Corex\Config\Submissions\SubmissionInboxQuery;
use Corex\Config\Submissions\SubmissionInboxReader;
use Corex\Support\DateTime\AdminDateTime;

/** Submissions by who sent them: those the person sees in the Inbox, found where its search looks for a sender. */
final class SubmissionsSource implements SearchSource
{
    private const AT_MOST = 5;

    public function __construct(
        private readonly SubmissionInboxReader $inbox,
        private readonly SubmissionAccessPolicy $access,
        private readonly AdminDateTime $dates,
    ) {
    }

    public function find(string $query): array
    {
        $scope = $this->access->scopeFor(get_current_user_id());
        if ($scope === null) {
            return [];
        }

        $page = $this->inbox->queryInbox(SubmissionInboxQuery::from(['search' => $query, 'search_in' => 'sender', 'per_page' => self::AT_MOST]), $scope);

        return array_map($this->result(...), $page['items']);
    }

    /** @param array<string,mixed> $submission */
    private function result(array $submission): SearchResult
    {
        $id     = (int) $submission['id'];
        $sender = trim((string) $submission['submitter_name']) ?: trim((string) $submission['submitter_email']);
        $name   = sprintf(
            /* translators: a submission in the search. 1: who sent it. 2: the day it was sent. */
            __('%1$s, %2$s', 'corex'),
            $sender === '' ? __('No name', 'corex') : $sender,
            $this->dates->format((string) $submission['created_at'], AdminDateTime::DATE)->human,
        );

        return new SearchResult(
            'submission-' . $id,
            SearchText::under(ScreenList::titleOf('submissions'), $name),
            InboxSubmissionAddress::to($id),
        );
    }
}
