<?php

/**
 * @package Corex\Email
 */

declare(strict_types=1);

namespace Corex\Email;

defined('ABSPATH') || exit;

/**
 * The outcome of a send attempt: a final status (`sent` | `failed` | `rejected`), a
 * short message, the audit log id (when one was written), and the id Email Studio kept the
 * email under (when it was captured and not sent).
 */
final class EmailResult
{
    public function __construct(
        public readonly string $status,
        public readonly string $message,
        public readonly ?int $logId = null,
        public readonly ?string $captureId = null,
    ) {
    }

    public function isSent(): bool
    {
        return $this->status === 'sent';
    }
}
