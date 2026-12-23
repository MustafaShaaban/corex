<?php

/**
 * @package Corex\Guides
 */

declare(strict_types=1);

namespace Corex\Guides;

defined('ABSPATH') || exit;

use Corex\Admin\Frame\ScreenList;
use Corex\Admin\Frame\SearchText;

/**
 * Puts the guides in the search of the CoreX top bar (spec 133, FR-021): a guide is found by its title
 * and by everything it says, as on the Guides screen, and only by a person it is written for.
 */
final class GuideSearch
{
    private const AT_MOST = 6;

    public function __construct(private readonly GuideRegistry $guides)
    {
    }

    public function register(): void
    {
        add_filter('corex_admin_search_results', [$this, 'add'], 10, 2);
    }

    /**
     * @param list<array{id:string,label:string,url:string}> $found
     *
     * @return list<array{id:string,label:string,url:string}>
     */
    public function add(array $found, string $query): array
    {
        // A common word is in most guides, so one with it in its title comes first.
        $titled = $told = [];
        foreach ($this->guides->available() as $guide) {
            if (SearchText::matches($guide->title, $query)) {
                $titled[] = $guide;
            } elseif (SearchText::matches($guide->searchText(), $query)) {
                $told[] = $guide;
            }
        }

        foreach (array_slice([...$titled, ...$told], 0, self::AT_MOST) as $guide) {
            $found[] = [
                'id'    => 'guide-' . $guide->id,
                'label' => SearchText::under(ScreenList::titleOf('guides'), $guide->title),
                'url'   => add_query_arg('page', 'corex-guides', admin_url('admin.php')) . '#guide-' . $guide->id,
            ];
        }

        return $found;
    }
}
