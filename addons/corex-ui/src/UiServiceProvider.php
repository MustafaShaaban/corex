<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui;

defined('ABSPATH') || exit;

use Corex\Blocks\BlockMap;
use Corex\Blocks\DynamicBlockRegistrar;
use Corex\Blocks\QueryLoopStyles;
use Corex\Container\ContainerInterface;
use Corex\Foundation\ServiceProvider;
use Corex\Support\Config\ConfigInterface;
use Corex\Theme\NavigationBreakpoint;
use Corex\Theme\ThemeWidth;
use Corex\Theme\ThemeWidthSheet;
use Corex\Ui\Blocks\AccordionGroups;
use Corex\Ui\Blocks\AccordionViewScript;
use Corex\Ui\Blocks\BlockStyles;
use Corex\Ui\Blocks\CarouselSizes;
use Corex\Ui\Blocks\CarouselSources;
use Corex\Ui\Blocks\CarouselWidthStyle;
use Corex\Ui\Blocks\CountUp;
use Corex\Ui\Blocks\HeroPriority;
use Corex\Ui\Blocks\HeroVideo;
use Corex\Ui\Blocks\MegaMenuArea;
use Corex\Ui\Blocks\MegaMenuPanels;
use Corex\Ui\Blocks\OwnSizes;
use Corex\Ui\Blocks\PostsProvider;
use Corex\Ui\Blocks\Reveal;
use Corex\Ui\Blocks\RevealAssets;
use Corex\Ui\Blocks\RevealBlocks;
use Corex\Ui\Blocks\TabFragments;
use Corex\Ui\Blocks\TabsViewScript;
use Corex\Ui\Blocks\TabsWaiting;
use Corex\Ui\Blocks\TemplatePartMegaMenuPanels;
use Corex\Ui\Blocks\WpPostsProvider;
use Corex\Ui\Patterns\ActionLinks;
use Corex\Ui\Patterns\PatternLibrary;
use Corex\Ui\Patterns\PatternRegistrar;

/**
 * Boots the Corex UI library: binds the dynamic-block renderers' dependencies,
 * registers the corex/* dynamic blocks through the corex-blocks engine, and (per
 * later stories) the section patterns + the UI manifest. Presentation only.
 */
final class UiServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->container->singleton(PostsProvider::class, WpPostsProvider::class);
        $this->container->singleton(MegaMenuPanels::class, TemplatePartMegaMenuPanels::class);

        // One name per accordion drawn, shared by its items (spec 136, FR-031).
        $this->container->singleton(AccordionGroups::class);

        // One record per request of the tab fragments printed, so each panel's id is unique (spec 136, FR-033).
        $this->container->singleton(TabFragments::class);
        $this->container->singleton(TabsViewScript::class);
        $this->container->singleton(
            TabsWaiting::class,
            static fn (ContainerInterface $c): TabsWaiting => new TabsWaiting(
                $c->make(NavigationBreakpoint::class),
                $c->make(ThemeWidthSheet::class),
                dirname(__DIR__) . '/build/blocks/tabs',
                plugins_url('build/blocks/tabs', dirname(__DIR__) . '/corex-ui.php'),
            ),
        );

        // It knows the galleries being drawn that are a carousel's slides (spec 149, FR-011).
        $this->container->singleton(CarouselSources::class);

        // The carousel's rules for a tablet and a phone, at the theme's own widths (spec 149, FR-020).
        $this->container->singleton(
            CarouselWidthStyle::class,
            static fn (ContainerInterface $c): CarouselWidthStyle => new CarouselWidthStyle(
                $c->make(ThemeWidth::class),
                $c->make(ThemeWidthSheet::class),
                $c->make(CarouselSizes::class),
                dirname(__DIR__) . '/assets/carousel-widths.css',
                plugins_url('assets/carousel-widths.css', dirname(__DIR__) . '/corex-ui.php'),
            ),
        );

        // One turn per page: the first hero with a picture loads it with the page (spec 136, FR-053).
        $this->container->singleton(HeroPriority::class);

        // It keeps the hero's view script for the heroes that have a video (spec 136, FR-056).
        $this->container->singleton(HeroVideo::class);

        $this->container->singleton(
            CountUp::class,
            static fn (): CountUp => new CountUp(
                dirname(__DIR__) . '/build/count-up.asset.php',
                plugins_url('build/count-up.js', dirname(__DIR__) . '/corex-ui.php'),
            ),
        );

        $this->container->singleton(Reveal::class);

        // One count per page of the blocks that ask for its sheet and script (spec 149, FR-051).
        $this->container->singleton(
            RevealAssets::class,
            static fn (ContainerInterface $c): RevealAssets => new RevealAssets(
                dirname(__DIR__) . '/build',
                plugins_url('build', dirname(__DIR__) . '/corex-ui.php'),
                $c->make(RevealBlocks::class),
            ),
        );

        $this->container->singleton(
            UiManifest::class,
            // Block metadata lives under the (case-exact) Blocks/ dir alongside the renderers;
            // BlockMap scans only */block.json, so the .php classes are ignored. The exact case
            // matters on case-sensitive filesystems (Linux/CI).
            static fn (ContainerInterface $c): UiManifest => new UiManifest($c->make(PatternLibrary::class), __DIR__ . '/Blocks'),
        );

        $this->container->singleton(
            ActionLinks::class,
            static fn (ContainerInterface $c): ActionLinks => new ActionLinks(
                $c->make(ConfigInterface::class),
                dirname(__DIR__) . '/assets/action-link.css',
            ),
        );

        $this->container->singleton(
            BlockStyles::class,
            static fn (): BlockStyles => new BlockStyles(
                plugins_url('assets/block-styles.css', dirname(__DIR__) . '/corex-ui.php'),
                plugins_url('assets/section-bands.css', dirname(__DIR__) . '/corex-ui.php'),
            ),
        );
    }

    public function boot(): void
    {
        add_action('init', [$this, 'registerBlocks']);
        add_action('init', [$this, 'registerPatterns']);
        add_action('init', [$this, 'registerBlockStyles']);
        add_action('init', [$this, 'registerCountUp']);
        add_action('init', [$this, 'registerReveal']);
        add_action('enqueue_block_editor_assets', function (): void {
            $this->container->make(RevealAssets::class)->enqueueEditor();
        });

        // Before the blocks are registered: the "Reveal" setting is an attribute of WordPress's blocks too (spec 149, FR-051).
        $this->container->make(Reveal::class)->register();

        // The hero and call-to-action buttons get a real address when drawn, or are not drawn (spec 115).
        $this->container->make(ActionLinks::class)->register();

        // Mega menu panels are template parts of their own area (spec 137, FR-010).
        $this->container->make(MegaMenuArea::class)->register();

        // "Open one at a time": an accordion's items learn its name as block context (spec 136, FR-031).
        $this->container->make(AccordionGroups::class)->register();

        // Before the blocks are registered: only an accordion that always keeps one open loads its script (FR-042).
        $this->container->make(AccordionViewScript::class)->register();

        // Tabs saved in the old shape load no script, as before (spec 136, FR-039).
        $this->container->make(TabsViewScript::class)->register();

        // Until that script arrives, tabs take the room they will have once it has run (spec 136, FR-034a).
        $this->container->make(TabsWaiting::class)->register();

        // A carousel's slides may be the records of a Query Loop or the images of a Gallery (spec 149, FR-010).
        $this->container->make(CarouselSources::class)->register();

        // What a tablet and a phone show of it, without a script (spec 149, FR-020, FR-027).
        $this->container->make(CarouselWidthStyle::class)->register();

        // `corex/posts` is retired: the Query Loop in its place keeps its look (spec 149, FR-007).
        $this->container->make(QueryLoopStyles::class)->add('corex-posts', 'corex/posts');

        // Every page, and every entry of a REST answer, has a first hero (spec 136, FR-053).
        $this->container->make(HeroPriority::class)->register();

        // The pictures CoreX crops keep the sizes it wrote for them (spec 136, FR-043, FR-052).
        $this->container->make(OwnSizes::class)->register();

        // Before the blocks are registered: only a hero with a video loads its script (spec 136, FR-056).
        $this->container->make(HeroVideo::class)->register();
    }

    /**
     * Register the DLS block styles (card/section/empty/striped/secondary/ghost; spec 054 US3) and, under a
     * theme with the CoreX palette roles, the quiet, dark and brass bands (spec 134, DECISIONS #642).
     */
    public function registerBlockStyles(): void
    {
        $this->container->make(BlockStyles::class)->register();
    }

    /**
     * Register the count-up script by its handle, for `corex/stat` and any block of a site's (spec 149, FR-045).
     */
    public function registerCountUp(): void
    {
        $this->container->make(CountUp::class)->register();
    }

    /**
     * Register the sheet and the script of the blocks that reveal; a block that does loads them (spec 149, FR-051).
     */
    public function registerReveal(): void
    {
        $this->container->make(RevealAssets::class)->register();
    }

    /**
     * Register the Corex pattern category and the section patterns.
     */
    public function registerPatterns(): void
    {
        $this->container->make(PatternRegistrar::class)->register();
    }

    /**
     * Discover and register the corex/* dynamic blocks. Each block's view assets are
     * declared in its block.json, so they load only where the block renders.
     */
    public function registerBlocks(): void
    {
        $registrar = $this->container->make(DynamicBlockRegistrar::class);
        $built = dirname(__DIR__) . '/build/blocks';
        $blocksDir = is_dir($built) ? $built : __DIR__ . '/Blocks';

        foreach ($this->container->make(BlockMap::class)->discover($blocksDir) as $block) {
            $registrar->register($block);
        }
    }
}
