<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\VisitorMessages;

defined('ABSPATH') || exit;

/** What a save of the messages for visitors did: saved, or refused with what the person typed. */
final readonly class MessagesOutcome
{
    /**
     * @param array<string,MessageDraft>                              $drafts   by mode, as typed
     * @param list<MessageProblem>                                    $problems empty when the save was not refused for a field
     * @param array{asked:list<string>,failed:list<string>}|null      $clearing the page caches cleared, if any
     */
    public function __construct(
        public bool $isSaved,
        public array $drafts,
        public array $problems = [],
        public ?array $clearing = null,
    ) {
    }
}
