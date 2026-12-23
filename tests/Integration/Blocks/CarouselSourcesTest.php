<?php

/**
 * Where a carousel's slides come from, through WordPress (spec 149, slice 2, User Story 2; FR-010 to FR-013; DECISIONS
 * #723): its slides, one Query Loop, each record a slide, or one Gallery, each image a slide. The browser cases are in
 * `tests/e2e/carousel-sources.spec.js`.
 *
 * `carousel-before-spec-149.json` was captured from `do_blocks()` before this slice.
 *
 * @package Corex\Tests\Integration\Blocks
 */

declare(strict_types=1);

use Corex\Boot;
use Corex\Tests\Support\CreatedPosts;
use Corex\Tests\Support\SavedOption;

/** @param array<string,mixed> $attributes */
function sourcesBlock(string $name, array $attributes, string $inside): string
{
    $set = $attributes === [] ? '' : serialize_block_attributes($attributes) . ' ';

    return "<!-- wp:{$name} {$set}-->{$inside}<!-- /wp:{$name} -->";
}

/** @param array<string,mixed> $attributes */
function sourcesCarousel(string $source, array $attributes = []): string
{
    return sourcesBlock('corex/carousel', $attributes, $source);
}

/**
 * A Query Loop of posts whose title starts with "cx149", oldest first.
 *
 * @param array<string,mixed> $query
 * @param array<string,mixed> $more  `template`: the Post Template's attributes; `record`: what a record holds; `before`
 *                                   and `after`: blocks beside the Post Template; `loop`: the loop's own attributes.
 */
function sourcesLoop(array $query = [], array $more = []): string
{
    $query += ['perPage' => 10, 'offset' => 0, 'postType' => 'post', 'order' => 'asc', 'orderBy' => 'date', 'search' => 'cx149', 'inherit' => false];
    $nothing = sourcesBlock('query-no-results', [], sourcesBlock('paragraph', [], '<p>Nothing here</p>'));

    return sourcesBlock(
        'query',
        ['queryId' => 149, 'query' => $query] + ($more['loop'] ?? []),
        '<div class="wp-block-query">' . ($more['before'] ?? '')
            . sourcesBlock('post-template', $more['template'] ?? [], $more['record'] ?? '<!-- wp:post-title /-->')
            . ($more['after'] ?? '') . $nothing . '</div>',
    );
}

/** An image of a gallery, 800 by 600. @param array<string,mixed> $attributes */
function sourcesImage(int $number, array $attributes = [], string $caption = '', string $link = ''): string
{
    $img = "<img src=\"https://example.test/{$number}.jpg\" alt=\"Picture {$number}\" width=\"800\" height=\"600\"/>";

    return sourcesBlock('image', $attributes, '<figure class="wp-block-image size-large">'
        . ($link === '' ? $img : "<a href=\"{$link}\">{$img}</a>")
        . ($caption === '' ? '' : "<figcaption class=\"wp-element-caption\">{$caption}</figcaption>") . '</figure>');
}

/** @param array<string,mixed> $attributes */
function sourcesGallery(string $images, array $attributes = [], string $caption = ''): string
{
    return sourcesBlock('gallery', $attributes + ['linkTo' => 'none'], '<figure class="wp-block-gallery has-nested-images columns-'
        . ($attributes['columns'] ?? 'default') . ' is-cropped">' . $images
        . ($caption === '' ? '' : "<figcaption class=\"blocks-gallery-caption wp-element-caption\">{$caption}</figcaption>") . '</figure>');
}

/** The markup as a document. */
function sourcesPage(string $html): DOMXPath
{
    $document = new DOMDocument();
    $previous = libxml_use_internal_errors(true);
    $document->loadHTML('<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>' . $html . '</body></html>');
    libxml_clear_errors();
    libxml_use_internal_errors($previous);

    return new DOMXPath($document);
}

/** An XPath test for a class. */
function sourcesClass(string $class): string
{
    return "contains(concat(' ', normalize-space(@class), ' '), ' {$class} ')";
}

/**
 * The slides of the markup, in the order printed.
 *
 * @return list<array{tag:string,label:string,index:string,text:string}>
 */
function sourcesSlides(string $html): array
{
    $slides = [];
    foreach (sourcesPage($html)->query('//*[' . sourcesClass('corex-carousel__slide') . ']') as $slide) {
        $slides[] = [
            'tag' => $slide->nodeName,
            'label' => $slide->getAttribute('aria-label'),
            'index' => $slide->getAttribute('data-corex-carousel-slide'),
            'text' => trim($slide->textContent),
        ];
    }

    return $slides;
}

/** What `loading` each image of the markup has, in order: null for WordPress's own decision, not made yet. */
function sourcesLoading(string $html): array
{
    $loading = [];
    $tags = new WP_HTML_Tag_Processor($html);
    while ($tags->next_tag('IMG')) {
        $loading[] = $tags->get_attribute('loading');
    }

    return $loading;
}

beforeEach(function () {
    Boot::app();
    $this->globalPost = $GLOBALS['post'] ?? null;
    $this->globalQuery = $GLOBALS['wp_query'];
    $this->mainQuery = $GLOBALS['wp_the_query'] ?? null;
    $this->sticky = get_option('sticky_posts');
    // What a visitor's page draws: with an admin screen left by another test, WordPress puts no sticky post first.
    $this->screen = $GLOBALS['current_screen'] ?? null;
    unset($GLOBALS['current_screen']);
    $this->created = CreatedPosts::watch('post', 'page', 'attachment');
    $this->terms = [];
    $this->files = [];
    $day = 1;
    $this->record = static function (string $title, array $fields = []) use (&$day): int {
        return (int) wp_insert_post($fields + [
            'post_title' => "cx149 {$title}", 'post_status' => 'publish', 'post_date' => sprintf('2020-01-%02d 00:00:00', $day++),
        ]);
    };
    // An image of the library, 1200 by 600, with one smaller size.
    $this->upload = function (array $fields = []): int {
        $name = 'cx149-' . bin2hex(random_bytes(4));
        $file = wp_upload_dir()['path'] . "/{$name}.jpg";
        imagejpeg(imagecreatetruecolor(1200, 600), $file, 60);
        $this->files[] = $file;
        $id = (int) wp_insert_attachment($fields + ['post_mime_type' => 'image/jpeg', 'post_title' => $name, 'post_status' => 'inherit'], $file);
        wp_update_attachment_metadata($id, [
            'width' => 1200, 'height' => 600, 'file' => _wp_relative_upload_path($file),
            'sizes' => ['medium' => ['file' => "{$name}-300x150.jpg", 'width' => 300, 'height' => 150, 'mime-type' => 'image/jpeg']],
        ]);

        return $id;
    };
});

afterEach(function () {
    $GLOBALS['post'] = $this->globalPost;
    $GLOBALS['wp_query'] = $this->globalQuery;
    $GLOBALS['wp_the_query'] = $this->mainQuery;
    if ($this->screen !== null) {
        $GLOBALS['current_screen'] = $this->screen;
    }
    $this->created->delete();
    SavedOption::restore('sticky_posts', $this->sticky);
    array_map(static fn (int $term) => wp_delete_term($term, 'category'), $this->terms);
    array_map(static fn (string $file) => is_file($file) && unlink($file), $this->files);
    remove_all_filters('corex_chosen_records');
});

describe('its slides', function () {
    it('FR-013: a carousel saved before this slice prints the same bytes, but for the images past the next slide', function (array $before) {
        $markup = (string) preg_replace('/corex-carousel-[0-9a-f]{13}/', 'ID', do_blocks($before['content']));
        // One in view and the next: the third image and the fourth are lazy.
        $expected = $before['name'] !== 'slides of pictures' ? $before['markup'] : str_replace(
            ['<img src="https://example.test/3.jpg"', '<img src="https://example.test/4.jpg"'],
            ['<img loading="lazy" src="https://example.test/3.jpg"', '<img loading="lazy" src="https://example.test/4.jpg"'],
            $before['markup'],
        );

        expect($markup)->toBe($expected);
    })->with(fn (): array => array_column(array_map(
        static fn (array $before): array => [$before['name'], [$before]],
        json_decode((string) file_get_contents(dirname(__DIR__, 2) . '/Fixtures/Blocks/carousel-before-spec-149.json'), true),
    ), 1, 0));
});

describe('one Query Loop', function () {
    it('FR-010, FR-011, US2 criterion 1: each record is one slide, its own markup kept inside', function () {
        $ids = [($this->record)('One'), ($this->record)('Two'), ($this->record)('Three')];
        $html = do_blocks(sourcesCarousel(sourcesLoop([], ['template' => ['layout' => ['type' => 'grid', 'columnCount' => 3]]]), ['perView' => 2, 'label' => 'News']));
        $page = sourcesPage($html);
        $track = $page->query('//ul[' . sourcesClass('corex-carousel__track') . ']')->item(0);
        $first = $page->query('//li[' . sourcesClass('corex-carousel__slide') . ']')->item(0);

        expect($html)->toStartWith('<section class="corex-carousel corex-carousel--per-2 wp-block-corex-carousel" role="region" aria-roledescription="carousel" aria-label="News" data-corex-carousel>')
            ->and(sourcesSlides($html))->toBe([
                ['tag' => 'li', 'label' => '1 of 3', 'index' => '0', 'text' => 'cx149 One'],
                ['tag' => 'li', 'label' => '2 of 3', 'index' => '1', 'text' => 'cx149 Two'],
                ['tag' => 'li', 'label' => '3 of 3', 'index' => '2', 'text' => 'cx149 Three'],
            ])
            ->and(substr_count($html, 'data-corex-carousel-goto'))->toBe(3)
            // The loop's own element stays around the row, and the record's own classes on its slide.
            ->and($page->query('//section/div[' . sourcesClass('wp-block-query') . ']/div/div[' . sourcesClass('corex-carousel__viewport') . '][@tabindex="0"][@aria-label="News"]/ul')->length)->toBe(1)
            ->and($first->getAttribute('class'))->toContain('wp-block-post')->toContain('post-' . $ids[0])
            ->and($page->query('.//*[' . sourcesClass('wp-block-post-title') . ']', $first)->length)->toBe(1)
            // The grid's classes would set columns the row does not have.
            ->and($track->getAttribute('class'))->toContain('wp-block-post-template')
            ->and($track->getAttribute('class'))->not->toMatch('/layout|columns|wp-container/');
    });

    it('FR-011: the list of records is a set of named slides, and holds nothing but them', function () {
        ($this->record)('One');
        ($this->record)('Two');
        $html = do_blocks(sourcesCarousel(sourcesLoop()));
        $page = sourcesPage($html);
        $slide = $page->query('//li')->item(0);

        // A list's items could not be groups, so the list says nothing of its own, and "1 of 2" counts.
        expect($page->query('//ul')->item(0)->getAttribute('role'))->toBe('presentation')
            ->and($page->query('//ul/*[not(self::li)]')->length)->toBe(0)
            ->and($slide->getAttribute('role'))->toBe('group')
            ->and($slide->getAttribute('aria-roledescription'))->toBe('slide')
            ->and($html)->not->toContain('corex-unnumbered-slide')
            ->and($html)->not->toContain('corex-carousel-record');
    });

    it('User Story 1 in User Story 2: chosen records are slides in the order chosen, one unpublished left out', function () {
        $one = ($this->record)('One');
        $two = ($this->record)('Two');
        $draft = ($this->record)('Draft', ['post_status' => 'draft']);
        $html = do_blocks(sourcesCarousel(sourcesLoop(['corexChosen' => [$two, $draft, $one]], ['loop' => ['namespace' => 'corex/chosen-records']])));

        expect(array_column(sourcesSlides($html), 'text'))->toBe(['cx149 Two', 'cx149 One']);
    });

    it('edge case: an offset, a term and sticky posts give the slides the loop gives', function () {
        $term = (int) wp_insert_term('cx149 term', 'category')['term_id'];
        $this->terms[] = $term;
        ($this->record)('One');
        ($this->record)('Two', ['post_category' => [$term]]);
        $three = ($this->record)('Three', ['post_category' => [$term]]);
        $titles = static fn (array $query): array => array_column(sourcesSlides(do_blocks(sourcesCarousel(sourcesLoop($query)))), 'text');

        expect($titles(['offset' => 1]))->toBe(['cx149 Two', 'cx149 Three'])
            ->and($titles(['taxQuery' => ['include' => ['category' => [$term]]]]))->toBe(['cx149 Two', 'cx149 Three']);

        // WordPress puts a sticky post first, over the number asked for: it is a slide more. A search has none.
        stick_post($three);
        $loop = sourcesLoop(['search' => '', 'perPage' => 1, 'sticky' => '']);
        $slides = sourcesSlides(do_blocks(sourcesCarousel($loop)));
        $alone = substr_count(do_blocks($loop), 'class="wp-block-post ');
        expect($slides[0]['text'])->toBe('cx149 Three')
            ->and($slides)->toHaveCount(max($alone, 2))
            ->and($slides[1]['label'])->toBe('2 of ' . count($slides));
    });

    it('edge case: a loop that inherits the page\'s query makes a slide of each of its records', function () {
        ($this->record)('One');
        ($this->record)('Two');
        $GLOBALS['wp_query'] = new WP_Query(['s' => 'cx149', 'post_type' => 'post', 'order' => 'ASC', 'orderby' => 'date']);
        $html = do_blocks(sourcesCarousel(sourcesLoop(['inherit' => true])));

        expect(array_column(sourcesSlides($html), 'text'))->toBe(['cx149 One', 'cx149 Two']);
    });

    it('edge case: with no record the loop\'s "No results" shows, and no control', function () {
        $html = do_blocks(sourcesCarousel(sourcesLoop(['search' => 'cx149 no such words']), ['label' => 'News']));

        expect($html)->toStartWith('<section class="corex-carousel corex-carousel--per-1 wp-block-corex-carousel">')
            ->and($html)->toContain('Nothing here')
            ->and($html)->not->toContain('corex-carousel__controls')
            ->and($html)->not->toContain('role="region"')
            ->and($html)->not->toContain('data-corex-carousel');
    });

    it('edge case: what stands beside the records stays where it is, out of the row, and page links reload the page', function () {
        foreach (['One', 'Two', 'Three'] as $title) {
            ($this->record)($title);
        }
        $html = do_blocks(sourcesCarousel(sourcesLoop(['perPage' => 2], [
            'loop' => ['enhancedPagination' => true],
            'before' => sourcesBlock('heading', [], '<h2 class="wp-block-heading">Latest</h2>'),
            'after' => sourcesBlock('query-pagination', [], '<!-- wp:query-pagination-next /-->'),
        ])));
        $page = sourcesPage($html);

        expect(sourcesSlides($html))->toHaveCount(2)
            ->and($page->query('//div[' . sourcesClass('corex-carousel__viewport') . ']//h2[text()="Latest"]')->length)->toBe(0)
            ->and($page->query('//div[' . sourcesClass('corex-carousel__viewport') . ']//nav')->length)->toBe(0)
            ->and($page->query('//div[' . sourcesClass('wp-block-query') . ']/*[1][self::h2]')->length)->toBe(1)
            ->and($page->query('//div[' . sourcesClass('wp-block-query') . ']/nav//a[contains(@href, "query-149-page=2")]')->length)->toBe(1)
            // Swapped in place, the slides would leave the script holding the ones that were there.
            ->and($html)->not->toContain('data-wp-router-region')
            ->and($html)->not->toContain('data-wp-key="post-template-item');
    });

    it('edge case: a Post Template inside a group is found, and keeps its width', function () {
        ($this->record)('One');
        $template = sourcesBlock('post-template', ['align' => 'wide'], '<!-- wp:post-title /-->');
        $html = do_blocks(sourcesCarousel(sourcesBlock(
            'query',
            ['queryId' => 1, 'query' => ['perPage' => 3, 'postType' => 'post', 'search' => 'cx149', 'inherit' => false]],
            '<div class="wp-block-query">' . sourcesBlock('group', ['layout' => ['type' => 'constrained']], '<div class="wp-block-group">' . $template . '</div>') . '</div>',
        )));

        expect(sourcesSlides($html))->toHaveCount(1)
            ->and($html)->toContain('<div class="corex-carousel__row alignwide">');
    });

    it('FR-011: a plugin that wraps what a record holds leaves the name on its slide', function () {
        ($this->record)('One');
        $wrap = static fn (string $html, array $block): string => '<div class="cx149-wrap">' . $html . '</div>';
        add_filter('render_block_core/null', $wrap, 20, 2);
        $html = do_blocks(sourcesCarousel(sourcesLoop()));
        remove_filter('render_block_core/null', $wrap, 20);

        expect(sourcesSlides($html))->toBe([['tag' => 'li', 'label' => '1 of 1', 'index' => '0', 'text' => 'cx149 One']])
            ->and(sourcesPage($html)->query('//li/div[@class="cx149-wrap"]')->length)->toBe(1);
    });

    it('edge case: a carousel or a loop inside a record keeps to itself, and two carousels on a page do not mix', function () {
        ($this->record)('One');
        ($this->record)('Two');
        $slide = static fn (string $text): string => sourcesBlock('corex/slide', [], sourcesBlock('paragraph', [], "<p>{$text}</p>"));
        $inner = sourcesCarousel($slide('a') . $slide('b') . $slide('c'), ['label' => 'Inner']);
        $loop = sourcesLoop([], ['record' => $inner . sourcesLoop(['perPage' => 1])]);
        $html = do_blocks(sourcesCarousel($loop, ['label' => 'Outer']) . sourcesCarousel(sourcesLoop(['perPage' => 1])) . sourcesLoop());

        expect(array_column(sourcesSlides($html), 'label'))->toBe([
            '1 of 2', '1 of 3', '2 of 3', '3 of 3',
            '2 of 2', '1 of 3', '2 of 3', '3 of 3',
            '1 of 1',
        ])
            // 2 + 3 + 3 dots, then 1; the loops in the records and the one after them are plain lists.
            ->and(substr_count($html, 'data-corex-carousel-goto'))->toBe(9)
            ->and(sourcesPage($html)->query('//ul[' . sourcesClass('wp-block-post-template') . '][' . sourcesClass('corex-carousel__track') . ']')->length)->toBe(2)
            ->and($html)->not->toContain('corex-carousel-record');
    });
});

describe('one Gallery', function () {
    it('FR-010, FR-011, US2 criterion 2: each image is one slide with its words, its caption and its link', function () {
        $html = do_blocks(sourcesCarousel(
            sourcesGallery(sourcesImage(1, [], 'The <em>office</em>') . sourcesImage(2, ['linkDestination' => 'custom'], '', 'https://example.test/case') . sourcesImage(3), ['columns' => 4], 'Our year'),
            ['perView' => 3, 'label' => 'Partners'],
        ));
        $page = sourcesPage($html);
        $slides = $page->query('//section/figure[' . sourcesClass('wp-block-gallery') . ']/div/div[' . sourcesClass('corex-carousel__viewport') . ']/div[' . sourcesClass('corex-carousel__track') . ']/div[' . sourcesClass('corex-carousel__slide') . '][@role="group"][@aria-roledescription="slide"]');

        expect(array_column(sourcesSlides($html), 'label'))->toBe(['1 of 3', '2 of 3', '3 of 3'])
            ->and($slides->length)->toBe(3)
            ->and($page->query('./figure[' . sourcesClass('wp-block-image') . ']/img[@alt="Picture 1"]', $slides->item(0))->length)->toBe(1)
            ->and($page->query('./figure/figcaption/em[text()="office"]', $slides->item(0))->length)->toBe(1)
            ->and($page->query('./figure/a[@href="https://example.test/case"]/img[@alt="Picture 2"]', $slides->item(1))->length)->toBe(1)
            // The gallery's own caption is its figure's last child, out of the row.
            ->and($page->query('//section/figure/*[last()][self::figcaption][text()="Our year"]')->length)->toBe(1)
            ->and($page->query('//section/figure')->item(0)->getAttribute('class'))->toContain('is-cropped')->not->toContain('columns-')
            ->and($html)->not->toContain('corex-slide-end')
            ->and($page->query('//ul')->length)->toBe(0);
    });

    it('FR-012: an image set to "Expand on click" keeps WordPress\'s button and its place in the gallery', function () {
        $lightbox = ['lightbox' => ['enabled' => true], 'linkDestination' => 'none'];
        $html = do_blocks(sourcesCarousel(sourcesGallery(sourcesImage(1, $lightbox) . sourcesImage(2, $lightbox))));
        $page = sourcesPage($html);
        $figures = $page->query('//div[' . sourcesClass('corex-carousel__slide') . ']/figure[@data-wp-interactive="core/image"]');
        $metadata = wp_interactivity_state('core/image')['metadata'];

        expect($figures->length)->toBe(2)
            ->and($page->query('.//button', $figures->item(0))->length)->toBe(1)
            ->and($page->query('//figure[@data-wp-interactive="core/gallery"]')->length)->toBe(1)
            ->and($metadata[$figures->item(1)->getAttribute('data-wp-key')]['order'])->toBe(1);
    });

    it('FR-012: WordPress fills in what an image leaves to the page as it does outside a carousel', function () {
        // A plugin's directive on the image, which WordPress answers on the server.
        $bind = static fn (string $html): string => str_replace('<img ', '<img data-wp-interactive="cx149" data-wp-context=\'{"words":"Filled"}\' data-wp-bind--title="context.words" ', $html);
        add_filter('render_block_core/image', $bind, 5);
        $gallery = sourcesGallery(sourcesImage(1, ['lightbox' => ['enabled' => true]]) . sourcesImage(2, ['lightbox' => ['enabled' => true]]));
        $figures = static function (string $html): array {
            preg_match_all('~<figure[^>]*wp-block-image.*?</figure>~s', $html, $found);

            return preg_replace('/[0-9a-f]{13}/', 'ID', $found[0]);
        };
        $alone = $figures(do_blocks($gallery));
        $inCarousel = $figures(do_blocks(sourcesCarousel($gallery)));
        remove_filter('render_block_core/image', $bind, 5);

        expect($alone)->toHaveCount(2)
            ->and($alone[0])->toContain('title="Filled"')
            ->and($inCarousel)->toBe($alone);
    });

    it('edge case: an image with no file is no slide, and a gallery with none prints nothing', function () {
        $empty = sourcesBlock('image', [], '<figure class="wp-block-image"><img alt=""/></figure>');

        expect(array_column(sourcesSlides(do_blocks(sourcesCarousel(sourcesGallery($empty . sourcesImage(1))))), 'label'))->toBe(['1 of 1'])
            ->and(do_blocks(sourcesCarousel(sourcesGallery($empty))))->toBe('')
            ->and(do_blocks(sourcesCarousel(sourcesGallery(''))))->toBe('');
    });

    it('edge case: a gallery in random order, and one of the images attached to the page, are slides too', function () {
        $post = ($this->record)('With pictures');
        ($this->upload)(['post_parent' => $post, 'post_excerpt' => 'Attached']);
        ($this->upload)(['post_parent' => $post]);
        $GLOBALS['post'] = get_post($post);
        $attached = do_blocks(sourcesCarousel(sourcesGallery('', ['dynamicContent' => ['source' => 'core/attached-media', 'args' => []]])));
        $random = do_blocks(sourcesCarousel(sourcesGallery(sourcesImage(1) . sourcesImage(2) . sourcesImage(3), ['randomOrder' => true])));

        expect(array_column(sourcesSlides($attached), 'label'))->toBe(['1 of 2', '2 of 2'])
            ->and($attached)->toContain('Attached')
            ->and(array_column(sourcesSlides($random), 'label'))->toBe(['1 of 3', '2 of 3', '3 of 3'])
            ->and(substr_count($random, '<img'))->toBe(3);
    });

    it('edge case: a gallery that no carousel holds, or that a slide or a record holds, is as WordPress prints it', function () {
        ($this->record)('One');
        $gallery = sourcesGallery(sourcesImage(1), ['columns' => 2]);
        $alone = do_blocks($gallery);
        $inSlide = do_blocks(sourcesCarousel(sourcesBlock('corex/slide', [], $gallery)));
        $inRecord = do_blocks(sourcesCarousel(sourcesLoop([], ['record' => $gallery])));

        expect($alone)->not->toContain('corex-carousel')
            ->and(sourcesSlides($inSlide))->toHaveCount(1)
            ->and($inSlide)->toContain('columns-2')
            ->and(sourcesSlides($inRecord))->toHaveCount(1)
            ->and($inRecord)->toContain('columns-2');
    });
});

describe('exactly one source', function () {
    it('FR-010: a carousel saved with more than one draws the first', function (Closure $content, string $kept, string $left) {
        ($this->record)('Record');
        $html = do_blocks(sourcesCarousel($content()));

        expect($html)->toContain($kept)
            ->and($html)->not->toContain($left)
            ->and(sourcesSlides($html))->toHaveCount(1)
            ->and(substr_count($html, 'class="corex-carousel__viewport"'))->toBe(1);
    })->with([
        'slides, then a loop' => [fn (): string => sourcesBlock('corex/slide', [], '<!-- wp:html --><p>Slide</p><!-- /wp:html -->') . sourcesLoop(), '<p>Slide</p>', 'cx149 Record'],
        'a loop, then slides' => [fn (): string => sourcesLoop() . sourcesBlock('corex/slide', [], '<!-- wp:html --><p>Slide</p><!-- /wp:html -->'), 'cx149 Record', '<p>Slide</p>'],
        'a gallery, then another' => [fn (): string => sourcesGallery(sourcesImage(1)) . sourcesGallery(sourcesImage(2)), 'Picture 1', 'Picture 2'],
    ]);
});

it('FR-010: a carousel built by hand, whose tree is not as WordPress parses one, is drawn', function (Closure $change, int $slides) {
    ($this->record)('One');
    $tree = parse_blocks(sourcesCarousel(sourcesLoop([], ['before' => sourcesBlock('paragraph', [], '<p>Before</p>')])))[0];

    expect(sourcesSlides(render_block($change($tree))))->toHaveCount($slides);
})->with([
    // WordPress draws a child where `innerContent` has a place for it, so none here.
    'no innerContent' => [static fn (array $tree): array => array_diff_key($tree, ['innerContent' => 1]), 0],
    'an empty innerContent' => [static fn (array $tree): array => ['innerContent' => []] + $tree, 0],
    'more places than blocks' => [static fn (array $tree): array => ['innerContent' => [null, null, null]] + $tree, 1],
    'blocks with no innerBlocks' => [static function (array $tree): array {
        unset($tree['innerBlocks'][0]['innerBlocks'][0]['innerBlocks']);

        return $tree;
    }, 1],
    'a loop with no innerBlocks' => [static function (array $tree): array {
        unset($tree['innerBlocks'][0]['innerBlocks']);
        $tree['innerBlocks'][0]['innerContent'] = ['<div class="wp-block-query"></div>'];

        return $tree;
    }, 0],
]);

describe('FR-013: loading', function () {
    it('the slides in view and the next take WordPress\'s own decision, and the rest are lazy', function () {
        $images = implode('', array_map(static fn (int $n): string => sourcesImage($n), range(1, 6)));
        $slides = implode('', array_map(static fn (int $n): string => sourcesBlock('corex/slide', [], sourcesImage($n)), range(1, 6)));

        expect(sourcesLoading(do_blocks(sourcesCarousel(sourcesGallery($images), ['perView' => 3]))))->toBe([null, null, null, null, 'lazy', 'lazy'])
            ->and(sourcesLoading(do_blocks(sourcesCarousel($slides, ['perView' => 2]))))->toBe([null, null, null, 'lazy', 'lazy', 'lazy'])
            ->and(sourcesLoading(do_blocks(sourcesCarousel(sourcesGallery($images), ['perView' => 6]))))->toBe([null, null, null, null, null, null]);
    });

    it('through the page\'s own content the first slides get the decision they get outside a carousel', function () {
        $page = (int) wp_insert_post(['post_type' => 'page', 'post_title' => 'cx149 page', 'post_status' => 'publish']);
        $GLOBALS['wp_query'] = $GLOBALS['wp_the_query'] = new WP_Query(['page_id' => $page]);
        $gallery = sourcesGallery(implode('', array_map(static fn (int $n): string => sourcesImage($n), range(1, 6))));
        // The page's content, with WordPress's count of the images before it at none.
        $decisions = static function (string $content): array {
            wp_increase_content_media_count(-wp_increase_content_media_count(0));
            wp_high_priority_element_flag(true);
            the_post();
            $tags = new WP_HTML_Tag_Processor(apply_filters('the_content', $content));
            $GLOBALS['wp_query']->rewind_posts();
            $found = [];
            while ($tags->next_tag('IMG')) {
                $found[] = [$tags->get_attribute('loading'), $tags->get_attribute('fetchpriority')];
            }

            return $found;
        };
        $alone = $decisions($gallery);
        $inCarousel = $decisions(sourcesCarousel($gallery));

        expect($alone[0])->toBe([null, 'high'])
            ->and(array_slice($inCarousel, 0, 2))->toBe(array_slice($alone, 0, 2))
            ->and(array_slice($inCarousel, 2))->toBe(array_fill(0, 4, ['lazy', null]));
    });

    it('a record past the next is lazy whatever WordPress decided for its picture', function () {
        foreach (['One', 'Two', 'Three'] as $title) {
            set_post_thumbnail(($this->record)($title), ($this->upload)());
        }
        // The first images of a page's own loop are not lazy: WordPress's decision, made as each is printed.
        $first = static fn (array $attributes): array => ['fetchpriority' => 'high'] + array_diff_key($attributes, ['loading' => 1]);
        add_filter('wp_get_loading_optimization_attributes', $first);
        $html = do_blocks(sourcesCarousel(sourcesLoop([], ['record' => '<!-- wp:post-featured-image /-->', 'after' => sourcesImage(9)])));
        remove_filter('wp_get_loading_optimization_attributes', $first);

        // The image after the row is not in it.
        expect(sourcesLoading($html))->toBe([null, null, 'lazy', null])
            ->and(substr_count($html, 'fetchpriority="high"'))->toBe(2);
    });

    it('a lazy image keeps its space, and one whose size is not known is left to WordPress', function () {
        $id = ($this->upload)();
        $known = sourcesBlock('image', ['id' => $id], '<figure class="wp-block-image"><img src="' . wp_get_attachment_url($id) . '" alt="" class="wp-image-' . $id . '"/></figure>');
        $unknown = sourcesBlock('image', [], '<figure class="wp-block-image"><img src="https://example.test/a.jpg" alt=""/></figure>');
        $html = do_blocks(sourcesCarousel(sourcesGallery(sourcesImage(1) . sourcesImage(2) . $known . $unknown)));
        $page = sourcesPage($html);
        $third = $page->query('//img')->item(2);

        expect(sourcesLoading($html))->toBe([null, null, 'lazy', null])
            ->and([$third->getAttribute('width'), $third->getAttribute('height')])->toBe(['1200', '600']);
    });

    it('a site that turned lazy loading off keeps it off', function () {
        add_filter('wp_lazy_loading_enabled', '__return_false');
        $html = do_blocks(sourcesCarousel(sourcesGallery(sourcesImage(1) . sourcesImage(2) . sourcesImage(3))));
        remove_filter('wp_lazy_loading_enabled', '__return_false');

        expect(sourcesLoading($html))->toBe([null, null, null]);
    });
});
