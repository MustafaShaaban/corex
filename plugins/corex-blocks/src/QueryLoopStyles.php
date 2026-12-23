<?php

/**
 * @package Corex\Blocks
 */

declare(strict_types=1);

namespace Corex\Blocks;

defined('ABSPATH') || exit;

/**
 * The look of a Query Loop that took the place of a retired list block (spec 149, FR-007; DECISIONS #722).
 * The loop carries the block's class, and the rules for it are in the block's own stylesheet, which
 * WordPress loads only with the block. This loads it with the loop.
 */
final class QueryLoopStyles
{
    /** @var array<string,string> The retired block by the class its loop carries. */
    private array $blocks = [];

    public function add(string $class, string $block): void
    {
        // WordPress keeps one listener however often the same one is added.
        add_filter('render_block_core/query', [$this, 'enqueue'], 10, 2);
        $this->blocks[$class] = $block;
    }

    /**
     * The `render_block_core/query` listener; hands the markup on unchanged.
     *
     * @param array<string,mixed> $block
     */
    public function enqueue(string $content, array $block): string
    {
        $classes = preg_split('/\s+/', (string) ($block['attrs']['className'] ?? '')) ?: [];
        foreach (array_intersect_key($this->blocks, array_flip($classes)) as $retired) {
            wp_enqueue_style(generate_block_asset_handle($retired, 'style'));
        }

        return $content;
    }
}
