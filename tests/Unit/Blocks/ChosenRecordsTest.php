<?php

/**
 * Unit tests for the Query Loop of chosen records (spec 149, FR-001, FR-003, FR-004, FR-006): which ids
 * are used, what the query becomes, and which queries are left alone. What WordPress then lists is
 * `tests/Integration/Blocks/ChosenRecordsTest.php`.
 *
 * @package Corex\Tests\Unit\Blocks
 */

declare(strict_types=1);

use Brain\Monkey\Actions;
use Brain\Monkey\Filters;
use Brain\Monkey\Functions;
use Corex\Blocks\ChosenRecords\ChosenRecords;
use Corex\Blocks\ChosenRecords\ChosenRecordsQuery;

function chosenRecordsQuery(): ChosenRecordsQuery
{
    return new ChosenRecordsQuery(new ChosenRecords());
}

/** A block inside a Query Loop, as far as the filter reads it. */
function insideLoop(array $query): object
{
    return (object) ['context' => ['query' => $query]];
}

beforeEach(function () {
    Functions\when('is_post_type_viewable')->alias(static fn (string $type): bool => $type !== 'gone');
});

it('FR-003: lists the chosen ids in the chosen order, published only, and drops every other query key', function () {
    $core = [
        'post_type'      => 'post',
        'order'          => 'ASC',
        'orderby'        => 'title',
        'post__not_in'   => [9],
        'post__in'       => [1, 2],
        'post_parent__in' => [4],
        'tax_query'      => [['taxonomy' => 'category', 'terms' => [3]]],
        'author__in'     => [2],
        'author'         => 2,
        's'              => 'needle',
        'offset'         => 5,
        'posts_per_page' => 2,
    ];

    $query = chosenRecordsQuery()->onPage($core, insideLoop(['postType' => 'post', 'corexChosen' => [9, 3, 7]]));

    expect($query)->toEqual([
        'post_type'           => 'post',
        'post__in'            => [9, 3, 7],
        'orderby'             => 'post__in',
        'posts_per_page'      => 100,
        'post_status'         => 'publish',
        'has_password'        => false,
        'ignore_sticky_posts' => true,
        'corex_chosen_records' => true,
    ]);
});

it('FR-003: keeps a restriction that is not the loop\'s own, such as another plugin\'s meta query', function () {
    $query = chosenRecordsQuery()->onPage(
        ['post_type' => 'post', 'meta_query' => [['key' => 'members_only', 'compare' => 'NOT EXISTS']]],
        insideLoop(['corexChosen' => [3]]),
    );

    expect($query['meta_query'])->toBe([['key' => 'members_only', 'compare' => 'NOT EXISTS']]);
});

it('FR-003: an empty choice, one that is no list, or a post type that is gone lists nothing', function (array $loop) {
    expect(chosenRecordsQuery()->onPage(['post_type' => 'post'], insideLoop($loop))['post__in'])->toBe([0]);
})->with([
    'nothing chosen'   => [['corexChosen' => []]],
    'null'             => [['corexChosen' => null]],
    'a string'         => [['corexChosen' => '3,4']],
    'no usable id'     => [['corexChosen' => ['x', 0, -4, [5], 1.5, true]]],
    'the type is gone' => [['postType' => 'gone', 'corexChosen' => [3]]],
]);

it('FR-003: ids are whole numbers, once each, a hundred at most, the first ones', function () {
    $ids = (new ChosenRecords())->ids(array_merge(['12', 12, ' 13', '014', '7'], range(100, 300)));

    expect($ids)->toHaveCount(ChosenRecords::LIMIT)
        ->and(array_slice($ids, 0, 4))->toBe([12, 7, 100, 101]);
});

it('FR-003: leaves a Query Loop with no chosen records as it is', function (object $block) {
    $core = ['post_type' => 'post', 'order' => 'DESC', 'offset' => 3];

    expect(chosenRecordsQuery()->onPage($core, $block))->toBe($core);
})->with([
    'a Query Loop'       => [insideLoop(['postType' => 'post', 'perPage' => 3])],
    'no loop around it'  => [(object) ['context' => []]],
]);

it('FR-006: a filter may change the ids, given the post type and the block; what it returns is cleaned too', function () {
    $block = insideLoop(['postType' => 'story', 'corexChosen' => [5, 6]]);
    Filters\expectApplied('corex_chosen_records')->once()->with([5, 6], 'story', $block)->andReturn(['15', 'x', 16, 15]);

    expect(chosenRecordsQuery()->onPage(['post_type' => 'story'], $block)['post__in'])->toBe([15, 16]);
});

it('FR-003, FR-006: a filter that returns none, or no list, lists nothing', function (mixed $returned) {
    Filters\expectApplied('corex_chosen_records')->once()->andReturn($returned);

    expect(chosenRecordsQuery()->onPage(['post_type' => 'post'], insideLoop(['corexChosen' => [5]]))['post__in'])->toBe([0]);
})->with(['none' => [[]], 'false' => [false]]);

it('FR-003: a loop with chosen records never lists the page\'s own query', function () {
    $own = ['query' => ['inherit' => true]];

    expect(chosenRecordsQuery()->ownQuery(['query' => ['inherit' => true, 'corexChosen' => [5]], 'queryId' => 1]))
        ->toBe(['query' => ['inherit' => false, 'corexChosen' => [5]], 'queryId' => 1])
        ->and(chosenRecordsQuery()->ownQuery($own))->toBe($own)
        ->and(chosenRecordsQuery()->ownQuery([]))->toBe([]);
});

it('FR-004: listens to every REST post type once REST starts, and to one registered after that', function () {
    Functions\when('get_post_types')->alias(static fn (array $args): array => $args === ['show_in_rest' => true] ? ['post', 'story'] : []);
    $query = chosenRecordsQuery();

    $query->register();
    expect(Actions\has('rest_api_init', [$query, 'listenToRest']))->not->toBeFalse()
        ->and(Filters\has('rest_post_query', [$query, 'onRest']))->toBeFalse();

    $query->listenToRest();
    $query->listenToRestType('late');
    expect(Filters\has('rest_post_query', [$query, 'onRest']))->toBe(5)
        ->and(Filters\has('rest_story_query', [$query, 'onRest']))->toBe(5)
        ->and(Filters\has('rest_late_query', [$query, 'onRest']))->toBe(5)
        ->and(Actions\has('registered_post_type', [$query, 'listenToRestType']))->not->toBeFalse();
});
