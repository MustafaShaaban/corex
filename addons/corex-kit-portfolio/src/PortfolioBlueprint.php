<?php

/**
 * @package Corex\Portfolio
 */

declare(strict_types=1);

namespace Corex\Portfolio;

defined('ABSPATH') || exit;

use Corex\Kit\Blueprint;

/**
 * The Portfolio kit: a `corex_project` CPT, pages that list it, and the
 * portfolio FSE templates, composed into a creative/portfolio site. Needs the blocks
 * engine; the UI library enhances it with section patterns.
 */
final class PortfolioBlueprint extends Blueprint
{
    public function name(): string
    {
        return 'portfolio';
    }

    /**
     * @return list<string>
     */
    public function requiredModules(): array
    {
        return ['corex-blocks'];
    }

    /**
     * @return list<string>
     */
    public function recommendedModules(): array
    {
        return ['corex-ui', 'corex-forms'];
    }

    /**
     * @return list<string>
     */
    public function templates(): array
    {
        return ['archive-corex_project', 'single-corex_project', 'front-page', 'page', 'index'];
    }

    /**
     * @return list<string>
     */
    public function parts(): array
    {
        return ['header', 'footer'];
    }

    /**
     * @return list<string>
     */
    public function patterns(): array
    {
        return ['corex/hero', 'corex/cta'];
    }

    /**
     * @return list<array{title:string,slug:string,content:string,front?:bool}>
     */
    public function pages(): array
    {
        return [
            [
                'title'   => __('Home', 'corex'),
                'slug'    => 'home',
                'front'   => true,
                'content' => '<!-- wp:pattern {"slug":"corex/hero"} /-->'
                    . '<!-- wp:heading {"level":2} --><h2>' . esc_html__('Selected work', 'corex') . '</h2><!-- /wp:heading -->'
                    . self::projects()
                    . '<!-- wp:pattern {"slug":"corex/cta"} /-->',
            ],
            [
                'title'   => __('Projects', 'corex'),
                'slug'    => 'projects',
                'content' => '<!-- wp:heading {"level":1} --><h1>' . esc_html__('Projects', 'corex') . '</h1><!-- /wp:heading -->'
                    . self::projects(),
            ],
        ];
    }

    /**
     * WordPress's own Query Loop of the newest projects, under the classes of the retired `corex/projects`
     * block, whose stylesheet draws them (spec 149, FR-008). The block's "Replace with a Query Loop" writes
     * the same.
     */
    private static function projects(): string
    {
        return '<!-- wp:query {"query":{"perPage":6,"pages":0,"offset":0,"postType":"corex_project","order":"desc","orderBy":"date","author":"","search":"","exclude":[],"sticky":"ignore","inherit":false},"className":"corex-projects"} -->'
            . '<div class="wp-block-query corex-projects">'
            . '<!-- wp:post-template -->'
            . '<!-- wp:group {"tagName":"article","className":"corex-projects__item"} --><article class="wp-block-group corex-projects__item">'
            . '<!-- wp:post-featured-image {"sizeSlug":"medium","className":"corex-projects__thumb"} /-->'
            . '<!-- wp:post-title {"level":3,"isLink":true,"className":"corex-projects__title"} /-->'
            . '</article><!-- /wp:group -->'
            . '<!-- /wp:post-template -->'
            . '<!-- wp:query-no-results --><!-- wp:paragraph {"className":"corex-projects__empty"} --><p class="corex-projects__empty">' . esc_html__('No projects yet.', 'corex') . '</p><!-- /wp:paragraph --><!-- /wp:query-no-results -->'
            . '</div><!-- /wp:query -->';
    }
}
