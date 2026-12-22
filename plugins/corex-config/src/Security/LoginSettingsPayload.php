<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Security;

defined('ABSPATH') || exit;

use Corex\Config\Security\LoginProtection\LoginProtectionSettings;
use Corex\Config\Security\LoginProtection\LoginProtectionSettingsStore;
use Corex\Config\Security\LoginProtection\LoginUrl;

/**
 * The login protection settings as the Login Protection tab reads them, on load and after a save
 * (spec 124, FR-013, FR-015). One shape for both, so a save cannot leave out something the load had:
 * the route used to answer without the substituted address, and the screen without the minutes.
 *
 * The previous release's two switches are not in it. The route still accepts them (FR-014).
 */
final class LoginSettingsPayload
{
    /**
     * A length that is not a whole minute (set from the command line) has no minutes: `null`, with its
     * seconds beside it, so nothing rounds it to a value the owner did not choose.
     *
     * @return array<string,mixed>
     */
    public function of(LoginProtectionSettings $settings): array
    {
        $storedSlug = $this->storedSlug();

        return [
            'hide_wp_login'            => $settings->hideWpLogin,
            'hide_admin'               => $settings->hideAdmin,
            'limit_attempts'           => $settings->limitAttempts,
            'custom_slug'              => $settings->customSlug,
            // From the resolver the guard serves, so the screen cannot describe an address the site
            // does not answer.
            'login_url'                => esc_url_raw(LoginUrl::forSettings($settings)),
            'login_url_base'           => esc_url_raw(LoginUrl::base()),
            // Whether the address in use is the one that was stored. It is not when a hand-edited
            // option, a migration or an older CoreX left an unusable value: the store falls back to a
            // working default rather than lock the owner out, and must not do it silently (FR-011a).
            'slug_substituted'         => $storedSlug !== '' && sanitize_title($storedSlug) !== $settings->customSlug,
            'stored_slug'              => $storedSlug,
            'max_attempts'             => $settings->threshold,
            'window_minutes'           => $this->wholeMinutes($settings->windowSeconds),
            'window_seconds'           => $settings->windowSeconds,
            'lockout_minutes'          => $this->wholeMinutes($settings->lockoutSeconds),
            'lockout_seconds'          => $settings->lockoutSeconds,
            'trusted_proxy_mode'       => $settings->trustedProxyMode,
            'trusted_proxies'          => $settings->trustedProxyRanges,
            'retention_days'           => $settings->retainDays,
            'successful_login_logging' => $settings->successfulLoginLogging,
        ];
    }

    private function storedSlug(): string
    {
        $stored = get_option(LoginProtectionSettingsStore::OPTION, []);

        return is_array($stored) ? (string) ($stored['custom_slug'] ?? '') : '';
    }

    private function wholeMinutes(int $seconds): ?int
    {
        return $seconds % 60 === 0 ? intdiv($seconds, 60) : null;
    }
}
