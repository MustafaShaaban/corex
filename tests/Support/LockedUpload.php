<?php

/**
 * A stored upload whose file PHP can see it may not remove (spec 105, FR-024c).
 *
 * The file is moved to a folder of its own, because what stops a deletion differs: Windows looks
 * at the file, and everything else at the folder, which other tests' files must not share.
 *
 * @package Corex\Tests\Support
 */

declare(strict_types=1);

namespace Corex\Tests\Support;

final class LockedUpload
{
    private function __construct(private readonly string $file)
    {
    }

    /** Null where the lock says nothing, as for root on Linux, who may remove anything. */
    public static function of(int $attachmentId): ?self
    {
        $attached = (string) get_attached_file($attachmentId);
        $folder = dirname($attached) . '/locked-' . strtolower(wp_generate_password(8, false));
        wp_mkdir_p($folder);
        $file = $folder . '/' . basename($attached);
        rename($attached, $file);
        update_attached_file($attachmentId, $file);

        $locked = new self($file);
        $locked->permit(false);
        if (is_writable(PHP_OS_FAMILY === 'Windows' ? $file : $folder)) {
            $locked->remove();

            return null;
        }

        return $locked;
    }

    public function path(): string
    {
        return $this->file;
    }

    public function unlock(): void
    {
        $this->permit(true);
    }

    /** Unlock it, and take the file and its folder off the disk. */
    public function remove(): void
    {
        $this->permit(true);
        if (is_file($this->file)) {
            unlink($this->file);
        }
        if (is_dir(dirname($this->file))) {
            rmdir(dirname($this->file));
        }
    }

    private function permit(bool $removable): void
    {
        if (is_file($this->file)) {
            chmod($this->file, $removable ? 0644 : 0444);
        }
        if (is_dir(dirname($this->file))) {
            chmod(dirname($this->file), $removable ? 0755 : 0555);
        }
        clearstatcache();
    }
}
