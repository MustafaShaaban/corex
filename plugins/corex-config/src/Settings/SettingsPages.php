<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Settings;

defined('ABSPATH') || exit;

/**
 * The pages of the Settings screen (spec 119, US-SET-01, DECISIONS #440; spec 133, FR-030).
 *
 * Six pages, each a form of its own with its own address, reached from under Settings in the CoreX
 * rail; a save writes that page only. The page keys are addresses, so they stay as they were when
 * the words changed. What had a page or a tab of its own before opens the page that holds it now,
 * at its card (FR-033).
 */
final class SettingsPages
{
    public const SCREEN = 'corex-settings-config';

    public const DEFAULT = 'general';

    /** The card a page or a tab of before is now: `section=` or `corex_tab=` value => card key. */
    private const MOVED = [
        'dashboard' => 'dashboard',
        'captcha'   => 'captcha',
        'guides'    => 'guides',
    ];

    /** @var array<string,SettingsPage>|null */
    private ?array $pages = null;

    /** @return array<string,SettingsPage> page key => page, in the order the navigation lists them */
    public function all(): array
    {
        return $this->pages ??= $this->declare();
    }

    public function find(string $key): ?SettingsPage
    {
        return $this->all()[$key] ?? null;
    }

    /**
     * The page an address asks for: `section=<page>`, or the older `corex_tab=<section>`. A value
     * that names what is now a card answers the page that holds it. Null for a page that does not
     * exist; the first page when nothing is asked for.
     */
    public function requested(string $page, string $legacyTab): ?SettingsPage
    {
        $asked = $page !== '' ? $page : $legacyTab;

        return $asked === '' ? $this->find(self::DEFAULT) : ($this->find($asked) ?? $this->holding($asked));
    }

    /** Where an address of before leads now; null when the address is already one of today's. */
    public function moved(string $page, string $legacyTab): ?string
    {
        $asked = $page !== '' ? $page : $legacyTab;
        if ($asked === '' || ($page !== '' && $this->find($page) !== null)) {
            return null;
        }

        return $this->requested($page, $legacyTab) === null ? null : $this->url($asked);
    }

    /** The page a registry section is saved on. */
    public function holding(string $sectionKey): ?SettingsPage
    {
        foreach ($this->all() as $page) {
            if ($page->holds($sectionKey)) {
                return $page;
            }
        }

        return null;
    }

    /**
     * The fields a card draws, in order: its own, then any field no card names of the sections it ends.
     *
     * @param array<string,array{fields:array<string,array<string,mixed>>}> $sections the registry's sections
     *
     * @return array<string,array<string,mixed>> key => field
     */
    public function fieldsOf(SettingsCard $card, array $sections): array
    {
        $known = array_merge([], ...array_values(array_column($sections, 'fields')));
        $named = [];
        foreach ($this->all() as $page) {
            foreach ($page->cards as $other) {
                $named = [...$named, ...$other->fields];
            }
        }

        $fields = array_intersect_key(array_replace(array_flip($card->fields), $known), array_flip($card->fields), $known);
        foreach ($card->ends as $section) {
            $fields += array_diff_key($sections[$section]['fields'] ?? [], array_flip($named));
        }

        return $fields;
    }

    /** The add-on a registry section belongs to: its card's, or its page's. */
    public function addonOf(string $sectionKey): ?SettingsAddon
    {
        $page = $this->holding($sectionKey);
        foreach ($page->cards ?? [] as $card) {
            if (in_array($sectionKey, $card->ends, true)) {
                return $card->addon ?? $page->addon;
            }
        }

        return null;
    }

    /** The address of a page, or of the card that a page or a tab of before is now. */
    public function url(string $key): string
    {
        $page = $this->requested($key, '');
        $url  = admin_url('admin.php?page=' . self::SCREEN . '&section=' . rawurlencode($page->key ?? $key));
        $card = $page?->card(self::MOVED[$key] ?? '');

        return $card === null ? $url : $url . '#' . $card->id();
    }

    /** @return array<string,SettingsPage> */
    private function declare(): array
    {
        $keyed = [];
        foreach ([$this->brand(), $this->email(), $this->media(), $this->performance(), $this->retention(), $this->advanced()] as $page) {
            $keyed[$page->key] = $page;
        }

        return $keyed;
    }

    private function brand(): SettingsPage
    {
        return new SettingsPage(
            'general',
            __('Brand & appearance', 'corex'),
            __('Your company\'s details, how the CoreX admin looks, and what CoreX adds to the WordPress dashboard.', 'corex'),
            [
                new SettingsCard(
                    'company',
                    __('Your company', 'corex'),
                    __('Used in the header, the footer and the Setup brand step.', 'corex'),
                    ['brand.company_name', 'brand.tagline', 'brand.phone', 'brand.email', 'brand.address', 'brand.social_links', 'brand.terms_page'],
                ),
                new SettingsCard(
                    'button',
                    __('Main button', 'corex'),
                    __('The button kit patterns use, for example "Get a quote".', 'corex'),
                    ['brand.primary_action_label', 'brand.primary_action_link'],
                ),
                new SettingsCard(
                    'admin',
                    __('CoreX admin', 'corex'),
                    __('What your team sees when they sign in.', 'corex'),
                    ['brand.logo_url', 'brand.login_url', 'brand.footer_text', 'brand.admin_appearance'],
                    ['brand'],
                ),
                new SettingsCard(
                    'dashboard',
                    __('WordPress dashboard', 'corex'),
                    __('Two small CoreX panels.', 'corex'),
                    ['dashboard.widgets.attention', 'dashboard.widgets.development'],
                    ['dashboard'],
                ),
            ],
            __('Save brand & appearance', 'corex'),
        );
    }

    private function email(): SettingsPage
    {
        $captcha = new SettingsAddon('corex-captcha/corex-captcha.php', 'corex-captcha', __('Corex Captcha', 'corex'));

        return new SettingsPage(
            'email',
            __('Email & forms', 'corex'),
            __('Who your emails come from, how replies look, and how forms stop spam.', 'corex'),
            [
                new SettingsCard(
                    'sending',
                    _x('Sending', 'settings card: how this site sends email', 'corex'),
                    __('Used by every email this site sends.', 'corex'),
                    ['mail.from.name', 'mail.from.address', 'mail.reply_to', 'forms.email.recipient', 'mail.provider', 'mail.live_delivery'],
                    ['forms'],
                ),
                new SettingsCard(
                    'replies',
                    __('Replies', 'corex'),
                    __('Answers sent from the Inbox. Blank fields use the ones above.', 'corex'),
                    ['mail.reply.from_name', 'mail.reply.from_address', 'mail.reply.reply_to'],
                ),
                new SettingsCard(
                    'look',
                    __('How an email looks', 'corex'),
                    __('The edge, the logo and the last line.', 'corex'),
                    ['mail.brand.accent', 'mail.brand.footer', 'mail.brand.logo'],
                    ['mail'],
                ),
                new SettingsCard(
                    'captcha',
                    __('Spam protection', 'corex'),
                    __('Checked before a submission is stored.', 'corex'),
                    ['captcha.driver', 'captcha.site_key', 'captcha.secret', 'captcha.allowed_hostnames'],
                    [],
                    $captcha,
                ),
                new SettingsCard(
                    'recaptcha',
                    __('Only with reCAPTCHA v3', 'corex'),
                    __('Shown when that provider is chosen.', 'corex'),
                    ['captcha.score_threshold', 'captcha.action'],
                    ['captcha'],
                    $captcha,
                    ['key' => 'captcha.driver', 'values' => ['recaptcha']],
                ),
                new SettingsCard(
                    'guides',
                    __('Questions from Guides', 'corex'),
                    __('The "Still stuck?" form on the Guides screen.', 'corex'),
                    ['guides.support.enabled', 'guides.support.email'],
                    ['guides'],
                    new SettingsAddon('corex-guides/corex-guides.php', 'corex-guides', __('Corex Guides', 'corex')),
                ),
            ],
            __('Save email & forms', 'corex'),
        );
    }

    private function media(): SettingsPage
    {
        return new SettingsPage(
            'media',
            __('Media', 'corex'),
            __('Smaller copies of your images, for new uploads and for the ones already in the library.', 'corex'),
            [
                new SettingsCard(
                    'uploads',
                    __('New uploads', 'corex'),
                    __('Smaller copies that load faster. The original is always kept.', 'corex'),
                    ['media.webp.enabled', 'media.webp.convert_jpeg', 'media.webp.convert_png', 'media.webp.quality', 'media.webp.min_saving'],
                    ['media'],
                ),
                new SettingsCard(
                    'server',
                    __('This server', 'corex'),
                    __('Also shown under Tools, Site Health.', 'corex'),
                    ['media.webp.support'],
                ),
            ],
            __('Save media', 'corex'),
            new SettingsAddon('corex-media/corex-media.php', 'corex-media', __('Corex Media', 'corex')),
        );
    }

    private function performance(): SettingsPage
    {
        return new SettingsPage(
            'insights',
            __('Performance checks', 'corex'),
            __('The keys the Performance screen uses. Both are optional.', 'corex'),
            [
                new SettingsCard(
                    'pagespeed',
                    __('PageSpeed Insights', 'corex'),
                    __('Google\'s speed check of your pages.', 'corex'),
                    ['insights.psi.key'],
                ),
                new SettingsCard(
                    'cloudflare',
                    __('Cloudflare', 'corex'),
                    __('A security signal for the readiness score.', 'corex'),
                    ['insights.cloudflare.token', 'insights.cloudflare.account_id'],
                    ['insights'],
                ),
            ],
            __('Save performance checks', 'corex'),
        );
    }

    private function retention(): SettingsPage
    {
        return new SettingsPage(
            'retention',
            __('Data retention', 'corex'),
            __('How long this site keeps what people send and what it records.', 'corex'),
            [
                new SettingsCard(
                    'submissions',
                    __('Submissions', 'corex'),
                    __('Consent is part of a submission and is kept as long as it is.', 'corex'),
                    ['retention.submissions_days', 'trash.submissions_days'],
                    ['retention'],
                ),
            ],
            __('Save data retention', 'corex'),
        );
    }

    private function advanced(): SettingsPage
    {
        return new SettingsPage(
            'advanced',
            __('Advanced', 'corex'),
            __('Facts about this site, for whoever supports it. Nothing here needs saving.', 'corex'),
            [
                new SettingsCard(
                    'site',
                    __('This site', 'corex'),
                    __('Copy these when you ask for help.', 'corex'),
                    ['advanced.php_version', 'advanced.wp_version', 'advanced.environment', 'advanced.memory_limit', 'advanced.multisite'],
                    ['advanced'],
                ),
            ],
        );
    }
}
