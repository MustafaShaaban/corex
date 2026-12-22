<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

use Corex\Blocks\BlockRenderer;

/**
 * Renders `corex/modal` (spec 054, US3; spec 136, FR-037, FR-039): a button that opens a centred dialog
 * holding any blocks. `DialogMarkup` draws it, as it draws every dialog block that holds blocks.
 */
final class ModalRenderer implements BlockRenderer
{
    public function __construct(private readonly DialogMarkup $markup)
    {
    }

    /**
     * @param array<string,mixed> $attributes
     */
    public function render(array $attributes, string $content, object $block): string
    {
        return $this->markup->render('corex-modal', $attributes, $content, $block);
    }
}
