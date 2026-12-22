<?php

/**
 * @package Corex
 */

declare(strict_types=1);

namespace Corex\Http;

defined('ABSPATH') || exit;

use DateTimeImmutable;

/**
 * What the owner tells visitors while a mode closes something (spec 124, FR-007): their message in
 * each of the site's languages, and the time they expect to be back, or none.
 *
 * A message kept as '' was left empty on purpose, so that language gets CoreX's own words and never
 * a neighbour's message. Nothing is cut: the length is checked where the owner writes it.
 */
final readonly class VisitorMessage
{
    /** @param array<string,string> $messages BCP 47 language tag => message */
    public function __construct(
        public array $messages = [],
        public ?DateTimeImmutable $backBy = null,
    ) {
    }

    /**
     * The message for a reader of this language: the exact tag, else the same language written for
     * another place, else '' for CoreX's own words. Another language's message is never the answer.
     */
    public function in(string $tag): string
    {
        $messages = array_change_key_case($this->messages);
        $tag      = strtolower($tag);

        if (isset($messages[$tag])) {
            return trim($messages[$tag]);
        }

        foreach ($messages as $stored => $message) {
            if (self::language((string) $stored) === self::language($tag) && trim($message) !== '') {
                return trim($message);
            }
        }

        return '';
    }

    /** The language of a tag without its place or script: `en` for `en-US`. */
    public static function language(string $tag): string
    {
        return strtolower(explode('-', $tag)[0]);
    }
}
