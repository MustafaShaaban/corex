<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

use Corex\Blocks\BlockRenderer;

/**
 * Renders a single statistic — a prominent value, a label, and an optional supporting
 * line — as accessible, escaped, token-styled markup. Empty value AND label render
 * nothing (graceful default). With "Count up" on, the value is marked for the script that
 * counts to it (spec 149, {@see CountUp}).
 */
final class StatRenderer implements BlockRenderer
{
    public function __construct(private readonly CountUp $countUp)
    {
    }

    /**
     * @param array<string,mixed> $attributes
     */
    public function render(array $attributes, string $content, object $block): string
    {
        $value = trim((string) ($attributes['value'] ?? ''));
        $label = trim((string) ($attributes['label'] ?? ''));
        $desc  = trim((string) ($attributes['description'] ?? ''));

        if ($value === '' && $label === '') {
            return '';
        }

        // Fields are edited inline with RichText (spec 029), so they may carry safe inline
        // HTML (bold/italic/links) — escape with wp_kses_post, not esc_html.
        $html = '<div class="corex-stat">';

        if ($value !== '') {
            $isCounted = ($attributes['countUp'] ?? false) === true;
            $isAlways  = ($attributes['countUpAlways'] ?? false) === true;
            $html .= sprintf(
                '<span class="corex-stat__value"%s>%s</span>',
                $isCounted ? CountUp::mark($isAlways) : '',
                wp_kses_post($value),
            );

            if ($isCounted) {
                $this->countUp->load($isAlways);
            }
        }

        if ($label !== '') {
            $html .= sprintf('<span class="corex-stat__label">%s</span>', wp_kses_post($label));
        }

        if ($desc !== '') {
            $html .= sprintf('<p class="corex-stat__desc">%s</p>', wp_kses_post($desc));
        }

        return $html . '</div>';
    }
}
