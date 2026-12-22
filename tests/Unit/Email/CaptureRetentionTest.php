<?php

/**
 * The daily clean-up of email records (spec 113, FR-020; DECISIONS #794): the kinds take turns, one
 * that fails does not keep the others, and a run always ends.
 *
 * @package Corex\Tests\Unit\Email
 */

declare(strict_types=1);

use Corex\Email\Capture\CaptureRetention;
use Corex\Email\Capture\PrunedBatch;
use Corex\Email\Log\EmailLogPruning;
use Corex\Email\Studio\EmailRecordPruning;
use Corex\Support\BootLogger;

/** Old records of each kind, removed from memory; `$order` tells which kind was asked, and when. */
final class PruningInMemory implements EmailRecordPruning, EmailLogPruning
{
    /** @var list<string> */
    public array $order = [];

    /**
     * @param array<string,int> $old     How many old records there are, by kind.
     * @param list<string>      $failing The kinds that throw.
     * @param array<string,int> $stuck   How many of a kind are found and cannot be deleted.
     */
    public function __construct(public array $old, private array $failing = [], private array $stuck = [])
    {
    }

    public function pruneOlderThan(string $type, DateTimeImmutable $cutoff, int $limit): PrunedBatch
    {
        return $this->take($type, $limit);
    }

    public function pruneLinesOlderThan(DateTimeImmutable $cutoff, int $limit): PrunedBatch
    {
        return $this->take('log', $limit);
    }

    private function take(string $kind, int $limit): PrunedBatch
    {
        $this->order[] = $kind;
        if (count($this->order) > 100) {
            throw new LogicException('The clean-up does not end.');
        }
        if (in_array($kind, $this->failing, true)) {
            throw new RuntimeException('Could not delete "Your invoice" to visitor@example.com');
        }

        $found = min($limit, $this->old[$kind] ?? 0);
        $removed = max(0, $found - ($this->stuck[$kind] ?? 0));
        $this->old[$kind] = ($this->old[$kind] ?? 0) - $removed;

        return new PrunedBatch($found, $removed);
    }
}

/** Runs the clean-up with the error log sent aside, and hands back what it removed. */
function cleanUp(PruningInMemory $records, BootLogger $logger, ?Closure $clock = null): int
{
    $before = ini_set('error_log', PHP_OS_FAMILY === 'Windows' ? 'NUL' : '/dev/null');
    try {
        return (new CaptureRetention($records, $records, $logger, $clock))->run(new DateTimeImmutable('2026-12-22'));
    } finally {
        ini_set('error_log', (string) $before);
    }
}

it('gives each kind a batch in turn, so that a long backlog of one does not keep the others waiting', function () {
    $records = new PruningInMemory(['captured_email' => 120, 'email_attempt' => 60, 'log' => 10]);

    $removed = cleanUp($records, new BootLogger(false));

    expect($removed)->toBe(190)
        ->and($records->order)->toBe(['captured_email', 'email_attempt', 'log', 'captured_email', 'email_attempt', 'captured_email']);
});

it('goes on with the other kinds when one of them fails, and says which without naming an email', function () {
    $records = new PruningInMemory(['captured_email' => 60, 'email_attempt' => 60, 'log' => 60], failing: ['captured_email']);
    $logger = new BootLogger(false);

    $removed = cleanUp($records, $logger);
    $said = $logger->messages();

    expect($removed)->toBe(120)
        ->and(array_count_values($records->order)['captured_email'])->toBe(1)
        ->and($said)->toHaveCount(1)
        ->and($said[0]['level'])->toBe('error')
        ->and($said[0]['message'])->toContain('captured_email')->toContain('RuntimeException')
        ->and($said[0]['message'])->not->toContain('visitor@example.com')
        ->and($said[0]['message'])->not->toContain('invoice');
});

it('leaves a kind alone for the run when its records are found and none can be deleted', function () {
    $records = new PruningInMemory(['email_attempt' => 500, 'log' => 60], stuck: ['email_attempt' => 500]);

    $removed = cleanUp($records, new BootLogger(false));

    expect($removed)->toBe(60)
        ->and(array_count_values($records->order)['email_attempt'])->toBe(1);
});

it('goes on past a record that cannot be deleted', function () {
    $records = new PruningInMemory(['log' => 120], stuck: ['log' => 1]);

    $removed = cleanUp($records, new BootLogger(false));

    expect($removed)->toBe(119)
        ->and($records->old['log'])->toBe(1);
});

it('stops when its time is up and leaves the rest for the next day', function () {
    $records = new PruningInMemory(['captured_email' => 5000, 'email_attempt' => 5000, 'log' => 5000]);
    $seconds = 0.0;
    $clock = static function () use (&$seconds): float {
        return $seconds += 9.0;
    };

    cleanUp($records, new BootLogger(false), $clock);

    expect($records->order)->toHaveCount(9)
        ->and($records->old['log'])->toBeGreaterThan(4000);
});
