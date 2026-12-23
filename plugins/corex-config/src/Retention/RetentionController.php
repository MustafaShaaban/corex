<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Retention;

use Corex\Access\CorexAbility;
use Corex\Admin\StandalonePage;
use Corex\Config\Settings\SettingsPages;
use Corex\Config\Submissions\SubmissionAccessPolicy;
use Corex\Config\Submissions\SubmissionTrashRetention;
use Corex\Security\Admin\AdminGuard;

defined('ABSPATH') || exit;

/**
 * Handles the retention actions (spec 065): save the window, and prune old submissions. Both are
 * `admin_post` handlers gated by the shared {@see AdminGuard} (capability + nonce). Pruning additionally
 * requires the confirmation box — it never deletes without an explicit preview + confirm — and an
 * action the form offers; anything else is refused before the retention service is reached. PRG redirects
 * back to the screen the form was on, the Inbox or Settings' Data retention, with a status and, after
 * a prune, the action that ran, how many submissions it handled and how many it left because a file
 * could not be removed, which is all the screen has to report the result from.
 */
final class RetentionController
{
    public const SAVE_ACTION  = 'corex_retention_save';
    public const PRUNE_ACTION = 'corex_retention_prune';
    public const NONCE        = 'corex_retention_nonce';

    /** The post field that says the form was the Settings page's, and the one value it takes (spec 133). */
    public const RETURN_FIELD       = 'corex_return';
    public const RETURN_TO_SETTINGS = 'settings';

    public function __construct(
        private readonly AdminGuard $guard,
        private readonly SubmissionRetention $retention,
        private readonly RetentionSettings $settings,
        private readonly SubmissionTrashRetention $trash,
        private readonly SubmissionAccessPolicy $access,
    ) {
    }

    public function register(): void
    {
        add_action('admin_post_' . self::SAVE_ACTION, [$this, 'save']);
        add_action('admin_post_' . self::PRUNE_ACTION, [$this, 'prune']);
    }

    public function save(): void
    {
        $this->assertAllowed(self::SAVE_ACTION, CorexAbility::MANAGE_SETTINGS);

        $days = isset($_POST['corex_retention_days']) ? (int) $_POST['corex_retention_days'] : 0;
        $this->retention->setDays($days);
        // Left as it is when the form did not send it: an older page, or another form.
        if (isset($_POST['corex_trash_days'])) {
            $this->trash->setDays((int) $_POST['corex_trash_days']);
        }

        $this->redirect('retention-saved');
    }

    public function prune(): void
    {
        $this->assertAllowed(self::PRUNE_ACTION, CorexAbility::RUN_DANGEROUS_ACTIONS);

        $confirmed = isset($_POST['corex_confirm']) && $_POST['corex_confirm'] === '1';
        if (! $confirmed) {
            $this->redirect('retention-confirm');

            return;
        }

        $action = isset($_POST['corex_retention_action'])
            ? sanitize_key(wp_unslash($_POST['corex_retention_action']))
            : 'trash';
        if (! $this->settings->isAction($action)) {
            $this->redirect('retention-invalid');

            return;
        }

        // Someone routing gave work to has an inbox of their own and does not manage everybody's:
        // archiving takes every due submission (spec 122, FR-013).
        if (! $this->guard->authorized(CorexAbility::MANAGE_SUBMISSIONS) && ! $this->guard->authorized('manage_options')) {
            $this->refuse();
        }

        // What this person may see in the inbox is what they may move out of it (spec 105, FR-023).
        $scope = $this->access->scopeFor(get_current_user_id());
        if ($scope === null) {
            $this->refuse();
        }

        $includeTest = isset($_POST['corex_include_test']) && $_POST['corex_include_test'] === '1';
        $run = $this->retention->prune($scope, $action, $includeTest);
        $this->redirect('retention-pruned', [
            'corex_count' => $run->applied,
            'corex_left' => $run->leftForAFile,
            'corex_action' => $action,
        ]);
    }

    /** Saving the policy needs "Manage settings"; applying it "Run dangerous actions" (spec 117, FR-004). */
    private function assertAllowed(string $action, string $ability): void
    {
        if (! $this->guard->verifiedPost(self::NONCE, $action, $ability, 'corex-submissions')) {
            $this->refuse();
        }
    }

    private function refuse(): never
    {
        status_header(403);
        nocache_headers();
        header('Content-Type: text/html; charset=' . get_bloginfo('charset'));
        echo StandalonePage::fromCore()->notice( // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- StandalonePage returns a fully-escaped self-contained document.
            __('Access denied', 'corex'),
            __('You are not allowed to change retention, or your link expired.', 'corex'),
            admin_url('admin.php?page=corex-submissions'),
            __('Back to the Inbox', 'corex'),
        );
        exit;
    }

    /**
     * @param array<string,int|string> $outcome What the screen needs, besides the status, to report what happened.
     */
    private function redirect(string $status, array $outcome = []): void
    {
        // A fixed word chooses the screen; an address is never taken from the request.
        // phpcs:ignore WordPress.Security.NonceVerification.Missing -- verified before any redirect.
        $fromSettings = ($_POST[self::RETURN_FIELD] ?? '') === self::RETURN_TO_SETTINGS;
        $screen       = $fromSettings
            ? ['page' => SettingsPages::SCREEN, 'section' => 'retention']
            : ['page' => 'corex-submissions'];
        $args         = $screen + ['corex_status' => $status] + $outcome;

        wp_safe_redirect(add_query_arg($args, admin_url('admin.php')));
        exit;
    }
}
