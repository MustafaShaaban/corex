<?php

declare(strict_types=1);

use Corex\Access\CorexAbility;
use Corex\Boot;
use Corex\Config\Retention\RetentionSweep;
use Corex\Config\Retention\SubmissionRetention;
use Corex\Config\Settings\SettingsPages;
use Corex\Config\Submissions\SubmissionTrashRetention;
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
    foreach (['corex_captcha_action', 'corex_guides_support_email', 'corex_mail_from_name', 'corex_retention_submissions_days', SubmissionTrashRetention::OPTION] as $option) {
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

it('says on the page what a run did (FR-041)', function (): void {
    $_GET = ['corex_status' => 'retention-pruned', 'corex_action' => 'archive', 'corex_count' => '2', 'corex_left' => '0'];

    expect(settingsCard(SettingsScreen::draw('retention'), 'apply'))->toContain('2 submissions archived.');
});
