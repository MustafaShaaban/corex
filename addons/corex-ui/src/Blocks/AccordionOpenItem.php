<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

use WP_HTML_Tag_Processor;

/**
 * Which item is open when the page loads, in an accordion that opens one at a time (spec 136, FR-041, FR-042).
 *
 * An item that asks to be open is printed open, and does not know what the others ask. Its accordion, drawn after its
 * items, leaves the first that asks open and closes the rest. One that always keeps one open and has none that asks gets
 * its first item open. Read from what the items printed, so an item that printed nothing never counts.
 */
final class AccordionOpenItem
{
    private const ITEM = ['tag_name' => 'details', 'class_name' => 'corex-accordion__item'];

    /**
     * @param string $items       what the items of an accordion that opens one at a time drew
     * @param bool   $keepOneOpen whether one is open even when none asks
     * @return string the same markup, with at most one of the items open
     */
    public function one(string $items, bool $keepOneOpen): string
    {
        $tags = new WP_HTML_Tag_Processor($items);

        if (! $tags->next_tag(self::ITEM)) {
            return $items;
        }

        // The items share a name no other accordion has, so one inside an answer is left as it is (FR-031).
        $name = $tags->get_attribute('name');
        $tags->set_bookmark('first');
        $isOneOpen = false;

        do {
            if ($tags->get_attribute('name') !== $name || $tags->get_attribute('open') === null) {
                continue;
            }
            if ($isOneOpen) {
                $tags->remove_attribute('open');
            }
            $isOneOpen = true;
        } while ($tags->next_tag(self::ITEM));

        if ($keepOneOpen && ! $isOneOpen) {
            $tags->seek('first');
            $tags->set_attribute('open', true);
        }

        return $tags->get_updated_html();
    }
}
