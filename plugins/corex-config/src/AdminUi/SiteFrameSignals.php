<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\AdminUi;

defined('ABSPATH') || exit;

use Corex\Access\CorexAbility;
use Corex\Admin\Frame\FrameSignals;
use Corex\Admin\Frame\ModeBadge;
use Corex\Config\Notifications\NotificationBell;
use Corex\Config\Operations\OperationsMode;
use Corex\Config\Operations\OperationsModeStore;
use Corex\Config\Submissions\SubmissionInboxQuery;
use Corex\Config\Submissions\SubmissionQueryService;
use Corex\Security\Admin\AdminGuard;
use Throwable;

/**
 * This site's answers for the frame around every CoreX screen: what waits unread, the mode, and the
 * bell (spec 133, FR-013 and FR-014).
 */
final class SiteFrameSignals implements FrameSignals
{
    private const INBOX = 'corex-submissions';
    private const NOTIFICATIONS = 'corex-notifications';
    private const MODE_SCREEN = 'admin.php?page=corex-operations-security&tab=environment';

    public function __construct(
        private readonly SubmissionQueryService $submissions,
        private readonly NotificationBell $bell,
        private readonly OperationsModeStore $modes,
        private readonly OperationsMode $describer,
        private readonly AdminGuard $guard,
    ) {
    }

    public function unreadOn(string $slug): int
    {
        return match ($slug) {
            self::INBOX => $this->unreadSubmissions(),
            self::NOTIFICATIONS => $this->bell->unread(),
            default => 0,
        };
    }

    public function mode(): ?ModeBadge
    {
        $mode = $this->modes->current();

        if ($mode === OperationsMode::PRODUCTION) {
            return null;
        }

        $described = $this->describer->describe($mode);

        return new ModeBadge($described['label'], $described['tone'], $this->modeUrl());
    }

    public function bell(): string
    {
        return $this->bell->render();
    }

    private function modeUrl(): string
    {
        return $this->guard->authorized(CorexAbility::MANAGE_OPERATIONS) ? admin_url(self::MODE_SCREEN) : '';
    }

    /**
     * The query leaves test and trashed submissions out by itself. It refuses a person who may not
     * see the inbox, and that person's count is nothing, as is one that could not be read.
     */
    private function unreadSubmissions(): int
    {
        try {
            $query = SubmissionInboxQuery::from(['unread' => '1', 'per_page' => 1]);

            return $this->submissions->query(get_current_user_id(), $query)['total'];
        } catch (Throwable) {
            return 0;
        }
    }
}
