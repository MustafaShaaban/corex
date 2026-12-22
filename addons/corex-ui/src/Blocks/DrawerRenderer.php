<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

use Corex\Blocks\BlockRenderer;

/**
 * Renders `corex/drawer` (spec 068, US9; spec 136, FR-037, FR-039): a button that opens a panel the height of
 * the window, on one side of it, holding any blocks. `DialogMarkup` draws it, as it draws every dialog block
 * that holds blocks; the side is a class on the panel, start or end, so it follows the direction of the page.
 */
final class DrawerRenderer implements BlockRenderer
{
    public function __construct(private readonly DialogMarkup $markup)
    {
    }

    /**
     * @param array<string,mixed> $attributes
     */
    public function render(array $attributes, string $content, object $block): string
    {
        $side = ($attributes['side'] ?? 'end') === 'start' ? 'start' : 'end';

        return $this->markup->render('corex-drawer', $attributes, $content, $block, 'corex-drawer--' . $side);
    }
}
