<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Submissions;

defined('ABSPATH') || exit;

use InvalidArgumentException;

/**
 * Normalized filters for one permission-scoped Inbox page.
 */
final readonly class SubmissionInboxQuery
{
    public const STATUSES = ['new', 'in_progress', 'replied', 'closed', 'spam', 'archived'];

    /**
     * A filter, not a status a submission has: new or in progress, the work still open. The
     * Overview's forms card counts it and links here with it (spec 118, US-OVR-05).
     */
    public const OPEN = 'open';

    /** The statuses {@see OPEN} stands for. */
    public const OPEN_STATUSES = ['new', 'in_progress'];

    /** Marks a `flow` value as a form slug rather than a flow id. */
    public const SLUG_PREFIX = 'slug:';

    public const VIEW_INBOX = 'inbox';
    public const VIEW_TRASH = 'trash';

    /** Owner filters that name nobody: owned by no one, and left to a form's owner who was never set. */
    public const OWNED_BY_NOBODY = 'none';
    public const OWNED_BY_FORM_OWNER = 'flow_owner';

    private const MAX_PAGE_SIZE = 100;

    private function __construct(
        public string $search,
        public int $flowId,
        /**
         * Set instead of `flowId` when the chosen form has no flow row — a form registered in code
         * through `FormRegistry`, whose submissions carry `corex_form_slug` and no `corex_flow_id`.
         * Exactly one of the two is ever set.
         */
        public string $formSlug,
        public string $status,
        public string $owner,
        public string $dateFrom,
        public string $dateTo,
        public bool $includeTest,
        public int $page,
        public int $perPage,
        /** The trash and not the inbox: a view of its own, beside the filters (spec 105). */
        public bool $trashed = false,
        /** Only submissions nobody has read yet (spec 118). */
        public bool $unread = false,
        /** The search is for who sent it only, and not for the form too (spec 133, FR-021). */
        public bool $senderOnly = false,
    ) {
    }

    /** @param array<string,mixed> $input */
    public static function from(array $input): self
    {
        $status = trim((string) ($input['status'] ?? ''));
        if ($status !== '' && $status !== self::OPEN && ! in_array($status, self::STATUSES, true)) {
            throw new InvalidArgumentException('The submission status filter is invalid.');
        }

        $owner = trim((string) ($input['owner'] ?? ''));
        if ($owner !== '' && preg_match('/^(none|flow_owner|(user|team|role):[a-z0-9_-]+)$/D', $owner) !== 1) {
            throw new InvalidArgumentException('The submission owner filter is invalid.');
        }

        $dateFrom = self::date((string) ($input['date_from'] ?? ''));
        $dateTo   = self::date((string) ($input['date_to'] ?? ''));
        if ($dateFrom !== '' && $dateTo !== '' && $dateFrom > $dateTo) {
            throw new InvalidArgumentException('The submission date range is invalid.');
        }

        // `flow` is either a numeric flow id or `slug:<form-slug>` for a code-registered form that
        // has no flow row. Casting the latter with (int) would silently yield 0 — "all forms" —
        // which reads as a filter that quietly ignored you.
        $flow     = trim((string) ($input['flow'] ?? ''));
        $formSlug = str_starts_with($flow, self::SLUG_PREFIX)
            ? sanitize_key(substr($flow, strlen(self::SLUG_PREFIX)))
            : '';

        return new self(
            search: trim((string) ($input['search'] ?? '')),
            flowId: $formSlug === '' ? max(0, (int) $flow) : 0,
            formSlug: $formSlug,
            status: $status,
            owner: $owner,
            dateFrom: $dateFrom,
            dateTo: $dateTo,
            includeTest: filter_var($input['include_test'] ?? false, FILTER_VALIDATE_BOOL),
            page: max(1, (int) ($input['page'] ?? 1)),
            perPage: min(self::MAX_PAGE_SIZE, max(1, (int) ($input['per_page'] ?? 20))),
            trashed: self::view((string) ($input['view'] ?? '')) === self::VIEW_TRASH,
            unread: filter_var($input['unread'] ?? false, FILTER_VALIDATE_BOOL),
            senderOnly: ($input['search_in'] ?? '') === 'sender',
        );
    }

    private static function view(string $value): string
    {
        $value = trim($value);
        if (! in_array($value, ['', self::VIEW_INBOX, self::VIEW_TRASH], true)) {
            throw new InvalidArgumentException('The submission view is invalid.');
        }

        return $value;
    }

    private static function date(string $value): string
    {
        $value = trim($value);
        if ($value !== '' && preg_match('/^\d{4}-\d{2}-\d{2}$/', $value) !== 1) {
            throw new InvalidArgumentException('The submission date filter is invalid.');
        }

        return $value;
    }
}
