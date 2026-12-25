<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Settings;

defined('ABSPATH') || exit;

/**
 * Draws settings sections as form rows: a label, the control its type calls for, its help, and
 * the conditions that show it (spec 032, spec 039, spec 060 M6).
 *
 * The Settings pages draw one card's fields through {@see cardFields()} (spec 133). An option page
 * draws all of its sections through {@see render()}, as tabs when there are several, with one save button.
 */
final class SettingsForm
{
    /** What a row's id begins with, before its field's name: a control's own id may be on an element that is not drawn. */
    public const ROW = 'corex-setting-';

    public function __construct(
        private readonly FieldSections $registry,
        private readonly SettingsControls $controls = new SettingsControls(),
    ) {
    }

    /**
     * The whole form, as an option page draws it.
     *
     * @param callable(string):(string|FieldState)          $value        current value for a field key
     * @param (callable(string):?SettingsSectionState)|null $sectionState per-section runtime state by section key
     * @param string                                        $activeKey    the section to show first (a tab key)
     */
    public function render(callable $value, string $nonceField, ?callable $sectionState = null, string $activeKey = ''): string
    {
        $sections = $this->registry->sections();
        $keys     = array_keys($sections);

        if ($activeKey === '' || ! in_array($activeKey, $keys, true)) {
            $activeKey = (string) ($keys[0] ?? '');
        }

        $html  = '<form method="post" action="" class="corex-settings-form">' . $nonceField;
        // One section is the page itself, which has its title already.
        $tabs  = count($sections) > 1;
        $html .= $tabs ? $this->tablist($sections, $activeKey) : '';

        $states = static function (string $key) use ($value): FieldState {
            $shown = $value($key);

            return $shown instanceof FieldState ? $shown : FieldState::plain((string) $shown);
        };

        foreach ($sections as $sectionKey => $section) {
            $state  = $sectionState !== null ? $sectionState((string) $sectionKey) : null;
            $html  .= sprintf(
                '<section id="corex-settings-section-%1$s" class="corex-settings-section corex-settings-section--%2$s%5$s"'
                . '%3$s%4$s',
                esc_attr((string) $sectionKey),
                esc_attr($state === null ? 'normal' : str_replace('_', '-', $state->value)),
                $tabs ? sprintf(
                    ' role="tabpanel" aria-labelledby="corex-tab-%1$s"><h2>%2$s</h2>',
                    esc_attr((string) $sectionKey),
                    esc_html($section['title']),
                ) : '>',
                $this->sectionNotice($state),
                (string) $sectionKey === $activeKey ? ' is-active' : '',
            );

            // A not-installed add-on shows only the notice — never its fields.
            if ($state !== SettingsSectionState::Hidden) {
                $html .= $this->rows((string) $sectionKey, $section, $states, $state === SettingsSectionState::Disabled);
            }

            $html .= '</section>';
        }

        return $html . sprintf(
            '<div class="corex-settings__save"><button type="submit" class="button button-primary">%s</button></div></form>',
            esc_html__('Save settings', 'corex')
        );
    }

    /**
     * One section's fields as a form table.
     *
     * @param array{title:string,fields:array<string,array<string,mixed>>} $section
     * @param callable(string, string):FieldState|callable(string):FieldState $state the field's state, by key (and type)
     * @param bool                                                       $readOnly the section's add-on is off, or the
     *                                                                             person may read the page and not change it
     * @param bool                                                       $siteAdministrator whether the person may change the
     *                                                                             fields marked `site_admin`; an option page
     *                                                                             marks none (spec 117, FR-008)
     */
    public function rows(string $sectionKey, array $section, callable $state, bool $readOnly = false, bool $siteAdministrator = true): string
    {
        $html  = '<table class="form-table" role="presentation">';
        $html .= $this->driverNotice($sectionKey, $section, $state);

        foreach ($section['fields'] as $key => $field) {
            $key        = (string) $key;
            $name       = SettingsControls::nameOf($key);
            $fieldState = $state($key, (string) ($field['type'] ?? 'text'));
            $locked     = ! $siteAdministrator && ! empty($field['site_admin']);

            $html .= sprintf(
                '<tr id="' . self::ROW . '%1$s"%5$s><th>%2$s</th><td>%3$s%4$s%6$s</td></tr>',
                esc_attr($name),
                $this->label($name, $field, $fieldState),
                $this->controls->control($key, $field, $fieldState, $readOnly || $locked),
                $this->help($name, $field, $state),
                $this->showForAttrs($field['show_for'] ?? null, $state),
                $locked ? $this->siteAdministrationNote($name) : '',
            );
        }

        return $html . '</table>';
    }

    /**
     * One card's fields (spec 133): each a label, its control, and the notes that describe it, which
     * the control names. A card of read-outs only is a list of facts.
     *
     * @param array<string,array<string,mixed>>    $fields key => field, in the order they are drawn
     * @param callable(string, string=):FieldState $state
     */
    public function cardFields(array $fields, callable $state, bool $readOnly, bool $siteAdministrator): string
    {
        $facts = '';
        $html  = '';
        foreach ($fields as $key => $field) {
            $key  = (string) $key;
            $name = SettingsControls::nameOf($key);
            $type = (string) ($field['type'] ?? 'text');
            if ($type === 'info') {
                $facts .= sprintf(
                    '<div id="%1$s"><dt>%2$s</dt><dd><bdi>%3$s</bdi></dd></div>',
                    esc_attr(self::ROW . $name),
                    esc_html((string) $field['label']),
                    esc_html($state($key, $type)->shown),
                );

                continue;
            }

            $html .= $this->cardField($key, $name, $field, $state, $readOnly, ! $siteAdministrator && ! empty($field['site_admin']));
        }

        return ($html === '' ? '' : '<div class="corex-settings-fields">' . $html . '</div>')
            . ($facts === '' ? '' : '<dl class="corex-settings-facts">' . $facts . '</dl>');
    }

    /** @param array<string,mixed> $field */
    private function cardField(string $key, string $name, array $field, callable $state, bool $readOnly, bool $locked): string
    {
        $fieldState = $state($key, (string) ($field['type'] ?? 'text'));
        $help       = $this->help($name, $field, $state);
        $fieldState = $fieldState->describedBy(
            $help === '' ? '' : $name . '-help',
            $locked ? $name . '-site-admin' : '',
            $fieldState->error === '' ? '' : $name . '-error',
        );
        $toggle  = ($field['type'] ?? '') === 'checkbox';
        $label   = $this->label($name, $field, $fieldState);
        $control = $this->controls->control($key, $field, $fieldState, $readOnly || $locked);

        return sprintf(
            '<div id="%1$s" class="corex-field%2$s%3$s"%4$s>%5$s%6$s%7$s</div>',
            esc_attr(self::ROW . $name),
            empty($field['half']) ? '' : ' corex-field--half',
            $toggle ? ' corex-field--toggle' : '',
            $this->condition($field['show_for'] ?? null, $state),
            $toggle ? '<div class="corex-field__words">' . $label . $help . '</div>' . $control : $label . $control . $help,
            $locked ? $this->siteAdministrationNote($name) : '',
            $fieldState->error === '' ? '' : sprintf(
                '<p class="corex-field-error" id="%1$s-error">%2$s%3$s</p>',
                esc_attr($name),
                SettingsNotice::icon('error'),
                esc_html($fieldState->error),
            ),
        );
    }

    /** @param array<string,mixed> $field */
    private function label(string $name, array $field, FieldState $state): string
    {
        return sprintf(
            SettingsControls::takesLabel($field, $state) ? '<label for="%1$s">%2$s</label>' : '<span class="corex-field__label" id="%1$s-label">%2$s</span>',
            esc_attr($name),
            esc_html((string) $field['label']),
        );
    }

    /** Why a field is read-only for someone who cannot administer the site (spec 117, FR-008). */
    private function siteAdministrationNote(string $name): string
    {
        return '<p class="corex-field-help corex-settings__locked" id="' . esc_attr($name) . '-site-admin">'
            . esc_html__('Only a site administrator can change how the whole site delivers mail.', 'corex')
            . '</p>';
    }

    /**
     * The accessible tablist (one tab per section, in registry order). Without scripts every panel
     * stays visible.
     *
     * @param array<string,array{title:string,fields:array<string,mixed>}> $sections
     */
    private function tablist(array $sections, string $activeKey): string
    {
        $html = '<div class="corex-settings-tabs" role="tablist" aria-label="'
            . esc_attr__('CoreX settings sections', 'corex') . '">';

        foreach ($sections as $sectionKey => $section) {
            $isActive = (string) $sectionKey === $activeKey;
            $html    .= sprintf(
                '<button type="button" class="corex-settings-tab%5$s" role="tab" id="corex-tab-%1$s"'
                . ' aria-controls="corex-settings-section-%1$s" aria-selected="%2$s" tabindex="%3$s"'
                . ' data-corex-tab="%1$s">%4$s</button>',
                esc_attr((string) $sectionKey),
                $isActive ? 'true' : 'false',
                $isActive ? '0' : '-1',
                esc_html($section['title']),
                $isActive ? ' is-active' : '',
            );
        }

        return $html . '</div>';
    }

    /**
     * Driver-aware visibility (spec 060): a field may declare `show_for` (a controlling field key
     * and the values that reveal it). The row is hidden server-side when the current value does not
     * match, and the page's script toggles it live as the controlling select changes.
     *
     * @param array{key:string,values:list<string>}|null $showFor
     */
    public function condition(?array $showFor, callable $state): string
    {
        if (! isset($showFor['key'], $showFor['values'])) {
            return '';
        }

        $key     = (string) $showFor['key'];
        $values  = $showFor['values'];
        $current = $state($key, 'select')->shown;

        return sprintf(
            ' data-corex-show-for="%s" data-corex-show-values="%s"%s',
            esc_attr($key),
            esc_attr(implode(' ', $values)),
            in_array($current, $values, true) ? '' : ' hidden',
        );
    }

    /** @param array{key:string,values:list<string>}|null $showFor */
    private function showForAttrs(?array $showFor, callable $state): string
    {
        $condition = $this->condition($showFor, $state);

        return $condition === '' ? '' : ' class="corex-settings-row"' . $condition;
    }

    /**
     * The notice shown in place of the provider fields when the captcha driver is None or the
     * honeypot. Toggled live by the same data attributes the script reads.
     *
     * @param array{fields:array<string,mixed>} $section
     */
    private function driverNotice(string $sectionKey, array $section, callable $state): string
    {
        if ($sectionKey !== 'captcha' || ! isset($section['fields']['captcha.driver'])) {
            return '';
        }

        return '<tr><td colspan="2">' . $this->driverNotices($state) . '</td></tr>';
    }

    /** What the captcha providers with no keys do, each shown while it is the one chosen. */
    public function driverNotices(callable $state): string
    {
        $out = '';
        foreach ([
            'none'     => [__('Captcha is off: no provider is chosen.', 'corex'), ''],
            'honeypot' => [__('Honeypot adds a hidden field that only bots fill in.', 'corex'), __('It needs no keys.', 'corex')],
        ] as $driver => $message) {
            $out .= SettingsNotice::draw(
                'info',
                $message[0],
                $message[1],
                class: 'corex-driver-notice__msg',
                attrs: $this->condition(['key' => 'captcha.driver', 'values' => [$driver]], $state),
            );
        }

        return $out;
    }

    /**
     * The field's help and an official reference link (new tab, safe rel). A field with
     * `help_variants` gets one line per controlling-driver value, each shown only for its driver.
     *
     * @param array{help?:string,help_url?:string,help_link?:string,help_variants?:array<string,array<string,string>>,show_for?:array{key:string}} $field
     */
    private function help(string $name, array $field, callable $state): string
    {
        if (isset($field['help_variants'], $field['show_for']['key'])) {
            return '<div id="' . esc_attr($name) . '-help">'
                . $this->helpVariants((string) $field['show_for']['key'], $field['help_variants'], $state) . '</div>';
        }

        $text = $this->helpText($field);

        if (trim($text) === '') {
            return '';
        }

        return '<p class="corex-field-help" id="' . esc_attr($name) . '-help">' . $text . '</p>';
    }

    /**
     * @param array<string,array<string,string>> $variants
     */
    private function helpVariants(string $key, array $variants, callable $state): string
    {
        $current = $state($key, 'select')->shown;
        $out     = '';

        foreach ($variants as $driver => $variant) {
            $driver = (string) $driver;
            $out   .= sprintf(
                '<p class="corex-field-help" data-corex-show-for="%1$s" data-corex-show-values="%2$s"%3$s>%4$s</p>',
                esc_attr($key),
                esc_attr($driver),
                $driver === $current ? '' : ' hidden',
                $this->helpText($variant),
            );
        }

        return $out;
    }

    /**
     * @param array{help?:string,help_url?:string,help_link?:string} $field
     */
    private function helpText(array $field): string
    {
        $text = isset($field['help']) ? esc_html($field['help']) : '';

        $link = $this->reference($field);

        return $link === '' ? $text : $text . ' ' . $link;
    }

    /**
     * The official page a field's help points to, in a new tab: where its key comes from.
     *
     * @param array{help_url?:string,help_link?:string} $field
     */
    public function reference(array $field): string
    {
        if (($field['help_url'] ?? '') === '') {
            return '';
        }

        return '<a class="corex-field-help__link" href="' . esc_url($field['help_url'])
            . '" target="_blank" rel="noopener noreferrer">' . esc_html($field['help_link'] ?? __('Reference', 'corex'))
            . ' <span aria-hidden="true">&#8599;</span><span class="screen-reader-text">'
            . esc_html__('(opens in a new tab)', 'corex') . '</span></a>';
    }

    private function sectionNotice(?SettingsSectionState $state): string
    {
        $message = match ($state) {
            SettingsSectionState::Hidden => esc_html__('This add-on is not installed.', 'corex'),
            SettingsSectionState::Disabled => esc_html__('This add-on is inactive — enable it to use these settings.', 'corex'),
            SettingsSectionState::ConfigurationNeeded => esc_html__('Configuration needed.', 'corex'),
            default => '',
        };

        if ($message === '' || $state === null) {
            return '';
        }

        return sprintf(
            '<p class="corex-section-notice corex-section-notice--%1$s" role="status">%2$s</p>',
            esc_attr(str_replace('_', '-', $state->value)),
            $message,
        );
    }
}
