<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Drawing;

defined('ABSPATH') || exit;

use Corex\Config\Access\ScreenAccess;
use Corex\Config\Overview\OverviewCard;

/** The frame every card of the Overview is drawn in (spec 133), and the one that says its add-on is off. */
final class OverviewCardMarkup
{
    public function __construct(private readonly ScreenAccess $access)
    {
    }

    /**
     * @param string $body  escaped markup
     * @param string $aside escaped markup at the end of the heading's row
     * @param string $class one more class of the card
     */
    public function card(OverviewCard $card, string $body, string $aside = '', string $class = ''): string
    {
        return '<section class="corex-surface corex-overview__card' . ($class === '' ? '' : ' ' . esc_attr($class)) . '" data-card="'
            . esc_attr($card->key()) . '"><header class="corex-overview__card-head"><h2>' . esc_html($card->title()) . '</h2>'
            . $aside . '</header>' . $body . '</section>';
    }

    /**
     * What a card has nothing to show for, said in a sentence, with where that can be changed.
     *
     * @param string $screen the slug of the screen the link opens; nobody is sent to one they may not open
     * @param string $query  the rest of the address after the slug, e.g. `&tab=login`
     */
    public function nothing(OverviewCard $card, string $sentence, string $screen, string $link, string $query = ''): string
    {
        return $this->card(
            $card,
            '<p class="corex-overview__note">' . esc_html($sentence) . '</p>'
                . $this->screenLink($screen, $link, $query),
        );
    }

    /**
     * A link to a CoreX screen, or nothing for somebody who may not open it.
     *
     * @param string $query the rest of the address after the slug, e.g. `&tab=login`
     */
    public function screenLink(string $screen, string $text, string $query = ''): string
    {
        return $this->access->opens($screen) ? $this->link('admin.php?page=' . $screen . $query, $text) : '';
    }

    /** What a card ends with, on one line while it fits: what it keeps folded and where to go on. */
    public function foot(string ...$parts): string
    {
        $inside = implode('', $parts);

        return $inside === '' ? '' : '<div class="corex-overview__foot">' . $inside . '</div>';
    }

    /** @param string $href inside wp-admin */
    public function link(string $href, string $text): string
    {
        return '<p class="corex-overview__action"><a href="' . esc_url(admin_url($href)) . '">' . esc_html($text) . '</a></p>';
    }
}
