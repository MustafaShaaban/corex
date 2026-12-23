<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\AdminUi;

defined('ABSPATH') || exit;

use WP_REST_Request;
use WP_REST_Response;

/**
 * How the CoreX admin looks to one person: Dark, Light or System, chosen in the top bar and kept with
 * their account (spec 133, FR-020). Whoever has not chosen gets the site's setting, and so do the
 * sign-in page and every page a visitor sees, which are not drawn in the admin.
 */
final class PersonalAppearance
{
    /** After the site's setting, which {@see \Corex\Config\Branding\AdminBranding} answers at the default priority. */
    private const PRIORITY = 20;

    public function __construct(private readonly AppearanceStore $store)
    {
    }

    public function register(): void
    {
        add_filter('corex_admin_appearance', [$this, 'resolve'], self::PRIORITY);
    }

    public function registerRoute(): void
    {
        register_rest_route('corex/v1', '/me/appearance', [
            'methods'             => 'POST',
            'callback'            => [$this, 'save'],
            'permission_callback' => 'is_user_logged_in',
            'args'                => [
                'appearance' => ['type' => 'string', 'enum' => AppearanceStore::CHOICES, 'required' => true],
            ],
        ]);
    }

    public function resolve(string $site): string
    {
        return is_admin() ? $this->store->of(get_current_user_id()) ?? $site : $site;
    }

    public function save(WP_REST_Request $request): WP_REST_Response
    {
        $appearance = (string) $request->get_param('appearance');
        $this->store->save(get_current_user_id(), $appearance);

        return new WP_REST_Response(['appearance' => $appearance]);
    }
}
