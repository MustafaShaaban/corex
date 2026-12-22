<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\VisitorMessages;

defined('ABSPATH') || exit;

use Corex\Http\VisitorMessage;

/**
 * One mode's message as a person typed it in the card: the text by language tag, and the date and
 * time of the site's own clock, as the browser's fields write them (`2026-12-22`, `23:30`).
 *
 * With each field goes a fingerprint of the stored value it was drawn from, so a save can tell what
 * the person changed, and whether someone else changed the same thing while the page was open.
 */
final readonly class MessageDraft
{
    /**
     * @param array<string,string> $texts     language tag => text
     * @param array<string,string> $drawn     language tag => fingerprint of the text the field was drawn with
     * @param string               $drawnWhen fingerprint of the date and time the fields were drawn with
     */
    public function __construct(
        public array $texts = [],
        public string $date = '',
        public string $time = '',
        public array $drawn = [],
        public string $drawnWhen = '',
    ) {
    }

    /**
     * The fields as they are drawn from what is stored.
     *
     * @param list<string> $tags the languages that have a field
     */
    public static function of(VisitorMessage $stored, array $tags): self
    {
        $texts = [];
        foreach ($tags as $tag) {
            $texts[$tag] = self::plain($stored->in($tag));
        }
        $backBy = $stored->backBy?->setTimezone(wp_timezone());
        $date   = $backBy?->format('Y-m-d') ?? '';
        $time   = $backBy?->format('H:i') ?? '';

        return new self($texts, $date, $time, array_map(self::fingerprint(...), $texts), self::fingerprint(trim($date . ' ' . $time)));
    }

    /**
     * Text exactly as typed: it is escaped wherever it is shown, so a sentence with `<` or `%` in it
     * stays that sentence. Only what no field can show goes: broken UTF-8, control characters.
     */
    public static function plain(string $text): string
    {
        return trim((string) preg_replace('/[^\P{Cc}\n\t]/u', '', str_replace(["\r\n", "\r"], "\n", $text)));
    }

    public static function fingerprint(string $value): string
    {
        return hash('sha256', $value);
    }

    /** The date and the time as one value, '' when both are empty. */
    public function when(): string
    {
        return trim($this->date . ' ' . $this->time);
    }

    public function isTextChanged(string $tag): bool
    {
        return isset($this->texts[$tag]) && ! $this->wasDrawnWith($this->drawn[$tag] ?? '', $this->texts[$tag]);
    }

    public function isWhenChanged(): bool
    {
        return ! $this->wasDrawnWith($this->drawnWhen, $this->when());
    }

    /** A field with no fingerprint counts as drawn empty, so it never replaces words nobody saw. */
    private function wasDrawnWith(string $fingerprint, string $value): bool
    {
        return hash_equals($fingerprint === '' ? self::fingerprint('') : $fingerprint, self::fingerprint($value));
    }
}
