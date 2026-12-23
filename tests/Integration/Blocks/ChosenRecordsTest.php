<?php

/**
 * A Query Loop of chosen records on real WordPress (spec 149, User Story 1, FR-003 to FR-006): what the
 * page lists, what the editor's REST request answers, and that neither shows a record WordPress would not.
 *
 * @package Corex\Tests\Integration\Blocks
 */

declare(strict_types=1);

use Corex\Boot;
use Corex\Tests\Support\CreatedPosts;
use Corex\Tests\Support\SavedOption;
use Corex\Ui\Blocks\MegaMenuArea;

/** @param array<string,mixed> $query */
function chosenLoop(array $query, int $queryId = 71, string $more = ''): string
{
    $attributes = serialize_block_attributes([
        'queryId' => $queryId,
        'query'   => $query + ['postType' => 'post', 'perPage' => 2, 'offset' => 1, 'order' => 'desc', 'orderBy' => 'date', 'inherit' => false],
    ]);

    return "<!-- wp:query {$attributes} --><div class=\"wp-block-query\">"
        . '<!-- wp:post-template --><!-- wp:post-title /--><!-- /wp:post-template -->' . $more
        . '<!-- wp:query-no-results --><!-- wp:paragraph --><p>Nothing here</p><!-- /wp:paragraph --><!-- /wp:query-no-results -->'
        . '</div><!-- /wp:query -->';
}

/** @return list<string> The titles the markup lists, in order. */
function listedTitles(string $markup): array
{
    preg_match_all('/<h2[^>]*wp-block-post-title[^>]*>(.*?)<\/h2>/s', $markup, $found);

    return array_map('trim', $found[1]);
}

/**
 * What the REST collection answers, as the editor's canvas asks it.
 *
 * @param array<string,mixed> $params
 * @return list<int>
 */
function restIds(array $params, string $route = '/wp/v2/posts'): array
{
    $request = new WP_REST_Request('GET', $route);
    $request->set_query_params($params);
    $response = rest_do_request($request);
    expect($response->get_status())->toBe(200);

    return array_column($response->get_data(), 'id');
}

beforeEach(function () {
    // A REST list leaves its last record as the global post, which later tests would then meet.
    $this->globalPost = $GLOBALS['post'] ?? null;
    Boot::app();
    $this->created = CreatedPosts::watch('post', 'page', 'wp_block', 'wp_template_part', 'chosen_late', 'chosen_hidden');
    $this->sticky = get_option('sticky_posts');
    $this->user = get_current_user_id();
    wp_set_current_user(0);
    $this->record = function (string $title, array $fields = []): int {
        static $day = 1;

        return (int) wp_insert_post($fields + [
            'post_title' => $title, 'post_status' => 'publish', 'post_type' => 'post', 'post_date' => sprintf('2020-01-%02d 00:00:00', $day++),
        ]);
    };
    $this->one = ($this->record)('One');
    $this->two = ($this->record)('Two');
    $this->three = ($this->record)('Three');
    $this->asEditor = static fn () => wp_set_current_user((int) get_users(['role' => 'administrator', 'number' => 1, 'fields' => 'ID'])[0]);
});

afterEach(function () {
    $GLOBALS['post'] = $this->globalPost;
    wp_set_current_user($this->user);
    $this->created->delete();
    SavedOption::restore('sticky_posts', $this->sticky);
    unregister_post_type('chosen_late');
    unregister_post_type('chosen_hidden');
    remove_all_filters('corex_chosen_records');
});

it('FR-003: the page lists the chosen records in the chosen order, whatever else the query says', function () {
    $markup = do_blocks(chosenLoop([
        'corexChosen' => [$this->two, $this->three, $this->one],
        'search' => 'no such word', 'exclude' => [$this->two], 'author' => '99999', 'taxQuery' => ['include' => ['category' => [99999]]],
    ]));

    expect(listedTitles($markup))->toBe(['Two', 'Three', 'One'])
        ->and($markup)->not->toContain('Nothing here');
});

it('FR-003, FR-004: the page and the editor\'s request list the same records in the same order', function () {
    $chosen = [$this->three, $this->one, $this->two];
    ($this->asEditor)();

    $canvas = restIds(['context' => 'edit', 'offset' => 1, 'order' => 'desc', 'orderby' => 'id', 'per_page' => 2, 'sticky' => false, 'corexChosen' => $chosen]);

    expect($canvas)->toBe($chosen)
        ->and(listedTitles(do_blocks(chosenLoop(['corexChosen' => $chosen]))))->toBe(array_map(get_the_title(...), $chosen));
});

it('FR-003, FR-005: a record that is not published, was deleted, is trashed, has a password or is of another type is left out', function () {
    $page = ($this->record)('A page', ['post_type' => 'page']);
    $deleted = ($this->record)('Deleted');
    wp_delete_post($deleted, true);
    $trashed = ($this->record)('Trashed');
    wp_trash_post($trashed);
    $chosen = [
        $page, $deleted, $trashed, $this->two,
        ($this->record)('Draft', ['post_status' => 'draft']),
        ($this->record)('Private', ['post_status' => 'private']),
        ($this->record)('Pending', ['post_status' => 'pending']),
        ($this->record)('Scheduled', ['post_status' => 'future', 'post_date' => '2099-01-01 00:00:00']),
        ($this->record)('Locked', ['post_password' => 'secret']),
        $this->two, $this->one,
    ];

    foreach (['a visitor' => static fn () => wp_set_current_user(0), 'an administrator' => $this->asEditor] as $who => $be) {
        $be();
        expect(listedTitles(do_blocks(chosenLoop(['corexChosen' => $chosen]))))->toBe(['Two', 'One'], $who)
            ->and(restIds(['corexChosen' => $chosen]))->toBe([$this->two, $this->one], $who);
    }
    // Asked for by status too, which WordPress lets an administrator do.
    expect(restIds(['corexChosen' => $chosen, 'status' => ['draft', 'private', 'pending', 'future', 'trash']]))->toBe([$this->two, $this->one]);
});

it('FR-004: a visitor cannot use the key to read what the collection refuses', function () {
    $draft = ($this->record)('Draft', ['post_status' => 'draft']);
    $request = new WP_REST_Request('GET', '/wp/v2/posts');

    $request->set_query_params(['corexChosen' => [$draft], 'status' => 'draft']);
    expect(rest_do_request($request)->get_status())->toBe(400);

    $request->set_query_params(['corexChosen' => [$this->one], 'context' => 'edit']);
    expect(rest_do_request($request)->get_status())->toBe(401);
});

it('FR-004: a type that REST does not show stays out of reach, and one registered late is listened to', function () {
    register_post_type('chosen_hidden', ['public' => true, 'show_in_rest' => false]);
    rest_get_server();
    register_post_type('chosen_late', ['public' => true, 'show_in_rest' => true]);
    (new WP_REST_Posts_Controller('chosen_late'))->register_routes();
    $hidden = ($this->record)('Hidden', ['post_type' => 'chosen_hidden']);
    $late = [($this->record)('Late A', ['post_type' => 'chosen_late']), ($this->record)('Late B', ['post_type' => 'chosen_late'])];

    expect(restIds(['corexChosen' => [$hidden]]))->toBe([])
        ->and(restIds(['corexChosen' => [$hidden, ...$late]], '/wp/v2/chosen_late'))->toBe($late);
});

it('FR-004: a request without the key is answered as before', function () {
    ($this->asEditor)();

    expect(restIds(['per_page' => 2, 'include' => [$this->one, $this->two, $this->three], 'orderby' => 'date', 'order' => 'asc']))
        ->toBe([$this->one, $this->two]);
});

it('FR-003: nothing chosen, on the page and in the request, is the loop\'s own "No results"', function () {
    $markup = do_blocks(chosenLoop(['corexChosen' => []]));

    expect(listedTitles($markup))->toBe([])
        ->and($markup)->toContain('Nothing here')
        ->and(restIds(['corexChosen' => [0]]))->toBe([]);
});

it('FR-006: a filter maps the ids on the page and in the request; one that returns none lists none', function () {
    $map = fn (array $ids, string $type): array => $type === 'post' ? array_map(fn (int $id): int => $id === $this->one ? $this->three : $id, $ids) : $ids;
    add_filter('corex_chosen_records', $map, 10, 2);

    expect(listedTitles(do_blocks(chosenLoop(['corexChosen' => [$this->one, $this->two]]))))->toBe(['Three', 'Two'])
        ->and(restIds(['corexChosen' => [$this->one, $this->two]]))->toBe([$this->three, $this->two]);

    add_filter('corex_chosen_records', '__return_empty_array', 20);
    expect(do_blocks(chosenLoop(['corexChosen' => [$this->one]])))->toContain('Nothing here')
        ->and(restIds(['corexChosen' => [$this->one]]))->toBe([]);
});

it('FR-003, FR-004: a record another plugin excludes is left out, wherever it says so', function (string $hook) {
    $exclude = fn (array $query): array => ['post__not_in' => [$this->two]] + $query;
    $listen = [
        'the loop'  => fn () => add_filter('query_loop_block_query_vars', $exclude),
        'REST'      => fn () => add_filter('rest_post_query', $exclude),
        'any query' => fn () => add_action('pre_get_posts', $this->hide = fn (WP_Query $query) => $query->set('post__not_in', [$this->two])),
    ];
    $chosen = ['corexChosen' => [$this->three, $this->two, $this->one]];
    $listen[$hook]();

    try {
        if ($hook !== 'REST') {
            expect(listedTitles(do_blocks(chosenLoop($chosen))))->toBe(['Three', 'One'])
                ->and(do_blocks(chosenLoop(['corexChosen' => [$this->two]])))->toContain('Nothing here');
        }
        if ($hook !== 'the loop') {
            expect(restIds($chosen))->toBe([$this->three, $this->one])
                ->and(restIds(['corexChosen' => [$this->two]]))->toBe([]);
        }
    } finally {
        remove_filter('query_loop_block_query_vars', $exclude);
        remove_filter('rest_post_query', $exclude);
        remove_action('pre_get_posts', $this->hide ?? '__return_null');
    }
})->with(['the loop', 'REST', 'any query']);

it('FR-003: a loop of a type visitors cannot see, or of no one type, lists nothing', function (mixed $type) {
    register_post_type('chosen_hidden', ['public' => false]);
    $hidden = ($this->record)('Hidden', ['post_type' => 'chosen_hidden']);

    expect(do_blocks(chosenLoop(['postType' => $type, 'corexChosen' => [$hidden, $this->one]])))
        ->toContain('Nothing here')->not->toContain('Hidden');
})->with(['chosen_hidden', [['post']], 'gone']);

it('FR-003: a sticky record does not jump in, nor to the front', function () {
    update_option('sticky_posts', [$this->one, $this->three]);

    expect(listedTitles(do_blocks(chosenLoop(['corexChosen' => [$this->two, $this->three]]))))->toBe(['Two', 'Three'])
        ->and(restIds(['corexChosen' => [$this->two, $this->three], 'sticky' => true]))->toBe([$this->two, $this->three]);
});

it('FR-003: several loops on a page each list their own, one nested, and page links have nothing to add', function () {
    $links = '<!-- wp:query-pagination --><!-- wp:query-pagination-previous /--><!-- wp:query-pagination-numbers /--><!-- wp:query-pagination-next /--><!-- /wp:query-pagination -->';
    $markup = do_blocks(
        chosenLoop(['corexChosen' => [$this->one, $this->two, $this->three]], 71, $links)
        . '<!-- wp:group --><div class="wp-block-group">' . chosenLoop(['corexChosen' => [$this->three], 'inherit' => true], 72) . '</div><!-- /wp:group -->',
    );

    expect(listedTitles($markup))->toBe(['One', 'Two', 'Three', 'Three'])
        ->and($markup)->not->toContain('page-numbers')
        ->and($markup)->not->toContain('wp-block-query-pagination-next');
});

it('FR-003: lists them in a synced pattern, a template part and a mega menu panel', function (string $place) {
    $loop = chosenLoop(['corexChosen' => [$this->three, $this->one]]);
    $stored = fn (string $type): int => wp_insert_post(['post_type' => $type, 'post_status' => 'publish', 'post_name' => 'chosen-loop', 'post_title' => 'Chosen', 'post_content' => wp_slash($loop)]);
    if ($place !== 'synced pattern') {
        $part = $stored('wp_template_part');
        wp_set_post_terms($part, get_stylesheet(), 'wp_theme');
        wp_set_post_terms($part, $place === 'mega menu' ? MegaMenuArea::AREA : 'uncategorized', 'wp_template_part_area');
    }

    $markup = do_blocks(match ($place) {
        'synced pattern' => '<!-- wp:block {"ref":' . $stored('wp_block') . '} /-->',
        'template part'  => '<!-- wp:template-part {"slug":"chosen-loop","theme":"' . get_stylesheet() . '"} /-->',
        'mega menu'      => '<!-- wp:navigation --><!-- wp:corex/mega-menu {"label":"More","panel":"chosen-loop"} /--><!-- /wp:navigation -->',
    });

    expect(listedTitles($markup))->toBe(['Three', 'One']);
})->with(['synced pattern', 'template part', 'mega menu']);

it('FR-003: leaves the page\'s own query as it was', function () {
    global $wp_query, $wp_the_query;
    $before = [$wp_query, $wp_the_query, $wp_query->query_vars, $wp_query->posts];

    do_blocks(chosenLoop(['corexChosen' => [$this->one], 'inherit' => true]));

    expect([$wp_query, $wp_the_query, $wp_query->query_vars, $wp_query->posts])->toBe($before);
});

it('VI: a page with no such loop asks the database nothing more', function () {
    global $wpdb;
    $plain = '<!-- wp:paragraph --><p>Plain</p><!-- /wp:paragraph -->';
    do_blocks($plain);
    $before = $wpdb->num_queries;

    do_blocks($plain);

    expect($wpdb->num_queries)->toBe($before);
});
