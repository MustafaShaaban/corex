<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Facts;

defined('ABSPATH') || exit;

use Corex\Config\Operations\OperationsMode;

/**
 * The Overview's first line: what state the site is in, and how many things need this person
 * (spec 133, user story 2). Each sentence is whole, so a translator never joins parts.
 */
final class OverviewHeadline
{
    /**
     * @param int $items     how many things need the person
     * @param int $unchecked how many sources could not be read
     */
    public function say(string $mode, int $items, int $unchecked): string
    {
        // With something unread and nothing found, "Nothing needs you." would be a guess.
        $needs = $items === 0 && $unchecked > 0
            ? __('Could not check everything.', 'corex')
            : $this->needs(max(0, $items));

        return $this->site($mode) . ' ' . $needs;
    }

    private function site(string $mode): string
    {
        return match ($mode) {
            OperationsMode::DEVELOPMENT  => __('Your site is being built.', 'corex'),
            OperationsMode::STAGING      => __('Your site is up for review.', 'corex'),
            OperationsMode::MAINTENANCE  => __('Your site is closed for maintenance.', 'corex'),
            OperationsMode::COMING_SOON  => __('Your site is not open yet.', 'corex'),
            OperationsMode::FORMS_PAUSED => __('Your site is open, and its forms are paused.', 'corex'),
            default                      => __('Your site is live.', 'corex'),
        };
    }

    private function needs(int $items): string
    {
        return match ($items) {
            0 => __('Nothing needs you.', 'corex'),
            1 => __('One thing needs you.', 'corex'),
            2 => __('Two things need you.', 'corex'),
            3 => __('Three things need you.', 'corex'),
            4 => __('Four things need you.', 'corex'),
            5 => __('Five things need you.', 'corex'),
            6 => __('Six things need you.', 'corex'),
            7 => __('Seven things need you.', 'corex'),
            8 => __('Eight things need you.', 'corex'),
            9 => __('Nine things need you.', 'corex'),
            default => sprintf(
                /* translators: %s: how many things need the person, ten or more. */
                _n('%s thing needs you.', '%s things need you.', $items, 'corex'),
                number_format_i18n($items),
            ),
        };
    }
}
