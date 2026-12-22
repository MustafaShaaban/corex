<?php

/**
 * @package Corex
 */

declare(strict_types=1);

namespace Corex\Theme;

defined('ABSPATH') || exit;

/**
 * Makes a phone menu show the header's menu (spec 137, FR-024).
 *
 * A header Navigation block (class `corex-header__nav`, an `overlay` and a `ref`) renders its phone menu, a template
 * part of WordPress's `navigation-overlay` area, inside its own render. While it renders, a Navigation block of that
 * part with the class `corex-mobile-menu__nav` and no inner blocks takes the header's `ref`, so the part files never
 * name a menu of one site. It replaces a `ref` the block already has: the Site Editor gives the block the fallback
 * menu's `ref` when the part is opened, and a save writes it in (measured, DECISIONS #741). Any other block is
 * returned as it came.
 *
 * `enter()` runs on `render_block_data`, before a block renders; `leave()` on `render_block`, after it. A stack of
 * the refs being rendered keeps a nested header right and is empty again once the outer header has rendered.
 * WordPress fires `render_block_data` for a part's nested blocks only, so a phone menu part wraps its Navigation
 * block in a group.
 */
final class PhoneMenuRef
{
    private const HEADER_CLASS = 'corex-header__nav';

    private const PHONE_CLASS = 'corex-mobile-menu__nav';

    /** @var list<int|string> Refs of the header navigations being rendered, the innermost last. */
    private array $refs = [];

    /**
     * @param array<string, mixed> $block Parsed block about to render.
     * @return array<string, mixed>
     */
    public function enter(array $block): array
    {
        if (self::isHeaderNavigation($block)) {
            $this->refs[] = $block['attrs']['ref'];

            return $block;
        }

        if ($this->refs !== [] && self::isLinklessPhoneNavigation($block)) {
            $block['attrs']['ref'] = $this->refs[array_key_last($this->refs)];
        }

        return $block;
    }

    /**
     * @param string               $content Rendered block HTML (returned unchanged).
     * @param array<string, mixed> $block   Parsed block that has rendered.
     */
    public function leave(string $content, array $block): string
    {
        if (self::isHeaderNavigation($block) && end($this->refs) === $block['attrs']['ref']) {
            array_pop($this->refs);
        }

        return $content;
    }

    /** @param array<string, mixed> $block */
    private static function isHeaderNavigation(array $block): bool
    {
        $attrs = self::navigationAttributes($block);

        return $attrs !== null
            && self::hasClass($attrs, self::HEADER_CLASS)
            && ! empty($attrs['overlay'])
            && ! empty($attrs['ref'])
            && (is_int($attrs['ref']) || is_string($attrs['ref']));
    }

    /** @param array<string, mixed> $block */
    private static function isLinklessPhoneNavigation(array $block): bool
    {
        $attrs = self::navigationAttributes($block);

        return $attrs !== null
            && self::hasClass($attrs, self::PHONE_CLASS)
            && empty($block['innerBlocks']);
    }

    /**
     * @param array<string, mixed> $block
     * @return array<string, mixed>|null The block's attributes, or null when it is not a Navigation block.
     */
    private static function navigationAttributes(array $block): ?array
    {
        if (($block['blockName'] ?? null) !== 'core/navigation') {
            return null;
        }

        return is_array($block['attrs'] ?? null) ? $block['attrs'] : [];
    }

    /** @param array<string, mixed> $attrs */
    private static function hasClass(array $attrs, string $class): bool
    {
        $classes = preg_split('/\s+/', (string) ($attrs['className'] ?? ''), -1, PREG_SPLIT_NO_EMPTY);

        return in_array($class, $classes ?: [], true);
    }
}
