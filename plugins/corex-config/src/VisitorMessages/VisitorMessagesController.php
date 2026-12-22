<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\VisitorMessages;

defined('ABSPATH') || exit;

use Corex\Access\CorexAbility;
use Corex\Admin\StandalonePage;
use Corex\Security\Admin\AdminGuard;
use DateTimeImmutable;

/**
 * Reads the "Messages for visitors" form (spec 124, FR-007). The screen calls it before anything is
 * drawn: a save redirects, and a refusal is kept for the card to draw in the same request, with what
 * the person typed, so nothing typed is written anywhere it was not saved.
 */
final class VisitorMessagesController
{
    public const ACTION = 'corex_visitor_messages';
    public const NONCE  = 'corex_visitor_messages_nonce';

    /** The `corex_status` of a save that worked. */
    public const SAVED = 'messages_saved';

    private const SCREEN = 'corex-operations-security';

    private ?MessagesOutcome $refusal = null;

    public function __construct(
        private readonly AdminGuard $guard,
        private readonly VisitorMessagesService $messages,
    ) {
    }

    /** The save refused in this request, or null. */
    public function refusal(): ?MessagesOutcome
    {
        return $this->refusal;
    }

    public function handle(): void
    {
        if (! isset($_POST[self::NONCE])) {
            return;
        }
        if (! $this->guard->verifiedPost(self::NONCE, self::ACTION, CorexAbility::MANAGE_OPERATIONS, self::SCREEN)) {
            $this->deny();
        }

        $outcome = $this->messages->save($this->drafts(), get_current_user_id(), new DateTimeImmutable('now'));
        if (! $outcome->isSaved) {
            $this->refusal = $outcome;

            return;
        }

        wp_safe_redirect(add_query_arg(array_filter([
            'page'               => self::SCREEN,
            'tab'                => 'environment',
            'corex_status'       => self::SAVED,
            'corex_cache'        => implode(',', $outcome->clearing['asked'] ?? []),
            'corex_cache_failed' => implode(',', $outcome->clearing['failed'] ?? []),
        ]), admin_url('admin.php')));
        exit;
    }

    /** @return array<string,MessageDraft> what was typed, for the modes the form carried */
    private function drafts(): array
    {
        // phpcs:ignore WordPress.Security.NonceVerification.Missing, WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- handle() verified the nonce; typed() cleans each value.
        $posted = isset($_POST[self::ACTION]) ? (array) wp_unslash($_POST[self::ACTION]) : [];
        $drafts = [];
        foreach (VisitorMessageStore::MODES as $mode) {
            if (! is_array($posted[$mode] ?? null)) {
                continue;
            }

            $texts         = is_array($posted[$mode]['text'] ?? null) ? $posted[$mode]['text'] : [];
            $drafts[$mode] = new MessageDraft(
                array_map($this->typed(...), $texts),
                $this->typed($posted[$mode]['date'] ?? ''),
                $this->typed($posted[$mode]['time'] ?? ''),
            );
        }

        return $drafts;
    }

    /**
     * Plain text exactly as typed: it is escaped wherever it is shown, so a sentence with `<` or `%`
     * in it stays that sentence. Only what no field can show goes: broken UTF-8, control characters.
     */
    private function typed(mixed $value): string
    {
        $text = is_string($value) ? str_replace(["\r\n", "\r"], "\n", wp_check_invalid_utf8($value)) : '';

        return trim((string) preg_replace('/[^\P{Cc}\n\t]/u', '', $text));
    }

    private function deny(): never
    {
        status_header(403);
        nocache_headers();
        header('Content-Type: text/html; charset=' . get_bloginfo('charset'));
        echo StandalonePage::fromCore()->notice( // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- StandalonePage returns a fully-escaped self-contained document.
            __('Access denied', 'corex'),
            __('You are not allowed to change the messages for visitors, or your link expired.', 'corex'),
            admin_url('admin.php?page=' . self::SCREEN . '&tab=environment'),
            __('Back to Operations & Security', 'corex'),
        );
        exit;
    }
}
