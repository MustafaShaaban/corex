<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\AdminUi\Search;

defined('ABSPATH') || exit;

use Corex\Admin\Frame\ScreenList;
use Corex\Admin\Frame\SearchText;
use Corex\Config\Access\ScreenAccess;
use Corex\Config\Forms\FlowFilterOptions;

/** The site's forms, by name: one built in Forms & Flows opens there, and one defined in code is listed there. */
final class FormsSource implements SearchSource
{
    private const SCREEN = 'corex-forms';

    public function __construct(
        private readonly FlowFilterOptions $forms,
        private readonly ScreenAccess $access,
    ) {
    }

    public function find(string $query): array
    {
        if (! $this->access->opens(self::SCREEN)) {
            return [];
        }

        $found = [];
        foreach ($this->forms->all() as $form) {
            $label = SearchText::under(ScreenList::titleOf('forms'), $form['name']);
            if (SearchText::matches($label, $query)) {
                $found[] = new SearchResult('form-' . ($form['id'] ?: $form['slug']), $label, $this->urlOf($form['id']));
            }
        }

        return $found;
    }

    private function urlOf(int $flowId): string
    {
        return add_query_arg(
            array_filter(['page' => self::SCREEN, 'corex_flow' => (string) $flowId]),
            admin_url('admin.php'),
        );
    }
}
