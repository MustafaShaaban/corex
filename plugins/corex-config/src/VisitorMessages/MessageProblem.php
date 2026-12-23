<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\VisitorMessages;

defined('ABSPATH') || exit;

/** One reason the messages were not saved, and the field it is about. */
final readonly class MessageProblem
{
    public const TEXT = 'text';
    public const DATE = 'date';
    public const TIME = 'time';

    /** @param string $tag the language of the text, or '' for a date or a time */
    public function __construct(
        public string $mode,
        public string $field,
        public string $tag,
        public string $reason,
    ) {
    }
}
