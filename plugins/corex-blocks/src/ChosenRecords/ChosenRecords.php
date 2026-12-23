<?php

/**
 * @package Corex\Blocks
 */

declare(strict_types=1);

namespace Corex\Blocks\ChosenRecords;

defined('ABSPATH') || exit;

/**
 * The records an editor chose by hand for a Query Loop (spec 149, FR-001, FR-003, FR-006; DECISIONS #722):
 * which ids are used, and the query that lists exactly those. The page and the editor's canvas both ask
 * here, so they list the same records.
 */
final class ChosenRecords
{
    /** The key of the loop's `query` that holds the ids, in the order chosen. */
    public const KEY = 'corexChosen';

    /** Marks the query of chosen records, for what is read again when it runs. */
    public const MARK = 'corex_chosen_records';

    /** The most records one loop lists: the most a REST request answers, so the canvas can show them all. */
    public const LIMIT = 100;

    /** What the loop's other settings become in the query. None of them applies to chosen records. */
    private const NOT_CHOSEN = [
        'author',
        'author__in',
        'author__not_in',
        'date_query',
        'exact',
        'menu_order',
        'offset',
        'order',
        'paged',
        'post__not_in',
        'post_name__in',
        'post_parent__in',
        'post_parent__not_in',
        's',
        'search_columns',
        'tax_query',
    ];

    /**
     * The query that lists the chosen records that are published and open to everyone, in order. An
     * argument that is not a setting of the loop stays, such as a restriction another plugin added.
     *
     * @param array<string,mixed> $query    Arguments for `WP_Query`, as WordPress made them from the loop.
     * @param mixed               $chosen   What the loop or the request holds under the key.
     * @param object|null         $block    The block being rendered; null when the editor's canvas asks.
     * @return array<string,mixed>
     */
    public function query(array $query, mixed $chosen, string $postType, ?object $block = null): array
    {
        /**
         * Filters the records a Query Loop of chosen records lists, on the page and in the editor's canvas.
         *
         * For a language add-on, say, that swaps each id for the record's translation. Return the ids in the
         * order wanted. One that is not published, or is of another post type, is still left out.
         *
         * @param list<int>      $ids      The chosen ids, in order.
         * @param string         $postType The loop's post type.
         * @param \WP_Block|null $block    The block being rendered; null when the editor's canvas asks.
         */
        $ids = $this->ids(apply_filters('corex_chosen_records', $this->ids($chosen), $postType, $block));

        return array_merge(array_diff_key($query, array_flip(self::NOT_CHOSEN)), [
            // An empty list would mean "no restriction" to WP_Query; no record has the id 0.
            'post__in'            => $ids === [] ? [0] : $ids,
            'orderby'             => 'post__in',
            'posts_per_page'      => self::LIMIT,
            'post_status'         => 'publish',
            'has_password'        => false,
            'ignore_sticky_posts' => true,
            self::MARK            => true,
        ]);
    }

    /**
     * The chosen ids without those the query excludes. WordPress reads no exclusion beside a list of ids, so
     * a record another plugin hides from every list would show here.
     *
     * @param list<int> $ids
     * @param mixed     $excluded The query's `post__not_in`.
     * @return list<int>
     */
    public function without(array $ids, mixed $excluded): array
    {
        $left = array_values(array_diff($ids, array_map('intval', (array) $excluded)));

        return $left === [] ? [0] : $left;
    }

    /**
     * Whole positive numbers, each once, the first hundred. A REST request brings them as strings.
     *
     * @return list<int>
     */
    public function ids(mixed $value): array
    {
        $ids = [];
        foreach (is_array($value) ? $value : [] as $id) {
            if ((is_int($id) || is_string($id)) && preg_match('/^[1-9][0-9]{0,17}$/', (string) $id) === 1) {
                $ids[(int) $id] = (int) $id;
            }
            if (count($ids) === self::LIMIT) {
                break;
            }
        }

        return array_values($ids);
    }
}
