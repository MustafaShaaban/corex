<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Operations;

defined('ABSPATH') || exit;

use Corex\Access\CorexAbility;
use Corex\Admin\StandalonePage;
use Corex\Config\VisitorMessages\MaintenancePage;
use Corex\Config\VisitorMessages\OwnMaintenancePage;
use Corex\Http\PublicSubmissionPause;
use DateTimeImmutable;

/**
 * The safe public behaviour of Maintenance mode (spec 065): when the operations mode is
 * `maintenance`, anonymous front-end visitors receive an accessible 503 maintenance page, but any
 * signed-in administrator (or admin/login/cron/AJAX/REST context) passes straight through, so the
 * operator can never lock themselves out. It renames no WordPress core files. Public form
 * submissions, which arrive over REST, are closed by {@see PublicSubmissionGuard} (spec 112).
 *
 * What the page says is {@see MaintenancePage}'s, unless the site has a page of its own (spec 124,
 * FR-009). A person who manages operations sees the same answer in any mode by asking for its
 * preview (FR-010).
 */
final class MaintenanceGuard
{
    /** The query argument that asks for the preview. It changes nothing, so it carries no nonce. */
    public const PREVIEW = 'corex_maintenance_preview';

    public function __construct(
        private readonly MaintenanceDecision $decision,
        private readonly PublicSubmissionPause $pause,
        private readonly MaintenancePage $page,
        private readonly OwnMaintenancePage $ownPage,
        private readonly ModeRobots $robots,
    ) {
    }

    public function register(): void
    {
        add_action('template_redirect', [$this, 'maybeBlock'], 0);
    }

    public function maybeBlock(): void
    {
        if (! $this->isPreview() && ! $this->shouldBlock()) {
            return;
        }

        $now = new DateTimeImmutable('now');
        nocache_headers();
        header('Retry-After: ' . $this->pause->retryAfter(PublicSubmissionPause::MAINTENANCE, $now));
        status_header(503);
        header('Content-Type: text/html; charset=' . get_bloginfo('charset'));

        if ($this->ownPage->exists()) {
            $this->ownPage->show();
            exit;
        }

        // A complete, self-contained document: the 503 renders with no theme and no enqueued CoreX
        // stylesheet, so StandalonePage inlines the tokens and its own sheet.
        echo $this->page($now); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- StandalonePage returns a fully-escaped self-contained document.
        exit;
    }

    /**
     * The maintenance page as a full, self-contained HTML document, kept out of search results only
     * where the environment keeps the whole site out (FR-002): a 503 is not indexed by itself.
     */
    public function page(DateTimeImmutable $now): string
    {
        return StandalonePage::fromCore()->document(
            $this->page->title(),
            $this->page->bodyHtml($now),
            'maintenance',
            ! $this->robots->keepsOut(),
        );
    }

    /** Whether a person who manages operations asked to see the page, in whatever mode the site is. */
    public function isPreview(): bool
    {
        // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- a read-only view for people with the ability; it changes nothing.
        return isset($_GET[self::PREVIEW]) && current_user_can(CorexAbility::MANAGE_OPERATIONS);
    }

    /**
     * Whether this request should be answered with the maintenance notice: Maintenance closes the
     * site to the visitor ({@see MaintenanceDecision}) and the request is a normal front-end one.
     * Pure of output, so it is testable.
     */
    public function shouldBlock(): bool
    {
        // Never intercept admin, cron, AJAX, or REST contexts. Public submissions over REST are
        // closed by PublicSubmissionGuard instead, which answers them as an API should.
        if (is_admin() || wp_doing_cron() || wp_doing_ajax() || (defined('REST_REQUEST') && REST_REQUEST)) {
            return false;
        }

        return $this->decision->closedToCurrentVisitor();
    }
}
