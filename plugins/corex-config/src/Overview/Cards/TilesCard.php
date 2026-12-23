<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Cards;

defined('ABSPATH') || exit;

use Corex\Config\Access\ScreenAccess;
use Corex\Config\Overview\Drawing\OverviewIcon;
use Corex\Config\Overview\Facts\OverviewReading;
use Corex\Config\Overview\OverviewCard;
use Corex\Config\Overview\OverviewTiles;

/**
 * The Overview's first row: four state tiles, each one whole link (spec 118, US-OVR-04; spec 133),
 * and no link for somebody the screen behind it does not open for.
 */
final class TilesCard implements OverviewCard
{
    private const SCREENS = [
        'environment' => 'corex-operations-security',
        'login'       => 'corex-operations-security',
        'addons'      => 'corex-addons',
    ];

    public function __construct(private readonly OverviewTiles $tiles, private readonly ScreenAccess $access)
    {
    }

    public function key(): string
    {
        return 'tiles';
    }

    public function title(): string
    {
        return __('Site state', 'corex');
    }

    public function render(OverviewReading $reading): string
    {
        $cells = '';
        foreach ($this->tiles->build($reading->tiles()) as $tile) {
            $opens  = $this->opens($tile['key']);
            $cells .= '<li><' . ($opens ? 'a href="' . esc_url(admin_url($tile['href'])) . '"' : 'span')
                . ' class="corex-overview__tile is-' . esc_attr($tile['tone']) . '" data-tile="' . esc_attr($tile['key']) . '">'
                . '<span class="corex-overview__tile-label">' . esc_html($tile['label']) . '</span>'
                . '<span class="corex-overview__tile-value">' . OverviewIcon::svg($tile['icon']) . esc_html($tile['value']) . '</span>'
                . ($tile['detail'] === '' ? '' : '<span class="corex-overview__tile-detail">' . esc_html($tile['detail']) . '</span>')
                . '</' . ($opens ? 'a' : 'span') . '></li>';
        }

        return '<ul class="corex-overview__tiles" data-card="tiles" aria-label="' . esc_attr($this->title()) . '">' . $cells . '</ul>';
    }

    private function opens(string $tile): bool
    {
        return isset(self::SCREENS[$tile])
            ? $this->access->opens(self::SCREENS[$tile])
            : current_user_can('view_site_health_checks');
    }
}
