<?php

/**
 * @package Corex\Blocks
 */

declare(strict_types=1);

namespace Corex\Blocks\ChosenRecords;

defined('ABSPATH') || exit;

use WP_Query;
use WP_REST_Request;

/**
 * Puts the chosen records into WordPress's own Query Loop: into the query the page runs, and into the one
 * the REST API runs for the editor's canvas (spec 149, FR-003, FR-004). A loop, or a request, without
 * chosen records is left as it is.
 *
 * Both listeners run before the usual priority, so what another plugin adds to the same query is kept. What
 * one excludes is taken out of the choice last, when the query runs.
 */
final class ChosenRecordsQuery
{
    private const EARLY = 5;

    public function __construct(private readonly ChosenRecords $records)
    {
    }

    public function register(): void
    {
        add_filter('render_block_context', [$this, 'ownQuery']);
        add_filter('query_loop_block_query_vars', [$this, 'onPage'], self::EARLY, 2);
        add_action('rest_api_init', [$this, 'listenToRest']);
        add_action('pre_get_posts', [$this, 'leaveOutExcluded'], PHP_INT_MAX);
    }

    /** The `pre_get_posts` listener: after every other, so an exclusion added there counts too. */
    public function leaveOutExcluded(WP_Query $query): void
    {
        if ($query->get(ChosenRecords::MARK) === true && $query->get('post__not_in')) {
            $query->set('post__in', $this->records->without($query->get('post__in'), $query->get('post__not_in')));
        }
    }

    /**
     * The `render_block_context` listener: a loop with chosen records never lists the page's own query, which
     * WordPress would take without asking for the loop's. Set on what the loop hands its inner blocks, because
     * WordPress has read a nested loop's attributes before any filter of its data runs.
     *
     * @param array<string,mixed> $context
     * @return array<string,mixed>
     */
    public function ownQuery(array $context): array
    {
        if ($this->holdsChosen($context['query'] ?? null)) {
            $context['query']['inherit'] = false;
        }

        return $context;
    }

    /**
     * The `query_loop_block_query_vars` listener.
     *
     * @param array<string,mixed> $query
     * @param object              $block The `WP_Block` inside the loop that is being rendered.
     * @return array<string,mixed>
     */
    public function onPage(array $query, object $block): array
    {
        $loop = $block->context['query'] ?? null;
        if (! $this->holdsChosen($loop)) {
            return $query;
        }

        $postType = $loop['postType'] ?? 'post';
        $postType = is_string($postType) ? $postType : '';
        // WordPress lists posts in place of a type that is gone; the chosen records are not posts.
        $chosen = is_post_type_viewable($postType) ? $loop[ChosenRecords::KEY] : [];

        return $this->records->query($query, $chosen, $postType, $block);
    }

    /** The `rest_api_init` listener: every post type REST shows, and any registered from here on. */
    public function listenToRest(): void
    {
        array_map([$this, 'listenToRestType'], array_values(get_post_types(['show_in_rest' => true])));
        add_action('registered_post_type', [$this, 'listenToRestType']);
    }

    public function listenToRestType(string $postType): void
    {
        add_filter("rest_{$postType}_query", [$this, 'onRest'], self::EARLY, 2);
    }

    /**
     * The `rest_{post type}_query` listener. The answer still passes WordPress's own check of what the
     * person may read, and holds published records only, whatever status was asked for.
     *
     * @param array<string,mixed> $query
     * @return array<string,mixed>
     */
    public function onRest(array $query, WP_REST_Request $request): array
    {
        if (! $request->has_param(ChosenRecords::KEY)) {
            return $query;
        }

        // Left in the request, some of its values would replace the chosen order after this filter.
        unset($request['orderby']);

        return $this->records->query($query, $request->get_param(ChosenRecords::KEY), (string) $query['post_type']);
    }

    /** @phpstan-assert-if-true array<string,mixed> $query */
    private function holdsChosen(mixed $query): bool
    {
        return is_array($query) && array_key_exists(ChosenRecords::KEY, $query);
    }
}
