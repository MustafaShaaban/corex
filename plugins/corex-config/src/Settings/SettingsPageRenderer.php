<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Settings;

use Corex\Config\Retention\RetentionCards;

defined('ABSPATH') || exit;

/**
 * Draws one Settings page (spec 119, spec 133): a form of its own with its cards, what each provider
 * still needs and its latest test, the state of an add-on a card belongs to, and the save bar.
 */
final class SettingsPageRenderer
{
    public function __construct(
        private readonly SettingsRegistry $registry,
        private readonly SettingsForm $form,
        private readonly SettingsFieldValues $values,
        private readonly SettingsSectionStates $states,
        private readonly ProviderSetup $providers,
        private readonly ProviderTestService $tests,
        private readonly SettingsPages $pages,
        private readonly SettingsSaveBar $bar,
        private readonly SettingsSaveReport $report,
        private readonly RetentionCards $retention,
    ) {
    }

    /**
     * @param bool $viewOnly          the person holds the view ability and not "Manage settings" (spec 117,
     *                                FR-013): the page is drawn as it is while its add-on is off, without
     *                                its save bar, provider tests or add-on panels
     * @param bool $siteAdministrator whether the person may change the fields marked `site_admin`
     *                                (spec 117, FR-008)
     */
    public function render(
        SettingsPage $page,
        string $action,
        string $nonceField,
        ?SettingsSaveResult $result,
        bool $viewOnly,
        bool $siteAdministrator,
    ): string {
        // A reader gets the page without a form: with scripts off, Enter in a read-only field would
        // otherwise post it (spec 117, FR-013, FR-014).
        $html = $viewOnly
            ? sprintf(
                '<div class="corex-settings-form corex-settings-page" data-corex-settings-page="%1$s">',
                esc_attr($page->key),
            )
            : sprintf(
                '<form method="post" action="%1$s" class="corex-settings-form corex-settings-page" novalidate'
                . ' data-corex-settings-page="%2$s">%3$s<input type="hidden" name="corex_settings_page" value="%2$s" />',
                esc_url($action),
                esc_attr($page->key),
                $nonceField,
            );
        $sections = $this->registry->sections();
        $state    = $this->fieldStates($result);
        $editable = 0;
        foreach ($page->cards as $card) {
            $cardState = $this->states->forCard($page, $card);
            if ($cardState === SettingsSectionState::Hidden) {
                continue;
            }

            $off    = $cardState === SettingsSectionState::Disabled;
            $fields = $this->pages->fieldsOf($card, $sections);
            $html  .= $this->card($card, $this->cardBody($page, $card, $fields, $state, $viewOnly, $off, $siteAdministrator), $state);
            // An add-on's panels come after the last card of their section, on a page that can act.
            $html     .= $viewOnly || $off ? '' : implode('', array_map($this->extras(...), $card->ends));
            $editable += $viewOnly || $off ? 0 : count(array_filter($fields, static fn (array $field): bool => ($field['type'] ?? '') !== 'info'));
        }

        $isRetention = $page->key === 'retention';
        $html .= $isRetention ? $this->retention->render($viewOnly) : '';
        $html .= $editable === 0 ? '' : $this->bar->render(
            $page->saveLabel === '' ? __('Save changes', 'corex') : $page->saveLabel,
            $editable,
            $result?->saved ?? false,
        );
        $html .= $viewOnly ? '</div>' : '</form>';

        return $html
            // Forms cannot nest: the controls of "Apply it now" name this one.
            . ($isRetention ? $this->retention->form($viewOnly) : '')
            . ($result === null ? '' : $this->report->toast($result));
    }

    /** One card: its name and what it is for at the start, its fields beside them. */
    private function card(SettingsCard $card, string $body, callable $state): string
    {
        return sprintf(
            '<section id="%1$s" class="corex-settings-card" aria-labelledby="%1$s-title"%2$s><div class="corex-settings-card__head">'
            . '<h2 id="%1$s-title">%3$s</h2><p>%4$s</p></div><div class="corex-settings-card__body">%5$s</div></section>',
            esc_attr($card->id()),
            $this->form->condition($card->showFor, $state),
            esc_html($card->title),
            esc_html($card->description),
            $body,
        );
    }

    /** @param array<string,array<string,mixed>> $fields */
    private function cardBody(
        SettingsPage $page,
        SettingsCard $card,
        array $fields,
        callable $state,
        bool $viewOnly,
        bool $off,
        bool $siteAdministrator,
    ): string {
        $addon = $card->addon ?? $page->addon;
        $drawn = $this->form->cardFields($fields, $state, $viewOnly || $off, $siteAdministrator);

        return match (true) {
            $off && $addon !== null   => $this->addonOff($addon) . $drawn,
            $viewOnly                 => $drawn,
            $card->key === 'captcha'  => $this->notice($this->providers->captchaNeed()) . $this->form->driverNotices($state) . $drawn
                . ($this->providers->captchaTestable() ? $this->status(ProviderTestLog::CAPTCHA) : ''),
            $card->key === 'pagespeed' => $drawn . $this->provider(
                ProviderTestLog::PAGESPEED,
                $this->providers->pageSpeedNeed(),
                __('Asks Google whether it accepts the key, without running a measurement.', 'corex'),
            ),
            $card->key === 'cloudflare' => $drawn . $this->provider(
                ProviderTestLog::CLOUDFLARE,
                $this->providers->cloudflareNeed() ?: ($this->tests->testable(ProviderTestLog::CLOUDFLARE)
                    ? ''
                    : __('Add the token and the account ID to include it.', 'corex')),
                __('Asks Cloudflare whether it accepts the token. The account ID is checked when a scan runs.', 'corex'),
            ),
            $card->key === 'look' => $drawn . $this->emailStudio(),
            default               => $drawn,
        };
    }

    /** Where a test email is sent from: Email Studio has the test and its record, Settings has neither. */
    private function emailStudio(): string
    {
        $url = (string) menu_page_url('corex-email-studio', false);

        return $url === '' ? '' : sprintf(
            '<p class="corex-settings-card__more">%1$s <a href="%2$s">%3$s</a></p>',
            esc_html__('To see one arrive, send a test email from Email Studio.', 'corex'),
            esc_url($url),
            esc_html__('Open Email Studio', 'corex'),
        );
    }

    /**
     * The state each field is drawn with: a refused value as it was typed, so it can be put right.
     *
     * @return callable(string, string=):FieldState
     */
    private function fieldStates(?SettingsSaveResult $result): callable
    {
        return function (string $key, string $type = 'text') use ($result): FieldState {
            $fieldState = $this->values->state($key, $type);
            $typed      = $result?->typedInto(SettingsControls::nameOf($key));

            return $typed === null
                ? $fieldState
                : $fieldState->asTyped($typed, $this->report->errorFor($type, $fieldState->saved));
        };
    }

    /**
     * What a card says while its add-on is off (US-SET-07): its name, that these
     * settings apply when it is on, and the way to its card.
     */
    private function addonOff(SettingsAddon $addon): string
    {
        return sprintf(
            '<div class="corex-section-notice corex-section-notice--disabled corex-settings-addon-off">'
            . '<p><strong>%1$s</strong> %4$s</p><a class="button" href="%2$s">%3$s</a></div>',
            /* translators: %s: an add-on's name, such as Corex Media. */
            esc_html(sprintf(__('%s is off. These settings apply when it is on.', 'corex'), $addon->name)),
            esc_url(admin_url('admin.php?page=corex-addons') . '#' . $addon->cardAnchor()),
            esc_html__('Open Add-ons', 'corex'),
            esc_html__('What was saved before is kept.', 'corex'),
        );
    }

    /** Panels an add-on draws under its section (Media's library conversion), each escaped by its maker. */
    private function extras(string $sectionKey): string
    {
        $panels = (string) apply_filters('corex_settings_section_extra', '', $sectionKey);

        return $panels === '' ? '' : '<div class="corex-settings-extra">' . $panels . '</div>';
    }

    private function notice(string $message): string
    {
        return $message === ''
            ? ''
            : '<p class="corex-section-notice corex-section-notice--configuration-needed">' . esc_html($message) . '</p>';
    }

    private function status(string $provider): string
    {
        return sprintf(
            '<p class="corex-provider-status" data-corex-provider-status="%1$s">%2$s</p>',
            esc_attr($provider),
            esc_html($this->tests->statusLine($provider)),
        );
    }

    /**
     * A provider's standing (US-SET-03): a word for it, its latest test, and "Test connection",
     * which waits for a saved key.
     */
    private function provider(string $provider, string $need, string $what): string
    {
        $testable = $this->tests->testable($provider);
        $latest   = $this->tests->latest($provider);
        $words    = [
            'worked'   => __('Working', 'corex'),
            'failed'   => __('Not working', 'corex'),
            'untested' => __('Not tested', 'corex'),
            'unset'    => __('Not set up', 'corex'),
        ];
        $standing = match (true) {
            ! $testable       => 'unset',
            $latest === null  => 'untested',
            $latest->worked   => 'worked',
            default           => 'failed',
        };

        return ($testable ? $this->notice($need) : '') . sprintf(
            '<div class="corex-provider-test" data-corex-provider-test="%1$s">'
            . '<div class="corex-provider-test__standing"><span class="corex-standing" data-corex-standing="%2$s" data-text-worked="%3$s" data-text-failed="%4$s">%5$s</span>%6$s</div>'
            . '<div class="corex-provider-test__actions"><button type="button" class="button" data-corex-provider-test-button'
            . ' aria-describedby="corex-provider-test-%1$s"%7$s>%8$s</button>'
            . '<span class="corex-provider-test__result" role="status" aria-live="polite"></span></div>'
            . '<p class="corex-field-help" id="corex-provider-test-%1$s">%9$s</p></div>',
            esc_attr($provider),
            esc_attr($standing),
            esc_attr($words['worked']),
            esc_attr($words['failed']),
            esc_html($words[$standing]),
            $testable ? $this->status($provider) : '<p class="corex-provider-status">' . esc_html($need) . '</p>',
            $testable ? '' : ' disabled',
            esc_html__('Test connection', 'corex'),
            esc_html($what),
        );
    }
}
