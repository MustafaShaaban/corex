<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

/**
 * The "Reveal" setting: a block that moves in as a visitor scrolls to it (spec 149, FR-050 to FR-055; design 149-D3).
 *
 * The setting is one attribute, `corexReveal`: `effect` (`fade` or `rise`), and `inner` and `open`, each `true` or absent. The
 * editor keeps it in the block's comment, never in its HTML, so a block is as valid without corex-ui as with it. The page
 * prints every block in its place, with the setting as data on its first tag ({@see RevealMarks}). Only the script hides a
 * block, and only one a visitor has not reached.
 *
 * A block that holds others is drawn after them, so it is the one that numbers the turns of its inner blocks, and a carousel, a
 * modal and a drawer take the setting off whatever they hold, however deep, in a pattern or a loop too (FR-054).
 */
final class Reveal
{
    private const ATTRIBUTE = 'corexReveal';

    private const EFFECTS = ['fade', 'rise'];

    /** In a parsed block, while the page is drawn: the block that holds it gives it a turn. */
    private const TURN = 'corexRevealTurn';

    /** In a parsed carousel, modal or drawer, while the page is drawn: whether the page loaded the sheet and the script before it. */
    private const LOADED = 'corexRevealLoaded';

    /** WordPress draws each card of a Post Template by this name, from a copy of the template. */
    private const CARD = 'core/null';

    public function __construct(
        private readonly RevealBlocks $blocks,
        private readonly RevealMarks $marks,
        private readonly RevealAssets $assets,
    ) {
    }

    public function register(): void
    {
        add_filter('register_block_type_args', [$this, 'addAttribute'], 10, 2);
        add_filter('render_block_data', [$this, 'takeTurn'], 10, 3);
        add_filter('render_block_data', [$this, 'noteLoaded']);
        // After what puts an element around a block, so that the first tag is the outermost.
        add_filter('render_block', [$this, 'mark'], 20, 2);
    }

    /**
     * The `register_block_type_args` listener. The attribute has no default, so a block without it is as it was.
     *
     * @param array<string,mixed> $args the settings of a block type about to be registered
     * @return array<string,mixed>
     */
    public function addAttribute(array $args, string $name): array
    {
        if (in_array($name, $this->blocks->all(), true)) {
            $args['attributes'] = [...(array) ($args['attributes'] ?? []), self::ATTRIBUTE => ['type' => 'object']];
        }

        return $args;
    }

    /**
     * The `render_block_data` listener: an inner block has a turn when the block that holds it asks for "Inner blocks one
     * after another". One with a reveal of its own keeps that.
     *
     * @param array<string,mixed> $block  the block about to be drawn, parsed
     * @param array<string,mixed> $source the same before any listener
     * @param mixed               $parent the block that holds it (`WP_Block`), or null at the top
     * @return array<string,mixed>
     */
    public function takeTurn(array $block, array $source, mixed $parent = null): array
    {
        $holder = is_object($parent) ? ($parent->parsed_block ?? null) : null;

        if (is_array($holder) && $this->givesTurns($holder) && $this->settingOf($block) === null) {
            $block[self::TURN] = true;
        }

        return $block;
    }

    /**
     * The `render_block_data` listener of a carousel, a modal and a drawer. What they hold is drawn after it, and may ask for the
     * sheet and the script before its setting is taken off.
     *
     * @param array<string,mixed> $block the block about to be drawn, parsed
     * @return array<string,mixed>
     */
    public function noteLoaded(array $block): array
    {
        if (in_array($block['blockName'] ?? null, RevealBlocks::CLOSED, true)) {
            $block[self::LOADED] = $this->assets->isLoaded();
        }

        return $block;
    }

    /**
     * The `render_block` listener. What WordPress draws to build an excerpt is only read for its words.
     *
     * @param mixed               $html  what the block drew
     * @param array<string,mixed> $block the block, parsed
     * @return mixed
     */
    public function mark(mixed $html, array $block): mixed
    {
        if (! is_string($html) || doing_filter('get_the_excerpt')) {
            return $html;
        }

        $name = $block['blockName'] ?? null;
        if (in_array($name, RevealBlocks::CLOSED, true)) {
            $html = $this->marks->without($html);
            if (($block[self::LOADED] ?? true) === false) {
                $this->assets->unload();
            }
        }

        if (isset($block[self::TURN]) && $name !== self::CARD) {
            return $name === 'core/post-template' ? $this->marks->cards($html) : $this->marks->turn($html);
        }

        $setting = $this->settingOf($block);

        return $setting === null ? $html : $this->markBlock($html, $block, $setting);
    }

    /**
     * @param array<string,mixed> $block
     * @param array<string,mixed> $setting
     */
    private function markBlock(string $html, array $block, array $setting): string
    {
        $words = [$setting['effect']];
        $numbered = $this->givesTurns($block) ? $this->marks->number($html) : $html;
        if ($numbered !== $html) {
            $words[] = 'inner';
        }
        if ($this->revealsOnOpening($block, $setting)) {
            $words[] = 'open';
        }

        $marked = $this->marks->block($numbered, $words);
        if ($marked !== $html) {
            $this->assets->load();
        }

        return $marked;
    }

    /**
     * The sheet moves a block as the page opens, so it has to be in the page's head (FR-052a). WordPress draws the blocks of
     * a block theme before the head, and those of any other theme after it.
     *
     * @param array<string,mixed> $block
     * @param array<string,mixed> $setting
     */
    private function revealsOnOpening(array $block, array $setting): bool
    {
        return ($setting['open'] ?? false) === true
            && ! in_array($block['blockName'], RevealBlocks::PICTURES, true)
            && did_action('wp_head') === 0;
    }

    /** @param array<string,mixed> $block */
    private function givesTurns(array $block): bool
    {
        return ($block['attrs'][self::ATTRIBUTE]['inner'] ?? false) === true
            && $this->settingOf($block) !== null
            && ! in_array($block['blockName'], RevealBlocks::WITHOUT_TURNS, true);
    }

    /**
     * @param array<string,mixed> $block
     * @return array<string,mixed>|null null when the block has no effect set, or is not one that may have the setting
     */
    private function settingOf(array $block): ?array
    {
        $setting = $block['attrs'][self::ATTRIBUTE] ?? null;

        return is_array($setting)
            && in_array($setting['effect'] ?? null, self::EFFECTS, true)
            && in_array($block['blockName'] ?? null, $this->blocks->all(), true)
            ? $setting
            : null;
    }
}
