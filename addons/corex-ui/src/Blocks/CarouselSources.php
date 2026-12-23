<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

use WP_HTML_Tag_Processor;

/**
 * Where a carousel's slides come from (spec 149, FR-010, FR-011; DECISIONS #723): its slide blocks, one Query Loop, each
 * record of its Post Template a slide, or one Gallery, each image a slide.
 *
 * WordPress draws a loop and a gallery before the carousel around them. So the carousel notes on their parsed blocks,
 * before they are drawn, that they are its source; what they draw is made a row of slides as each is done, with the
 * loop's or the gallery's own element left around it; and the carousel numbers the slides. A loop or a gallery anywhere
 * else carries no note and is left as WordPress draws it: one a slide holds, or one inside a record.
 */
final class CarouselSources
{
    public const SLIDES = 'corex/slide';
    public const RECORDS = 'core/query';
    public const IMAGES = 'core/gallery';

    private const CAROUSEL = 'corex/carousel';
    private const TEMPLATE = 'core/post-template';

    /** The key of a parsed block that holds the settings of the carousel it is the source of. */
    private const NOTE = 'corexCarousel';

    /**
     * The start of a record's content, and the end of an image's slide. Each is taken out before the carousel is
     * drawn. An author cannot write them: `wp_kses_post` drops an element it does not know. The end is a whole element,
     * since WordPress fills in an image's directives while it is there, and only in markup whose tags all close.
     */
    private const RECORD = '<corex-carousel-record>';
    private const SLIDE_END = '<corex-slide-end></corex-slide-end>';

    /** What WordPress lays a Post Template out by, which would set columns and gaps the row does not have. */
    private const LAYOUT_CLASS = '/^(?:is-layout-|wp-container-|wp-block-post-template-is-layout-|columns-|is-flex-container$|has-native-responsive-grid$)/';

    /** @var array<string,true> the galleries being drawn that are a carousel's source, by the id WordPress gave each */
    private array $galleries = [];

    public function __construct(
        private readonly CarouselSlideMarkup $markup,
        private readonly CarouselRow $row,
        private readonly CarouselSizes $sizes,
    ) {
    }

    public function register(): void
    {
        add_filter('render_block_data', [$this, 'prepare']);
        // After WordPress has given the gallery its id.
        add_filter('render_block_context', [$this, 'noteGallery'], 20, 2);
        // WordPress draws each record as a copy of its Post Template under this name. Last, so nothing put around what the
        // record holds comes between it and its own element.
        add_filter('render_block_core/null', [$this, 'record'], PHP_INT_MAX, 2);
        add_filter('render_block_' . self::TEMPLATE, [$this, 'records'], 10, 2);
        // Last, so all that WordPress and plugins put around an image is in its slide.
        add_filter('render_block_core/image', [$this, 'image'], PHP_INT_MAX, 3);
        add_filter('render_block_' . self::IMAGES, [$this, 'images'], 10, 3);
    }

    /**
     * What a carousel being drawn takes its slides from.
     *
     * @param object $block the carousel (`WP_Block`)
     * @return string|null one of this class's sources, or null when it holds none
     */
    public function of(object $block): ?string
    {
        $index = $this->first((array) ($block->parsed_block['innerBlocks'] ?? []));

        return $index === null ? null : $block->parsed_block['innerBlocks'][$index]['blockName'];
    }

    /**
     * Before a carousel is drawn: leaves it one source, the first, and notes on that one whose it is.
     *
     * @param array<string,mixed> $parsedBlock
     * @return array<string,mixed>
     */
    public function prepare(array $parsedBlock): array
    {
        if (($parsedBlock['blockName'] ?? null) !== self::CAROUSEL) {
            return $parsedBlock;
        }

        $inner = (array) ($parsedBlock['innerBlocks'] ?? []);
        $first = $this->first($inner);
        if ($first === null) {
            return $parsedBlock;
        }

        $source = $inner[$first]['blockName'];
        $parsedBlock = $this->keep($parsedBlock, array_filter($inner, static fn (array $block, int $index): bool => $source === self::SLIDES
            ? ! in_array($block['blockName'] ?? null, [self::RECORDS, self::IMAGES], true)
            : $index === $first, ARRAY_FILTER_USE_BOTH));
        if ($source === self::SLIDES) {
            return $parsedBlock;
        }

        $note = (array) ($parsedBlock['attrs'] ?? []);
        $parsedBlock['innerBlocks'][0] = $source === self::IMAGES
            ? [self::NOTE => $note] + $parsedBlock['innerBlocks'][0]
            : $this->prepareLoop($parsedBlock['innerBlocks'][0], $note);

        return $parsedBlock;
    }

    /**
     * Notes the id of a gallery that is a carousel's source; its images are given the same id as context.
     *
     * @param array<string,mixed> $context
     * @param array<string,mixed> $parsedBlock
     * @return array<string,mixed>
     */
    public function noteGallery(array $context, array $parsedBlock): array
    {
        if (isset($parsedBlock[self::NOTE], $context['galleryId']) && $parsedBlock['blockName'] === self::IMAGES) {
            $this->galleries[$context['galleryId']] = true;
        }

        return $context;
    }

    /**
     * Marks where a record of a carousel's loop starts.
     *
     * @param array<string,mixed> $parsedBlock
     */
    public function record(string $content, array $parsedBlock): string
    {
        return isset($parsedBlock[self::NOTE]) ? self::RECORD . $content : $content;
    }

    /**
     * Makes a row of slides of the records a Post Template drew. A loop with no record draws none, and its "No results"
     * stands alone.
     *
     * @param array<string,mixed> $parsedBlock
     */
    public function records(string $content, array $parsedBlock): string
    {
        $parts = explode(self::RECORD, $content);
        if (! isset($parsedBlock[self::NOTE]) || count($parts) === 1) {
            return $content;
        }

        $end = array_pop($parts);
        $html = '';
        foreach ($parts as $part) {
            // The record's own opening tag ends where its content starts.
            $tag = (int) strrpos($part, '<li');
            $html .= substr($part, 0, $tag) . $this->markup->mark(substr($part, $tag));
        }

        $list = new WP_HTML_Tag_Processor($html . $end);
        $list->next_tag('UL');
        $align = '';
        foreach (explode(' ', (string) $list->get_attribute('class')) as $class) {
            if (preg_match(self::LAYOUT_CLASS, $class) === 1) {
                $list->remove_class($class);
            }
            $align .= preg_match('/^align[a-z]+$/', $class) === 1 ? ' ' . $class : '';
        }
        $list->add_class('corex-carousel__track');
        // Its items are named slides, which no list may hold; "1 of 8" on each says what a list would.
        $list->set_attribute('role', 'presentation');

        return $this->rowOf($list->get_updated_html(), $parsedBlock[self::NOTE], $align);
    }

    /**
     * Makes a slide of an image of a carousel's gallery.
     *
     * @param array<string,mixed> $parsedBlock
     * @param mixed               $instance    its `WP_Block`
     */
    public function image(string $content, array $parsedBlock, mixed $instance = null): string
    {
        if (trim($content) === '' || ! $this->isOurs($instance)) {
            return $content;
        }

        return $this->markup->slide($content, 'div') . self::SLIDE_END;
    }

    /**
     * Makes a row of the slides a gallery holds, before its own caption.
     *
     * @param array<string,mixed> $parsedBlock
     * @param mixed               $instance    its `WP_Block`
     */
    public function images(string $content, array $parsedBlock, mixed $instance = null): string
    {
        $parts = explode(self::SLIDE_END, $content);
        if (! isset($parsedBlock[self::NOTE]) || ! $this->isOurs($instance)) {
            return $content;
        }
        unset($this->galleries[$instance->context['galleryId']]);
        if (count($parts) === 1) {
            return $content;
        }

        $end = array_pop($parts);
        $slides = implode('', $parts);
        $start = (int) strpos($slides, '<div class="' . CarouselSlideMarkup::CSS_CLASS . '"');
        $gallery = new WP_HTML_Tag_Processor(substr($slides, 0, $start));
        $gallery->next_tag(['class_name' => 'wp-block-gallery']);
        foreach (preg_grep('/^columns-/', explode(' ', (string) $gallery->get_attribute('class'))) as $columns) {
            $gallery->remove_class($columns);
        }

        return $gallery->get_updated_html()
            . $this->rowOf('<div class="corex-carousel__track">' . substr($slides, $start) . '</div>', $parsedBlock[self::NOTE])
            . $end;
    }

    /**
     * The row, in an element that takes the place its track had among the blocks around it.
     *
     * @param array<string,mixed> $attributes the carousel's
     * @param string              $align      the track's alignment classes, each after a space
     */
    private function rowOf(string $track, array $attributes, string $align = ''): string
    {
        return '<div class="corex-carousel__row' . esc_attr($align) . '">'
            . $this->row->viewport($this->markup->lazyPastNext($track, $this->sizes->mostInView($attributes)), $attributes)
            . '</div>';
    }

    /**
     * @param array<string,mixed> $loop the parsed Query Loop
     * @param array<string,mixed> $note
     * @return array<string,mixed>
     */
    private function prepareLoop(array $loop, array $note): array
    {
        // A page of records swapped in place would leave the script and the dots with the slides that were there.
        $loop['attrs']['enhancedPagination'] = false;
        $loop['innerBlocks'] = $this->noteTemplate($loop['innerBlocks'] ?? [], $note)[0];

        return $loop;
    }

    /**
     * Notes the loop's first Post Template, wherever it stands in the loop. One of a loop inside it is not its own.
     *
     * @param array<int,array<string,mixed>> $blocks
     * @param array<string,mixed>            $note
     * @return array{0: array<int,array<string,mixed>>, 1: bool} the blocks, and whether one was noted
     */
    private function noteTemplate(array $blocks, array $note): array
    {
        foreach ($blocks as $index => $block) {
            $name = $block['blockName'] ?? null;
            if ($name === self::TEMPLATE) {
                $blocks[$index] = [self::NOTE => $note] + $block;

                return [$blocks, true];
            }
            if ($name === self::RECORDS || $name === self::CAROUSEL) {
                continue;
            }
            [$inner, $isNoted] = $this->noteTemplate($block['innerBlocks'] ?? [], $note);
            if ($isNoted) {
                $blocks[$index]['innerBlocks'] = $inner;

                return [$blocks, true];
            }
        }

        return [$blocks, false];
    }

    /**
     * @param array<int,mixed> $blocks
     * @return int|null the place of the first block a carousel may take its slides from
     */
    private function first(array $blocks): ?int
    {
        foreach ($blocks as $index => $block) {
            if (in_array($block['blockName'] ?? null, [self::SLIDES, self::RECORDS, self::IMAGES], true)) {
                return $index;
            }
        }

        return null;
    }

    /**
     * The block with only the inner blocks to keep, and what stood between them. A tree built by hand may have no place
     * for a block it holds, which WordPress then does not draw, or a place for one it does not hold.
     *
     * @param array<string,mixed>            $parsedBlock
     * @param array<int,array<string,mixed>> $kept        by their place among all it holds
     * @return array<string,mixed>
     */
    private function keep(array $parsedBlock, array $kept): array
    {
        $content = [];
        $index = 0;
        foreach ($parsedBlock['innerContent'] ?? [] as $chunk) {
            if (is_string($chunk) || isset($kept[$index++])) {
                $content[] = $chunk;
            }
        }

        return ['innerBlocks' => array_values($kept), 'innerContent' => $content] + $parsedBlock;
    }

    /** Whether a block is a carousel's gallery, or an image of one. */
    private function isOurs(mixed $instance): bool
    {
        return is_object($instance) && isset($this->galleries[$instance->context['galleryId'] ?? '']);
    }
}
