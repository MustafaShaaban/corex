<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Operations;

defined('ABSPATH') || exit;

/**
 * What a request to change the operations mode came to (spec 101).
 *
 * `applied` and `proposed` are separate on purpose, as they are in the screen's redirect: one says
 * what the mode now is, the other what to offer the operator next. A request that still owes a
 * confirmation has applied nothing and proposes the mode that owes it.
 */
final readonly class ModeChangeResult
{
    /** The mode was changed, and the change is in the history. */
    public const SAVED = 'saved';

    /** The site was already in the mode asked for, chosen or locked. Nothing was written. */
    public const UNCHANGED = 'unchanged';

    /** The mode needs a ticked acknowledgement that was not given. Nothing was written. */
    public const NEEDS_ACKNOWLEDGEMENT = 'confirm';

    /** Production needs its typed phrase, which was absent or wrong. Nothing was written. */
    public const NEEDS_PHRASE = 'production_confirm';

    /** Checks block the launch and its override phrase was not typed. Nothing was written. */
    public const BLOCKED = 'blocked';

    /** A lock (`.env`, the network or the `corex_app_env` option) does not allow the mode. Nothing was written. */
    public const LOCKED = 'locked';

    /** WordPress did not keep the change: the site is still in the mode it was in. */
    public const FAILED = 'failed';

    /** The mode is not one the framework knows. Nothing was written. */
    public const INVALID = 'invalid';

    private function __construct(
        public string $status,
        public string $applied = '',
        public string $proposed = '',
        /** The phrase a refused launch still needs, or '' when no phrase is owed. */
        public string $phrase = '',
        /** @var list<array{key:string,label:string,url:string}> The checks that blocked a refused launch. */
        public array $blockers = [],
        /** @var list<array{key:string,label:string,url:string}> The blockers the person had not been shown. */
        public array $startedBlocking = [],
        /** @var list<array{key:string,label:string,url:string}> The blockers a launch went ahead over. */
        public array $overridden = [],
        /** Whether the site was in the mode already, only inheriting it: chosen now, not changed. */
        public bool $wasInherited = false,
    ) {
    }

    /** @param list<array{key:string,label:string,url:string}> $overridden */
    public static function saved(string $mode, array $overridden = [], bool $wasInherited = false): self
    {
        return new self(self::SAVED, applied: $mode, overridden: $overridden, wasInherited: $wasInherited);
    }

    public static function unchanged(string $mode): self
    {
        return new self(self::UNCHANGED, applied: $mode);
    }

    public static function needsAcknowledgement(string $mode): self
    {
        return new self(self::NEEDS_ACKNOWLEDGEMENT, proposed: $mode);
    }

    public static function needsPhrase(string $mode): self
    {
        return new self(self::NEEDS_PHRASE, proposed: $mode, phrase: ProductionLaunchService::REQUIRED_PHRASE);
    }

    /**
     * @param list<array{key:string,label:string,url:string}> $blockers
     * @param list<array{key:string,label:string,url:string}> $startedBlocking
     */
    public static function blocked(string $mode, array $blockers = [], array $startedBlocking = []): self
    {
        return new self(
            self::BLOCKED,
            proposed: $mode,
            phrase: ProductionLaunchService::OVERRIDE_PHRASE,
            blockers: $blockers,
            startedBlocking: $startedBlocking,
        );
    }

    public static function locked(string $mode): self
    {
        return new self(self::LOCKED, proposed: $mode);
    }

    public static function failed(string $mode): self
    {
        return new self(self::FAILED, proposed: $mode);
    }

    public static function invalid(): self
    {
        return new self(self::INVALID);
    }
}
