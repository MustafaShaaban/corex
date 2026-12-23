<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Submissions;

defined('ABSPATH') || exit;

/**
 * The line of a submission a list shows under its form: the first thing the person said, past their
 * name, their address, their number, a consent and a file (spec 133, user story 3).
 *
 * It is text, for a client that prints text. The whole of it would be sent for every row of a page,
 * so it stops at a length no row has room for, and the row cuts it where it ends.
 */
final readonly class SubmissionMessage
{
    private const LONGEST = 200;

    private const SAYS_NOTHING = ['email', 'phone', 'tel', 'hidden', 'consent', 'file'];

    private const WHO = [
        'name', 'full_name', 'first_name', 'last_name', 'surname', 'your_name',
        'email', 'email_address', 'phone', 'phone_number', 'tel', 'telephone', 'mobile',
    ];

    /**
     * @param array<string,mixed>                              $record    a row of the inbox
     * @param list<array{key:string,label:string,type:string}> $questions what its form asks now, empty when it is gone
     */
    public function of(array $record, array $questions): string
    {
        $types   = array_column($questions, 'type', 'key');
        $values  = (array) ($record['values'] ?? []);
        $inOrder = array_intersect_key(array_replace($types, $values), $types, $values) + $values;
        $who     = array_filter([(string) ($record['submitter_name'] ?? ''), (string) ($record['submitter_email'] ?? '')]);

        foreach ($inOrder as $key => $answer) {
            if (in_array($key, self::WHO, true) || in_array($types[$key] ?? '', self::SAYS_NOTHING, true)) {
                continue;
            }
            $words = $this->words($answer);
            if ($words !== '' && ! in_array($words, $who, true) && ! $this->isAContact($words)
                // A bare number is an answer where the form asks for one. Where nothing says what it
                // is, it is as likely a tick or the id of a file; a tick is never what was said.
                && ! (ctype_digit($words) && in_array($types[$key] ?? '', ['', 'checkbox'], true))) {
                return mb_substr($words, 0, self::LONGEST);
            }
        }

        return '';
    }

    private function words(mixed $answer): string
    {
        if (is_array($answer)) {
            $answer = implode(', ', array_filter($answer, 'is_string'));
        }

        return is_string($answer) || is_int($answer) || is_float($answer)
            ? trim((string) preg_replace('/\s+/u', ' ', (string) $answer))
            : '';
    }

    /** An address or a telephone number, under whatever name the form keeps it. */
    private function isAContact(string $words): bool
    {
        return is_email($words) !== false || preg_match('/^\+?[\d\s().-]{7,}$/', $words) === 1;
    }
}
