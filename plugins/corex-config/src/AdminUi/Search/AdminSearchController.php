<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\AdminUi\Search;

defined('ABSPATH') || exit;

use WP_REST_Request;
use WP_REST_Response;

/** `GET /corex/v1/admin-search`: what the top bar's search found for the person signed in (spec 133, FR-021). */
final class AdminSearchController
{
    public function __construct(private readonly AdminSearch $search)
    {
    }

    public function register(): void
    {
        register_rest_route('corex/v1', '/admin-search', [
            'methods'             => 'GET',
            'callback'            => [$this, 'index'],
            // Each source answers only with what this person may open, so signing in is all the route asks.
            'permission_callback' => 'is_user_logged_in',
            'args'                => [
                'query' => ['type' => 'string', 'required' => true, 'sanitize_callback' => 'sanitize_text_field'],
            ],
        ]);
    }

    public function index(WP_REST_Request $request): WP_REST_Response
    {
        return new WP_REST_Response($this->search->find((string) $request->get_param('query')));
    }
}
