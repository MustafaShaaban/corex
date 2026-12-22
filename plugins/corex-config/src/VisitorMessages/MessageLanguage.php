<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\VisitorMessages;

defined('ABSPATH') || exit;

/**
 * One of the site's languages, as the messages for visitors use it (spec 124, FR-007): its tag, the
 * WordPress locale that speaks it, its name in the reader's language, and its direction.
 */
final readonly class MessageLanguage
{
    public function __construct(
        public string $tag,
        public string $locale,
        public string $name,
        public string $direction,
    ) {
    }
}
