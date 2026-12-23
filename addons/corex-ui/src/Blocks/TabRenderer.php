<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

use Corex\Blocks\BlockRenderer;

/**
 * Renders a `corex/tab` (spec 136, FR-033, FR-034, FR-045): its title, then its panel, which holds whatever its
 * inner blocks drew. The panel's `id` is the tab's fragment ({@see TabFragments}), unique in the page.
 *
 * Nothing is hidden: with scripts off every panel is shown under its title, in order. The tabs' view
 * script (`tabs/view.js`) turns the titles into a tab list, or into an accordion on a phone. A tab with
 * no label prints nothing, as a tab with no label did before. A tab set to open when the page loads says so
 * on its section, for that script, which opens the first that does; any other prints nothing more.
 *
 * A label keeps only the inline formats its editor offers (bold and italic), with no attribute: the
 * view script copies it into a tab and into a phone row, both buttons, so a link or an `id` in a label
 * (old tabs allowed them, and Convert carries them over) would nest a link in a button and print the
 * `id` twice.
 */
final class TabRenderer implements BlockRenderer
{
    /** The inline formats a label keeps, as `wp_kses()` reads them: no attribute on any. */
    private const LABEL_TAGS = ['strong' => [], 'em' => [], 'b' => [], 'i' => []];

    public function __construct(private readonly TabFragments $fragments)
    {
    }

    /**
     * @param array<string,mixed> $attributes
     */
    public function render(array $attributes, string $content, object $block): string
    {
        $label = trim((string) ($attributes['label'] ?? ''));

        if ($label === '') {
            return '';
        }

        $fragment = $this->fragments->fragmentOf((string) ($attributes['fragment'] ?? ''));
        $fragment = $fragment === '' ? $this->fragments->fragmentOf($label) : $fragment;
        $id = $this->fragments->claim($fragment === '' ? TabFragments::FALLBACK : $fragment);

        $open = empty($attributes['openByDefault']) ? '' : ' data-corex-tabs-open';

        return '<div class="corex-tabs__section"' . $open . '>'
            . '<div class="corex-tabs__title">' . wp_kses($label, self::LABEL_TAGS) . '</div>'
            . '<div class="corex-tabs__panel" id="' . esc_attr($id) . '">' . $content . '</div>'
            . '</div>';
    }
}
