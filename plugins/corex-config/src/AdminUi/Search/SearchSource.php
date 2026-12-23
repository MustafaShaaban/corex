<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\AdminUi\Search;

defined('ABSPATH') || exit;

/** A part of the CoreX admin that can be searched by name. */
interface SearchSource
{
    /** @return list<SearchResult> what matches, of what the signed-in person may open, and nothing else */
    public function find(string $query): array;
}
