<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Operations;

use Corex\Access\AbilityNames;
use Corex\Access\CorexAbility;
use Corex\Admin\StandalonePage;
use Corex\Security\Admin\AdminGuard;
use DateTimeImmutable;

defined('ABSPATH') || exit;

/**
 * Handles the operations-mode change (spec 065). A single `admin_post` handler gated by the shared
 * {@see AdminGuard} (capability + nonce). It hands the request to {@see ModeChangeService}, which
 * holds the rules (spec 101), and redirects (POST-redirect-GET) back to Operations & Security with
 * what the service reported. It never fakes a change, never renames WordPress core, and cannot lock
 * the operator out (maintenance always lets signed-in admins through: see {@see MaintenanceGuard}).
 */
final class OperationsModeController
{
    public const ACTION = 'corex_ops_mode';
    public const NONCE  = 'corex_ops_mode_nonce';

    private const SCREEN = 'corex-operations-security';

    /** The modes that also need "Run dangerous actions" (spec 117; Forms paused: spec 124, DECISIONS #520). */
    public const DANGEROUS_MODES = [OperationsMode::PRODUCTION, OperationsMode::MAINTENANCE, OperationsMode::FORMS_PAUSED];

    /** The `corex_return` value that sends the answer back to the Setup Wizard. */
    public const RETURN_SETUP = 'setup';

    public function __construct(
        private readonly AdminGuard $guard,
        private readonly ModeChangeService $changes,
        private readonly ?PageCachePurge $pageCaches = null,
    ) {
    }

    public function register(): void
    {
        add_action('admin_post_' . self::ACTION, [$this, 'handle']);
    }

    public function handle(): void
    {
        if (! $this->guard->verifiedPost(self::NONCE, self::ACTION, CorexAbility::MANAGE_OPERATIONS, self::SCREEN)) {
            $this->refuse(__('You are not allowed to change the operations mode, or your link expired.', 'corex'));
        }

        $mode = isset($_POST['corex_mode']) ? sanitize_key(wp_unslash($_POST['corex_mode'])) : '';

        // Production opens the site to everyone, Maintenance closes it and Forms paused closes every
        // public form: each also needs "Run dangerous actions" (spec 117, FR-003; spec 124, FR-004c).
        // The mode in force changes nothing, so it is answered rather than refused. The command line
        // has no person and keeps its rules.
        if (in_array($mode, self::DANGEROUS_MODES, true)
            && ! $this->changes->isInForce($mode)
            && ! $this->guard->verifiedPost(self::NONCE, self::ACTION, CorexAbility::RUN_DANGEROUS_ACTIONS, self::SCREEN)) {
            $this->refuse(sprintf(
                /* translators: %s: the name of a CoreX ability, "Run dangerous actions". */
                __('Switching to this mode also needs “%s”.', 'corex'),
                AbilityNames::label(CorexAbility::RUN_DANGEROUS_ACTIONS),
            ));
        }

        // The controller reads the request and reports the outcome. What the outcome is (which
        // confirmation a mode owes, whether anything changed, whether a launch is blocked) is
        // decided by the service, so the command line is held to exactly the same rules.
        $result = $this->changes->apply(new ModeChangeRequest(
            mode: $mode,
            actorId: get_current_user_id(),
            now: new DateTimeImmutable('now'),
            acknowledged: $this->ticked($mode),
            phrase: isset($_POST['corex_confirm_phrase'])
                ? sanitize_text_field(wp_unslash($_POST['corex_confirm_phrase']))
                : '',
            seenBlockers: $this->seenBlockers(),
        ));

        // The result's status is the screen's own vocabulary. "Unchanged" stays distinct from
        // "saved" all the way to the notice: "saved" over a change that did not happen teaches
        // the operator that the notice means nothing, on the one screen where it has to.
        // The Setup Wizard's launch step posts this same form (spec 118, US-WIZ-06): the same rules
        // and the same history row, and the answer goes back to the wizard.
        $return = isset($_POST['corex_return']) ? sanitize_key(wp_unslash($_POST['corex_return'])) : '';
        if ($return === self::RETURN_SETUP) {
            $this->redirectToSetup($result);
        }

        $this->redirect($result);
    }

    /**
     * Whether the box of this very mode was ticked. Without scripts every mode's box is on the page,
     * so a tick carries its mode and never confirms another. `1` is the value of the form before
     * spec 124 drew the cards, which showed one box at a time.
     */
    private function ticked(string $mode): bool
    {
        // phpcs:ignore WordPress.Security.NonceVerification.Missing -- handle() verified the nonce before anything is read.
        $ticked = isset($_POST['corex_confirm']) ? (array) wp_unslash($_POST['corex_confirm']) : [];
        $ticked = array_map(static fn (mixed $value): string => is_scalar($value) ? sanitize_key((string) $value) : '', $ticked);

        return $mode !== '' && (in_array($mode, $ticked, true) || in_array('1', $ticked, true));
    }

    /**
     * The blockers the person was shown, or null when the form did not say.
     *
     * @return list<string>|null
     */
    private function seenBlockers(): ?array
    {
        // phpcs:ignore WordPress.Security.NonceVerification.Missing -- handle() verified the nonce before anything is read.
        $seen = $_POST[ModePanel::SEEN_FIELD] ?? null;

        return is_string($seen)
            ? array_values(array_filter(array_map(sanitize_key(...), explode(',', (string) wp_unslash($seen)))))
            : null;
    }

    /** The standard refusal, at HTTP 403, with a way back to the screen. */
    private function refuse(string $message): never
    {
        status_header(403);
        nocache_headers();
        header('Content-Type: text/html; charset=' . get_bloginfo('charset'));
        echo StandalonePage::fromCore()->notice( // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- StandalonePage returns a fully-escaped self-contained document.
            __('Access denied', 'corex'),
            $message,
            admin_url('admin.php?page=corex-operations-security'),
            __('Back to Operations & Security', 'corex'),
        );
        exit;
    }

    /**
     * Back to the wizard: its Done step after a change, its launch step when a confirmation is still
     * owed or the launch was refused, with the outcome to say.
     */
    private function redirectToSetup(ModeChangeResult $result): void
    {
        $isDone = in_array($result->status, [ModeChangeResult::SAVED, ModeChangeResult::UNCHANGED], true);

        wp_safe_redirect(add_query_arg([
            'page'         => 'corex-setup',
            'corex_step'   => $isDone ? 'done' : 'launch',
            'corex_status' => $result->status,
        ] + $this->startedBlocking($result), admin_url('admin.php')) . $this->fragment($result));
        exit;
    }

    /**
     * Back to the Environment tab, saying what happened and, when a confirmation is still owed,
     * proposing the mode that owes it, so a person without scripts lands on its question.
     *
     * `corex_mode` (what was applied) and `mode` (what to offer next) are separate arguments: a
     * redirect can need to say both.
     */
    private function redirect(ModeChangeResult $result): void
    {
        $clearing = $result->status === ModeChangeResult::SAVED ? $this->pageCaches?->lastClearing() : null;

        wp_safe_redirect(add_query_arg(array_filter([
            'page'               => self::SCREEN,
            'tab'                => 'environment',
            'corex_status'       => $result->status,
            'corex_mode'         => $result->applied,
            'mode'               => $result->proposed,
            'corex_inherited'    => $result->wasInherited ? '1' : '',
            'corex_cache'        => implode(',', $clearing['asked'] ?? []),
            'corex_cache_failed' => implode(',', $clearing['failed'] ?? []),
        ]) + $this->startedBlocking($result), admin_url('admin.php')) . $this->fragment($result));
        exit;
    }

    /**
     * A change that did not happen leads to the sentence that says so, wherever it is on the page
     * and with scripts off too.
     */
    private function fragment(ModeChangeResult $result): string
    {
        return in_array($result->status, [ModeChangeResult::SAVED, ModeChangeResult::UNCHANGED], true)
            ? ''
            : '#' . ModePanel::REFUSAL_ID;
    }

    /** @return array<string,string> the checks that began to block since the page was opened */
    private function startedBlocking(ModeChangeResult $result): array
    {
        $keys = array_column($result->startedBlocking, 'key');

        return $keys === [] ? [] : ['corex_started' => implode(',', $keys)];
    }
}
