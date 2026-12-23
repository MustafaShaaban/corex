<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Settings;

defined('ABSPATH') || exit;

/**
 * Declares the configurable Corex settings — sections and fields. Pure, apart from reading the
 * site's pages for the terms page choice. Each field key is a Config dot-key, so saving it
 * persists to the option the Config engine reads.
 */
final class SettingsRegistry implements FieldSections
{
    /**
     * @return array<string,array{title:string,fields:array<string,array{label:string,type:string,options?:array<string,string>}>}>
     */
    public function sections(): array
    {
        return [
            'brand' => [
                'title'  => __('Brand', 'corex'),
                'fields' => [
                    'brand.company_name' => [
                        'half' => true,
                        'label' => __('Company name', 'corex'),
                        'type'  => 'text',
                    ],
                    'brand.tagline' => [
                        'half' => true,
                        'label' => __('Tagline', 'corex'),
                        'type'  => 'text',
                    ],
                    'brand.phone' => [
                        'half' => true,
                        'label' => __('Contact phone', 'corex'),
                        'type'  => 'tel',
                    ],
                    'brand.email' => [
                        'half' => true,
                        'label' => __('Contact email', 'corex'),
                        'type'  => 'email',
                    ],
                    'brand.address' => [
                        'label' => __('Address', 'corex'),
                        'type'  => 'text',
                    ],
                    'brand.primary_action_label' => [
                        'half' => true,
                        'label' => __('Button words', 'corex'),
                        'type'  => 'text',
                        'help'  => __('The call-to-action button label used by kit patterns (e.g. "Get a quote").', 'corex'),
                    ],
                    'brand.primary_action_link' => [
                        'half' => true,
                        'label' => __('Button link', 'corex'),
                        'type'  => 'url',
                    ],
                    'brand.social_links' => [
                        'label' => __('Social links', 'corex'),
                        'type'  => 'text',
                        'help'  => __('Profile addresses, separated by commas.', 'corex'),
                    ],
                    'brand.logo_url'    => [
                        'label' => __('Logo', 'corex'),
                        'type'  => 'media',
                        'help'  => __('Used in the CoreX admin and on the sign-in screen.', 'corex'),
                    ],
                    // Where the login screen's logo links (spec 119, US-SET-13). Not the sign-in
                    // address: the Security Center decides that one.
                    'brand.login_url' => [
                        'label' => __('Sign-in logo link', 'corex'),
                        'type'  => 'url',
                        'help'  => __('Where that logo takes people, not the sign-in address. Blank means the home page.', 'corex'),
                    ],
                    'brand.footer_text' => [
                        'label' => __('Admin footer text', 'corex'),
                        'type'  => 'text',
                        'help'  => __('Blank means "Powered by Corex".', 'corex'),
                    ],
                    // The launch checklist's "Terms page published" reads it (spec 118, US-OVR-03).
                    'brand.terms_page' => [
                        'label'   => __('Terms page', 'corex'),
                        'type'    => 'select',
                        'options' => $this->pageChoices(),
                        'help'    => __('The launch checklist checks that it is published.', 'corex'),
                    ],
                    'brand.admin_appearance' => [
                        'label'   => __('Appearance', 'corex'),
                        'type'    => 'select',
                        'control' => 'segmented',
                        'options' => ['system' => __('System', 'corex'), 'light' => __('Light', 'corex'), 'dark' => __('Dark', 'corex')],
                        'help'    => __('System follows each person\'s device. Anyone can choose their own from the top bar.', 'corex'),
                    ],
                ],
            ],
            'mail' => [
                'title'  => __('Mail', 'corex'),
                'fields' => [
                    'mail.from.name'    => ['half' => true, 'label' => __('From name', 'corex'), 'type' => 'text'],
                    'mail.from.address' => ['half' => true, 'label' => __('From address', 'corex'), 'type' => 'email'],
                    'mail.reply_to'     => [
                        'half' => true,
                        'label' => __('Default reply-to address', 'corex'),
                        'type'  => 'email',
                    ],
                    // Who a reply from the Submissions inbox is from (spec 106, story 5).
                    'mail.reply.from_name' => [
                        'half' => true,
                        'label' => __('Reply sender name', 'corex'),
                        'type'  => 'text',
                        'help'  => __('The name a reply from the Inbox is sent under. Leave blank for the From name above.', 'corex'),
                    ],
                    'mail.reply.from_address' => [
                        'half' => true,
                        'label' => __('Reply sender address', 'corex'),
                        'type'  => 'email',
                        'help'  => __('A mailbox your mail service may send as.', 'corex'),
                    ],
                    'mail.reply.reply_to' => [
                        'label' => __('Replies are answered to', 'corex'),
                        'type'  => 'email',
                        'help'  => __('Where the person\'s answer goes.', 'corex'),
                    ],
                    // How the whole site delivers mail: site administration only (spec 117, FR-008).
                    'mail.provider'     => [
                        'half' => true,
                        'label'   => __('Delivery provider', 'corex'),
                        'type'    => 'select',
                        'site_admin' => true,
                        'options' => [
                            ''        => __('Disabled', 'corex'),
                            'wp-mail' => __('WordPress wp_mail', 'corex'),
                        ],
                        'help' => __('Verify the site transport before enabling live delivery.', 'corex'),
                    ],
                    'mail.live_delivery' => [
                        'half' => true,
                        'label' => __('Enable live delivery', 'corex'),
                        'type'  => 'checkbox',
                        'site_admin' => true,
                        'help'  => __('Production mail remains blocked unless a matching provider is also selected.', 'corex'),
                    ],
                    // What a designed email is drawn from (spec 106). Left blank, CoreX's own.
                    'mail.brand.accent' => [
                        'half' => true,
                        'label' => __('Accent colour', 'corex'),
                        'type'  => 'hex-colour',
                        'help'  => __('Six-digit hex. Blank means CoreX\'s own.', 'corex'),
                    ],
                    'mail.brand.logo' => [
                        'label' => __('Logo', 'corex'),
                        'type'  => 'media',
                        'help'  => __('Shown at the top of an email, fitted inside 180 by 48 pixels. Choose a PNG or JPEG: a mail client does not draw an SVG. Leave blank for the site\'s logo.', 'corex'),
                    ],
                    'mail.brand.footer' => [
                        'half' => true,
                        'label' => __('Last line', 'corex'),
                        'type'  => 'text',
                        'help'  => __('Blank means "This message was sent by" and the site\'s name.', 'corex'),
                    ],
                ],
            ],
            'forms' => [
                'title'  => __('Forms', 'corex'),
                'fields' => [
                    'forms.email.recipient' => ['half' => true, 'label' => __('New submissions are sent to', 'corex'), 'type' => 'email', 'help' => __('Unless a form says otherwise.', 'corex')],
                ],
            ],
            'captcha' => [
                'title'  => __('Captcha', 'corex'),
                'fields' => [
                    'captcha.driver' => [
                        'half' => true,
                        'label'   => __('Captcha provider', 'corex'),
                        'type'    => 'select',
                        'options' => [
                            'none'      => __('None', 'corex'),
                            'honeypot'  => __('Honeypot', 'corex'),
                            'recaptcha' => 'reCAPTCHA',
                            'turnstile' => 'Cloudflare Turnstile',
                            'hcaptcha'  => 'hCaptcha',
                        ],
                        'help' => __('Choose a provider, Honeypot (no keys), or None to disable. reCAPTCHA scores a visitor without showing anything; Turnstile and hCaptcha show their widget above a protected form’s button.', 'corex'),
                    ],
                    'captcha.site_key' => [
                        'half' => true,
                        'label'         => __('Site key', 'corex'),
                        'type'          => 'text',
                        'show_for'      => ['key' => 'captcha.driver', 'values' => ['recaptcha', 'turnstile', 'hcaptcha']],
                        'help_variants' => [
                            'recaptcha' => [
                                'help'      => __('The public reCAPTCHA site key.', 'corex'),
                                'help_url'  => 'https://www.google.com/recaptcha/admin/create',
                                'help_link' => __('Create reCAPTCHA keys', 'corex'),
                            ],
                            'turnstile' => [
                                'help'      => __('The public Cloudflare Turnstile site key.', 'corex'),
                                'help_url'  => 'https://developers.cloudflare.com/turnstile/get-started/',
                                'help_link' => __('Get Turnstile keys', 'corex'),
                            ],
                            'hcaptcha' => [
                                'help'      => __('The public hCaptcha site key.', 'corex'),
                                'help_url'  => 'https://docs.hcaptcha.com/#add-the-hcaptcha-widget-to-your-webpage',
                                'help_link' => __('hCaptcha site key docs', 'corex'),
                            ],
                        ],
                    ],
                    'captcha.secret' => [
                        'label'         => __('Secret key', 'corex'),
                        'type'          => 'password',
                        'remove_effect' => __('The captcha check stops until a new secret key is saved. Forms keep the honeypot.', 'corex'),
                        'show_for'      => ['key' => 'captcha.driver', 'values' => ['recaptcha', 'turnstile', 'hcaptcha']],
                        'help_variants' => [
                            'recaptcha' => [
                                'help'      => __('The private reCAPTCHA secret key.', 'corex'),
                                'help_url'  => 'https://www.google.com/recaptcha/admin/create',
                                'help_link' => __('Create reCAPTCHA keys', 'corex'),
                            ],
                            'turnstile' => [
                                'help'      => __('The private Cloudflare Turnstile secret key.', 'corex'),
                                'help_url'  => 'https://developers.cloudflare.com/turnstile/get-started/',
                                'help_link' => __('Get Turnstile keys', 'corex'),
                            ],
                            'hcaptcha' => [
                                'help'      => __('The private hCaptcha secret key.', 'corex'),
                                'help_url'  => 'https://docs.hcaptcha.com/#integration-testing-test-keys',
                                'help_link' => __('hCaptcha secret key docs', 'corex'),
                            ],
                        ],
                    ],
                    'captcha.score_threshold' => [
                        'half' => true,
                        'label'     => __('Lowest score to accept', 'corex'),
                        'type'      => 'text',
                        'help'      => __('From 0.0 to 1.0. Higher refuses more real visitors. Blank uses 0.3.', 'corex'),
                        'help_url'  => 'https://developers.google.com/recaptcha/docs/v3#interpreting_the_score',
                        'help_link' => __('reCAPTCHA v3 score docs', 'corex'),
                        'show_for'  => ['key' => 'captcha.driver', 'values' => ['recaptcha']],
                    ],
                    'captcha.action' => [
                        'half' => true,
                        'label'     => __('Action', 'corex'),
                        'type'      => 'text',
                        'help'      => __('Blank unless every form needs the same one.', 'corex'),
                        'help_url'  => 'https://developers.google.com/recaptcha/docs/v3#actions',
                        'help_link' => __('reCAPTCHA v3 action docs', 'corex'),
                        'show_for'  => ['key' => 'captcha.driver', 'values' => ['recaptcha']],
                    ],
                    'captcha.allowed_hostnames' => [
                        'label'     => __('Allowed hostnames', 'corex'),
                        'type'      => 'text',
                        'help'      => __('Comma-separated exact hostnames a verification may originate from (e.g. example.com, staging.example.com). Leave blank to allow this site’s own host only. Matched exactly, never by partial match. The secret key never reaches the browser.', 'corex'),
                        'show_for'  => ['key' => 'captcha.driver', 'values' => ['recaptcha']],
                    ],
                ],
            ],
            'media' => [
                'title'  => __('Media', 'corex'),
                'fields' => [
                    'media.webp.support' => [
                        'label' => __('Can write WebP', 'corex'),
                        'type'  => 'info',
                    ],
                    'media.webp.enabled' => [
                        'label' => __('Convert uploads to WebP', 'corex'),
                        'type'  => 'checkbox',
                        'help'  => __('Writes a WebP copy next to the original.', 'corex'),
                    ],
                    'media.webp.quality' => [
                        'half' => true,
                        'label' => __('WebP quality', 'corex'),
                        'type'  => 'text',
                        'help'  => __('From 1 to 100. 82 balances size and quality.', 'corex'),
                    ],
                    'media.webp.min_saving' => [
                        'half' => true,
                        'label' => __('Least size saving, percent', 'corex'),
                        'type'  => 'text',
                        'help'  => __('The WebP copy is used only when it is at least this much smaller.', 'corex'),
                    ],
                    'media.webp.convert_jpeg' => [
                        'label' => __('Convert JPEG uploads', 'corex'),
                        'type'  => 'checkbox',
                    ],
                    'media.webp.convert_png' => [
                        'label' => __('Convert PNG uploads', 'corex'),
                        'type'  => 'checkbox',
                    ],
                ],
            ],
            'insights' => [
                'title'  => __('Insights', 'corex'),
                'fields' => [
                    'insights.psi.key' => [
                        'label'     => __('API key', 'corex'),
                        'type'      => 'password',
                        'remove_effect' => __('Performance checks go back to Google\'s shared keyless quota, which is refused when it runs out.', 'corex'),
                        'help'      => __('Without one, checks share Google\'s public quota and are refused when it runs out.', 'corex'),
                        'help_url'  => 'https://developers.google.com/speed/docs/insights/v5/get-started',
                        'help_link' => __('Get a PageSpeed key', 'corex'),
                    ],
                    'insights.cloudflare.token' => [
                        'label'     => __('API token', 'corex'),
                        'type'      => 'password',
                        'remove_effect' => __('The Cloudflare security scan stops until a new token is saved.', 'corex'),
                        'help'      => __('Used for the security scan.', 'corex'),
                        'help_url'  => 'https://developers.cloudflare.com/fundamentals/api/get-started/create-token/',
                        'help_link' => __('Create a Cloudflare token', 'corex'),
                    ],
                    'insights.cloudflare.account_id' => [
                        'label'     => __('Account ID', 'corex'),
                        'type'      => 'text',
                        'help'      => __('On your Cloudflare account home, in the API section.', 'corex'),
                        'help_url'  => 'https://developers.cloudflare.com/fundamentals/setup/find-account-and-zone-ids/',
                        'help_link' => __('Find your Cloudflare account ID', 'corex'),
                    ],
                ],
            ],
            // The optional Dashboard widgets (spec 072 US7 / FR-025). Opt-in by definition, so every
            // field here defaults to off; the Command Center widget is not listed because it is
            // registered for everyone with CoreX visibility (FR-023) and is not optional.
            'dashboard' => [
                'title'  => __('Dashboard', 'corex'),
                'fields' => [
                    'dashboard.widgets.attention' => [
                        'label' => __('What needs attention', 'corex'),
                        'type'  => 'checkbox',
                        'help'  => __('Lists your unread CoreX notifications. Hidden when there are none.', 'corex'),
                    ],
                    'dashboard.widgets.development' => [
                        'label' => __('Development', 'corex'),
                        'type'  => 'checkbox',
                        'help'  => __('Shows the mode and its warnings. Appears only while the site is in Development.', 'corex'),
                    ],
                ],
            ],
            // The Guides add-on's support contact (spec 087, FR-003). Declared here for the same
            // reason the `captcha` section is: a Config dot-key is a string, and the screen that
            // edits it does not have to be the plugin that reads it. The default lives in
            // `addons/corex-guides/config/guides.php`; saving here writes the option that layers
            // over it, so a blank field means "use the shipped address", not "no address".
            'guides' => [
                'title'  => __('Guides', 'corex'),
                'fields' => [
                    'guides.support.email' => [
                        'label' => __('Support email', 'corex'),
                        'type'  => 'email',
                        'help'  => __('Blank uses the address the add-on ships with.', 'corex'),
                    ],
                    'guides.support.enabled' => [
                        'label' => __('Offer the support form', 'corex'),
                        'type'  => 'checkbox',
                        'help'  => __('Turn off to remove the contact panel from the Guides screen entirely.', 'corex'),
                    ],
                ],
            ],
            // How long submissions are kept (spec 133, FR-030). The values belong to the retention
            // services, which read and write them ({@see SubmissionPeriods}).
            'retention' => [
                'title'  => __('Data retention', 'corex'),
                'fields' => [
                    'retention.submissions_days' => [
                        'half' => true,
                        'label' => __('Keep for days', 'corex'),
                        'type'  => 'days',
                        'help'  => __('0 keeps them forever.', 'corex'),
                    ],
                    'trash.submissions_days' => [
                        'half' => true,
                        'label' => __('Keep in the trash for days', 'corex'),
                        'type'  => 'days',
                        'help'  => __('0 keeps them until somebody deletes them.', 'corex'),
                    ],
                ],
            ],
            // Advanced is a read-only system-diagnostics read-out (spec 068 T203). Destructive resets
            // live behind their own typed-confirmation surfaces (Operations & Security, Setup Wizard);
            // this section never fabricates a value. Operations, Data Sources, and Design Tokens keep
            // their dedicated screens rather than being duplicated here.
            'advanced' => [
                'title'  => __('Advanced', 'corex'),
                'fields' => [
                    'advanced.php_version'  => ['label' => __('PHP', 'corex'), 'type' => 'info'],
                    'advanced.wp_version'   => ['label' => __('WordPress', 'corex'), 'type' => 'info'],
                    'advanced.environment'  => ['label' => __('Environment', 'corex'), 'type' => 'info'],
                    'advanced.memory_limit' => ['label' => __('Memory limit', 'corex'), 'type' => 'info'],
                    'advanced.multisite'    => ['label' => __('Multisite', 'corex'), 'type' => 'info'],
                ],
            ],
        ];
    }

    /**
     * The site's pages, for a choice of one, by id, drafts included so a draft can be chosen and
     * published later. Read only where WordPress is loaded; the declaration stays readable without.
     *
     * @return array<string,string>
     */
    private function pageChoices(): array
    {
        $choices = ['' => __('None chosen', 'corex')];

        if (! function_exists('get_pages')) {
            return $choices;
        }

        foreach ((array) get_pages(['post_status' => 'publish,draft,pending,private', 'sort_column' => 'post_title']) as $page) {
            if ($page instanceof \WP_Post) {
                $choices[(string) $page->ID] = $page->post_title !== '' ? $page->post_title : '#' . $page->ID;
            }
        }

        return $choices;
    }

    /**
     * @return list<string>
     */
    public function keys(): array
    {
        $keys = [];

        foreach ($this->sections() as $section) {
            foreach (array_keys($section['fields']) as $key) {
                $keys[] = $key;
            }
        }

        return $keys;
    }

    /**
     * The write-only secret keys (password-typed fields): captcha secret, API tokens.
     * The settings save loop preserves the stored value when one of these is submitted
     * empty, so a write-only field is never cleared by re-saving the form (spec 060 / M6).
     *
     * @return list<string>
     */
    public function secretKeys(): array
    {
        $keys = [];

        foreach ($this->sections() as $section) {
            foreach ($section['fields'] as $key => $field) {
                if (($field['type'] ?? '') === 'password') {
                    $keys[] = $key;
                }
            }
        }

        return $keys;
    }
}
