<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Retention;

defined('ABSPATH') || exit;

/**
 * What stays of the data CoreX stores on a submission once it is anonymized (spec 105, FR-024a).
 *
 * The lists name what is kept, never what is removed: a kind of data added to submissions later is
 * removed until somebody adds it here. What is kept is states, dates, ids, counts and codes. A key
 * that can hold an address, a name or words somebody typed does not belong on any of these lists.
 */
final class AnonymizedMeta
{
    /** Every meta key CoreX stores on a submission starts with it. Any other key is not CoreX's to remove. */
    private const PREFIX = 'corex_';

    /**
     * What anonymizing left before it kept only the lists below (DECISIONS #771): the pipeline's own
     * copies of the hidden fields, the campaign, the consent and the recipients. A submission that
     * says it is anonymized and holds one of these was anonymized then, and is not finished. None
     * of them may ever be kept: the submission would be due again for good.
     */
    public const LEFT_BY_EARLIER_RELEASES = ['corex_pipeline_metadata', 'corex_routing_json', 'corex_spam_json'];

    /** Kept as they are. */
    private const KEPT = [
        // The form it came through.
        'corex_form_slug', 'corex_flow_id', 'corex_flow_version_id', 'corex_flow_label_snapshot',
        'corex_is_test', 'corex_submission_uuid',
        // How far it got.
        'corex_submission_status', 'corex_owner_type', 'corex_read_at', 'corex_read_by',
        'corex_exported_at', 'corex_retention_state', 'corex_submission_updated_at',
        // That it is in the trash, since when and by whom.
        'corex_trashed_at', 'corex_trashed_by', 'corex_trashed_via',
    ];

    /** The owners that are somebody on the site. An older submission's can be an answer or an address. */
    private const OWNER_TYPES = ['user', 'team', 'role'];

    /**
     * Without the attempt's id: its record and its copy went first, so an id would offer a log to
     * open and an email to send again that are both gone.
     */
    private const EMAIL_BINDING = ['template_id', 'state', 'provider'];

    private const DELIVERY = ['status', 'provider', 'attempted_at', 'reason_code'];

    /** `kind`, `state` and `occurred_at` are how an older event says stage, outcome and created_at. */
    private const EVENT = ['id', 'submission_id', 'stage', 'outcome', 'created_at', 'kind', 'state', 'occurred_at'];

    private const EVENT_SUMMARY = [
        'kind', 'is_test', 'flow_version_id', 'delivery_status', 'provider', 'action', 'actor_id', 'via',
        'note_id', 'visibility', 'state', 'reply_id',
    ];

    /** What an event moved between: a status, or an owner as `type:key`. */
    private const EVENT_CHANGE = ['from', 'to'];

    /**
     * What is left of a submission's meta, by key. A key of CoreX's that is not in the answer is
     * to be deleted; the caller leaves every other key alone.
     *
     * @param array<string,mixed> $stored
     * @return array<string,mixed>
     */
    public static function of(array $stored): array
    {
        $left = array_intersect_key($stored, array_flip(self::KEPT));
        if (in_array($stored['corex_owner_type'] ?? '', self::OWNER_TYPES, true)) {
            $left += array_intersect_key($stored, ['corex_owner_key' => true]);
        }

        return $left + array_filter([
            'corex_inbox_json' => self::inbox(self::asArray($stored['corex_inbox_json'] ?? null)),
            'corex_email_json' => self::email(self::asArray($stored['corex_email_json'] ?? null)),
            'corex_notification_delivery' => self::scalars(
                self::asArray($stored['corex_notification_delivery'] ?? null),
                self::DELIVERY,
            ),
            'corex_submission_timeline' => self::history(self::asArray($stored['corex_submission_timeline'] ?? null)),
        ]);
    }

    public static function isCorex(string $key): bool
    {
        return str_starts_with($key, self::PREFIX);
    }

    /**
     * @param array<string,mixed> $inbox
     * @return array<string,mixed>
     */
    private static function inbox(array $inbox): array
    {
        $hasOwner = in_array($inbox['owner_type'] ?? '', self::OWNER_TYPES, true);

        return self::scalars($inbox, $hasOwner ? ['status', 'owner_type', 'owner_key'] : ['status', 'owner_type']);
    }

    /**
     * @param array<string,mixed> $email
     * @return array<string,mixed>
     */
    private static function email(array $email): array
    {
        $bindings = array_map(
            static fn (mixed $binding): array => self::scalars(self::asArray($binding), self::EMAIL_BINDING),
            self::asArray($email['bindings'] ?? null),
        );

        return self::scalars($email, ['state']) + ($bindings === [] ? [] : ['bindings' => $bindings]);
    }

    /**
     * @param array<int|string,mixed> $history
     * @return list<array<string,mixed>>
     */
    private static function history(array $history): array
    {
        $events = [];
        foreach ($history as $event) {
            $event = self::asArray($event);
            $summary = self::asArray($event['summary'] ?? null);
            $events[] = self::scalars($event, self::EVENT) + [
                'summary' => self::scalars($summary, self::EVENT_SUMMARY)
                    + array_map(self::change(...), self::scalars($summary, self::EVENT_CHANGE)),
            ];
        }

        return $events;
    }

    /** An owner that is not somebody on the site is left as its type alone. */
    private static function change(mixed $value): string
    {
        $type = strstr((string) $value, ':', true);

        return $type === false || in_array($type, self::OWNER_TYPES, true) ? (string) $value : $type;
    }

    /**
     * The named keys whose value is a single one: a list or a map can hold anything.
     *
     * @param array<int|string,mixed> $value
     * @param list<string>            $keys
     * @return array<string,mixed>
     */
    private static function scalars(array $value, array $keys): array
    {
        return array_filter(array_intersect_key($value, array_flip($keys)), is_scalar(...));
    }

    /** @return array<int|string,mixed> */
    private static function asArray(mixed $value): array
    {
        return is_array($value) ? $value : [];
    }
}
