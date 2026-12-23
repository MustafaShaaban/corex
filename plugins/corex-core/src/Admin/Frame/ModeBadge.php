<?php

/**
 * @package Corex
 */

declare(strict_types=1);

namespace Corex\Admin\Frame;

defined('ABSPATH') || exit;

/**
 * The site's mode as the top bar shows it (spec 133, FR-014).
 */
final class ModeBadge
{
    /**
     * @param string $tone info, warning or danger: the chip's edge and icon
     * @param string $url  where the mode is changed, empty for a person who may not change it
     */
    public function __construct(
        public readonly string $label,
        public readonly string $tone,
        public readonly string $url = '',
    ) {
    }
}
