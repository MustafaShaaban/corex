<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Operations;

defined('ABSPATH') || exit;

/**
 * Pure model for the CoreX Operations Mode (spec 065). The operations mode is a real, operator-declared
 * state (persisted by {@see OperationsModeStore}), distinct from `wp_get_environment_type()`, which is
 * the default when no mode has been declared. This model owns the truthful metadata for each mode:
 * label, tone, description, the warnings the mode implies, whether changing to it needs confirmation
 * (production, maintenance and coming soon do), and whether it changes public behaviour (maintenance
 * and coming soon do). WordPress-free, so it is unit-testable. It NEVER changes site behaviour itself
 * (the boundary does, safely and reversibly).
 *
 * Forms paused (spec 124) is the sixth: the site stays open and every public submission is refused,
 * by the same gate that refuses them in Maintenance ({@see PublicSubmissionGuard}).
 *
 * Coming soon (spec 101) is the fifth mode. Spec 063 named it and spec 065 shipped without it; what
 * each of the two closed modes does to a visitor is {@see MaintenanceGuard} and
 * {@see ComingSoonGuard}, and they are deliberately not the same thing.
 */
final class OperationsMode
{
    public const DEVELOPMENT = 'development';
    public const STAGING     = 'staging';
    public const PRODUCTION  = 'production';
    public const MAINTENANCE = 'maintenance';
    public const COMING_SOON = 'coming-soon';
    public const FORMS_PAUSED = 'forms-paused';

    public const TONE_INFO    = 'info';
    public const TONE_WARNING = 'warning';
    public const TONE_SUCCESS = 'success';
    public const TONE_DANGER  = 'danger';

    /**
     * Every mode, in the order spec 124 gives them (US-OPS-07, scenario 7).
     *
     * @return list<string>
     */
    public function all(): array
    {
        return [self::DEVELOPMENT, self::STAGING, self::PRODUCTION, self::COMING_SOON, self::FORMS_PAUSED, self::MAINTENANCE];
    }

    /**
     * The modes the mode chooser offers: every mode since spec 124 drew the mode cards. The current
     * mode is still accepted, for a caller written when one mode was offered only to a site in it.
     *
     * @return list<string>
     */
    public function offered(string $current = ''): array
    {
        return $this->all();
    }

    public function isValid(string $mode): bool
    {
        return in_array($mode, $this->all(), true);
    }

    /**
     * Normalise an arbitrary value to a real mode; unknown values fall back to production (the safe
     * default that changes no behaviour), never to an invented mode.
     */
    public function normalize(string $mode): string
    {
        return $this->isValid($mode) ? $mode : self::PRODUCTION;
    }

    /** Changing to production, maintenance, coming soon or forms paused requires an explicit confirmation step. */
    public function requiresConfirmation(string $mode): bool
    {
        return in_array($mode, [self::PRODUCTION, self::MAINTENANCE, self::COMING_SOON, self::FORMS_PAUSED], true);
    }

    /**
     * Maintenance, coming soon and forms paused change public behaviour: a 503 notice in one, the
     * coming-soon page and a redirect to it in another, refused submissions in the third.
     */
    public function affectsPublic(string $mode): bool
    {
        return in_array($mode, [self::MAINTENANCE, self::COMING_SOON, self::FORMS_PAUSED], true);
    }

    /**
     * Development and Staging come before the site goes live, so what matters only on a live site is
     * not a warning in them yet (spec 124, FR-018). Every other mode is a live site's.
     */
    public function comesBeforeLive(string $mode): bool
    {
        return in_array($mode, [self::DEVELOPMENT, self::STAGING], true);
    }

    /** What a mode means for the public in two or three words, for its card. */
    public function standing(string $mode): string
    {
        return match ($this->normalize($mode)) {
            self::DEVELOPMENT  => __('Being built', 'corex'),
            self::STAGING      => __('For review', 'corex'),
            self::COMING_SOON  => __('Not open yet', 'corex'),
            self::FORMS_PAUSED => __('Open, forms closed', 'corex'),
            self::MAINTENANCE  => __('Closed to visitors', 'corex'),
            default            => _x('Live', 'the standing of a site open to everyone', 'corex'),
        };
    }

    /**
     * @return array{mode:string,label:string,tone:string,detail:string}
     */
    public function describe(string $mode): array
    {
        return match ($this->normalize($mode)) {
            self::DEVELOPMENT => [
                'mode'   => self::DEVELOPMENT,
                'label'  => __('Development', 'corex'),
                'tone'   => self::TONE_INFO,
                'detail' => __('For building the site. The public can still open it; search engines are kept out.', 'corex'),
            ],
            self::STAGING => [
                'mode'   => self::STAGING,
                'label'  => __('Staging', 'corex'),
                'tone'   => self::TONE_WARNING,
                'detail' => __('For reviewing changes before they go live. The public can still open it; search engines are kept out.', 'corex'),
            ],
            self::FORMS_PAUSED => [
                'mode'   => self::FORMS_PAUSED,
                'label'  => __('Forms paused', 'corex'),
                'tone'   => self::TONE_WARNING,
                'detail' => __('The site stays open, but every form refuses visitors until you switch back.', 'corex'),
            ],
            self::MAINTENANCE => [
                'mode'   => self::MAINTENANCE,
                'label'  => __('Maintenance', 'corex'),
                'tone'   => self::TONE_DANGER,
                'detail' => __('Visitors see the maintenance page. Administrators keep using the site.', 'corex'),
            ],
            self::COMING_SOON => [
                'mode'   => self::COMING_SOON,
                'label'  => __('Coming soon', 'corex'),
                'tone'   => self::TONE_WARNING,
                'detail' => __('Visitors see the coming-soon page. People who can edit posts see the real site.', 'corex'),
            ],
            default => [
                'mode'   => self::PRODUCTION,
                'label'  => __('Production', 'corex'),
                'tone'   => self::TONE_SUCCESS,
                'detail' => __('The real site, open to everyone. Every change reaches your visitors.', 'corex'),
            ],
        };
    }

    /**
     * The mode-specific warnings an operator should see. Real, advisory guidance, not a fabricated
     * status.
     *
     * @return list<string>
     */
    public function warnings(string $mode): array
    {
        return match ($this->normalize($mode)) {
            self::DEVELOPMENT => [
                __('The public can still open this site. Search engines are kept out.', 'corex'),
            ],
            self::STAGING => [
                ...$this->cautions(self::STAGING),
            ],
            self::MAINTENANCE => [
                __('The public site shows a maintenance notice. Switch back to production to restore it.', 'corex'),
                __('You keep full admin access while signed in, so you cannot lock yourself out.', 'corex'),
            ],
            self::COMING_SOON => [
                __('The public site shows the coming-soon page, and every other address is redirected to it. Switch to production to open the site.', 'corex'),
                ...$this->cautions(self::COMING_SOON),
            ],
            self::FORMS_PAUSED => [
                __('Forms, flows, newsletter sign-ups, booking requests, job applications, registration and the assistant\'s callback form are refused. Switch back to reopen them.', 'corex'),
            ],
            default => [
                __('Changes take effect for real visitors. Review dangerous actions before applying them.', 'corex'),
            ],
        };
    }

    /**
     * The warnings that say something {@see describe()}'s detail does not: what the mode leaves
     * exposed, or what the operator still has to do.
     *
     * @return list<string>
     */
    public function cautions(string $mode): array
    {
        return match ($this->normalize($mode)) {
            self::STAGING => [
                __('External services still receive real requests unless you have pointed them elsewhere.', 'corex'),
            ],
            self::COMING_SOON => [
                __('Published content can still be read through the REST API. Keep anything private in draft.', 'corex'),
            ],
            default => [],
        };
    }
}
