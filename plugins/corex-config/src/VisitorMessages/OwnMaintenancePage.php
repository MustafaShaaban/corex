<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\VisitorMessages;

defined('ABSPATH') || exit;

/**
 * The site's own maintenance page, `wp-content/maintenance.php`, WordPress's name for it (spec 124,
 * FR-009). CoreX writes no such file, so any that is there is the site's, and visitors get it.
 */
final class OwnMaintenancePage
{
    public function __construct(private readonly string $path = WP_CONTENT_DIR . '/maintenance.php')
    {
    }

    public function exists(): bool
    {
        return is_readable($this->path) && is_file($this->path);
    }

    /** Hand the answer to the site's file, which prints the page and may set headers of its own. */
    public function show(): void
    {
        (static function (string $path): void {
            require $path;
        })($this->path);
    }
}
