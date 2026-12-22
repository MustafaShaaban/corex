<?php

/**
 * @package Corex\Email
 */

declare(strict_types=1);

namespace Corex\Email\Studio;

defined('ABSPATH') || exit;

use Corex\Email\Capture\PrunedBatch;
use Corex\Email\Delivery\FirstAttemptLookup;

/**
 * Private WordPress persistence for Email Studio assets and immutable events.
 *
 * WordPress takes one level of slashes off a post's title and off a meta value on their way in,
 * so each is handed over with one put on: a record is read back as the text it was given, a
 * path or a CSS escape in it included.
 */
final class WpEmailStudioStore implements EmailStudioStore, EmailAttemptRemoval, EmailRecordPruning, FirstAttemptLookup
{
    /** The kinds of record that are about one attempt to send an email. */
    private const ATTEMPT_RECORDS = ['email_attempt', 'captured_email'];

    /**
     * Where a record names the attempt it is about, the request that attempt was part of, or the
     * attempt it was made again from, or the first attempt of the email it began with, which still
     * leads to it once the attempts between are deleted by age. A captured copy whose email had no
     * attempt has only its own id.
     */
    private const ATTEMPT_KEYS = ['attempt_id', 'uuid', 'parent_attempt_id', 'origin_attempt_id', 'request_id', 'capture_id'];

    public const POST_TYPE = 'corex_email_asset';

    private const META_TYPE    = '_corex_email_asset_type';
    private const META_SLUG    = '_corex_email_asset_slug';
    private const META_PAYLOAD = '_corex_email_asset_payload';
    private const MAX_RECORDS  = 500;

    public function registerPostType(): void
    {
        register_post_type(self::POST_TYPE, [
            'label'           => __('Email Studio assets', 'corex'),
            'public'          => false,
            'show_ui'         => false,
            'supports'        => ['title'],
            'capability_type' => 'post',
            'map_meta_cap'    => true,
        ]);
    }

    public function create(string $type, string $slug, string $name, int $parentId, array $payload): int
    {
        $this->assertKey($type, 'type');
        $this->assertSlug($slug);

        $id = wp_insert_post([
            'post_type'   => self::POST_TYPE,
            'post_status' => 'private',
            'post_title'  => wp_slash($name),
            'post_name'   => sanitize_title($slug),
            'post_parent' => max(0, $parentId),
        ], true);

        if (is_wp_error($id)) {
            throw new \DomainException($id->get_error_message());
        }

        update_post_meta($id, self::META_TYPE, $type);
        update_post_meta($id, self::META_SLUG, $slug);
        update_post_meta($id, self::META_PAYLOAD, wp_slash($payload));

        // A payload the database would not take whole comes back as something else. A record
        // like that is not left behind: it could not be read, and nothing would ever remove it.
        if (! is_array(get_post_meta($id, self::META_PAYLOAD, true))) {
            wp_delete_post($id, true);

            throw new \DomainException(__('The email record could not be stored.', 'corex'));
        }

        return $id;
    }

    public function update(int $id, string $name, array $payload): bool
    {
        if ($this->find($id) === null) {
            return false;
        }

        $updated = wp_update_post([
            'ID'         => $id,
            'post_title' => wp_slash($name),
        ], true);
        if (is_wp_error($updated) || $updated === 0) {
            return false;
        }

        update_post_meta($id, self::META_PAYLOAD, wp_slash($payload));

        return true;
    }

    public function find(int $id): ?array
    {
        $post = get_post($id);
        if (! $post instanceof \WP_Post || $post->post_type !== self::POST_TYPE) {
            return null;
        }

        return $this->record($post);
    }

    public function forgetAttempt(string $attemptId): int
    {
        if ($attemptId === '') {
            return 0;
        }

        // One email to several people is an attempt for each under one request, and only the first
        // one's id is given out. So what is removed leads on to the rest: the others of its
        // request, their captured copies, and whatever was sent again from them.
        $removed = 0;
        $next    = [$attemptId];
        for ($at = 0; $at < count($next); $at++) {
            foreach ($this->recordsNaming($next[$at]) as $recordId => $payload) {
                if (! wp_delete_post($recordId, true) instanceof \WP_Post) {
                    continue;
                }
                $removed++;
                $next = [...$next, ...array_diff($this->idsOfAttempt($payload), $next)];
            }
        }

        return $removed;
    }

    public function firstAttemptOf(string $requestId): ?string
    {
        if ($requestId === '') {
            return null;
        }
        $ofRequest = array_filter(
            $this->recordsNaming($requestId),
            static fn (array $payload): bool => ($payload['request_id'] ?? null) === $requestId && is_string($payload['attempt_id'] ?? null),
        );
        ksort($ofRequest);

        return array_values($ofRequest)[0]['attempt_id'] ?? null;
    }

    /**
     * The attempts and captured copies that name this id themselves.
     *
     * A record's payload is one serialized value, so the id is looked for inside it and each match
     * is then read: a record that only mentions the id, in its subject say, is not about it.
     *
     * @return array<int,array<string,mixed>> Each record's payload, by the record's post id.
     */
    private function recordsNaming(string $id): array
    {
        $candidates = new \WP_Query([
            'post_type'              => self::POST_TYPE,
            'post_status'            => 'private',
            'posts_per_page'         => self::MAX_RECORDS,
            'no_found_rows'          => true,
            'update_post_term_cache' => false,
            'meta_query'             => [
                ['key' => self::META_TYPE, 'value' => self::ATTEMPT_RECORDS, 'compare' => 'IN'],
                ['key' => self::META_PAYLOAD, 'value' => $id, 'compare' => 'LIKE'],
            ],
        ]);

        $naming = [];
        foreach ($candidates->posts as $post) {
            $payload = (array) get_post_meta($post->ID, self::META_PAYLOAD, true);
            if (in_array($id, array_intersect_key($payload, array_flip(self::ATTEMPT_KEYS)), true)) {
                $naming[$post->ID] = $payload;
            }
        }

        return $naming;
    }

    /**
     * The ids an attempt's other records are found by. A captured copy leads nowhere: it belongs to
     * an attempt, and nothing belongs to it.
     *
     * @param array<string,mixed> $payload
     *
     * @return list<string>
     */
    private function idsOfAttempt(array $payload): array
    {
        if (isset($payload['capture_id'])) {
            return [];
        }

        return array_values(array_filter(
            [$payload['attempt_id'] ?? '', $payload['request_id'] ?? ''],
            static fn (mixed $id): bool => is_string($id) && $id !== '',
        ));
    }

    public function pruneOlderThan(string $type, \DateTimeImmutable $cutoff, int $limit): PrunedBatch
    {
        $this->assertKey($type, 'type');
        $old = new \WP_Query([
            'post_type'              => self::POST_TYPE,
            'post_status'            => 'private',
            'posts_per_page'         => max(1, $limit),
            'fields'                 => 'ids',
            'orderby'                => 'ID',
            'order'                  => 'ASC',
            'no_found_rows'          => true,
            'update_post_meta_cache' => false,
            'update_post_term_cache' => false,
            'meta_query'             => [['key' => self::META_TYPE, 'value' => $type, 'compare' => '=']],
            // By the date the record was made, which is when the email was kept: an unreadable
            // payload is removed as surely as a readable one.
            'date_query'             => [[
                'column'    => 'post_date_gmt',
                // A post with no date (0000-00-00) is kept: nothing says how old it is.
                'after'     => '1970-01-01 00:00:00',
                'before'    => $cutoff->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d H:i:s'),
                'inclusive' => false,
            ]],
        ]);

        $removed = 0;
        foreach ($old->posts as $id) {
            if (wp_delete_post((int) $id, true) instanceof \WP_Post) {
                $removed++;
            }
        }

        return new PrunedBatch(count($old->posts), $removed);
    }

    public function findBySlug(string $type, string $slug): ?array
    {
        $records = $this->query($type, null, $slug, 1);

        return $records[0] ?? null;
    }

    public function all(string $type, ?int $parentId = null): array
    {
        return $this->query($type, $parentId, null, self::MAX_RECORDS);
    }

    /**
     * Read newest first. `all()` reads the first 500 a kind ever had, which is every record on
     * most sites and, on a busy one, none of the recent ones.
     */
    public function latest(string $type, int $limit): array
    {
        return $this->query($type, null, null, max(1, min(self::MAX_RECORDS, $limit)), 'DESC');
    }

    /** @return list<array{id:int,type:string,slug:string,name:string,parentId:int,payload:array<string,mixed>}> */
    private function query(string $type, ?int $parentId, ?string $slug, int $limit, string $order = 'ASC'): array
    {
        $this->assertKey($type, 'type');
        $metaQuery = [[
            'key'     => self::META_TYPE,
            'value'   => $type,
            'compare' => '=',
        ]];
        if ($slug !== null) {
            $this->assertSlug($slug);
            $metaQuery[] = [
                'key'     => self::META_SLUG,
                'value'   => $slug,
                'compare' => '=',
            ];
        }

        $arguments = [
            'post_type'              => self::POST_TYPE,
            'post_status'            => 'private',
            'posts_per_page'         => $limit,
            'orderby'                => 'ID',
            'order'                  => $order,
            'no_found_rows'          => true,
            'update_post_term_cache' => false,
            'meta_query'             => $metaQuery,
        ];
        if ($parentId !== null) {
            $arguments['post_parent'] = max(0, $parentId);
        }

        $query = new \WP_Query($arguments);

        return array_map($this->record(...), $query->posts);
    }

    /** @return array{id:int,type:string,slug:string,name:string,parentId:int,payload:array<string,mixed>} */
    private function record(\WP_Post $post): array
    {
        $payload = get_post_meta($post->ID, self::META_PAYLOAD, true);

        return [
            'id'       => $post->ID,
            'type'     => (string) get_post_meta($post->ID, self::META_TYPE, true),
            'slug'     => (string) get_post_meta($post->ID, self::META_SLUG, true),
            'name'     => $post->post_title,
            'parentId' => (int) $post->post_parent,
            'payload'  => is_array($payload) ? $payload : [],
        ];
    }

    private function assertKey(string $value, string $label): void
    {
        if (preg_match('/^[a-z][a-z0-9_]*$/', $value) !== 1) {
            /* translators: %s: Email Studio field name. */
            throw new \InvalidArgumentException(sprintf(__('Email Studio %s is invalid.', 'corex'), $label));
        }
    }

    private function assertSlug(string $slug): void
    {
        if ($slug === '' || strlen($slug) > 191 || preg_match('/^[a-z0-9][a-z0-9_.-]*$/i', $slug) !== 1) {
            throw new \InvalidArgumentException(__('Email Studio slug is invalid.', 'corex'));
        }
    }
}
