<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Security;

defined('ABSPATH') || exit;

use Corex\Config\Security\LoginProtection\LoginAttemptRecord;
use Corex\Config\Security\LoginProtection\LoginLockoutReader;
use Corex\Config\Security\LoginProtection\LoginLockoutReleases;
use Corex\Config\Security\LoginProtection\LoginProtectionPolicy;
use DateTimeImmutable;

/**
 * The Lockouts panel's rows, from the evidence table: what the screen draws on load and what a
 * release answers with, so the panel is redrawn from the same rows (spec 124, FR-016, FR-017).
 *
 * Identities are stored as hashes by design (LoginAttemptRecord), so there is no name to show.
 * A short fingerprint is enough to tell two lockouts apart and to line one up with its lockout
 * notice, and the account is named only when the attempt matched a real user, which is already
 * recorded. Nothing here is reconstructed or guessed.
 *
 * The fingerprint is the policy's, keyed again with the site key, never a prefix of the stored
 * value: a row stored before spec 124 holds a plain SHA-256, and twelve characters of a plain
 * hash of an address give the address back to anyone who hashes the IPv4 range (FR-020).
 *
 * Each row is one username from one network: `identity` and `network` are its two fingerprints and
 * `account` the account's login when the username was one. `id` is the stored row's number, which a
 * release sends back; it was the identity fingerprint and the end time, which the server could only
 * map back by fingerprinting every row and which two networks locking out one username in the same
 * second shared. `reason` is `released_by_owner` for a lockout released from the screen and
 * `released_by_recovery` for one the recovery command ended, and `released` says either.
 */
final class LockoutRows
{
    /** The most rows the panel draws. */
    private const SHOWN = 20;

    public function __construct(
        private readonly LoginLockoutReader $lockouts,
        private readonly LoginLockoutReleases $releases,
        private readonly LoginProtectionPolicy $policy,
    ) {
    }

    /**
     * What the panel draws, on load and after a release: the newest rows, how many lockouts are active
     * (also the ones past the last row, which "release all" ends too), and whether there are more.
     *
     * @return array{lockouts:list<array<string,mixed>>,lockouts_active:int,lockouts_more:bool}
     */
    public function payload(DateTimeImmutable $now): array
    {
        // One row more than the panel draws says whether there are more.
        $records = $this->lockouts->recentLockouts($now, self::SHOWN + 1);

        return [
            'lockouts'        => $this->rows(array_slice($records, 0, self::SHOWN), $now),
            'lockouts_active' => $this->activeCount($now),
            'lockouts_more'   => count($records) > self::SHOWN,
        ];
    }

    /** How many lockouts "release all" would end now: exact, however many there are. */
    public function activeCount(DateTimeImmutable $now): int
    {
        return $this->releases->countActive($now);
    }

    /**
     * @param list<LoginAttemptRecord> $records
     *
     * @return list<array{id:string,identity:string,network:string,account:string,reason:string,released:bool,active:bool,locked_until:string}>
     */
    private function rows(array $records, DateTimeImmutable $now): array
    {
        return array_map(function (LoginAttemptRecord $record) use ($now): array {
            $lockedUntil = $record->lockedUntil;

            return [
                'id' => $record->id === null ? '' : (string) $record->id,
                'identity' => $this->policy->identityFingerprint($record->identityHash),
                'network' => $this->policy->networkFingerprint($record->networkHash),
                'account' => $this->accountName($record->userId),
                'reason' => $record->reasonCode,
                'released' => in_array($record->reasonCode, LoginAttemptRecord::RELEASED, true),
                'active' => $this->active($record, $now),
                'locked_until' => $lockedUntil === null ? '' : gmdate(DATE_ATOM, $lockedUntil->getTimestamp()),
            ];
        }, $records);
    }

    private function active(LoginAttemptRecord $record, DateTimeImmutable $now): bool
    {
        return $record->lockedUntil !== null
            && $record->lockedUntil > $now
            && ! in_array($record->reasonCode, LoginAttemptRecord::RELEASED, true);
    }

    /** The account a lockout hit, when the attempt matched a real user. */
    private function accountName(?int $userId): string
    {
        if ($userId === null || $userId < 1) {
            return '';
        }

        $user = get_userdata($userId);

        return $user === false ? '' : $user->user_login;
    }
}
