<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\AdminUi\Search;

defined('ABSPATH') || exit;

/** One thing the admin's search found: what it is called, with where it is, and its address. */
final readonly class SearchResult
{
    /** @param string $id Its own among all results, and holds nothing personal: WordPress remembers it. */
    public function __construct(
        public string $id,
        public string $label,
        public string $url,
    ) {
    }

    /** @return array{id:string,label:string,url:string} */
    public function toArray(): array
    {
        return ['id' => $this->id, 'label' => $this->label, 'url' => $this->url];
    }
}
