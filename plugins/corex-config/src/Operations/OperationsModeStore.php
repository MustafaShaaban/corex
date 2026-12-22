<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Operations;

defined('ABSPATH') || exit;

use Corex\Environment\SiteEnvironment;
use Corex\Environment\SiteEnvironmentAnswer;
use Corex\Support\Options\LoadedOptions;

/**
 * Persists the CoreX operations mode and a bounded change audit log (spec 065). The mode is read on
 * every front-end page, so it lives in a prefixed option WordPress loads with the site's
 * ({@see LoadedOptions}); the audit log, read only where it is shown, is a short capped list of
 * {time, user, from, to} in an autoload-off option of its own. When no mode has been declared, which
 * is no row or a row holding an empty string, it truthfully falls back to `wp_get_environment_type()`,
 * so the Overview badge shows a real value from the first load. This is the only boundary that
 * writes a mode.
 *
 * Since spec 101 the log also holds the preview link's events — created, regenerated, revoked — as
 * rows of their own kind: {time, user, event}. They are part of the same story an operator reads
 * here ("who opened the site to the client, and when"), and they never hold the link itself.
 *
 * Since spec 113 a value set in `.env` (`APP_ENV`), locked by the network or held by the
 * `corex_app_env` option decides the environment first ({@see SiteEnvironment}): it fixes the
 * mode to its own environment, except that Coming soon, Forms paused and Maintenance, which change
 * only what visitors get, stay available and in force under any lock.
 */
final class OperationsModeStore
{
    public const OPTION = 'corex_operations_mode';
    private const LOG    = 'corex_operations_mode_log';
    public const MAX_LOG = 20;

    public const EVENT_PREVIEW_CREATED     = 'preview_link_created';
    public const EVENT_PREVIEW_REGENERATED = 'preview_link_regenerated';
    public const EVENT_PREVIEW_REVOKED     = 'preview_link_revoked';

    private const EVENTS = [
        self::EVENT_PREVIEW_CREATED,
        self::EVENT_PREVIEW_REGENERATED,
        self::EVENT_PREVIEW_REVOKED,
    ];

    public function __construct(
        private readonly OperationsMode $modes,
        private readonly ?SiteEnvironment $environment = null,
    ) {
    }

    /**
     * The mode in force: what a lock fixes, else the declared mode, else WordPress's environment
     * type, where `local` is development.
     */
    public function current(): string
    {
        $stored = (string) get_option(self::OPTION, '');
        $declared = $stored !== '' && $this->modes->isValid($stored) ? $stored : null;

        // Coming soon, Forms paused and Maintenance change what visitors get, and a lock never undoes it.
        if (in_array($declared, SiteEnvironment::VISITOR_MODES, true)) {
            return $declared;
        }

        $lock = $this->lock();
        if ($lock !== null) {
            return match ($lock->environment) {
                SiteEnvironment::DEVELOPMENT => OperationsMode::DEVELOPMENT,
                SiteEnvironment::STAGING     => OperationsMode::STAGING,
                default                      => OperationsMode::PRODUCTION,
            };
        }

        if ($declared !== null) {
            return $declared;
        }

        $env = function_exists('wp_get_environment_type') ? (string) wp_get_environment_type() : '';

        return $this->modes->normalize($env === 'local' ? OperationsMode::DEVELOPMENT : $env);
    }

    /** Whether the mode in force comes before the site goes live: Development or Staging. */
    public function comesBeforeLive(): bool
    {
        return $this->modes->comesBeforeLive($this->current());
    }

    /** The setting that fixes the environment, when one does; null when the owner's choice decides. */
    public function lock(): ?SiteEnvironmentAnswer
    {
        $answer = $this->environment?->current();

        return $answer !== null && $answer->isLocked() ? $answer : null;
    }

    /** Whether the mode may be chosen: a lock allows its own environment's mode and the visitor modes. */
    public function allows(string $mode): bool
    {
        return $this->environment === null || $this->environment->allowsMode($mode);
    }

    /** Whether the operator has explicitly declared a mode (vs. inheriting the environment default). */
    public function isDeclared(): bool
    {
        $stored = (string) get_option(self::OPTION, '');

        return $stored !== '' && $this->modes->isValid($stored);
    }

    /**
     * Whether the mode in force is settled: chosen here, or fixed by a lock. Applying it again
     * changes nothing. A mode only inherited from WordPress is not settled: choosing it keeps it
     * when WordPress's environment type changes.
     */
    public function isSettled(): bool
    {
        return $this->isDeclared() || $this->lock() !== null;
    }

    /** The lock that decides the mode in force, or null when a choice or WordPress's type does. */
    public function decidingLock(): ?SiteEnvironmentAnswer
    {
        return in_array($this->current(), SiteEnvironment::VISITOR_MODES, true) ? null : $this->lock();
    }

    /**
     * Read the mode from the database next time. Another request may have changed it since this one
     * read it, and WordPress refuses to write a value that is already there.
     */
    public function refresh(): void
    {
        foreach ([self::OPTION, 'alloptions', 'notoptions'] as $key) {
            wp_cache_delete($key, 'options');
        }
    }

    /**
     * Persist a new mode and append an audit entry. Returns the normalised mode actually stored.
     * Caller is responsible for the capability + nonce gate.
     *
     * **A no-change is not a change.** Re-applying the mode already in force writes nothing and
     * logs nothing: the history exists to answer "when did this site go live, and who did it", and
     * a log containing `development → development` rows stops being able to.
     *
     * The guard lives here rather than in the controller because the invariant belongs to the log.
     * A controller-side check would protect the one caller that goes through it and leave every
     * other caller — a future CLI command, a migration, a test — free to write a fiction.
     *
     * Declaring the mode the site has merely *inherited* is a real change and is still recorded:
     * it moves the site from following `wp_get_environment_type()` to stating its own position,
     * which is exactly the transition an operator later wants to find in this log. Hence the
     * `isDeclared()` term rather than a bare `$from === $to`.
     *
     * @param list<array{key:string,label:string}> $overridden The checks a launch went ahead over
     *                                                         (spec 124, FR-006).
     */
    public function set(string $mode, int $userId, array $overridden = []): string
    {
        $from = $this->current();
        $to   = $this->modes->normalize($mode);

        if ($from === $to && $this->isDeclared()) {
            return $to;
        }

        LoadedOptions::store(self::OPTION, $to);
        if (! $this->isDeclared() || $this->current() !== $to) {
            // WordPress did not keep it: no history row and no announcement for a change that did not happen.
            return $this->current();
        }

        $overridden = self::namedChecks($overridden);
        $this->appendLog($from, $to, $userId, $overridden);
        // For the activity log, which the Insights security card reads (spec 114, US-SAFE-13).
        do_action('corex_operations_mode_changed', $from, $to, $userId, $overridden);

        return $to;
    }

    /**
     * Record something that happened which is not a change of mode. Only the events named above
     * are accepted: the log is a closed vocabulary the screen can render, not a place a caller
     * can write free text into.
     */
    public function record(string $event, int $userId): void
    {
        if (! in_array($event, self::EVENTS, true)) {
            return;
        }

        $this->append(['time' => time(), 'user' => $userId, 'event' => $event]);
    }

    /**
     * Everything in the log, newest first: mode changes and events together. A mode change has an
     * empty `event`; an event has empty `from` and `to`. `overridden` names the checks a launch
     * went ahead over, and is empty for everything else.
     *
     * @return list<array{time:int,user:int,from:string,to:string,event:string,overridden:list<array{key:string,label:string}>}>
     */
    public function timeline(int $limit = self::MAX_LOG): array
    {
        $log = get_option(self::LOG, []);
        if (! is_array($log)) {
            return [];
        }

        $entries = [];
        foreach ($log as $entry) {
            if (! is_array($entry) || (! isset($entry['to']) && ! isset($entry['event']))) {
                continue;
            }
            $entries[] = [
                'time'  => (int) ($entry['time'] ?? 0),
                'user'  => (int) ($entry['user'] ?? 0),
                'from'  => (string) ($entry['from'] ?? ''),
                'to'    => (string) ($entry['to'] ?? ''),
                'event' => (string) ($entry['event'] ?? ''),
                'overridden' => self::namedChecks($entry['overridden'] ?? []),
            ];
        }

        return array_slice(array_reverse($entries), 0, max(1, $limit));
    }

    /**
     * The mode changes, newest first. Events are not mode changes and are left out, so the callers
     * that ask "when did this site change mode" keep getting exactly that.
     *
     * @return list<array{time:int,user:int,from:string,to:string}>
     */
    public function history(int $limit = self::MAX_LOG): array
    {
        $log = get_option(self::LOG, []);
        if (! is_array($log)) {
            return [];
        }

        $entries = [];
        foreach ($log as $entry) {
            if (! is_array($entry) || ! isset($entry['to'])) {
                continue;
            }
            $entries[] = [
                'time' => (int) ($entry['time'] ?? 0),
                'user' => (int) ($entry['user'] ?? 0),
                'from' => (string) ($entry['from'] ?? ''),
                'to'   => (string) ($entry['to'] ?? ''),
            ];
        }

        return array_slice(array_reverse($entries), 0, max(1, $limit));
    }

    /** @param list<array{key:string,label:string}> $overridden */
    private function appendLog(string $from, string $to, int $userId, array $overridden): void
    {
        $row = ['time' => time(), 'user' => $userId, 'from' => $from, 'to' => $to];

        $this->append($overridden === [] ? $row : [...$row, 'overridden' => $overridden]);
    }

    /**
     * The key and name of each check, dropping whatever a stored row holds that is not one.
     *
     * @return list<array{key:string,label:string}>
     */
    private static function namedChecks(mixed $checks): array
    {
        $named = [];
        foreach (is_array($checks) ? $checks : [] as $check) {
            if (is_array($check) && is_string($check['key'] ?? null) && $check['key'] !== '') {
                $named[] = ['key' => $check['key'], 'label' => (string) ($check['label'] ?? $check['key'])];
            }
        }

        return $named;
    }

    /**
     * @param array<string,mixed> $row
     */
    private function append(array $row): void
    {
        $log = get_option(self::LOG, []);
        $log = is_array($log) ? $log : [];

        $log[] = $row;

        if (count($log) > self::MAX_LOG) {
            $log = array_slice($log, -self::MAX_LOG);
        }

        update_option(self::LOG, $log, false);
    }
}
