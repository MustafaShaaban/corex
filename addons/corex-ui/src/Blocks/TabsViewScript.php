<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

/**
 * Tabs saved in the old shape load no script (spec 136, FR-039; DECISIONS #675).
 *
 * WordPress enqueues a block's `viewScript` after its render callback, for every block of the type.
 * Tabs in the old shape (no inner blocks) need none: their radio inputs work without one, and they
 * are drawn exactly as they were. When such tabs are drawn, the view script their render enqueued is
 * taken back, unless it was in the page's queue before they were drawn (tabs that hold blocks came
 * first), so a page with only old tabs loads what it loaded before this slice. Tabs that hold blocks
 * drawn later enqueue it again. The same check WordPress makes for a block that prints nothing: the
 * queue before the block is compared with the queue after it.
 */
final class TabsViewScript
{
    private const TABS = 'corex/tabs';

    /** @var list<list<string>> the script queue before each tabs block being drawn, innermost last */
    private array $queues = [];

    /**
     * The view scripts that tabs holding blocks have needed, while they stay in the queue. Old tabs
     * never take one of these back, even when the queue noted before them is out of step (a tabs block
     * drawn without `render_block_data`, a `WP_Block` rendered directly, takes another block's note).
     * A script dequeued by someone else is dropped from it when the next tabs block is drawn.
     *
     * @var list<string>
     */
    private array $needed = [];

    public function register(): void
    {
        add_filter('render_block_data', [$this, 'before']);
        add_filter('render_block_' . self::TABS, [$this, 'after'], 10, 3);
    }

    /**
     * Notes the script queue before a tabs block is drawn.
     *
     * @param array<string,mixed> $parsedBlock the block about to be drawn
     * @return array<string,mixed> the block, unchanged
     */
    public function before(array $parsedBlock): array
    {
        if (($parsedBlock['blockName'] ?? null) === self::TABS) {
            $queue = $this->queue();
            $this->needed = array_values(array_intersect($this->needed, $queue));
            $this->queues[] = $queue;
        }

        return $parsedBlock;
    }

    /**
     * Takes back the view script old tabs enqueued.
     *
     * @param string              $content     what the block printed
     * @param array<string,mixed> $parsedBlock the block drawn
     * @param mixed               $instance    its `WP_Block`
     * @return string what the block printed, unchanged
     */
    public function after(string $content, array $parsedBlock, mixed $instance = null): string
    {
        if (($parsedBlock['blockName'] ?? null) !== self::TABS) {
            return $content;
        }

        $before = array_pop($this->queues) ?? [];
        $handles = is_object($instance) && is_object($instance->block_type ?? null)
            ? (array) ($instance->block_type->view_script_handles ?? [])
            : [];

        if (($parsedBlock['innerBlocks'] ?? []) !== []) {
            $this->needed = array_values(array_unique([...$this->needed, ...array_filter($handles, 'is_string')]));
        } else {
            foreach ($handles as $handle) {
                $taken = in_array($handle, $before, true) || in_array($handle, $this->needed, true);
                if (is_string($handle) && ! $taken) {
                    wp_dequeue_script($handle);
                }
            }
        }

        return $content;
    }

    /**
     * @return list<string> the handles of the scripts enqueued for the page so far
     */
    private function queue(): array
    {
        $scripts = wp_scripts();

        return is_array($scripts->queue ?? null) ? array_values(array_filter($scripts->queue, 'is_string')) : [];
    }
}
