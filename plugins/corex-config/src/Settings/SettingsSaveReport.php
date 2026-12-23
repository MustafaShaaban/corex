<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Settings;

use Corex\Config\Retention\RetentionSettings;

defined('ABSPATH') || exit;

/**
 * What a Settings page says after a save: the notice over the page, and the words under a field whose
 * value was refused.
 */
final class SettingsSaveReport
{
    /** How much of what was typed a refusal quotes. */
    private const QUOTED_AT_MOST = 80;

    public function __construct(private readonly SettingsRegistry $registry)
    {
    }

    /** The words under a refused field: what is wrong, and the value that is still in force. */
    public function errorFor(string $type, string $saved): string
    {
        $why = match ($type) {
            'email'        => __('Not an email address.', 'corex'),
            'url', 'media' => __('Not a web address.', 'corex'),
            'hex-colour'   => __('Not a six-digit colour such as #7A7A7A.', 'corex'),
            'days'         => $this->daysRule(),
            default        => __('Not one of the choices.', 'corex'),
        };

        /* translators: %s: the value that is still saved. */
        return $saved === '' ? $why : $why . ' ' . sprintf(__('The saved one is still %s.', 'corex'), $this->asTyped($saved));
    }

    private function daysRule(): string
    {
        /* translators: %d: the most days a period may have. */
        return sprintf(__('Not a whole number of days from 0 to %d.', 'corex'), RetentionSettings::MAX_DAYS);
    }

    /**
     * What a save says (spec 106 story 5, spec 119): "Settings saved." as a status, or, when a
     * field was refused, an alert naming each field, what was typed and why, which stays until it
     * is dismissed. A removed secret is named either way.
     */
    public function toast(SettingsSaveResult $result): string
    {
        if (! $result->saved) {
            return sprintf(
                '<div class="corex-toast corex-toast--warning" role="alert" tabindex="-1" data-corex-toast data-corex-toast-stays>'
                . '<div class="corex-toast__messages"><p class="corex-toast__message">%1$s</p></div>'
                . '<button type="button" class="corex-toast__dismiss" data-corex-toast-dismiss aria-label="%2$s">&times;</button>'
                . '</div>',
                esc_html__('Nothing was saved: the form did not say which Settings page it came from. Open the page again and save from there.', 'corex'),
                esc_attr__('Dismiss', 'corex'),
            );
        }

        $removed = '';
        foreach ($result->removed as $key) {
            $removed .= '<p class="corex-toast__message">' . esc_html(sprintf(
                /* translators: %s: a setting's label, such as Secret key. */
                __('%s was removed.', 'corex'),
                $this->labelOf($key),
            )) . '</p>';
        }

        if ($result->refused === []) {
            return sprintf(
                '<div class="corex-toast corex-toast--success" role="status" data-corex-toast>'
                . '<div class="corex-toast__messages"><p class="corex-toast__message">%1$s</p>%2$s</div>'
                . '<button type="button" class="corex-toast__dismiss" data-corex-toast-dismiss aria-label="%3$s">&times;</button>'
                . '</div>',
                esc_html__('Settings saved.', 'corex'),
                $removed,
                esc_attr__('Dismiss', 'corex'),
            );
        }

        $lines = '';
        foreach ($result->refused as $field) {
            // What was typed keeps its own direction: in a right-to-left sentence "answers@" would
            // otherwise be drawn as "@answers".
            $lines .= sprintf(
                '<p class="corex-toast__message" id="corex-refused-%1$s" data-corex-refused="%1$s">%2$s</p>',
                esc_attr($field['name']),
                sprintf(
                    esc_html($this->whyRefused($field['type'])),
                    esc_html($field['label']),
                    '<bdi>' . esc_html($this->asTyped($field['typed'])) . '</bdi>',
                ),
            );
        }

        // A notice in the page, above the cards (spec 133): held to the window it covered the field to
        // put right. It can be given focus, which the page's script does when it loads: an alert already
        // in a page as it arrives is not reliably read out.
        return sprintf(
            '<div class="corex-toast corex-toast--warning corex-settings-refused" role="alert" tabindex="-1" data-corex-toast data-corex-toast-stays>'
            . '%5$s<div class="corex-toast__messages">%1$s%2$s<p class="corex-toast__message corex-settings-refused__rest">%3$s</p></div>'
            . '<button type="button" class="corex-toast__dismiss" data-corex-toast-dismiss aria-label="%4$s">&times;</button>'
            . '</div>',
            $lines,
            $removed,
            esc_html__('Everything else was saved.', 'corex'),
            esc_attr__('Dismiss', 'corex'),
            SettingsNotice::icon('warning'),
        );
    }

    private function labelOf(string $key): string
    {
        foreach ($this->registry->sections() as $section) {
            if (isset($section['fields'][$key]['label'])) {
                return (string) $section['fields'][$key]['label'];
            }
        }

        return $key;
    }

    /** What was typed, short enough to quote: a picture pasted as `data:` is thousands of characters. */
    private function asTyped(string $typed): string
    {
        $text = trim(wp_check_invalid_utf8($typed, true));

        return mb_strlen($text) > self::QUOTED_AT_MOST ? mb_substr($text, 0, self::QUOTED_AT_MOST) . '…' : $text;
    }

    /** The sentence for a value a field of that type does not take. */
    private function whyRefused(string $type): string
    {
        return match ($type) {
            /* translators: 1: a setting's label. 2: what was typed into it. */
            'email' => __('%1$s was not changed: "%2$s" is not an email address.', 'corex'),
            /* translators: 1: a setting's label. 2: what was typed into it. */
            'url', 'media' => __('%1$s was not changed: "%2$s" is not a web address.', 'corex'),
            /* translators: 1: a setting's label. 2: what was typed into it. */
            'hex-colour' => __('%1$s was not changed: "%2$s" is not a six-digit colour such as #7A7A7A.', 'corex'),
            /* translators: 1: a setting's label. 2: what was typed into it. */
            'days' => __('%1$s was not changed: "%2$s" is not a whole number of days in the allowed range.', 'corex'),
            /* translators: 1: a setting's label. 2: what was chosen for it. */
            default => __('%1$s was not changed: "%2$s" is not one of its choices.', 'corex'),
        };
    }
}
