<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\VisitorMessages;

defined('ABSPATH') || exit;

use Corex\Config\Operations\OperationsModeStore;
use Corex\Config\Operations\PageCachePurge;
use Corex\Http\PublicSubmissionPause;
use Corex\Http\VisitorMessage;
use DateTimeImmutable;

/**
 * Saves the messages for visitors (spec 124, FR-007): all of them, or none and the reasons.
 */
final class VisitorMessagesService
{
    /** Fired after a change with who made it and what changed, by mode; never with the words. */
    public const CHANGED = 'corex_visitor_messages_changed';

    /** The most characters a message may have. */
    public const LIMIT = 300;

    public const CHANGED_TEXT = 'message';
    public const CHANGED_TIME = 'back_by';

    public function __construct(
        private readonly VisitorMessageStore $store,
        private readonly MessageLanguages $languages,
        private readonly OwnMaintenancePage $ownPage,
        private readonly OperationsModeStore $modes,
        private readonly PageCachePurge $pageCaches,
    ) {
    }

    /**
     * The modes whose message is offered: not Maintenance's where the site's own page answers.
     *
     * @return list<string>
     */
    public function offeredModes(): array
    {
        return $this->ownPage->exists() ? [PublicSubmissionPause::FORMS_PAUSED] : VisitorMessageStore::MODES;
    }

    /**
     * Writes only what the person changed, so nobody's page holds back another person's change.
     *
     * @param array<string,MessageDraft> $drafts by mode; one that is not offered changes nothing
     */
    public function save(array $drafts, int $actorId, DateTimeImmutable $now): MessagesOutcome
    {
        $tags  = $this->languages->tags();
        $edits = [];
        foreach (array_intersect_key($drafts, array_flip($this->offeredModes())) as $mode => $draft) {
            $edits[$mode] = new MessageEdit($this->store->for($mode), $draft, $tags);
        }

        $redrawn      = array_map(static fn (MessageEdit $edit): MessageDraft => $edit->redrawn(), $edits);
        $withoutField = array_filter(array_map(static fn (MessageEdit $edit): array => $edit->withoutField(), $edits));
        $problems     = $this->problems($edits, $redrawn, $now);
        if ($problems !== [] || $withoutField !== []) {
            return new MessagesOutcome(false, $redrawn, $problems, null, $withoutField);
        }

        $written = [];
        foreach ($edits as $mode => $edit) {
            $written[$mode] = $edit->result($this->backBy($redrawn[$mode]));
        }

        return $this->write($written, $redrawn, $actorId);
    }

    /**
     * A time that passed while its mode was off says nothing about the closing that starts now, so
     * turning the mode on clears it. The words stay, and so does a time still to come, or one the
     * card hides because the site has its own page.
     */
    public function clearPassedTime(string $mode, int $actorId, DateTimeImmutable $now): void
    {
        if (! in_array($mode, $this->offeredModes(), true)) {
            return;
        }

        $stored = $this->store->for($mode);
        if ($stored->backBy === null || $stored->backBy > $now) {
            return;
        }

        if ($this->store->write([$mode => new VisitorMessage($stored->messages)])) {
            do_action(self::CHANGED, $actorId, [$mode => [self::CHANGED_TIME]]);
        }
    }

    /**
     * @param array<string,VisitorMessage> $written by mode
     * @param array<string,MessageDraft>   $drafts  by mode, to draw again when WordPress keeps nothing
     */
    private function write(array $written, array $drafts, int $actorId): MessagesOutcome
    {
        $changes = [];
        foreach ($written as $mode => $message) {
            $changes[$mode] = $this->changedParts($this->store->for($mode), $message);
        }
        $changes = array_filter($changes);

        if ($changes === []) {
            return new MessagesOutcome(true, $drafts);
        }
        if (! $this->store->write(array_intersect_key($written, $changes))) {
            return new MessagesOutcome(false, $drafts);
        }

        // Visitors may be reading a cached page that holds the old words.
        $clearing = isset($changes[$this->modes->current()]) ? $this->pageCaches->clear() : null;
        do_action(self::CHANGED, $actorId, $changes);

        return new MessagesOutcome(true, $drafts, [], $clearing);
    }

    /**
     * @param array<string,MessageEdit>  $edits  by mode
     * @param array<string,MessageDraft> $drafts by mode, what each edit draws again
     *
     * @return list<MessageProblem>
     */
    private function problems(array $edits, array $drafts, DateTimeImmutable $now): array
    {
        $problems = [];
        foreach ($edits as $mode => $edit) {
            $stored   = $this->store->for($mode);
            $problems = [
                ...$problems,
                ...$this->textProblems($mode, $edit, $drafts[$mode], $stored),
                ...$this->timeProblems($mode, $edit, $drafts[$mode], $stored, $now),
            ];
        }

        return $problems;
    }

    /** @return list<MessageProblem> */
    private function textProblems(string $mode, MessageEdit $edit, MessageDraft $draft, VisitorMessage $stored): array
    {
        $problems = [];
        foreach ($edit->changedTags() as $tag) {
            $reason = $edit->hasTextMoved($tag) ? $this->movedText($stored->in($tag)) : $this->tooLong($draft->texts[$tag]);
            if ($reason !== '') {
                $problems[] = new MessageProblem($mode, MessageProblem::TEXT, $tag, $reason);
            }
        }

        return $problems;
    }

    private function movedText(string $text): string
    {
        return $text === ''
            ? __('This was emptied while you had the page open. Save again to use your message.', 'corex')
            /* translators: %s: the message as it is stored now. */
            : sprintf(__('This was changed while you had the page open. It now says: “%s”. Save again to replace it.', 'corex'), $text);
    }

    private function tooLong(string $text): string
    {
        $length = mb_strlen($text, 'UTF-8');

        return $length <= self::LIMIT ? '' : sprintf(
            /* translators: 1: the most characters allowed, 2: how many the message has. */
            __('Shorten this message to %1$s characters. It is %2$s.', 'corex'),
            number_format_i18n(self::LIMIT),
            number_format_i18n($length),
        );
    }

    /** @return list<MessageProblem> */
    private function timeProblems(string $mode, MessageEdit $edit, MessageDraft $draft, VisitorMessage $stored, DateTimeImmutable $now): array
    {
        // A time that passed since it was saved may stay while something else is saved.
        if (! $edit->isWhenChanged()) {
            return [];
        }

        [$field, $reason] = $edit->hasWhenMoved()
            ? [MessageProblem::DATE, $this->movedTime($stored->backBy)]
            : $this->wrongTime($draft, $now);

        return $reason === '' ? [] : [new MessageProblem($mode, $field, '', $reason)];
    }

    private function movedTime(?DateTimeImmutable $backBy): string
    {
        return $backBy === null
            ? __('This time was removed while you had the page open. Save again to use yours.', 'corex')
            : sprintf(
                /* translators: %s: the date and time stored now. */
                __('This time was changed while you had the page open. It is now %s. Save again to replace it.', 'corex'),
                wp_date(get_option('date_format') . ' ' . get_option('time_format'), $backBy->getTimestamp()),
            );
    }

    /** @return array{string,string} the field to go to and what is wrong, or '' when nothing is */
    private function wrongTime(MessageDraft $draft, DateTimeImmutable $now): array
    {
        $backBy = $this->backBy($draft);

        return match (true) {
            $draft->when() === '' => [MessageProblem::DATE, ''],
            $draft->date === ''   => [MessageProblem::DATE, __('Choose a date too, or clear the time.', 'corex')],
            $draft->time === ''   => [MessageProblem::TIME, __('Choose a time too, or clear the date.', 'corex')],
            $backBy === null      => [MessageProblem::DATE, __('This is not a date and a time. Choose them again, or clear both.', 'corex')],
            $backBy <= $now       => [MessageProblem::DATE, __('This time is in the past. Choose a later one, or clear it.', 'corex')],
            default               => [MessageProblem::DATE, ''],
        };
    }

    /** The site's own clock read as one moment, or null when the two are not a date and a time. */
    private function backBy(MessageDraft $draft): ?DateTimeImmutable
    {
        $isDate = preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $draft->date, $day) === 1
            && checkdate((int) $day[2], (int) $day[3], (int) $day[1]);
        $isTime = preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $draft->time) === 1;

        return $isDate && $isTime
            ? (DateTimeImmutable::createFromFormat('!Y-m-d H:i', $draft->date . ' ' . $draft->time, wp_timezone()) ?: null)
            : null;
    }

    /** @return list<string> */
    private function changedParts(VisitorMessage $before, VisitorMessage $after): array
    {
        $parts = [];
        if ($before->messages !== $after->messages) {
            $parts[] = self::CHANGED_TEXT;
        }
        if ($before->backBy?->getTimestamp() !== $after->backBy?->getTimestamp()) {
            $parts[] = self::CHANGED_TIME;
        }

        return $parts;
    }
}
