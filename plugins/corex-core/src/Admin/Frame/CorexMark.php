<?php

/**
 * @package Corex
 */

declare(strict_types=1);

namespace Corex\Admin\Frame;

defined('ABSPATH') || exit;

/**
 * The CoreX mark, inline so that it takes the text colour around it and the brass token. A small
 * glyph of the interface: the exported logo masters are files.
 */
final class CorexMark
{
    public static function svg(): string
    {
        return '<svg viewBox="0 0 48 48" fill="none" aria-hidden="true" focusable="false">'
            . '<rect x="3" y="3" width="12" height="12" rx="2.5" fill="currentColor"/>'
            . '<rect x="33" y="3" width="12" height="12" rx="2.5" fill="currentColor"/>'
            . '<rect x="18" y="18" width="12" height="12" rx="2.5" fill="var(--corex-admin-action)"/>'
            . '<rect x="3" y="33" width="12" height="12" rx="2.5" fill="currentColor"/>'
            . '<rect x="33" y="33" width="12" height="12" rx="2.5" fill="currentColor"/></svg>';
    }
}
