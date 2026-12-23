<?php

/**
 * The frame around a CoreX screen: the rail, the top bar and the skip link (spec 133, FR-010 to
 * FR-016).
 *
 * @package Corex\Tests\Unit\Admin
 */

declare(strict_types=1);

use Brain\Monkey\Filters;
use Brain\Monkey\Functions;
use Corex\Admin\AdminPage;
use Corex\Admin\Frame\FrameSignals;
use Corex\Admin\Frame\ModeBadge;
use Corex\Admin\Frame\OpenScreens;
use Corex\Admin\Frame\Rail;
use Corex\Admin\Frame\ScreenList;
use Corex\Admin\Frame\TopBar;

beforeEach(function () {
    foreach (['__', '_x', 'esc_attr', 'esc_attr__', 'esc_html', 'esc_html__', 'esc_url'] as $escape) {
        Functions\when($escape)->returnArg();
    }
    Functions\when('_n')->alias(static fn (string $one, string $many, int $count): string => $count === 1 ? $one : $many);
    Functions\when('number_format_i18n')->alias(static fn (int $number): string => number_format($number));
    Functions\when('wp_strip_all_tags')->alias(static fn (string $text): string => trim(strip_tags($text)));
    Functions\when('admin_url')->alias(static fn (string $path = ''): string => 'http://example.test/wp-admin/' . $path);
});

afterEach(function () {
    unset($GLOBALS['submenu'], $GLOBALS['menu'], $GLOBALS['plugin_page'], $GLOBALS['_wp_real_parent_file'], $GLOBALS['title']);
});

function openedAt(string $address, array $submenu, string $parent = 'corex-settings'): void
{
    $GLOBALS['plugin_page'] = $address;
    $GLOBALS['submenu']     = [$parent => $submenu];
}

function signals(array $counts = [], ?ModeBadge $mode = null, string $bell = ''): FrameSignals
{
    return new class ($counts, $mode, $bell) implements FrameSignals {
        public function __construct(private array $counts, private ?ModeBadge $mode, private string $bell)
        {
        }

        public function unreadOn(string $slug): int
        {
            return $this->counts[$slug] ?? 0;
        }

        public function mode(): ?ModeBadge
        {
            return $this->mode;
        }

        public function bell(): string
        {
            return $this->bell;
        }
    };
}

function framedWith(FrameSignals $signals): AdminPage
{
    return new AdminPage(
        rail: new Rail(new ScreenList(), new OpenScreens(), $signals),
        bar: new TopBar($signals),
    );
}

/** @return list<string> the addresses in the rail, top to bottom */
function railAddresses(string $html): array
{
    preg_match_all('/corex-admin__nav-item[^>]*page=([a-z-]+)/', $html, $found);

    return $found[1];
}

it('lists the open screens by the map, not by the submenu\'s order (FR-010)', function () {
    openedAt('corex-forms', [
        ['Overview', 'cap', 'corex-settings'],
        ['Settings', 'cap', 'corex-settings-config'],
        ['Forms & Flows', 'cap', 'corex-forms'],
        ['Submissions', 'cap', 'corex-submissions'],
    ]);

    $html = (new AdminPage())->open('forms', 'Forms', '');

    expect(railAddresses($html))->toBe(['corex-settings', 'corex-submissions', 'corex-forms', 'corex-settings-config'])
        ->and($html)->toContain('role="group" aria-labelledby="corex-rail-work"')
        ->and($html)->toContain('id="corex-rail-work">Work</p>')
        ->and($html)->toContain('>Inbox</span>')
        ->and($html)->not->toContain('Submissions')
        ->and($html)->not->toContain('corex-rail-insights');
});

it('lists no screen for a person whose menu holds none (FR-010, FR-011)', function () {
    $GLOBALS['menu']    = [['Posts', 'edit_posts', 'edit.php']];
    $GLOBALS['submenu'] = ['edit.php' => [['All posts', 'edit_posts', 'edit.php']]];

    expect((new AdminPage())->open('option-page', 'Bakery hours', ''))->not->toContain('corex-admin__nav-item');
});

it('links a list of records placed in the menu to its own address', function () {
    Functions\when('get_plugin_page_hook')->justReturn(null);
    openedAt('corex-settings', [
        ['Overview', 'cap', 'corex-settings'],
        ['Menus', 'cap', 'edit.php?post_type=bakery_menu'],
    ]);

    expect((new AdminPage())->open('overview', 'Overview', ''))
        ->toContain('href="http://example.test/wp-admin/edit.php?post_type=bakery_menu"');
});

it('links an address of another site placed in the menu as it is', function () {
    openedAt('corex-settings', [
        ['Overview', 'cap', 'corex-settings'],
        ['Order printer', 'cap', 'https://printer.example.test/queue.php'],
    ]);

    expect((new AdminPage())->open('overview', 'Overview', ''))
        ->toContain('href="https://printer.example.test/queue.php"');
});

it('names the group a client put its page in above that page\'s heading, and More for one it placed nowhere', function () {
    Filters\expectApplied('corex_admin_screens')->andReturnUsing(static fn (array $screens): array => $screens + [
        'bakery-hours' => ['group' => 'work', 'icon' => 'data', 'order' => 70],
    ]);
    $submenu = [['Overview', 'cap', 'corex-settings'], ['Hours', 'cap', 'bakery-hours'], ['Suppliers', 'cap', 'bakery-suppliers']];

    openedAt('bakery-hours', $submenu);
    expect((new AdminPage())->open('option-page', 'Hours', ''))->toContain('<p class="corex-admin__eyebrow">Work</p>');

    openedAt('bakery-suppliers', $submenu);
    expect((new AdminPage())->open('option-page', 'Suppliers', ''))->toContain('<p class="corex-admin__eyebrow">More</p>');
});

it('draws a page whose address is a number', function () {
    openedAt('2026', [['Overview', 'cap', 'corex-settings'], ['This year', 'cap', '2026']]);

    expect((new AdminPage())->open('option-page', 'This year', ''))->toMatch('/page=2026" aria-current="page"/');
});

it('marks the page at this address only, though two pages are drawn the same way (FR-010, user story 5)', function () {
    openedAt('bakery-hours', [
        ['Overview', 'cap', 'corex-settings'],
        ['Bakery about', 'cap', 'bakery-about'],
        ['Bakery hours', 'cap', 'bakery-hours'],
    ]);

    $html = (new AdminPage())->open('option-page', 'Bakery hours', '');

    expect(substr_count($html, 'aria-current'))->toBe(1)
        ->and($html)->toMatch('/page=bakery-hours" aria-current="page"/')
        ->and($html)->toContain('>Bakery hours</span>')
        ->and($html)->toContain('id="corex-rail-more">More</p>');
});

it('marks the screen by its own key when its address is not in the menu (FR-010)', function () {
    openedAt('corex-old-address', [['Overview', 'cap', 'corex-settings'], ['Data', 'cap', 'corex-data-models']]);

    expect((new AdminPage())->open('data-models', 'Data', ''))->toMatch('/page=corex-data-models" aria-current="page"/');
});

it('lists the screens of a person who may not open Overview, from where WordPress moved them (FR-010)', function () {
    $GLOBALS['_wp_real_parent_file'] = ['corex-settings' => 'corex-submissions'];
    openedAt('corex-submissions', [['Submissions', 'cap', 'corex-submissions'], ['Guides', 'cap', 'corex-guides']], 'corex-submissions');

    expect(railAddresses((new AdminPage())->open('submissions', 'Submissions', '')))->toBe(['corex-submissions', 'corex-guides']);
});

it('lists one screen for a person who may open one, whose submenu WordPress removed (FR-010, FR-011)', function () {
    $GLOBALS['_wp_real_parent_file'] = ['corex-settings' => 'corex-submissions'];
    $GLOBALS['menu']                 = [58 => ['COREX FRAMEWORK', 'cap', 'corex-submissions', 'CoreX Framework']];
    $GLOBALS['submenu']              = [];
    $GLOBALS['plugin_page']          = 'corex-submissions';

    expect(railAddresses((new AdminPage())->open('submissions', 'Submissions', '')))->toBe(['corex-submissions']);
});

it('names the one page of a client\'s person by the page itself, not by the menu (FR-011)', function () {
    $GLOBALS['_wp_real_parent_file'] = ['corex-settings' => 'bakery-hours'];
    $GLOBALS['menu']                 = [58 => ['COREX FRAMEWORK', 'cap', 'bakery-hours', 'CoreX Framework']];
    $GLOBALS['submenu']              = [];
    $GLOBALS['plugin_page']          = 'bakery-hours';
    $GLOBALS['title']                = 'Bakery hours';

    expect((new AdminPage())->open('option-page', 'Hours', ''))->toContain('>Bakery hours</span>')->not->toContain('COREX FRAMEWORK');
});

it('shows how many are unread beside a screen\'s name, as part of its link (FR-013)', function () {
    $html = framedWith(signals(['corex-submissions' => 3, 'corex-notifications' => 120]))->open('forms', 'Forms', '');

    expect($html)->toContain('Inbox</span><span class="corex-admin__nav-count" aria-hidden="true">3</span><span class="screen-reader-text">, 3 unread</span></a>')
        ->and($html)->toContain('aria-hidden="true">99+</span><span class="screen-reader-text">, 120 unread</span></a>')
        ->and(substr_count($html, 'corex-admin__nav-count'))->toBe(2);
});

it('shows the mode in the top bar, and leads to it only when there is an address (FR-014)', function (string $url, string $expected) {
    $html = framedWith(signals(mode: new ModeBadge('Coming soon', 'warning', $url)))->open('forms', 'Forms', '');

    expect($html)->toContain($expected);
})->with([
    'may change it'     => ['http://example.test/mode', '<a class="corex-admin__mode corex-badge corex-badge--warning" href="http://example.test/mode"><span class="screen-reader-text">Site mode: </span>Coming soon</a>'],
    'may not change it' => ['', '<span class="corex-admin__mode corex-badge corex-badge--warning"><span class="screen-reader-text">Site mode: </span>Coming soon</span>'],
]);

it('shows no mode and no bell when nothing says them (FR-014)', function () {
    $html = (new AdminPage())->open('forms', 'Forms', '');

    expect($html)->toContain('<div class="corex-admin__bar">')
        ->and($html)->not->toContain('corex-admin__mode')
        ->and($html)->not->toContain('corex-notification-bell');
});

it('puts the bell in the top bar and a client\'s header action at the end of the heading\'s row (user story 5)', function () {
    Filters\expectApplied('corex_admin_header_actions')->andReturn('<a href="#menu">Print the menu</a>');

    $html = framedWith(signals(bell: '<button>bell</button>'))->open('forms', 'Forms', '');

    expect(strpos($html, '<button>bell</button>'))->toBeLessThan(strpos($html, '<main'))
        ->and($html)->toContain('</div><div class="corex-admin__header-actions"><a href="#menu">Print the menu</a></div></header>');
});

it('opens the search from the bar, by a button that says what it searches (FR-021)', function () {
    openedAt('corex-forms', [['Forms', 'cap', 'corex-forms']]);

    expect((new AdminPage())->open('forms', 'Forms', ''))
        ->toMatch('/<button type="button" class="corex-admin__search"[^>]*>.*Search screens, settings, forms and submissions<\/span><\/button>/');
});

it('says in the bar and in the phone\'s menu how the admin looks to this person (FR-020)', function (string $appearance) {
    Filters\expectApplied('corex_admin_appearance')->andReturn($appearance);
    openedAt('corex-forms', [['Forms', 'cap', 'corex-forms']]);

    $html = (new AdminPage())->open('forms', 'Forms', '');
    preg_match_all('/data-corex-appearance-choice="(\w+)" aria-pressed="true"/', $html, $pressed);

    expect($pressed[1])->toBe([$appearance, $appearance]);
})->with(['dark', 'light', 'system']);

it('begins with a link to the heading, which can take the focus (FR-015)', function () {
    $html = (new AdminPage())->open('forms', 'Forms', '');

    expect(strpos($html, '<a class="corex-skip-link" href="#corex-page-title">Skip to content</a>'))->toBeLessThan(strpos($html, 'corex-admin__shell'))
        ->and($html)->toContain('<h1 id="corex-page-title" tabindex="-1">Forms</h1>');
});

it('has a button that says which list it opens, closed, and another that closes it (FR-016)', function () {
    $html = (new AdminPage())->open('forms', 'Forms', '');

    expect($html)->toMatch('/<button type="button" class="corex-admin__menu-open" aria-label="Open the CoreX menu" aria-expanded="false" aria-controls="corex-admin-rail">/')
        ->and($html)->toContain('<aside class="corex-admin__rail" id="corex-admin-rail">')
        ->and($html)->toMatch('/<button type="button" class="corex-admin__menu-close" aria-label="Close the CoreX menu">/');
});
