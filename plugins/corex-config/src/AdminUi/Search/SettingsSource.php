<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\AdminUi\Search;

defined('ABSPATH') || exit;

use Corex\Admin\Frame\ScreenList;
use Corex\Admin\Frame\SearchText;
use Corex\Config\Access\ScreenAccess;
use Corex\Config\Settings\SettingsControls;
use Corex\Config\Settings\SettingsFieldValues;
use Corex\Config\Settings\SettingsForm;
use Corex\Config\Settings\SettingsPage;
use Corex\Config\Settings\SettingsPages;
use Corex\Config\Settings\SettingsRegistry;
use Corex\Config\Settings\SettingsSectionState;
use Corex\Config\Settings\SettingsSectionStates;

/** The Settings pages and each setting they show, by the words of the entry. */
final class SettingsSource implements SearchSource
{
    public function __construct(
        private readonly SettingsPages $pages,
        private readonly SettingsRegistry $registry,
        private readonly SettingsSectionStates $states,
        private readonly SettingsFieldValues $values,
        private readonly ScreenAccess $access,
    ) {
    }

    public function find(string $query): array
    {
        if (! $this->access->opens(SettingsPages::SCREEN)) {
            return [];
        }

        $sections = $this->registry->sections();
        // A page before the settings on it, and a setting with the words in its own name before one whose page has them.
        $pages = $named = $placed = [];
        foreach ($this->pages->all() as $page) {
            $state = $this->states->forPage($page);
            if ($state === SettingsSectionState::Hidden) {
                continue;
            }

            $where = SearchText::under(ScreenList::titleOf('settings'), $page->title);
            if (SearchText::matches($where, $query)) {
                $pages[] = new SearchResult('settings-' . $page->key, $where, $this->pages->url($page->key));
            }
            // The page of an add-on that is off draws none of its settings.
            if ($state === SettingsSectionState::Disabled) {
                continue;
            }
            foreach ($this->shownOn($page, $sections) as $key => ['label' => $label, 'card' => $card]) {
                // A short name such as "Logo" is told apart by the card it is on.
                $setting = SearchText::under(SearchText::under($where, $card), $label);
                $result  = new SearchResult('setting-' . $key, $setting, $this->addressOf($page, $key));
                if (SearchText::matches($label, $query)) {
                    $named[] = $result;
                } elseif (SearchText::matches($setting, $query)) {
                    $placed[] = $result;
                }
            }
        }

        return [...$pages, ...$named, ...$placed];
    }

    /**
     * The settings a page shows now. Some are shown for one choice of another setting only, such as the
     * keys of a captcha provider.
     *
     * @param array<string,array{fields:array<string,array{label:string,show_for?:array{key:string,values:list<string>}}>}> $sections
     *
     * @return array<string,array{label:string,card:string}> its name and its card's, by key
     */
    private function shownOn(SettingsPage $page, array $sections): array
    {
        $labels = [];
        foreach ($page->cards as $card) {
            // The card of an add-on that is missing or off has nothing to change.
            if ($this->states->forCard($page, $card) !== SettingsSectionState::Normal || ! $this->chosen($card->showFor)) {
                continue;
            }
            foreach ($this->pages->fieldsOf($card, $sections) as $key => $field) {
                if ($this->chosen($field['show_for'] ?? null)) {
                    $labels[(string) $key] = ['label' => (string) $field['label'], 'card' => $card->title];
                }
            }
        }

        return $labels;
    }

    /** @param array{key:string,values:list<string>}|null $showFor */
    private function chosen(?array $showFor): bool
    {
        return $showFor === null || in_array($this->values->state($showFor['key'], 'select')->shown, $showFor['values'], true);
    }

    private function addressOf(SettingsPage $page, string $key): string
    {
        return $this->pages->url($page->key) . '#' . SettingsForm::ROW . SettingsControls::nameOf($key);
    }
}
