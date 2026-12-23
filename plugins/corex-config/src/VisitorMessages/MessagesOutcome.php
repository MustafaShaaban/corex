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
     * @param array<string,MessageDraft>                              $drafts   by mode: what was typed over what is stored
     * @param list<MessageProblem>                                    $problems empty when the save was not refused for a field
     * @param array{asked:list<string>,failed:list<string>}|null      $clearing the page caches cleared, if any
     * @param array<string,array<string,string>>                      $withoutField texts typed for a language that has no field
     *                                                                               now, by mode and tag; they are shown to be copied
     */
    public function __construct(
        public bool $isSaved,
        public array $drafts,
        public array $problems = [],
        public ?array $clearing = null,
        public array $withoutField = [],
    ) {
    }
}
