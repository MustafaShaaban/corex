<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Security;

defined('ABSPATH') || exit;

/**
 * Pure model for the Security Center hardening checks (spec 063, Phase 4). Given REAL, locally-verified
 * facts about the WordPress install (the corex-config boundary reads the constants/functions), it
 * decides a truthful pass/warn status per check with an actionable detail. It computes nothing itself
 * and invents nothing: each row reflects a real signal. Status is meaning-by-label (pass/warn), never
 * colour alone. WordPress-free, so it is unit-testable.
 */
final class HardeningChecks
{
    public const PASS = 'pass';
    public const WARN = 'warn';

    /** The checks that matter only on a live site (spec 124, FR-018); the others matter in every mode. */
    private const LIVE_ONLY = ['ssl', 'debug_display', 'search_indexing'];

    /** The facts all set, which only name the checks: when the real ones cannot be read, or are not wanted. */
    public const NAMING_FACTS = [
        'ssl'                 => true,
        'fileEditDisabled'    => true,
        'debugDisplayOff'     => true,
        'defaultAdminAbsent'  => true,
        'indexingAllowed'     => true,
        'authSaltsConfigured' => true,
    ];

    /**
     * The names of recorded checks in the reader's language, each found by its key. A record keeps
     * the name its writer saw, which is what a check CoreX no longer has is called by.
     *
     * @param list<array{key:string,label:string}> $recorded
     *
     * @return list<string>
     */
    public function names(array $recorded): array
    {
        $labels = array_column($this->checks(self::NAMING_FACTS), 'label', 'key');

        return array_map(
            static fn (array $check): string => $labels[$check['key'] ?? ''] ?? (string) ($check['label'] ?? ''),
            array_values($recorded),
        );
    }

    public static function isLiveOnly(string $key): bool
    {
        return in_array($key, self::LIVE_ONLY, true);
    }

    /**
     * What a live-only check says while the site is in a mode that comes before going live, or ''
     * when its own words already hold there (spec 124, FR-018).
     */
    public function beforeLiveNote(string $key, bool $passes, string $modeLabel): string
    {
        return match (true) {
            $key === 'ssl' && ! $passes           => __('This site is not served over HTTPS yet. The live site needs a certificate.', 'corex'),
            $key === 'debug_display' && ! $passes => __('Errors are shown on the page. Set WP_DEBUG_DISPLAY to false before going live.', 'corex'),
            $key === 'search_indexing' && $passes => sprintf(
                /* translators: %s: the name of the site's mode, Development or Staging. */
                __('%s keeps search engines out for now. Settings › Reading will allow them once the site is live.', 'corex'),
                $modeLabel,
            ),
            default                               => '',
        };
    }

    /**
     * @param array{
     *   ssl:bool,
     *   fileEditDisabled:bool,
     *   debugDisplayOff:bool,
     *   defaultAdminAbsent:bool,
     *   indexingAllowed:bool,
     *   authSaltsConfigured:bool,
     *   trustedProxiesNarrow?:bool,
     *   trustedProxiesWellFormed?:bool
     * } $facts `trustedProxiesNarrow` and `trustedProxiesWellFormed` pass when left out, as facts
     *          gathered before they existed are (spec 124, FR-015).
     *
     * @return list<array{key:string,label:string,status:string,detail:string}>
     */
    public function checks(array $facts): array
    {
        return [
            $this->check(
                'ssl',
                __('HTTPS', 'corex'),
                $facts['ssl'],
                __('The site is served over HTTPS.', 'corex'),
                __('This site is not served over HTTPS. Install a certificate, then use https in the site address.', 'corex'),
            ),
            $this->check(
                'file_edit',
                __('File editing disabled', 'corex'),
                $facts['fileEditDisabled'],
                __('The theme and plugin file editor is off.', 'corex'),
                __('Set DISALLOW_FILE_EDIT to true in wp-config.php.', 'corex'),
            ),
            $this->check(
                'debug_display',
                __('Debug output hidden', 'corex'),
                $facts['debugDisplayOff'],
                __('PHP errors are not displayed to visitors.', 'corex'),
                __('Errors are shown on the page. Set WP_DEBUG_DISPLAY to false.', 'corex'),
            ),
            $this->check(
                'default_admin',
                __('No default “admin” account', 'corex'),
                $facts['defaultAdminAbsent'],
                __('There is no user named “admin”.', 'corex'),
                __('There is a user named “admin”, the first name attackers try. Use another name.', 'corex'),
            ),
            $this->check(
                'search_indexing',
                __('Search indexing allowed', 'corex'),
                $facts['indexingAllowed'],
                __('Search engines are not discouraged from indexing this site.', 'corex'),
                __('Settings › Reading asks search engines not to index this site.', 'corex'),
            ),
            $this->check(
                'auth_salts',
                __('Authentication salts configured', 'corex'),
                $facts['authSaltsConfigured'],
                __('The site’s own keys are set.', 'corex'),
                __('Set the site’s own keys and salts in wp-config.php.', 'corex'),
            ),
            $this->trustedProxies($facts['trustedProxiesNarrow'] ?? true, $facts['trustedProxiesWellFormed'] ?? true),
        ];
    }

    /**
     * One row for the trusted proxy list, warning with the sentence for its worse problem (spec 124,
     * FR-015; DECISIONS #629).
     *
     * A list stored before the route and the command refused `/0` is still used as stored: ignoring it
     * would count every visitor behind a CDN as the CDN. A stored line that is not an address or range
     * is ignored by the resolver, so its proxy is not trusted and its visitors are counted as the
     * proxy; the owner is told which kind of line to fix.
     *
     * @return array{key:string,label:string,status:string,detail:string}
     */
    private function trustedProxies(bool $narrow, bool $wellFormed): array
    {
        return $this->check(
            'trusted_proxies',
            __('Trusted proxies name only your proxies', 'corex'),
            $narrow && $wellFormed,
            __('No range covers every address.', 'corex'),
            ! $narrow
                ? __('A range covers every address, so anyone can get around the sign-in limit. List only your own proxies with wp corex security trusted-proxies.', 'corex')
                : __('A line is not an address or a range, so CoreX ignores it and does not trust that proxy. List your proxies again with wp corex security trusted-proxies.', 'corex'),
        );
    }

    /**
     * @return array{key:string,label:string,status:string,detail:string}
     */
    private function check(string $key, string $label, bool $ok, string $passDetail, string $warnDetail): array
    {
        return [
            'key'    => $key,
            'label'  => $label,
            'status' => $ok ? self::PASS : self::WARN,
            'detail' => $ok ? $passDetail : $warnDetail,
        ];
    }

    /**
     * The number of checks that did not pass, for a truthful summary.
     *
     * @param list<array{status:string}> $checks
     */
    public function warnings(array $checks): int
    {
        return count(array_filter($checks, static fn (array $c): bool => $c['status'] === self::WARN));
    }
}
