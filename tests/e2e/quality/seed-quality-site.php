<?php

/**
 * Prepares a site for the quality checks (spec 116): `wp eval-file tests/e2e/quality/seed-quality-site.php`.
 *
 * 1. Applies the Company kit at Full, through the setup wizard's own route, as the first
 *    administrator: the request the wizard's Apply button sends, with its confirmation.
 * 2. Gives each theme template the kit does not reach a page that reaches it: `page-account`,
 *    `page-form` and `page-landing` are chosen by a page's slug, `single-corex_project` needs a
 *    project, and `index` renders the posts page, which the kit leaves unset (US-KIT-04).
 * 3. Adds a page whose sections reveal (spec 149, FR-055), for `reveal.spec.js` and the budget.
 *
 * Run once, on CI's WordPress or a scratch site. It refuses a site whose CoreX operations mode is
 * declared `production`, since it creates and changes pages. A second run applies the kit again
 * and leaves the extra pages as they are.
 *
 * No strict_types declaration: WP-CLI's eval-file evaluates the file, where one is a fatal error.
 *
 * @package Corex\Tests\E2E
 */

if (get_option('corex_operations_mode') === 'production') {
    fwrite(STDERR, "This site is in production mode; it is not prepared for the quality checks.\n");
    exit(1);
}

// The plug-ins WordPress ships with are not CoreX, and Hello Dolly prints a random lyric among the
// admin notices, which CoreX's shell shows: a different line on every request would be a new
// finding on every run.
require_once ABSPATH . 'wp-admin/includes/plugin.php';
deactivate_plugins(['hello.php', 'akismet/akismet.php'], true);

$administrators = get_users(['role' => 'administrator', 'number' => 1, 'fields' => 'ID']);
wp_set_current_user((int) ($administrators[0] ?? 0));

$request = new WP_REST_Request('POST', '/corex/v1/setup/apply');
$request->set_param('kit', 'company');
$request->set_param('level', 'full');
$request->set_param('confirm', true);
// The route asks for the REST nonce the admin screen sends; it is made for the user set above.
$request->set_header('X-WP-Nonce', wp_create_nonce('wp_rest'));

$response = rest_do_request($request);

if ($response->get_status() !== 200) {
    fwrite(STDERR, sprintf("The Company kit was not applied: HTTP %d %s\n", $response->get_status(), wp_json_encode($response->get_data())));
    exit(1);
}

fwrite(STDOUT, 'Company kit applied at Full: ' . wp_json_encode($response->get_data()) . "\n");

// A first screen that moves as the page opens and starts at nothing, and sections under it that reveal on scroll.
$group = static fn (string $setting, string $inner): string => sprintf(
    '<!-- wp:group {"className":"quality-reveal","corexReveal":%s,"layout":{"type":"constrained"}} --><div class="wp-block-group quality-reveal">%s</div><!-- /wp:group -->',
    $setting,
    $inner,
);
$words = '<!-- wp:paragraph --><p>' . str_repeat('A section of a page, with enough words to take a few lines. ', 12) . '</p><!-- /wp:paragraph -->';
$reveal = '<!-- wp:html --><style>.quality-reveal { --corex-reveal-opacity-start: 0; }</style><!-- /wp:html -->'
    . $group('{"effect":"rise","open":true}', $words . $words)
    . str_repeat($group('{"effect":"rise"}', $words . $words) . $group('{"effect":"rise","inner":true}', $words . $words), 4);

$pages = [
    'account' => ['Account', '<!-- wp:corex/account /-->'],
    'form'    => ['Form', '<!-- wp:corex/form /-->'],
    'landing' => ['Landing', '<!-- wp:paragraph --><p>A landing page for the quality checks.</p><!-- /wp:paragraph -->'],
    'reveal'  => ['Reveal', $reveal],
];

foreach ($pages as $slug => [$title, $content]) {
    if (get_page_by_path($slug) instanceof WP_Post) {
        continue;
    }

    wp_insert_post(['post_type' => 'page', 'post_status' => 'publish', 'post_name' => $slug, 'post_title' => $title, 'post_content' => $content]);
    fwrite(STDOUT, "Page /{$slug}/ created.\n");
}

if (post_type_exists('corex_project') && get_posts(['post_type' => 'corex_project', 'numberposts' => 1, 'fields' => 'ids']) === []) {
    wp_insert_post([
        'post_type'    => 'corex_project',
        'post_status'  => 'publish',
        'post_name'    => 'quality-project',
        'post_title'   => 'A project',
        'post_content' => '<!-- wp:paragraph --><p>A project for the quality checks.</p><!-- /wp:paragraph -->',
    ]);
    fwrite(STDOUT, "Project /projects/quality-project/ created.\n");
}

// A subscriber, for the refused state of every screen (states.spec.js). A test account on a test
// site, with the password the spec signs in with.
if (! get_user_by('login', 'corex-quality-subscriber')) {
    wp_insert_user([
        'user_login' => 'corex-quality-subscriber',
        'user_email' => 'quality-subscriber@example.test',
        'user_pass'  => 'CorexQuality!subscriber1',
        'role'       => 'subscriber',
    ]);
    fwrite(STDOUT, "Subscriber corex-quality-subscriber created.\n");
}

// Activity, so the Overview's recent activity, the Access audit log and the Insights security card
// are measured with rows in them and not only empty. The subscriber is refused two screens, the
// first twice in the hour, as a person reloading a page they cannot open would be: the audit log
// counts that one entry "2 times, from … to …", and each new entry writes one activity event. A
// second run adds to the counts and nothing else.
$subscriber = get_user_by('login', 'corex-quality-subscriber');

if ($subscriber instanceof WP_User) {
    $auditLog = \Corex\Boot::app()->container()->make(\Corex\Config\Access\AccessAuditLog::class);
    $now      = time();
    $auditLog->record('denied', 'corex-access', $subscriber->ID, $now - 1800);
    $auditLog->record('denied', 'corex-access', $subscriber->ID, $now - 300);
    $auditLog->record('denied', 'corex-settings', $subscriber->ID, $now - 120);
    fwrite(STDOUT, "Three refusals of the subscriber recorded, with their activity events.\n");
}

$blog = get_page_by_path('blog');

if ($blog instanceof WP_Post && (int) get_option('page_for_posts') === 0) {
    update_option('page_for_posts', $blog->ID);
    fwrite(STDOUT, "The Blog page is the posts page.\n");
}

flush_rewrite_rules(false);
