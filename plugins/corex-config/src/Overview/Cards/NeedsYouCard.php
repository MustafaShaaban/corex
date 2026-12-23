<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Cards;

defined('ABSPATH') || exit;

use Corex\Config\Overview\Drawing\OverviewCardMarkup;
use Corex\Config\Overview\Drawing\OverviewIcon;
use Corex\Config\Overview\Facts\NeedsYou;
use Corex\Config\Overview\Facts\OverviewReading;
use Corex\Config\Overview\OverviewCard;

/**
 * What needs the person, the most pressing first, each with the one place that settles it (spec
 * 133, FR-030). A source that could not be read is named, so an empty list is never a guess.
 */
final class NeedsYouCard implements OverviewCard
{
    private const ICONS = [
        NeedsYou::HEALTH    => 'warning',
        NeedsYou::WAITING   => 'inbox',
        NeedsYou::EMAIL     => 'mail',
        NeedsYou::UPDATE    => 'update',
        NeedsYou::CAPTCHA   => 'document',
        NeedsYou::MAIL_FROM => 'mail',
        NeedsYou::LOGIN     => 'shield',
    ];

    public function __construct(private readonly OverviewCardMarkup $markup)
    {
    }

    public function key(): string
    {
        return 'needs';
    }

    public function title(): string
    {
        return __('Needs you', 'corex');
    }

    public function render(OverviewReading $reading): string
    {
        $needs = $reading->needs();
        $items = '';
        foreach ($needs['items'] as $index => $item) {
            $items .= '<li class="is-' . esc_attr($item['tone']) . '" data-need="' . esc_attr($item['key']) . '">'
                . OverviewIcon::svg(self::ICONS[$item['key']] ?? 'warning')
                . '<div><strong>' . esc_html($item['title']) . '</strong>'
                . ($item['detail'] === '' ? '' : '<span class="corex-overview__small">' . esc_html($item['detail']) . '</span>')
                . '<a' . ($index === 0 ? ' class="corex-overview__button"' : '') . ' href="' . esc_url(admin_url($item['href'])) . '">'
                . esc_html($item['link']) . '</a></div></li>';
        }

        $unchecked = $this->unchecked($needs['unchecked']);
        $body      = match (true) {
            $items !== ''     => '<ul class="corex-overview__needs">' . $items . '</ul>',
            $unchecked !== '' => '',
            default           => '<p class="corex-overview__note">' . esc_html__('Nothing needs you right now.', 'corex') . '</p>',
        };

        return $this->markup->card($this, $body . $unchecked, '', 'corex-overview__needs-you');
    }

    /** @param list<array{key:string,name:string}> $sources */
    private function unchecked(array $sources): string
    {
        return $sources === [] ? '' : '<p class="corex-overview__small corex-overview__unchecked">' . esc_html(sprintf(
            /* translators: %s: what could not be read, one or several, e.g. Site health, Email. */
            __('Could not check: %s.', 'corex'),
            wp_sprintf('%l', array_column($sources, 'name')),
        )) . '</p>';
    }
}
