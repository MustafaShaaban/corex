<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Patterns;

defined('ABSPATH') || exit;

use Corex\Blocks\SampleBlocks;

/**
 * The Corex section patterns — compositions of core blocks, styled only with
 * theme.json tokens (color slugs, `var:preset` spacing) and corex-ui's section styles, accessible, and
 * translation-ready. Pure: it returns the catalog; registration is the registrar's
 * job. The contact pattern composes the spec-007 `corex/form` block.
 *
 * They make no claim for the site (spec 115): the figures and the quote are marked as samples, and the
 * hero and call-to-action buttons go to a real address or are not drawn. The hero is the dark band and
 * the call to action the brass band ({@see \Corex\Ui\Blocks\BlockStyles}, spec 134, FR-015): the band
 * draws the section, its heading and its button, so neither names a colour. Under a theme with the
 * CoreX roles and no band tokens each draws the colours it named before. The bands exist only under a
 * theme that defines the `band` colour or has every slug they fall back to (DECISIONS #642); under a
 * client theme with a palette of its own the band class is inert and the theme's own look draws them.
 */
final class PatternLibrary
{
    public const CATEGORY = 'corex';

    /**
     * The class that marks a section as sample content: hidden from visitors, labelled for editors,
     * until someone changes it in the editor (corex-blocks' `SampleBlocks`, spec 115).
     */
    public const SAMPLE = SampleBlocks::MARKER;

    /**
     * The class of a button that takes its address when it is drawn: the brand's primary action link or
     * the contact page ({@see ActionLinks}, spec 115). With neither, it is not drawn.
     */
    public const ACTION_LINK = 'corex-action-link';

    /** The section style of the hero: dark in both themes (DECISIONS #640). */
    public const DARK_BAND = 'is-style-corex-band-dark';

    /** The section style of the call to action: brass, with graphite text and a graphite button. */
    public const BRASS_BAND = 'is-style-corex-band-brass';

    /**
     * @return list<array{name:string,title:string,content:string}>
     */
    public function patterns(): array
    {
        return [
            ['name' => 'corex/hero', 'title' => __('Hero', 'corex'), 'content' => $this->hero()],
            ['name' => 'corex/features', 'title' => __('Features', 'corex'), 'content' => $this->features()],
            ['name' => 'corex/cta', 'title' => __('Call to action', 'corex'), 'content' => $this->cta()],
            ['name' => 'corex/testimonial', 'title' => __('Testimonial', 'corex'), 'content' => $this->testimonial()],
            ['name' => 'corex/contact', 'title' => __('Contact', 'corex'), 'content' => $this->contact()],
            ['name' => 'corex/section-header', 'title' => __('Section header', 'corex'), 'content' => $this->sectionHeader()],
            ['name' => 'corex/content-split', 'title' => __('Content split', 'corex'), 'content' => $this->contentSplit()],
            ['name' => 'corex/stats', 'title' => __('Stats', 'corex'), 'content' => $this->stats()],
            ['name' => 'corex/faq', 'title' => __('FAQ', 'corex'), 'content' => $this->faq()],
            ['name' => 'corex/news', 'title' => __('Latest news', 'corex'), 'content' => $this->news()],
        ];
    }

    private function hero(): string
    {
        return sprintf(
            '<!-- wp:group {"tagName":"section","align":"full","className":"' . self::DARK_BAND . '","style":{"spacing":{"padding":{"top":"var:preset|spacing|80","bottom":"var:preset|spacing|80"}}},"layout":{"type":"constrained"}} -->'
            . '<section class="wp-block-group alignfull ' . self::DARK_BAND . '" style="padding-top:var(--wp--preset--spacing--80);padding-bottom:var(--wp--preset--spacing--80)">'
            . '<!-- wp:heading {"textAlign":"center","level":1} --><h1 class="wp-block-heading has-text-align-center">%1$s</h1><!-- /wp:heading -->'
            . '<!-- wp:paragraph {"align":"center"} --><p class="has-text-align-center">%2$s</p><!-- /wp:paragraph -->'
            . '<!-- wp:buttons {"layout":{"type":"flex","justifyContent":"center"}} --><div class="wp-block-buttons">'
            . self::actionButton('%3$s')
            . '</div><!-- /wp:buttons --></section><!-- /wp:group -->',
            esc_html__('Build something great', 'corex'),
            esc_html__('A clear, confident sentence about what your company does and who it helps.', 'corex'),
            esc_html__('Get started', 'corex')
        );
    }

    /**
     * A button with no address of its own: {@see ActionLinks} gives it one when it is drawn. It has no
     * colours of its own: the section style it sits in draws it apart from the section.
     */
    private static function actionButton(string $label): string
    {
        return sprintf(
            '<!-- wp:button {"className":"%2$s"} -->'
            . '<div class="wp-block-button %2$s"><a class="wp-block-button__link wp-element-button">%1$s</a></div><!-- /wp:button -->',
            $label,
            self::ACTION_LINK,
        );
    }

    private function features(): string
    {
        $item = fn (string $title, string $text): string => sprintf(
            '<!-- wp:column --><div class="wp-block-column">'
            . '<!-- wp:heading {"level":3} --><h3 class="wp-block-heading">%1$s</h3><!-- /wp:heading -->'
            . '<!-- wp:paragraph --><p>%2$s</p><!-- /wp:paragraph --></div><!-- /wp:column -->',
            $title,
            $text
        );

        return '<!-- wp:group {"tagName":"section","align":"full","style":{"spacing":{"padding":{"top":"var:preset|spacing|80","bottom":"var:preset|spacing|80"}}},"layout":{"type":"constrained"}} -->'
            . '<section class="wp-block-group alignfull" style="padding-top:var(--wp--preset--spacing--80);padding-bottom:var(--wp--preset--spacing--80)">'
            . '<!-- wp:heading {"textAlign":"center"} --><h2 class="wp-block-heading has-text-align-center">' . esc_html__('What we do', 'corex') . '</h2><!-- /wp:heading -->'
            . '<!-- wp:columns --><div class="wp-block-columns">'
            . $item(esc_html__('Service one', 'corex'), esc_html__('A short description of this service and its value.', 'corex'))
            . $item(esc_html__('Service two', 'corex'), esc_html__('A short description of this service and its value.', 'corex'))
            . $item(esc_html__('Service three', 'corex'), esc_html__('A short description of this service and its value.', 'corex'))
            . '</div><!-- /wp:columns --></section><!-- /wp:group -->';
    }

    private function cta(): string
    {
        return sprintf(
            '<!-- wp:group {"tagName":"section","align":"full","className":"' . self::BRASS_BAND . '","style":{"spacing":{"padding":{"top":"var:preset|spacing|80","bottom":"var:preset|spacing|80"}}},"layout":{"type":"constrained"}} -->'
            . '<section class="wp-block-group alignfull ' . self::BRASS_BAND . '" style="padding-top:var(--wp--preset--spacing--80);padding-bottom:var(--wp--preset--spacing--80)">'
            . '<!-- wp:heading {"textAlign":"center"} --><h2 class="wp-block-heading has-text-align-center">%1$s</h2><!-- /wp:heading -->'
            . '<!-- wp:buttons {"layout":{"type":"flex","justifyContent":"center"}} --><div class="wp-block-buttons">'
            . self::actionButton('%2$s')
            . '</div><!-- /wp:buttons --></section><!-- /wp:group -->',
            esc_html__('Ready to talk?', 'corex'),
            esc_html__('Contact us', 'corex')
        );
    }

    private function testimonial(): string
    {
        return sprintf(
            '<!-- wp:group {"tagName":"section","align":"full","className":"' . self::SAMPLE . '","style":{"spacing":{"padding":{"top":"var:preset|spacing|80","bottom":"var:preset|spacing|80"}}},"layout":{"type":"constrained"}} -->'
            . '<section class="wp-block-group alignfull ' . self::SAMPLE . '" style="padding-top:var(--wp--preset--spacing--80);padding-bottom:var(--wp--preset--spacing--80)">'
            . '<!-- wp:quote {"textAlign":"center"} --><blockquote class="wp-block-quote has-text-align-center">'
            . '<!-- wp:paragraph --><p>%1$s</p><!-- /wp:paragraph --><cite>%2$s</cite></blockquote><!-- /wp:quote -->'
            . '</section><!-- /wp:group -->',
            esc_html__('Working with this team changed how we operate.', 'corex'),
            esc_html__('A happy client', 'corex')
        );
    }

    private function contact(): string
    {
        return '<!-- wp:group {"tagName":"section","align":"full","style":{"spacing":{"padding":{"top":"var:preset|spacing|80","bottom":"var:preset|spacing|80"}}},"layout":{"type":"constrained"}} -->'
            . '<section class="wp-block-group alignfull" style="padding-top:var(--wp--preset--spacing--80);padding-bottom:var(--wp--preset--spacing--80)">'
            . '<!-- wp:heading {"textAlign":"center"} --><h2 class="wp-block-heading has-text-align-center">' . esc_html__('Get in touch', 'corex') . '</h2><!-- /wp:heading -->'
            . '<!-- wp:corex/form {"formSlug":"contact"} /-->'
            . '</section><!-- /wp:group -->';
    }

    private function sectionHeader(): string
    {
        return sprintf(
            '<!-- wp:group {"tagName":"header","align":"wide","style":{"spacing":{"padding":{"top":"var:preset|spacing|60","bottom":"var:preset|spacing|40"}}},"layout":{"type":"constrained"}} -->'
            . '<header class="wp-block-group alignwide" style="padding-top:var(--wp--preset--spacing--60);padding-bottom:var(--wp--preset--spacing--40)">'
            . '<!-- wp:heading {"textAlign":"center"} --><h2 class="wp-block-heading has-text-align-center">%1$s</h2><!-- /wp:heading -->'
            . '<!-- wp:paragraph {"align":"center","textColor":"ink-soft"} --><p class="has-text-align-center has-ink-soft-color has-text-color">%2$s</p><!-- /wp:paragraph -->'
            . '</header><!-- /wp:group -->',
            esc_html__('A clear section title', 'corex'),
            esc_html__('A short supporting sentence that sets up the section below.', 'corex')
        );
    }

    private function contentSplit(): string
    {
        return sprintf(
            '<!-- wp:group {"tagName":"section","align":"full","style":{"spacing":{"padding":{"top":"var:preset|spacing|80","bottom":"var:preset|spacing|80"}}},"layout":{"type":"constrained"}} -->'
            . '<section class="wp-block-group alignfull" style="padding-top:var(--wp--preset--spacing--80);padding-bottom:var(--wp--preset--spacing--80)">'
            . '<!-- wp:media-text {"mediaType":"image"} --><div class="wp-block-media-text is-stacked-on-mobile">'
            . '<figure class="wp-block-media-text__media"></figure>'
            . '<div class="wp-block-media-text__content">'
            . '<!-- wp:heading {"level":2} --><h2 class="wp-block-heading">%1$s</h2><!-- /wp:heading -->'
            . '<!-- wp:paragraph --><p>%2$s</p><!-- /wp:paragraph -->'
            . '</div></div><!-- /wp:media-text --></section><!-- /wp:group -->',
            esc_html__('Tell your story beside an image', 'corex'),
            esc_html__('Pair a short narrative with a supporting image — media on one side, content on the other.', 'corex')
        );
    }

    private function stats(): string
    {
        $stat = static fn (string $value, string $label): string => sprintf(
            '<!-- wp:column --><div class="wp-block-column">'
            . '<!-- wp:corex/stat {"value":"%1$s","label":"%2$s"} /-->'
            . '</div><!-- /wp:column -->',
            $value,
            $label
        );

        return '<!-- wp:group {"tagName":"section","align":"full","className":"' . self::SAMPLE . '","backgroundColor":"surface-alt","style":{"spacing":{"padding":{"top":"var:preset|spacing|80","bottom":"var:preset|spacing|80"}}},"layout":{"type":"constrained"}} -->'
            . '<section class="wp-block-group alignfull ' . self::SAMPLE . ' has-surface-alt-background-color has-background" style="padding-top:var(--wp--preset--spacing--80);padding-bottom:var(--wp--preset--spacing--80)">'
            . '<!-- wp:columns --><div class="wp-block-columns">'
            . $stat(esc_html__('100+', 'corex'), esc_html__('Projects delivered', 'corex'))
            . $stat(esc_html__('15', 'corex'), esc_html__('Years of experience', 'corex'))
            . $stat(esc_html__('98%', 'corex'), esc_html__('Client satisfaction', 'corex'))
            . '</div><!-- /wp:columns --></section><!-- /wp:group -->';
    }

    /**
     * The FAQ: an accordion with three questions (spec 136, FR-040), each a heading 3 under the
     * section's heading 2, its answer a paragraph that says what to write there. The questions are
     * the site's to write, so the accordion is sample content: a visitor sees the section's heading
     * alone, as before the accordion held questions, until someone edits one in the editor.
     */
    private function faq(): string
    {
        $item = static fn (string $question, string $answer): string => sprintf(
            '<!-- wp:corex/accordion-item %1$s -->'
            . '<!-- wp:paragraph --><p>%2$s</p><!-- /wp:paragraph -->'
            . '<!-- /wp:corex/accordion-item -->',
            self::blockAttributes(['question' => $question]),
            $answer,
        );

        return '<!-- wp:group {"tagName":"section","align":"full","style":{"spacing":{"padding":{"top":"var:preset|spacing|80","bottom":"var:preset|spacing|80"}}},"layout":{"type":"constrained"}} -->'
            . '<section class="wp-block-group alignfull" style="padding-top:var(--wp--preset--spacing--80);padding-bottom:var(--wp--preset--spacing--80)">'
            . '<!-- wp:heading {"textAlign":"center"} --><h2 class="wp-block-heading has-text-align-center">' . esc_html__('Frequently asked questions', 'corex') . '</h2><!-- /wp:heading -->'
            . '<!-- wp:corex/accordion {"headingLevel":3,"className":"' . self::SAMPLE . '"} -->'
            . $item(esc_html__('What do you offer?', 'corex'), esc_html__('Describe what you offer and who it is for, in a sentence or two.', 'corex'))
            . $item(esc_html__('How do I get in touch?', 'corex'), esc_html__('Say how a visitor reaches you and how soon you reply.', 'corex'))
            . $item(esc_html__('What happens after I get in touch?', 'corex'), esc_html__('Describe the next steps, so a visitor knows what to expect.', 'corex'))
            . '<!-- /wp:corex/accordion -->'
            . '</section><!-- /wp:group -->';
    }

    /**
     * A block's attributes as its comment holds them: JSON in which nothing can end the comment or
     * open a tag, as WordPress's own `serialize_block_attributes()` writes it.
     *
     * @param array<string,mixed> $attributes
     */
    private static function blockAttributes(array $attributes): string
    {
        $json = (string) json_encode(
            $attributes,
            JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_QUOT,
        );

        return str_replace('--', '\\u002d\\u002d', $json);
    }

    private function news(): string
    {
        return '<!-- wp:group {"tagName":"section","align":"full","style":{"spacing":{"padding":{"top":"var:preset|spacing|80","bottom":"var:preset|spacing|80"}}},"layout":{"type":"constrained"}} -->'
            . '<section class="wp-block-group alignfull" style="padding-top:var(--wp--preset--spacing--80);padding-bottom:var(--wp--preset--spacing--80)">'
            . '<!-- wp:heading {"textAlign":"center"} --><h2 class="wp-block-heading has-text-align-center">' . esc_html__('Latest news', 'corex') . '</h2><!-- /wp:heading -->'
            . self::recentPosts(3)
            . '</section><!-- /wp:group -->';
    }

    /**
     * WordPress's own Query Loop of the newest posts, under the classes of the retired `corex/posts` block,
     * whose stylesheet draws them (spec 149, FR-008). The block's "Replace with a Query Loop" writes the same.
     */
    private static function recentPosts(int $count): string
    {
        return '<!-- wp:query {"query":{"perPage":' . $count . ',"pages":0,"offset":0,"postType":"post","order":"desc","orderBy":"date","author":"","search":"","exclude":[],"sticky":"ignore","inherit":false},"className":"corex-posts"} -->'
            . '<div class="wp-block-query corex-posts">'
            . '<!-- wp:post-template -->'
            . '<!-- wp:group {"tagName":"article","className":"corex-posts__item"} --><article class="wp-block-group corex-posts__item">'
            . '<!-- wp:post-title {"level":3,"isLink":true,"className":"corex-posts__title"} /-->'
            . '</article><!-- /wp:group -->'
            . '<!-- /wp:post-template -->'
            . '<!-- wp:query-no-results --><!-- wp:paragraph {"className":"corex-posts__empty"} --><p class="corex-posts__empty">' . esc_html__('No posts yet.', 'corex') . '</p><!-- /wp:paragraph --><!-- /wp:query-no-results -->'
            . '</div><!-- /wp:query -->';
    }
}
