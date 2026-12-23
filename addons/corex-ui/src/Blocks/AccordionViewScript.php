<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

/**
 * The accordion's view script (`accordion/view.js`), for an accordion that always keeps one open (spec 136, FR-042).
 *
 * WordPress loads a block's view script for every block of the type. No other accordion needs one, so CoreX's own is
 * taken off the type when WordPress registers it, and loaded here for an accordion that has the setting on. A script a
 * site adds to the accordion stays.
 */
final class AccordionViewScript
{
    private const ACCORDION = 'corex/accordion';

    private const SCRIPT = 'corex-accordion-view-script';

    public function register(): void
    {
        add_filter('register_block_type_args', [$this, 'keepScript'], 10, 2);
    }

    /**
     * Keeps CoreX's view script for the accordions that need it.
     *
     * @param array<string,mixed> $args the settings of a block type about to be registered
     * @return array<string,mixed>
     */
    public function keepScript(array $args, string $name): array
    {
        if ($name === self::ACCORDION) {
            $args['view_script_handles'] = array_values(array_diff((array) ($args['view_script_handles'] ?? []), [self::SCRIPT]));
        }

        return $args;
    }

    /** Loads the script: call it for an accordion that always keeps one open. */
    public function load(): void
    {
        wp_enqueue_script(self::SCRIPT);
    }
}
