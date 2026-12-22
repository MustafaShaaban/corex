<?php

/**
 * @package Corex
 */

declare(strict_types=1);

namespace Corex\Security\Upload;

defined('ABSPATH') || exit;

/**
 * What {@see AttachmentStore} records on an attachment it keeps, how that is read back, and the
 * one way such an attachment is removed.
 *
 * The two keys were string literals in the store and in three classes that read them. They are
 * named here so that the writer and the readers cannot come to disagree, and they are not a
 * contract: code outside the framework asks {@see contextOf()}, or for a form's upload
 * {@see FormUploads}, and does not read the meta.
 */
final class StoredUpload
{
    /** Post meta: `'1'` on an attachment the store keeps in the protected directory. */
    public const MARKER = '_corex_protected';

    /** Post meta: the label the caller stored the file under. Absent when it gave none. */
    public const CONTEXT = '_corex_upload_context';

    /**
     * The label an upload was stored under.
     *
     * @return string|null Null when the attachment is not one the store keeps. An empty string
     *                     when it is, and was stored with no label.
     */
    public static function contextOf(int $attachmentId): ?string
    {
        if (
            $attachmentId <= 0
            || get_post_type($attachmentId) !== 'attachment'
            || get_post_meta($attachmentId, self::MARKER, true) !== '1'
        ) {
            return null;
        }

        return (string) get_post_meta($attachmentId, self::CONTEXT, true);
    }

    /**
     * Remove an upload the store keeps: its file and every size generated from it, then its record.
     *
     * `wp_delete_attachment()` removes the record and answers yes whether or not the files went.
     * The record is what says where they are, so it is kept until each of them is off the disk,
     * and a later call can finish. A file that is already missing is one that is gone.
     *
     * @return bool False when a file is still there, or the attachment is not one the store keeps.
     */
    public static function remove(int $attachmentId): bool
    {
        if (self::contextOf($attachmentId) === null) {
            return false;
        }

        $removed = true;
        foreach (self::filesOf($attachmentId) as $path) {
            $removed = self::removeFile($path) && $removed;
        }

        return $removed && wp_delete_attachment($attachmentId, true) instanceof \WP_Post;
    }

    /**
     * Every file WordPress records for an attachment. They all sit beside the attached one.
     *
     * @return list<string>
     */
    private static function filesOf(int $attachmentId): array
    {
        $attached = (string) get_attached_file($attachmentId);
        if ($attached === '') {
            return [];
        }

        $meta    = (array) wp_get_attachment_metadata($attachmentId, true);
        $backups = (array) get_post_meta($attachmentId, '_wp_attachment_backup_sizes', true);
        $names   = [
            ...array_column(array_filter([...(array) ($meta['sizes'] ?? []), ...$backups], 'is_array'), 'file'),
            $meta['thumb'] ?? '',
            $meta['original_image'] ?? '',
            $meta['source_image'] ?? '',
        ];

        $paths = [$attached];
        foreach ($names as $name) {
            if (is_string($name) && $name !== '') {
                $paths[] = path_join(dirname($attached), wp_basename($name));
            }
        }

        return array_values(array_unique($paths));
    }

    /** What the disk says afterwards is the answer, not what the deletion reported. */
    private static function removeFile(string $path): bool
    {
        if (file_exists($path)) {
            wp_delete_file($path);
            clearstatcache(true, $path);
        }

        return ! file_exists($path);
    }
}
