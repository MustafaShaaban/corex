<?php

/**
 * What the search in the top bar answers (spec 133, FR-021).
 *
 * @package Corex\Tests\Unit\AdminUi
 */

declare(strict_types=1);

use Brain\Monkey\Filters;
use Corex\Admin\Frame\SearchText;
use Corex\Config\AdminUi\Search\AdminSearch;
use Corex\Config\AdminUi\Search\SearchResult;
use Corex\Config\AdminUi\Search\SearchSource;
use Corex\Config\Submissions\SubmissionsNotRead;

/** A part of the admin that finds as many things as it is told to, whatever is typed. */
function sourceFinding(int $many, string $kind = 'form'): SearchSource
{
    return new class ($many, $kind) implements SearchSource {
        public function __construct(private int $many, private string $kind)
        {
        }

        public function find(string $query): array
        {
            return array_map(
                fn (int $n): SearchResult => new SearchResult("{$this->kind}-{$n}", "{$this->kind} {$n}", "https://site.test/{$n}"),
                $this->many === 0 ? [] : range(1, $this->many),
            );
        }
    };
}

it('finds a name by each word typed, in any order and any case', function (string $typed, bool $found) {
    expect(SearchText::matches('Settings > Brand > Admin logo', $typed))->toBe($found);
})->with([
    'part of a word'         => ['log', true],
    'two words out of order' => ['LOGO brand', true],
    'one word that is not there' => ['logo mail', false],
    'spaces only'            => ['   ', false],
]);

it('finds an Arabic name by a word of it', function () {
    expect(SearchText::matches('الإعدادات > البريد', 'البريد'))->toBeTrue();
});

it('asks nothing for one character, which would list half the site', function () {
    expect((new AdminSearch([sourceFinding(3)]))->find(' a '))->toBe([]);
});

it('keeps one kind from filling the list', function () {
    $ids = array_column((new AdminSearch([sourceFinding(40, 'setting'), sourceFinding(1, 'form')]))->find('contact'), 'id');

    expect($ids)->toHaveCount(7)->and(end($ids))->toBe('form-1');
});

it('leaves out submissions that could not be read, and keeps what the others found', function () {
    $broken = new class implements SearchSource {
        public function find(string $query): array
        {
            throw new SubmissionsNotRead('The submissions could not be read.');
        }
    };

    expect(array_column((new AdminSearch([$broken, sourceFinding(1, 'setting')]))->find('contact'), 'id'))->toBe(['setting-1']);
});

it('takes what an add-on found, and leaves out an entry that could not be opened', function () {
    $guide = ['id' => 'guide-1', 'label' => 'Guides > Replying', 'url' => 'https://site.test/guide'];
    Filters\expectApplied('corex_admin_search_results')->once()->with([], 'reply')
        ->andReturn([$guide, ['id' => 'guide-2', 'label' => 'No address'], 'not an entry']);

    expect((new AdminSearch([]))->find('reply'))->toBe([$guide]);
});
