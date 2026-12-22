<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\VisitorMessages;

defined('ABSPATH') || exit;

use Corex\Http\PublicSubmissionPause;
use Corex\Http\VisitorMessage;
use DateTimeImmutable;
use DateTimeZone;

/**
 * The messages for visitors, kept in one WordPress option (spec 124, FR-007): for each mode, the
 * text by language tag and the back-by time in UTC.
 *
 * Not autoloaded: it is read only when a mode closes something or the card is drawn. A value this
 * class did not write reads as nothing set.
 */
final class VisitorMessageStore
{
    public const OPTION = 'corex_visitor_messages';

    public const MODES = [PublicSubmissionPause::MAINTENANCE, PublicSubmissionPause::FORMS_PAUSED];

    private const TIME_FORMAT = 'Y-m-d\TH:i:s\Z';

    public function for(string $mode): VisitorMessage
    {
        $stored = get_option(self::OPTION, []);
        $kept   = is_array($stored) && is_array($stored[$mode] ?? null) ? $stored[$mode] : [];
        $texts  = is_array($kept['messages'] ?? null) ? $kept['messages'] : [];

        return new VisitorMessage(
            array_filter($texts, static fn (mixed $text, int|string $tag): bool => is_string($text) && is_string($tag), ARRAY_FILTER_USE_BOTH),
            $this->time($kept['back_by'] ?? null),
        );
    }

    /**
     * @param array<string,VisitorMessage> $messages by mode; a mode left out keeps what it had
     *
     * @return bool whether they are stored now
     */
    public function write(array $messages): bool
    {
        $stored = [];
        foreach (self::MODES as $mode) {
            $message       = $messages[$mode] ?? $this->for($mode);
            $stored[$mode] = [
                'messages' => $message->messages,
                'back_by'  => $message->backBy?->setTimezone(new DateTimeZone('UTC'))->format(self::TIME_FORMAT) ?? '',
            ];
        }

        return update_option(self::OPTION, $stored, false) || get_option(self::OPTION) === $stored;
    }

    private function time(mixed $stored): ?DateTimeImmutable
    {
        if (! is_string($stored)) {
            return null;
        }

        return DateTimeImmutable::createFromFormat('!' . self::TIME_FORMAT, $stored, new DateTimeZone('UTC')) ?: null;
    }
}
