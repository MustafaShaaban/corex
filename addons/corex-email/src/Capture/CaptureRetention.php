<?php

/**
 * @package Corex\Email
 */

declare(strict_types=1);

namespace Corex\Email\Capture;

defined('ABSPATH') || exit;

use Corex\Email\Delivery\EmailAttemptRepository;
use Corex\Email\Log\EmailLogPruning;
use Corex\Email\Studio\EmailRecordPruning;
use Corex\Mail\MailRecordRetention;
use Corex\Support\BootLogger;
use DateTimeImmutable;

/**
 * Once a day, deletes captured and held emails kept longer than their 30 days (spec 113,
 * FR-020), and the mail log and delivery records kept longer than their 180 (DECISIONS #794).
 * They hold whole messages, addresses and subjects, and were kept forever before.
 *
 * In batches, and for a bounded time, so a site with thousands to remove does not run out of
 * time or memory on a shared host: what is left is removed by the next run. The kinds take turns,
 * a batch each, so that a large backlog of one never leaves the others waiting for days, and one
 * that fails is left for the next day while the others go on.
 */
final readonly class CaptureRetention
{
    public const HOOK = 'corex_email_capture_retention';

    private const TYPE    = 'captured_email';
    private const BATCH   = 50;
    private const SECONDS = 20;

    /** @param (\Closure():float)|null $clock The seconds now, for the time limit; the real ones when null. */
    public function __construct(
        private EmailRecordPruning $store,
        private EmailLogPruning $log,
        private BootLogger $logger,
        private ?\Closure $clock = null,
    ) {
    }

    public function register(): void
    {
        add_action(self::HOOK, [$this, 'run']);
        add_action('init', [$this, 'ensureScheduled']);
    }

    public function ensureScheduled(): void
    {
        if (wp_next_scheduled(self::HOOK) === false) {
            wp_schedule_event(time() + HOUR_IN_SECONDS, 'daily', self::HOOK);
        }
    }

    /** @return int How many records were deleted, of every kind. */
    public function run(?DateTimeImmutable $now = null): int
    {
        $now ??= new DateTimeImmutable('now');
        $capturedBefore = $now->modify('-' . CapturedEmailRepository::RETENTION_DAYS . ' days');
        $sentBefore = $now->modify('-' . MailRecordRetention::DAYS . ' days');
        $kinds = [
            self::TYPE => fn (): PrunedBatch => $this->store->pruneOlderThan(self::TYPE, $capturedBefore, self::BATCH),
            EmailAttemptRepository::TYPE => fn (): PrunedBatch => $this->store->pruneOlderThan(EmailAttemptRepository::TYPE, $sentBefore, self::BATCH),
            'email_log' => fn (): PrunedBatch => $this->log->pruneLinesOlderThan($sentBefore, self::BATCH),
        ];
        $until = $this->seconds() + self::SECONDS;
        $removed = 0;

        do {
            foreach ($kinds as $kind => $removeBatch) {
                $batch = $this->batchOf($kind, $removeBatch);
                $removed += $batch->removed;
                // Nothing deleted of what was found would be found again, for as long as it is asked.
                if ($batch->found < self::BATCH || $batch->removed === 0) {
                    unset($kinds[$kind]);
                }
            }
        } while ($kinds !== [] && $this->seconds() < $until);

        return $removed;
    }

    /**
     * One batch of a kind; nothing found when it fails, which ends that kind for this run.
     *
     * The log names the kind and the error's class only: its message can carry an address or a subject.
     *
     * @param \Closure():PrunedBatch $removeBatch
     */
    private function batchOf(string $kind, \Closure $removeBatch): PrunedBatch
    {
        try {
            return $removeBatch();
        } catch (\Throwable $e) {
            $this->logger->error(sprintf('The daily email clean-up could not delete old records (%s): %s', $kind, $e::class));

            return new PrunedBatch(0, 0);
        }
    }

    private function seconds(): float
    {
        return $this->clock === null ? microtime(true) : ($this->clock)();
    }
}
