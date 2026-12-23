<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\AdminUi\Search;

defined('ABSPATH') || exit;

use Corex\Config\Submissions\SubmissionsNotRead;

/**
 * What the search in the CoreX top bar adds to WordPress's command palette (spec 133, FR-021):
 * settings, forms, guides and submissions. The screens are in the palette already, since WordPress
 * lists every page of its menu there that the person may open.
 */
final class AdminSearch
{
    public const SHORTEST_QUERY = 2;

    private const AT_MOST_OF_A_KIND = 6;

    /** @param list<SearchSource> $sources */
    public function __construct(private readonly array $sources)
    {
    }

    /** @return list<array{id:string,label:string,url:string}> */
    public function find(string $query): array
    {
        $query = trim($query);
        if (mb_strlen($query) < self::SHORTEST_QUERY) {
            return [];
        }

        $found = [];
        foreach ($this->sources as $source) {
            try {
                $results = array_slice($source->find($query), 0, self::AT_MOST_OF_A_KIND);
            } catch (SubmissionsNotRead) {
                // Submissions that cannot be read do not hide the settings, forms and guides that were found.
                continue;
            }
            foreach ($results as $result) {
                $found[] = $result->toArray();
            }
        }

        /**
         * Filters what the search in the CoreX top bar found, besides the admin's screens.
         *
         * Whoever adds a result answers for it: it is shown to the person signed in as it is, so add
         * only what they may open. An entry without all three texts is left out.
         *
         * @param list<array{id:string,label:string,url:string}> $found `id` is the result's own among
         *        all results and holds nothing personal, since WordPress remembers which were used.
         * @param string                                         $query what was typed, at least two characters
         */
        $filtered = apply_filters('corex_admin_search_results', $found, $query);

        return array_values(array_filter(is_array($filtered) ? $filtered : $found, self::isResult(...)));
    }

    private static function isResult(mixed $entry): bool
    {
        foreach (['id', 'label', 'url'] as $part) {
            if (! is_array($entry) || ! is_string($entry[$part] ?? null) || $entry[$part] === '') {
                return false;
            }
        }

        return true;
    }
}
