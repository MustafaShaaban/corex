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
use Corex\Config\Submissions\SubmissionAccessPolicy;
use Corex\Config\Submissions\UnreadSubmissions;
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
        private readonly UnreadSubmissions $submissions,
        private readonly SubmissionAccessPolicy $inbox,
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
     * A person who may not see the inbox has no scope in it, and their count is nothing, as is one
     * that could not be read.
     */
    private function unreadSubmissions(): int
    {
        try {
            $scope = $this->inbox->scopeFor(get_current_user_id());

            return $scope === null ? 0 : $this->submissions->countUnread($scope);
        } catch (Throwable) {
            return 0;
        }
    }
}
