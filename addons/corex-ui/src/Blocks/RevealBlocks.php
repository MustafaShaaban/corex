<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

/**
 * The blocks that have the "Reveal" setting, and those with a part of it only (spec 149, FR-050, FR-052a, FR-054). The page
 * and the editor go by the same lists.
 */
final class RevealBlocks
{
    /**
     * What each holds is shown apart from the page's flow, so no block in it has the setting. The ticker is a mode of the
     * carousel.
     */
    public const CLOSED = ['corex/carousel', 'corex/modal', 'corex/drawer'];

    /** Their inner blocks cannot come one after another: a person sees one at a time. */
    public const WITHOUT_TURNS = [...self::CLOSED, 'corex/tabs'];

    /** Never moved as the page opens: only words are. */
    public const PICTURES = ['core/image', 'core/gallery', 'corex/gallery'];

    /** Words with a picture behind or beside them: as the page opens the words move and the picture does not. */
    public const WITH_PICTURE = ['core/cover', 'core/media-text', 'corex/hero'];

    /**
     * WordPress's own seven, and every CoreX block but two: a slide is always in a carousel, and a mega menu item is part of
     * a menu, which is a dialog on a phone.
     */
    private const BLOCKS = [
        'core/group',
        'core/cover',
        'core/columns',
        'core/media-text',
        'core/image',
        'core/gallery',
        'core/query',
        'corex/account',
        'corex/accordion',
        'corex/accordion-item',
        'corex/alert',
        'corex/assistant',
        'corex/badge',
        'corex/breadcrumbs',
        'corex/carousel',
        'corex/copyright',
        'corex/cta',
        'corex/cta-flow',
        'corex/drawer',
        'corex/entity-field',
        'corex/flow',
        'corex/form',
        'corex/gallery',
        'corex/hero',
        'corex/jobs',
        'corex/language-switcher',
        'corex/modal',
        'corex/newsletter-signup',
        'corex/posts',
        'corex/pricing',
        'corex/project-meta',
        'corex/projects',
        'corex/social-share',
        'corex/stat',
        'corex/subscribe',
        'corex/success-message',
        'corex/survey',
        'corex/tab',
        'corex/tabs',
        'corex/team',
        'corex/testimonial',
    ];

    /** @return list<string> */
    public function all(): array
    {
        /**
         * The blocks that have the "Reveal" setting in the editor, and that move on the page.
         *
         * @param list<string> $blocks block names, a site's own among them if it adds one
         */
        $blocks = apply_filters('corex_reveal_blocks', self::BLOCKS);

        return array_values(array_filter((array) $blocks, is_string(...)));
    }
}
