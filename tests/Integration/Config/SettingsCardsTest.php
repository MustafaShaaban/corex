<?php

declare(strict_types=1);

use Corex\Access\CorexAbility;
use Corex\Boot;
use Corex\Config\Retention\KeptRecords;
use Corex\Config\Retention\RetentionSweep;
use Corex\Config\Retention\SubmissionRetention;
use Corex\Config\Settings\SettingsPages;
use Corex\Config\Settings\SettingsSaver;
use Corex\Config\Submissions\SubmissionAccessPolicy;
use Corex\Config\Submissions\SubmissionTrashRetention;
use Corex\Multisite\PluginActivationInspector;
use Corex\Tests\Support\SettingsScreen;

/** The six Settings pages drawn and saved on real WordPress (spec 133, slice 6). */
const SETTINGS_CARDS_CAPTCHA = 'corex-captcha/corex-captcha.php';
const SETTINGS_CARDS_GUIDES  = 'corex-guides/corex-guides.php';

/** The markup of one card. */
function settingsCard(string $html, string $key): string
{
    return preg_match('/<section id="corex-settings-card-' . $key . '".*?<\/section>/s', $html, $card) === 1 ? $card[0] : '';
}

beforeEach(function (): void {
    $this->administrator = (int) get_users(['role' => 'administrator', 'number' => 1, 'fields' => 'ID'])[0];
    wp_set_current_user($this->administrator);
    $this->before = [];
    foreach (['corex_captcha_action', 'corex_guides_support_enabled', 'corex_guides_support_email', 'corex_mail_from_name', 'corex_retention_submissions_days', SubmissionTrashRetention::OPTION] as $option) {
        $this->before[$option] = get_option($option, null);
    }
    $container       = Boot::app()->container();
    $this->retention = $container->make(SubmissionRetention::class);
    $this->trash     = $container->make(SubmissionTrashRetention::class);
});

afterEach(function (): void {
    foreach ($this->before as $option => $value) {
        $value === null ? delete_option($option) : update_option($option, $value);
    }
    remove_all_filters('corex_settings_section_extra', 99);
    $_GET = [];
    wp_set_current_user(0);
});

it('draws every page with one name for each field and no field twice (FR-031)', function (): void {
    $seen = [];
    foreach (array_keys(Boot::app()->container()->make(SettingsPages::class)->all()) as $page) {
        preg_match_all('/id="corex-setting-([a-z0-9_]+)"/', SettingsScreen::draw($page, null, SettingsScreen::ALL_ADDONS), $rows);
        $seen = [...$seen, ...$rows[1]];
    }
    $keys = array_map(
        \Corex\Config\Settings\SettingsControls::nameOf(...),
        Boot::app()->container()->make(\Corex\Config\Settings\SettingsRegistry::class)->keys(),
    );

    sort($seen);
    sort($keys);
    expect($seen)->toBe($keys);
});

it('leaves out the card of an add-on that is not there, reads the card of one that is off, and still saves the page (FR-030, FR-035)', function (): void {
    update_option('corex_guides_support_email', 'help@example.com');
    $active = [SETTINGS_CARDS_CAPTCHA];
    $html   = SettingsScreen::draw('email', null, $active);

    expect(settingsCard($html, 'guides'))->toContain('Corex Guides is off. These settings apply when it is on.')
        ->toContain('readonly')
        ->and(settingsCard($html, 'captcha'))->not->toContain('is off. These settings')
        ->and($html)->toContain('data-corex-savebar');

    // A post that names the field all the same: the card is off, so it is not written (FR-034).
    SettingsScreen::save('email', ['mail_from_name' => 'Slice Six', 'guides_support_email' => 'changed@example.com'], $active);

    expect(get_option('corex_mail_from_name'))->toBe('Slice Six')
        ->and(get_option('corex_guides_support_email'))->toBe('help@example.com');
});

it('says once that an add-on is off, and draws no card of it that has only that to say (US-SET-07)', function (string $page, string $name): void {
    $html = SettingsScreen::draw($page, null, []);

    expect(substr_count($html, $name . ' is off. These settings apply when it is on.'))->toBe(1);
})->with([
    'two media cards'   => ['media', 'Corex Media'],
    'two captcha cards' => ['email', 'Corex Captcha'],
]);

it('says a refused value above the cards, once, with its field named and a way to dismiss it (US-SET-03)', function (): void {
    $result = SettingsScreen::save('email', ['mail_from_address' => 'answers@acme'], [SETTINGS_CARDS_CAPTCHA]);
    $html   = SettingsScreen::draw('email', $result, [SETTINGS_CARDS_CAPTCHA]);
    $said   = (int) strpos($html, 'data-corex-toast');

    expect(substr_count($html, 'data-corex-toast '))->toBe(1)
        ->and($said)->toBeGreaterThan(0)
        ->toBeLessThan((int) strpos($html, 'class="corex-settings-card'))
        ->and($html)->toContain('data-corex-refused="mail_from_address"')
        ->toContain('data-corex-toast-dismiss');
});

it('writes nothing of another page (FR-034)', function (): void {
    update_option('corex_mail_from_name', 'Kept');
    SettingsScreen::save('general', ['mail_from_name' => 'Written from elsewhere']);

    expect(get_option('corex_mail_from_name'))->toBe('Kept');
});

it('keeps drawing what an add-on adds under a section, on the page that holds it now (US5)', function (string $section, string $page): void {
    add_filter('corex_settings_section_extra', static fn (string $html, string $key): string => $key === $section ? $html . '<p>Panel of ' . $key . '</p>' : $html, 99, 2);

    expect(substr_count(SettingsScreen::draw($page, null, SettingsScreen::ALL_ADDONS), 'Panel of ' . $section))->toBe(1);
})->with([
    ['brand', 'general'], ['dashboard', 'general'], ['forms', 'email'], ['mail', 'email'], ['captcha', 'email'],
    ['guides', 'email'], ['media', 'media'], ['insights', 'insights'], ['retention', 'retention'], ['advanced', 'advanced'],
]);

it('saves the submissions\' periods through the services that apply them (FR-037)', function (): void {
    SettingsScreen::save('retention', ['retention_submissions_days' => '400', 'trash_submissions_days' => '0']);

    expect($this->retention->days())->toBe(400)
        ->and($this->trash->retentionDays())->toBe(0)
        ->and(settingsCard(SettingsScreen::draw('retention'), 'submissions'))->toContain('value="400"');
});

it('refuses a period out of range by name and keeps the saved one', function (string $typed): void {
    $this->retention->setDays(365);
    $result = SettingsScreen::save('retention', ['retention_submissions_days' => $typed]);
    $card   = settingsCard(SettingsScreen::draw('retention', $result), 'submissions');

    expect($this->retention->days())->toBe(365)
        ->and($result->refused)->toHaveCount(1)
        ->and($card)->toContain('aria-invalid="true"')
        ->toContain('id="retention_submissions_days-error"')
        ->toContain('The saved one is still 365.');
})->with(['3651', '-1', '12.5', 'a year', ' ']);

it('lists what CoreX deletes by itself from what deletes it (FR-050)', function (): void {
    $table = settingsCard(SettingsScreen::draw('retention'), 'records');

    foreach (Boot::app()->container()->make(RetentionSweep::class)->preview() as $store) {
        $store['key'] === 'submission_trash'
            ? expect($table)->not->toContain(esc_html($store['label']))
            : expect($table)->toContain(esc_html($store['label']));
    }
    expect($table)->toContain('page=corex-operations-security');
});

it('offers "Apply it now" to those who may run it only (FR-041)', function (): void {
    $this->retention->setDays(30);
    expect(settingsCard(SettingsScreen::draw('retention'), 'apply'))->not->toBe('');

    // Holds everything the page and the inbox ask for, and only then the ability to run it.
    $holder = new WP_User((int) wp_insert_user(['user_login' => 'corex_s6_' . wp_generate_password(6, false), 'user_pass' => wp_generate_password(), 'role' => 'editor']));
    foreach ([CorexAbility::MANAGE_SETTINGS, CorexAbility::MANAGE_SUBMISSIONS] as $ability) {
        $holder->add_cap($ability);
    }

    try {
        wp_set_current_user($holder->ID);
        $without = SettingsScreen::draw('retention');
        $holder->add_cap(CorexAbility::RUN_DANGEROUS_ACTIONS);
        wp_set_current_user(0);
        wp_set_current_user($holder->ID);
        $with = SettingsScreen::draw('retention');
    } finally {
        wp_set_current_user($this->administrator);
        require_once ABSPATH . 'wp-admin/includes/user.php';
        wp_delete_user($holder->ID);
    }

    expect(settingsCard($without, 'apply'))->toBe('')
        ->and($without)->not->toContain('corex-retention-apply')
        ->and(settingsCard($with, 'apply'))->not->toBe('');
});

it('keeps a switch the page did not draw for changing, when its add-on is turned on before the save (FR-035)', function (): void {
    update_option('corex_guides_support_enabled', '1');
    $drawnWhileOff = SettingsScreen::posted(SettingsScreen::draw('email', null, [SETTINGS_CARDS_CAPTCHA]), ['mail_from_name' => 'Slice Six']);
    $saver         = Boot::app()->container()->make(SettingsSaver::class, ['states' => SettingsScreen::states(SettingsScreen::ALL_ADDONS)]);

    $saver->save('email', $drawnWhileOff, get_current_user_id(), true);
    expect(get_option('corex_mail_from_name'))->toBe('Slice Six')
        ->and(get_option('corex_guides_support_enabled'))->toBe('1');

    SettingsScreen::save('email', ['guides_support_enabled' => ''], SettingsScreen::ALL_ADDONS);
    expect(get_option('corex_guides_support_enabled'))->toBe('0');
});

it('does not offer "Apply it now" to someone with an inbox of assigned work only (FR-041)', function (): void {
    $this->retention->setDays(30);
    $assigned = new WP_User((int) wp_insert_user(['user_login' => 'corex_s6_' . wp_generate_password(6, false), 'user_pass' => wp_generate_password(), 'role' => 'editor']));
    foreach ([CorexAbility::MANAGE_SETTINGS, CorexAbility::RUN_DANGEROUS_ACTIONS] as $ability) {
        $assigned->add_cap($ability);
    }
    add_filter('corex_submission_assigned_access', '__return_true', 99);

    try {
        wp_set_current_user($assigned->ID);
        $scope = Boot::app()->container()->make(SubmissionAccessPolicy::class)->scopeFor($assigned->ID);
        $page  = SettingsScreen::draw('retention');
    } finally {
        remove_filter('corex_submission_assigned_access', '__return_true', 99);
        wp_set_current_user($this->administrator);
        require_once ABSPATH . 'wp-admin/includes/user.php';
        wp_delete_user($assigned->ID);
    }

    expect($scope?->manageAll)->toBeFalse()
        ->and($page)->not->toContain('corex-retention-apply');
});

it('says how many are due only as far as it counted, and only to who may change them all (FR-050)', function (int $due, int $withTests, bool $all, string $said, string $never): void {
    $this->retention->setDays(30);
    // What a query for due submissions answers, without storing 600 of them. One that leaves the tests
    // out names their mark.
    $answer = static function (?array $posts, WP_Query $query) use ($due, $withTests): ?array {
        if ($query->get('post_type') !== 'corex_submission') {
            return $posts;
        }
        $found = str_contains((string) wp_json_encode($query->get('meta_query')), 'corex_is_test') ? $due : $withTests;

        return $found === 0 ? [] : range(1, min($found, (int) $query->get('posts_per_page')));
    };
    $manageAll = $all ? '__return_true' : '__return_false';
    add_filter('posts_pre_query', $answer, 99, 2);
    add_filter('corex_submission_manage_all', $manageAll, 99);

    try {
        $card = settingsCard(SettingsScreen::draw('retention'), 'apply');
    } finally {
        remove_filter('posts_pre_query', $answer, 99);
        remove_filter('corex_submission_manage_all', $manageAll, 99);
    }

    expect($card)->toContain($said)->not->toContain($never);
})->with([
    'none'               => [0, 0, true, 'No submission is past its 30 days today.', 'Apply retention now'],
    'three'              => [3, 3, true, '3 submissions are past their period (days kept: 30).', 'or more'],
    'more than counted'  => [600, 600, true, '500 or more submissions are past their period', '600'],
    'a narrower manager' => [3, 3, false, 'Some submissions are past their period.', '3 submissions'],
    'only tests'         => [0, 2, true, 'Only submissions marked as a test are past their period.', '2 submissions'],
]);

it('says the period each record really has (FR-050)', function (bool $emailOn, array $rows): void {
    $inspector = Mockery::mock(PluginActivationInspector::class);
    $inspector->shouldReceive('isActive')->andReturnUsing(static fn (string $plugin): bool => $emailOn || ! str_contains($plugin, 'corex-email'));
    $records = array_column(Boot::app()->container()->make(KeptRecords::class, ['plugins' => $inspector])->all(), null, 'label');

    foreach ($rows as $label => $days) {
        expect($records[$label]['days'] ?? null)->toBe($days, $label);
    }
    // Entries about submissions, exports and updates are written with a year of their own.
    expect($records['Activity entries']['note'])->toContain('a year');
})->with([
    'Corex Mail on'  => [true, ['Activity entries' => 180, 'Email log and delivery records' => 180, 'Captured emails' => 30, 'Refused access attempts' => 30, 'Job applications' => 0, 'Newsletter subscribers' => 0, 'Call requests' => 0]],
    'Corex Mail off' => [false, ['Email log and delivery records' => 0, 'Captured emails' => 0]],
]);

it('says on the page what a run did (FR-041)', function (): void {
    $_GET = ['corex_status' => 'retention-pruned', 'corex_action' => 'archive', 'corex_count' => '2', 'corex_left' => '0'];

    expect(settingsCard(SettingsScreen::draw('retention'), 'apply'))->toContain('2 submissions archived.');
});
