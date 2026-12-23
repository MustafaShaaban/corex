<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Settings;

defined('ABSPATH') || exit;

/**
 * One card of a Settings page (spec 133, FR-030): a title, a line about it, and its fields in the
 * order they are drawn.
 *
 * A registry section may be spread over several cards. The card that `ends` it draws what is left
 * of the section: a field no card names, and the panels added through `corex_settings_section_extra`.
 * A card may belong to an add-on that is missing or off while its page is there.
 */
final readonly class SettingsCard
{
    /** What a card's id begins with, before its key. */
    public const ID = 'corex-settings-card-';

    /**
     * @param list<string>                               $fields  registry field keys
     * @param list<string>                               $ends    registry sections whose last card this is
     * @param array{key:string,values:list<string>}|null $showFor the choice of another field that shows the card
     */
    public function __construct(
        public string $key,
        public string $title,
        public string $description,
        public array $fields,
        public array $ends = [],
        public ?SettingsAddon $addon = null,
        public ?array $showFor = null,
    ) {
    }

    public function id(): string
    {
        return self::ID . $this->key;
    }
}
