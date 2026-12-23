<?php

/**
 * Every CoreX screen is named once, and renaming it moves no address (spec 133, FR-012 and FR-017).
 *
 * The browser's tab takes a screen's name from its registered page title. WordPress builds a
 * screen's hook name from the registered menu title and the address instead, and those are what
 * CoreX and its clients attach to, so this registers the menu in a real WordPress and reads both.
 *
 * @package Corex\Tests\Integration\AdminUi
 */

declare(strict_types=1);

use Corex\Admin\Frame\ScreenList;
use Corex\Assistant\Admin\AssistantScreen;
use Corex\Boot;
use Corex\Config\Access\AccessScreen;
use Corex\Config\Addons\AddonsScreen;
use Corex\Config\Blog\BlogProScreen;
use Corex\Config\DataModels\DataModelsScreen;
use Corex\Config\Email\EmailStudioScreen;
use Corex\Config\Forms\FormsFlowsScreen;
use Corex\Config\Insights\InsightsScreen;
use Corex\Config\Notifications\NotificationsScreen;
use Corex\Config\Releases\ReleasesScreen;
use Corex\Config\Security\OperationsSecurityScreen;
use Corex\Config\Settings\AdminDashboard;
use Corex\Config\Submissions\SubmissionsInboxScreen;
use Corex\Guides\GuidesScreen;
use Corex\Kit\SetupWizardScreen;

const COREX_MENU_GLOBALS = [
    'menu', 'submenu', 'admin_page_hooks', '_registered_pages', '_parent_pages', '_wp_submenu_nopriv', '_wp_menu_nopriv',
];

beforeEach(function () {
    require_once ABSPATH . 'wp-admin/includes/plugin.php';
    require_once ABSPATH . 'wp-admin/includes/user.php';

    $this->globals = [];
    foreach (COREX_MENU_GLOBALS as $name) {
        $this->globals[$name] = $GLOBALS[$name] ?? null;
        $GLOBALS[$name]       = [];
    }

    $this->admin = wp_insert_user([
        'user_login' => 'corex_titles_' . wp_generate_password(8, false),
        'user_pass'  => wp_generate_password(20),
        'role'       => 'administrator',
    ]);
    wp_set_current_user($this->admin);

    $container = Boot::app()->container();
    foreach ([
        AdminDashboard::class, SubmissionsInboxScreen::class, FormsFlowsScreen::class, EmailStudioScreen::class,
        DataModelsScreen::class, BlogProScreen::class, AssistantScreen::class, InsightsScreen::class,
        NotificationsScreen::class, OperationsSecurityScreen::class, ReleasesScreen::class,
        SetupWizardScreen::class, AddonsScreen::class, AccessScreen::class, GuidesScreen::class,
    ] as $screen) {
        $container->make($screen)->menu();
    }
});

afterEach(function () {
    foreach ($this->globals as $name => $value) {
        $GLOBALS[$name] = $value;
    }
    wp_set_current_user(0);
    wp_delete_user($this->admin);
});

it('gives the browser tab of every CoreX screen the name its menu shows (FR-017)', function () {
    $titles = array_column($GLOBALS['submenu']['corex-settings'], 3, 2);
    $names  = [];
    foreach ((new ScreenList())->slugs() as $slug) {
        $names[$slug] = ScreenList::nameOf($slug);
    }

    ksort($titles);
    ksort($names);
    expect($titles)->toBe($names);
});

it('leaves every hook name as it was before the screens were renamed (FR-012)', function () {
    $hooks = array_keys($GLOBALS['_registered_pages']);
    sort($hooks);

    expect($hooks)->toBe([
        'corex-framework_page_corex-access',
        'corex-framework_page_corex-addons',
        'corex-framework_page_corex-assistant',
        'corex-framework_page_corex-blog-pro',
        'corex-framework_page_corex-data-models',
        'corex-framework_page_corex-email-studio',
        'corex-framework_page_corex-forms',
        'corex-framework_page_corex-guides',
        'corex-framework_page_corex-insights',
        'corex-framework_page_corex-notifications',
        'corex-framework_page_corex-operations-security',
        'corex-framework_page_corex-releases',
        'corex-framework_page_corex-settings-config',
        'corex-framework_page_corex-setup',
        'corex-framework_page_corex-submissions',
        'toplevel_page_corex-settings',
    ]);
});

it('shows the new names in WordPress\'s own menu, and leaves the title its hook names come from (FR-012, FR-017)', function () {
    $titles = array_column($GLOBALS['submenu']['corex-settings'], 0, 2);

    expect($GLOBALS['menu'][array_key_last($GLOBALS['menu'])][0])->toBe('COREX FRAMEWORK')
        ->and($titles)->toMatchArray([
            'corex-submissions'  => 'Inbox',
            'corex-email-studio' => 'Email',
            'corex-releases'     => 'Updates',
        ])
        ->and($titles)->toEqual(array_column($GLOBALS['submenu']['corex-settings'], 3, 2));
});
