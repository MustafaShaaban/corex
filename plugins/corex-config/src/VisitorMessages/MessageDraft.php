<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\VisitorMessages;

defined('ABSPATH') || exit;

/**
 * One mode's message as a person typed it in the card: the text by language tag, and the date and
 * time of the site's own clock, as the browser's fields write them (`2026-12-22`, `23:30`).
 */
final readonly class MessageDraft
{
    /** @param array<string,string> $texts language tag => text */
    public function __construct(
        public array $texts = [],
        public string $date = '',
        public string $time = '',
    ) {
    }
}
