<?php

/**
 * The search in the top bar, in WordPress (spec 133, FR-021): what is found, and that nothing is found
 * for a person who may not open it.
 *
 * @package Corex\Tests\Integration\AdminUi
 */

declare(strict_types=1);

use Corex\Access\CorexAbility;

const SEARCHED_SENDER = 'Zeinab Searchtest';

beforeEach(function () {
    require_once ABSPATH . 'wp-admin/includes/user.php';
    $this->submission = (int) wp_insert_post([
        'post_type'   => 'corex_submission',
        'post_status' => 'private',
        'post_title'  => 'Contact submission',
        'post_date'   => '2026-10-01 09:30:00',
        'meta_input'  => [
            'corex_form_slug'   => 'contact',
            'corex_field_name'  => SEARCHED_SENDER,
            'corex_field_email' => 'zeinab.searchtest@example.com',
        ],
    ]);
    $this->people = [];
});

afterEach(function () {
    wp_delete_post($this->submission, true);
    foreach ($this->people as $person) {
        wp_delete_user($person);
    }
    wp_set_current_user(0);
});

function personWith(object $test, string $role, string ...$abilities): void
{
    $person = wp_insert_user(['user_login' => 'corex-search-' . wp_generate_password(8, false), 'user_pass' => wp_generate_password(), 'role' => $role]);
    $test->people[] = $person;
    foreach ($abilities as $ability) {
        get_userdata($person)->add_cap($ability);
    }
    wp_set_current_user($person);
}

/** @return array<string,string> what was found, its address by its id */
function foundFor(string $query): array
{
    $request = new WP_REST_Request('GET', '/corex/v1/admin-search');
    $request->set_param('query', $query);

    return array_column(rest_do_request($request)->get_data(), 'url', 'id');
}

it('finds a setting, a form and a submission by name for an administrator', function () {
    personWith($this, 'administrator');

    $contact = foundFor('contact');

    expect(foundFor('admin logo')['setting-brand.logo_url'] ?? '')->toEndWith('#corex-setting-brand_logo_url')
        // By the words the entry reads, its page's included.
        ->and(foundFor('settings appearance logo'))->toHaveKey('setting-brand.logo_url')
        ->and(implode(' ', $contact))->toContain('page=corex-forms')
        // The form's own name finds the form, and not everything that was sent with it.
        ->and($contact)->not->toHaveKey('submission-' . $this->submission)
        ->and(foundFor('Zeinab'))->toHaveKey('submission-' . $this->submission)
        ->and(foundFor('zeinab.searchtest@'))->toHaveKey('submission-' . $this->submission);
});

it('finds a setting only while its page shows it', function () {
    personWith($this, 'administrator');
    $driver = static fn (string $driver): Closure => static fn (): string => $driver;

    add_filter('pre_option_corex_captcha_driver', $turnstile = $driver('turnstile'));
    $shown = foundFor('site key');
    remove_filter('pre_option_corex_captcha_driver', $turnstile);
    add_filter('pre_option_corex_captcha_driver', $honeypot = $driver('honeypot'));
    $hidden = foundFor('site key');
    remove_filter('pre_option_corex_captcha_driver', $honeypot);

    expect($shown)->toHaveKey('setting-captcha.site_key')
        ->and($hidden)->not->toHaveKey('setting-captcha.site_key');
});

it('finds only what the person may open', function () {
    personWith($this, 'subscriber', CorexAbility::MANAGE_SETTINGS);

    expect(foundFor('admin logo'))->toHaveKey('setting-brand.logo_url')
        ->and(implode(' ', array_keys(foundFor('contact'))))->not->toContain('form-')
        ->and(foundFor('Zeinab'))->toBe([]);
});

it('says who sent a submission and when, and nothing more of it', function () {
    personWith($this, 'administrator');
    $request = new WP_REST_Request('GET', '/corex/v1/admin-search');
    $request->set_param('query', 'zeinab.searchtest@example.com');
    $found = rest_do_request($request)->get_data();

    expect($found)->toHaveCount(1)
        ->and($found[0]['label'])->toStartWith('Inbox > ' . SEARCHED_SENDER . ', ')
        ->and($found[0]['label'])->toContain('2026')->not->toContain('@');
});

it('answers nobody who is not signed in', function () {
    wp_set_current_user(0);

    $search = new WP_REST_Request('GET', '/corex/v1/admin-search');
    $search->set_param('query', 'logo');
    $choice = new WP_REST_Request('POST', '/corex/v1/me/appearance');
    $choice->set_param('appearance', 'dark');

    expect(rest_do_request($search)->get_status())->toBe(401)
        ->and(rest_do_request($choice)->get_status())->toBe(401);
});

it('keeps an appearance with the person who chose it, and refuses one that does not exist (FR-020)', function () {
    personWith($this, 'administrator');
    $request = new WP_REST_Request('POST', '/corex/v1/me/appearance');
    $request->set_param('appearance', 'light');
    rest_do_request($request);
    $first = get_current_user_id();
    personWith($this, 'administrator');

    expect(get_user_meta($first, 'corex_admin_appearance', true))->toBe('light')
        ->and(get_user_meta(get_current_user_id(), 'corex_admin_appearance', true))->toBe('');

    $request->set_param('appearance', 'sepia');
    expect(rest_do_request($request)->get_status())->toBe(400);
});
