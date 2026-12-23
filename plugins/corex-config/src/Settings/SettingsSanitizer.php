<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Settings;

defined('ABSPATH') || exit;

use Corex\Config\Retention\RetentionSettings;

/**
 * The pure per-type sanitization + validation for a settings write (spec 068 T197/T198). It never
 * persists — it returns a clean value to store, or null when the input is invalid and must be
 * rejected (so a bad email, URL, or unknown select option is never saved). Write-only secrets that
 * arrive empty are reported so the caller can preserve the stored value rather than clearing it.
 * The only WordPress calls are the core sanitizers, so it stays unit-testable.
 */
final class SettingsSanitizer
{
    /**
     * @param array<string,string> $options select field option keys
     *
     * @return string|null the clean value, or null when the input is invalid and must be rejected
     */
    public function sanitize(string $raw, string $type, array $options = []): ?string
    {
        // An empty number of days is not "forever": 0 says that, and it is said on purpose.
        if ($type === 'days') {
            return self::days(trim($raw));
        }

        if ($raw === '') {
            return '';
        }

        return match ($type) {
            // What was typed is what is judged. Cleaned first, an address WordPress could
            // "repair" was saved as another one: sales@münchen.de as sales@mnchen.de.
            'email'        => is_email(trim($raw)) ? sanitize_email(trim($raw)) : null,
            'url', 'media' => self::isAddress($raw) && esc_url_raw($raw) !== '' ? esc_url_raw($raw) : null,
            'select'       => in_array($raw, array_keys($options), true) ? $raw : null,
            // Written into a style attribute of an email, so one form only (spec 106).
            'hex-colour'   => preg_match('/^#[0-9a-f]{6}$/i', trim($raw)) === 1 ? strtolower(trim($raw)) : null,
            default        => sanitize_text_field($raw),
        };
    }

    /** A whole number of days within the limit, or null: never one the person did not type (spec 133). */
    private static function days(string $raw): ?string
    {
        return preg_match('/^\d{1,5}$/', $raw) === 1 && (int) $raw <= RetentionSettings::MAX_DAYS ? (string) (int) $raw : null;
    }

    /**
     * Whether what was typed is written as an address: with a scheme (`https://`, `mailto:`), or
     * from this site's root (`/contact`). A bare word was made into `http://example` and saved as
     * that (spec 119, US-SET-13).
     */
    private static function isAddress(string $raw): bool
    {
        return preg_match('#^(?:[a-z][a-z0-9+.\-]*:|/|\#)#i', trim($raw)) === 1;
    }

    /**
     * Whether a sanitized value for the given field type must be skipped rather than saved — an
     * empty write-only secret is preserved (the stored key is never cleared by re-saving the form).
     */
    public function shouldPreserve(string $value, string $type): bool
    {
        return $value === '' && $type === 'password';
    }
}
