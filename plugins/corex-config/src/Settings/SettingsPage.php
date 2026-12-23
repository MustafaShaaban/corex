<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Settings;

defined('ABSPATH') || exit;

/**
 * One page of the Settings screen (spec 119, US-SET-01; spec 133, FR-030): its address key, its
 * name, its cards, what its save button says, and the add-on it belongs to, when it belongs to one.
 */
final readonly class SettingsPage
{
    /**
     * @param list<SettingsCard> $cards     in the order they are drawn
     * @param string             $saveLabel empty for a page with nothing to save
     */
    public function __construct(
        public string $key,
        public string $title,
        public string $description,
        public array $cards,
        public string $saveLabel = '',
        public ?SettingsAddon $addon = null,
    ) {
    }

    /** @return list<string> the registry sections this page saves */
    public function sections(): array
    {
        return array_merge([], ...array_map(static fn (SettingsCard $card): array => $card->ends, $this->cards));
    }

    public function holds(string $sectionKey): bool
    {
        return in_array($sectionKey, $this->sections(), true);
    }

    public function card(string $key): ?SettingsCard
    {
        foreach ($this->cards as $card) {
            if ($card->key === $key) {
                return $card;
            }
        }

        return null;
    }
}
