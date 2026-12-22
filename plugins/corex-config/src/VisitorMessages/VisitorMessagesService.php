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

    /** @param array<string,MessageDraft> $drafts by mode; one that is not offered changes nothing */
    public function save(array $drafts, int $actorId, DateTimeImmutable $now): MessagesOutcome
    {
        $offered  = array_intersect_key($drafts, array_flip($this->offeredModes()));
        $problems = $this->problems($offered, $now);
        if ($problems !== []) {
            return new MessagesOutcome(false, $drafts, $problems);
        }

        $changes = [];
        $written = [];
        foreach ($offered as $mode => $draft) {
            $written[$mode] = $this->message($mode, $draft);
            $changes[$mode] = $this->changedParts($this->store->for($mode), $written[$mode]);
        }
        $changes = array_filter($changes);

        if ($changes === []) {
            return new MessagesOutcome(true, $drafts);
        }
        if (! $this->store->write($written)) {
            return new MessagesOutcome(false, $drafts);
        }

        // Visitors may be reading a cached page that holds the old words.
        $clearing = isset($changes[$this->modes->current()]) ? $this->pageCaches->clear() : null;
        do_action(self::CHANGED, $actorId, $changes);

        return new MessagesOutcome(true, $drafts, [], $clearing);
    }

    /**
     * @param array<string,MessageDraft> $drafts by mode
     *
     * @return list<MessageProblem>
     */
    private function problems(array $drafts, DateTimeImmutable $now): array
    {
        $problems = [];
        foreach ($drafts as $mode => $draft) {
            $problems = [...$problems, ...$this->textProblems($mode, $draft), ...$this->timeProblems($mode, $draft, $now)];
        }

        return $problems;
    }

    /** @return list<MessageProblem> */
    private function textProblems(string $mode, MessageDraft $draft): array
    {
        $problems = [];
        foreach ($this->languages->all() as $language) {
            $length = mb_strlen($draft->texts[$language->tag] ?? '', 'UTF-8');
            if ($length > self::LIMIT) {
                $problems[] = new MessageProblem($mode, MessageProblem::TEXT, $language->tag, sprintf(
                    /* translators: 1: the most characters allowed, 2: how many the message has. */
                    __('Shorten this message to %1$s characters. It is %2$s.', 'corex'),
                    number_format_i18n(self::LIMIT),
                    number_format_i18n($length),
                ));
            }
        }

        return $problems;
    }

    /** @return list<MessageProblem> */
    private function timeProblems(string $mode, MessageDraft $draft, DateTimeImmutable $now): array
    {
        if ($draft->date === '' && $draft->time === '') {
            return [];
        }
        if ($draft->date === '') {
            return [new MessageProblem($mode, MessageProblem::DATE, '', __('Choose a date too, or clear the time.', 'corex'))];
        }
        if ($draft->time === '') {
            return [new MessageProblem($mode, MessageProblem::TIME, '', __('Choose a time too, or clear the date.', 'corex'))];
        }

        $backBy = $this->backBy($draft);
        if ($backBy === null) {
            return [new MessageProblem($mode, MessageProblem::DATE, '', __('This is not a date and a time. Choose them again, or clear both.', 'corex'))];
        }

        // A time that passed since it was saved may stay while something else is saved.
        $isUnchanged = $this->store->for($mode)->backBy?->getTimestamp() === $backBy->getTimestamp();

        return $backBy > $now || $isUnchanged
            ? []
            : [new MessageProblem($mode, MessageProblem::DATE, '', __('This time is in the past. Choose a later one, or clear it.', 'corex'))];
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

    /**
     * What to store: the text of each language the site has, and the one kept for a language it does
     * not have now, so a language plugin turned off for an hour loses nothing.
     */
    private function message(string $mode, MessageDraft $draft): VisitorMessage
    {
        $texts = [];
        foreach ($this->languages->all() as $language) {
            $texts[$language->tag] = $draft->texts[$language->tag] ?? '';
        }

        $spoken = array_map(VisitorMessage::language(...), array_keys($texts));
        $kept   = array_filter(
            $this->store->for($mode)->messages,
            static fn (string $tag): bool => ! in_array(VisitorMessage::language($tag), $spoken, true),
            ARRAY_FILTER_USE_KEY,
        );

        return new VisitorMessage($texts + $kept, $this->backBy($draft));
    }

    /** @return list<string> */
    private function changedParts(VisitorMessage $before, VisitorMessage $after): array
    {
        $parts = [];
        foreach ($this->languages->all() as $language) {
            if ($before->in($language->tag) !== $after->in($language->tag)) {
                $parts[] = self::CHANGED_TEXT;
                break;
            }
        }
        if ($before->backBy?->getTimestamp() !== $after->backBy?->getTimestamp()) {
            $parts[] = self::CHANGED_TIME;
        }

        return $parts;
    }
}
