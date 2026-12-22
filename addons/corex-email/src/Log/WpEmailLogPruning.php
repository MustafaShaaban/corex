<?php

/**
 * @package Corex\Email
 */

declare(strict_types=1);

namespace Corex\Email\Log;

defined('ABSPATH') || exit;

use Corex\Email\Capture\PrunedBatch;

/**
 * Deletes old `corex_email_log` posts by their UTC date, reading ids only.
 *
 * Apart from {@see EmailLogRepository} because the daily clean-up is registered while the site
 * boots, and that repository would build the whole data layer, field driver included, with it.
 */
final class WpEmailLogPruning implements EmailLogPruning
{
    public function pruneLinesOlderThan(\DateTimeImmutable $cutoff, int $limit): PrunedBatch
    {
        $old = new \WP_Query([
            'post_type'              => EmailLog::postType(),
            'post_status'            => 'private',
            'posts_per_page'         => max(1, $limit),
            'fields'                 => 'ids',
            'orderby'                => 'ID',
            'order'                  => 'ASC',
            'no_found_rows'          => true,
            'update_post_meta_cache' => false,
            'update_post_term_cache' => false,
            'date_query'             => [[
                'column'    => 'post_date_gmt',
                // A post with no date (0000-00-00) is kept: nothing says how old it is.
                'after'     => '1970-01-01 00:00:00',
                'before'    => $cutoff->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d H:i:s'),
                'inclusive' => false,
            ]],
        ]);

        $removed = array_filter(
            $old->posts,
            static fn (int $id): bool => wp_delete_post($id, true) instanceof \WP_Post,
        );

        return new PrunedBatch(count($old->posts), count($removed));
    }
}
