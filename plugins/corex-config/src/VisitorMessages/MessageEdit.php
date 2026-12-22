<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\VisitorMessages;

defined('ABSPATH') || exit;

use Corex\Http\VisitorMessage;
use DateTimeImmutable;

/**
 * One mode's draft beside what is stored now (spec 124, FR-007): what the person changed, what
 * changed under them while the page was open, and what a save would leave stored.
 */
final readonly class MessageEdit
{
    /** What the fields would be drawn with now. */
    private MessageDraft $now;

    /** @param list<string> $tags the languages that have a field now */
    public function __construct(
        private VisitorMessage $stored,
        private MessageDraft $draft,
        private array $tags,
    ) {
        $this->now = MessageDraft::of($stored, $tags);
    }

    /** @return list<string> the languages whose text the person changed */
    public function changedTags(): array
    {
        return array_values(array_filter($this->tags, $this->draft->isTextChanged(...)));
    }

    /** Whether someone else changed this text while the page was open, and to something else. */
    public function hasTextMoved(string $tag): bool
    {
        return $this->draft->texts[$tag] !== $this->now->texts[$tag]
            && ($this->draft->drawn[$tag] ?? MessageDraft::fingerprint('')) !== $this->now->drawn[$tag];
    }

    public function isWhenChanged(): bool
    {
        return $this->draft->isWhenChanged() && $this->draft->when() !== $this->now->when();
    }

    public function hasWhenMoved(): bool
    {
        $drawn = $this->draft->drawnWhen === '' ? MessageDraft::fingerprint('') : $this->draft->drawnWhen;

        return $this->isWhenChanged() && $drawn !== $this->now->drawnWhen;
    }

    /** @return array<string,string> the texts the person changed in a language that has no field now */
    public function withoutField(): array
    {
        return array_filter(
            array_diff_key($this->draft->texts, array_flip($this->tags)),
            $this->draft->isTextChanged(...),
            ARRAY_FILTER_USE_KEY,
        );
    }

    /** The fields to draw after a refusal: what the person changed, over what is stored now. */
    public function redrawn(): MessageDraft
    {
        $typed = array_intersect_key($this->draft->texts, array_flip($this->changedTags()));
        $when  = $this->isWhenChanged() ? $this->draft : $this->now;

        return new MessageDraft(array_merge($this->now->texts, $typed), $when->date, $when->time, $this->now->drawn, $this->now->drawnWhen);
    }

    /**
     * What to store. Only a changed text is written, before the others, so a variant with no words of
     * its own shows the newest ones of its language. Every other field goes on showing what it showed,
     * and a language with no field keeps its words, so a language plugin turned off for an hour loses
     * nothing.
     */
    public function result(?DateTimeImmutable $typedBackBy): VisitorMessage
    {
        $messages = $this->stored->messages;
        $changed  = $this->changedTags();
        foreach ($changed as $tag) {
            if (($messages[$tag] ?? null) !== $this->draft->texts[$tag]) {
                unset($messages[$tag]);
                $messages = [$tag => $this->draft->texts[$tag]] + $messages;
            }
        }

        $written = new VisitorMessage($messages);
        foreach (array_diff($this->tags, $changed) as $tag) {
            if ($written->in($tag) !== $this->stored->in($tag)) {
                $messages[$tag] = $this->stored->in($tag);
            }
        }

        return new VisitorMessage($messages, $this->isWhenChanged() ? $typedBackBy : $this->stored->backBy);
    }
}
