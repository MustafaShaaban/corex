<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Settings;

defined('ABSPATH') || exit;

/**
 * The bar at the bottom of a Settings page, and the two questions the page can ask (spec 133).
 *
 * Discard is a reset button and Save a submit button, so both work without scripts. Every word the
 * page's script shows is written here, where it is translated; the counted ones as a list, because a
 * script cannot know a language's plural forms.
 */
final class SettingsSaveBar
{
    /** @param int $fields how many settings the page has, so how many can be changed at once */
    public function render(string $saveLabel, int $fields, bool $justSaved): string
    {
        $clean   = __('No changes', 'corex');
        $saved   = __('All changes saved', 'corex');
        $changes = [];
        for ($count = 1; $count <= $fields; $count++) {
            /* translators: %d: how many settings on this page were changed and not saved. */
            $changes[] = sprintf(_n('%d unsaved change', '%d unsaved changes', $count, 'corex'), $count);
        }

        return sprintf(
            '<div class="corex-savebar corex-settings-savebar" data-corex-savebar data-state="%1$s" data-text-clean="%2$s"'
            . ' data-text-saved="%3$s" data-text-dirty="%4$s">'
            . '<div class="corex-settings-savebar__inner">'
            . '<p class="corex-savebar__status"><span class="corex-savebar__dot" aria-hidden="true"></span>'
            . '<span role="status" data-corex-savebar-text>%6$s</span></p>'
            // Filled and shown by the page's script, so that it is read out when it appears.
            . '<div class="corex-savebar__error" role="alert" data-corex-savebar-error hidden></div>'
            . '<template data-corex-savebar-failed>%5$s</template>'
            . '<div class="corex-savebar__actions">'
            . '<button type="reset" class="button" data-corex-discard>%7$s</button>'
            . '<button type="submit" class="button button-primary" data-corex-save>%8$s</button></div></div></div>%9$s',
            $justSaved ? 'saved' : 'clean',
            esc_attr($clean),
            esc_attr($saved),
            esc_attr((string) wp_json_encode($changes)),
            SettingsNotice::draw(
                'error',
                __('The save did not go through, so nothing was changed.', 'corex'),
                __('Your edits are still here: try again.', 'corex'),
            ),
            esc_html($justSaved ? $saved : $clean),
            esc_html__('Discard', 'corex'),
            esc_html($saveLabel),
            $this->dialogs(),
        );
    }

    private function dialogs(): string
    {
        return $this->dialog(
            'leave',
            __('Leave without saving?', 'corex'),
            __('You have unsaved changes on this page. Leave without saving them?', 'corex'),
            __('Stay here', 'corex'),
            __('Leave without saving', 'corex'),
        ) . $this->dialog(
            'remove',
            __('Remove the saved value?', 'corex'),
            '',
            __('Keep it', 'corex'),
            __('Remove', 'corex'),
        );
    }

    /** A question with two answers; the one that changes nothing comes first and is where focus starts. */
    private function dialog(string $key, string $title, string $body, string $stay, string $go): string
    {
        return sprintf(
            '<dialog class="corex-settings-dialog" id="corex-settings-%1$s" aria-labelledby="corex-settings-%1$s-title"'
            . ' aria-describedby="corex-settings-%1$s-text"><h2 id="corex-settings-%1$s-title">%2$s</h2>'
            . '<p id="corex-settings-%1$s-text">%3$s</p><p class="corex-settings-dialog__actions">'
            . '<button type="button" class="button button-primary" data-corex-dialog-stay autofocus>%4$s</button>'
            . '<button type="button" class="button" data-corex-dialog-go>%5$s</button></p></dialog>',
            esc_attr($key),
            esc_html($title),
            esc_html($body),
            esc_html($stay),
            esc_html($go),
        );
    }
}
