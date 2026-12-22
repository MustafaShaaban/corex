<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

use Corex\Blocks\BlockRenderer;

/**
 * Renders a page hero: an optional eyebrow, a prominent heading, a subheadline, one or two actions and an optional
 * picture. Text fields are edited inline with RichText (spec 029) so they may carry safe inline HTML
 * (wp_kses_post). With no title and nothing in its slot it renders nothing.
 *
<<<<<<< HEAD
 * Spec 136 slice 9 (User Story 7, FR-050 to FR-057; designs D-3 and D-3a) gives it settings, each with today's
 * drawing as its default: the picture beside the text (Split) and not behind it, the text at the start of the line,
 * a scrim over the picture, a second action, a video over the picture, which is then its poster ({@see HeroVideo}),
 * and a slot that holds a site's own blocks in place of the title and the subheadline. A hero that uses one takes
 * the visitor kit's look, by the class `corex-hero--kit`; one that uses none prints the markup it always did.
=======
 * Spec 136 slice 9a (User Story 7, FR-050 to FR-054, FR-057; designs D-3 and D-3a) gives it settings, each with
 * today's drawing as its default: the picture beside the text (Split) and not behind it, the text at the start of
 * the line, a scrim over the picture, a second action, and a slot that holds a site's own blocks in place of the
 * title and the subheadline. A hero that uses one takes the visitor kit's look, by the class `corex-hero--kit`;
 * one that uses none prints the markup it always did.
>>>>>>> origin/main
 *
 * Under a scrim the hero is the dark band, by the class and the sheet a Group has for it ({@see BlockStyles}), so
 * the text, the actions and what the slot holds take the band's colours. The style sheet has a plain pair of
 * colours for a theme that cannot draw the bands.
 */
final class HeroRenderer implements BlockRenderer
{
    private const SCRIMS = ['light', 'medium', 'strong'];

    /** What the second action can be, and the classes of each: the kit's outline button, and its text link. */
    private const SECOND_ACTIONS = [
        'outline' => 'wp-element-button is-style-corex-secondary corex-hero__second',
        'link'    => 'corex-hero__link',
    ];

    public function __construct(
        private readonly HeroImage $image,
        private readonly InnerContent $inner,
        private readonly BlockStyles $styles,
<<<<<<< HEAD
        private readonly HeroVideo $video,
=======
>>>>>>> origin/main
    ) {
    }

    /**
     * @param array<string,mixed> $attributes
     */
    public function render(array $attributes, string $content, object $block): string
    {
        $slot  = $this->slot($content, $block);
        $words = $slot === '' ? $this->headline($attributes) : $slot;

        if ($words === '') {
            return '';
        }

        $image   = $attributes['image'] ?? null;
        $isSplit = ($attributes['layout'] ?? '') === 'split';
        $isStart = ! $isSplit && ($attributes['textAlign'] ?? '') === 'start';
        $scrim   = $isSplit ? '' : $this->scrim($attributes, $image);
        $second  = $this->choice($attributes['secondStyle'] ?? '', array_keys(self::SECOND_ACTIONS));
<<<<<<< HEAD
        $video   = $this->video($attributes, $image);
        $isKit   = $isSplit || $isStart || $scrim !== '' || $second !== '' || $video !== '' || $slot !== '';
=======
        $isKit   = $isSplit || $isStart || $scrim !== '' || $second !== '' || $slot !== '';
>>>>>>> origin/main

        $text = '<div class="corex-hero__inner">' . $this->eyebrow($attributes) . $words
            . ($isKit ? $this->actions($attributes, $second) : $this->cta($attributes, 'corex-hero__cta'))
            . '</div>';

        return sprintf(
<<<<<<< HEAD
            '<section class="%s"%s>%s</section>',
=======
            '<section class="%s">%s</section>',
>>>>>>> origin/main
            esc_attr(implode(' ', array_filter([
                'corex-hero',
                $isKit ? 'corex-hero--kit' : '',
                $isSplit ? 'corex-hero--split' : '',
                $isStart ? 'corex-hero--start' : '',
                $scrim !== '' ? 'corex-hero--scrim' : '',
<<<<<<< HEAD
                $video !== '' && ! $isSplit ? 'corex-hero--video' : '',
                $scrim !== '' && $this->styles->loadBands() ? 'is-style-corex-band-dark' : '',
            ]))),
            $video,
=======
                $scrim !== '' && $this->styles->loadBands() ? 'is-style-corex-band-dark' : '',
            ]))),
>>>>>>> origin/main
            $isSplit
                ? '<div class="corex-hero__split">' . $text . $this->frame($image) . '</div>'
                : $this->image->behind($image) . $this->scrimLayer($scrim) . $text,
        );
    }
<<<<<<< HEAD

    /**
     * The video's addresses as attributes, its script loaded; '' for none, and with no picture to be its poster
     * (FR-055).
     *
     * @param array<string,mixed> $attributes
     */
    private function video(array $attributes, mixed $image): string
    {
        $data = $this->image->isChosen($image) ? $this->video->data($attributes) : '';

        if ($data !== '') {
            $this->video->loadScript();
        }

        return $data;
    }

    /** What the blocks in the slot drew, in its element; '' when they drew nothing (FR-057). */
    private function slot(string $content, object $block): string
    {
        return $this->inner->holdsBlocks($block) && ! $this->inner->isBlank($content)
            ? '<div class="corex-hero__slot">' . $content . '</div>'
            : '';
    }

=======

    /** What the blocks in the slot drew, in its element; '' when they drew nothing (FR-057). */
    private function slot(string $content, object $block): string
    {
        return $this->inner->holdsBlocks($block) && ! $this->inner->isBlank($content)
            ? '<div class="corex-hero__slot">' . $content . '</div>'
            : '';
    }

>>>>>>> origin/main
    /**
     * The title and the text under it; '' with no title.
     *
     * @param array<string,mixed> $attributes
     */
    private function headline(array $attributes): string
    {
        $title    = trim((string) ($attributes['title'] ?? ''));
        $subtitle = trim((string) ($attributes['subtitle'] ?? ''));

        if ($title === '') {
            return '';
        }

        $html = sprintf(
            '<h%1$d class="corex-hero__title">%2$s</h%1$d>',
            $this->headingLevel($attributes['level'] ?? 2),
            wp_kses_post($title),
        );

        return $subtitle === ''
            ? $html
            : $html . sprintf('<p class="corex-hero__subtitle">%s</p>', wp_kses_post($subtitle));
    }

    /**
     * @param array<string,mixed> $attributes
     */
    private function eyebrow(array $attributes): string
    {
        $eyebrow = trim((string) ($attributes['eyebrow'] ?? ''));

        return $eyebrow === '' ? '' : sprintf('<p class="corex-hero__eyebrow">%s</p>', wp_kses_post($eyebrow));
    }

    /**
     * The row of actions of a hero with the kit's look; '' when neither is drawn.
     *
     * @param array<string,mixed> $attributes
     */
    private function actions(array $attributes, string $second): string
    {
        $actions = $this->cta($attributes, 'wp-element-button corex-hero__cta')
            . ($second === '' ? '' : $this->link(
                self::SECOND_ACTIONS[$second],
                $attributes['secondUrl'] ?? '',
                esc_html(trim((string) ($attributes['secondText'] ?? ''))),
            ));

        return $actions === '' ? '' : '<div class="corex-hero__actions">' . $actions . '</div>';
    }

    /**
     * @param array<string,mixed> $attributes
     */
    private function cta(array $attributes, string $class): string
    {
        $text = trim((string) ($attributes['ctaText'] ?? ''));

        return $text === '' ? '' : $this->link($class, $attributes['ctaUrl'] ?? '', wp_kses_post($text));
    }

    /** An action; '' unless it has words and an address a link may have (FR-051). `$words` are safe HTML. */
    private function link(string $class, mixed $url, string $words): string
    {
        $url = esc_url(trim((string) $url));

        return $url === '' || $words === ''
            ? ''
            : sprintf('<a class="%s" href="%s">%s</a>', esc_attr($class), $url, $words);
    }
<<<<<<< HEAD

    /** The picture in its frame, beside the text; '' with no picture. */
    private function frame(mixed $image): string
    {
        $picture = $this->image->beside($image);

        return $picture === '' ? '' : '<div class="corex-hero__media">' . $picture . '</div>';
    }

=======

    /** The picture in its frame, beside the text; '' with no picture. */
    private function frame(mixed $image): string
    {
        $picture = $this->image->beside($image);

        return $picture === '' ? '' : '<div class="corex-hero__media">' . $picture . '</div>';
    }

>>>>>>> origin/main
    /**
     * How strong the scrim is; '' for none, and with no picture for it to cover (FR-054).
     *
     * @param array<string,mixed> $attributes
     */
    private function scrim(array $attributes, mixed $image): string
    {
        return $this->image->isChosen($image) ? $this->choice($attributes['scrim'] ?? '', self::SCRIMS) : '';
    }

    private function scrimLayer(string $scrim): string
    {
        return $scrim === '' ? '' : sprintf('<div class="corex-hero__scrim corex-hero__scrim--%s"></div>', esc_attr($scrim));
    }

    /**
     * A setting's value when it is one of these, '' for any other.
     *
     * @param list<string> $known
     */
    private function choice(mixed $value, array $known): string
    {
        return is_string($value) && in_array($value, $known, true) ? $value : '';
    }

    private function headingLevel(mixed $level): int
    {
        $level = (int) $level;

        return ($level >= 1 && $level <= 6) ? $level : 2;
    }
}
