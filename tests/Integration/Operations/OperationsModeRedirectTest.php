<?php

/**
 * Spec 124, FR-003, FR-004b, FR-005 and US-OPS-04: where a posted mode change leads, and what the
 * address says about it. The mode is answered by a filter, so the stored one is never written.
 *
 * @package Corex\Tests\Integration\Operations
 */

declare(strict_types=1);

use Corex\Config\Operations\ModePanel;
use Corex\Config\Operations\OperationsModeController;
use Corex\Config\Operations\ProductionReadinessSnapshotFactory;
use Corex\Tests\Support\SavedOption;

beforeEach(function () {
    $this->savedLog  = get_option('corex_operations_mode_log', null);
    $this->savedUser = get_current_user_id();
    $this->mode      = 'staging';

    $this->answer = fn (): string => $this->mode;
    $this->keep   = function ($value, $old) {
        $this->mode = (string) $value;

        return $old;
    };
    // A check that blocks a launch on any install.
    $this->hidden = static fn (): string => '0';
    // The controller exits after it redirects, so the test stops it there.
    $this->stop = static function (string $location): never {
        throw new RuntimeException($location);
    };
    $this->litespeed = static fn (): bool => true;

    add_filter('pre_option_corex_operations_mode', $this->answer);
    add_filter('pre_update_option_corex_operations_mode', $this->keep, 10, 2);
    add_filter('pre_option_blog_public', $this->hidden);
    add_filter('wp_redirect', $this->stop);

    $admins = get_users(['role' => 'administrator', 'number' => 1, 'fields' => 'ID']);
    wp_set_current_user((int) $admins[0]);
});

afterEach(function () {
    remove_filter('pre_option_corex_operations_mode', $this->answer);
    remove_filter('pre_update_option_corex_operations_mode', $this->keep, 10);
    remove_filter('pre_option_blog_public', $this->hidden);
    remove_filter('wp_redirect', $this->stop);
    remove_action('litespeed_purge', $this->litespeed);
    SavedOption::restore('corex_operations_mode_log', $this->savedLog);
    wp_set_current_user($this->savedUser);
    $_POST = $_REQUEST = [];
});

/**
 * @param array<string,mixed> $fields
 * @return array{query:array<string,string>,fragment:string} where the change leads
 */
function postModeChange(array $fields): array
{
    $_POST = $_REQUEST = $fields + [
        OperationsModeController::NONCE => wp_create_nonce(OperationsModeController::ACTION),
    ];

    try {
        \Corex\Boot::app()->container()->make(OperationsModeController::class)->handle();
    } catch (RuntimeException $redirect) {
        $url = $redirect->getMessage();
        wp_parse_str((string) wp_parse_url($url, PHP_URL_QUERY), $query);

        return ['query' => $query, 'fragment' => (string) wp_parse_url($url, PHP_URL_FRAGMENT)];
    }

    throw new LogicException('The controller did not redirect.');
}

it('names the checks that began to block, and leads to the sentence that says so (FR-005, US-OPS-04)', function (string $return, string $page) {
    $keys = \Corex\Boot::app()->container()->make(ProductionReadinessSnapshotFactory::class)
        ->fromCurrentSite(new DateTimeImmutable('now'))->blockingKeys();

    $answer = postModeChange([
        'corex_mode'           => 'production',
        'corex_confirm_phrase' => 'PRODUCTION',
        'corex_return'         => $return,
        ModePanel::SEEN_FIELD  => '',
    ]);

    expect($keys)->not->toBe([])
        ->and($answer['query']['page'])->toBe($page)
        ->and($answer['query']['corex_status'])->toBe('blocked')
        ->and($answer['query']['corex_started'])->toBe(implode(',', $keys))
        ->and($answer['fragment'])->toBe(ModePanel::REFUSAL_ID)
        ->and($this->mode)->toBe('staging');
})->with(['the panel' => ['', 'corex-operations-security'], 'the wizard' => ['setup', 'corex-setup']]);

it('says which page cache was asked, and leads to no refusal, after a change (FR-004b)', function () {
    add_action('litespeed_purge', $this->litespeed);

    $answer = postModeChange(['corex_mode' => 'development']);

    expect($answer['query'])->toMatchArray(['corex_status' => 'saved', 'corex_mode' => 'development', 'corex_cache' => 'litespeed-cache'])
        ->and($answer['query'])->not->toHaveKey('corex_cache_failed')
        ->and($answer['fragment'])->toBe('');
});

it('says which page cache could not be cleared (FR-004b)', function () {
    $this->litespeed = static fn () => throw new RuntimeException('The cache server did not answer.');
    add_action('litespeed_purge', $this->litespeed);

    $answer = postModeChange(['corex_mode' => 'development']);

    expect($answer['query']['corex_cache_failed'])->toBe('litespeed-cache')
        ->and($answer['query'])->not->toHaveKey('corex_cache');
});

it('takes a tick only for the mode it was drawn for, in the form of today and of before (FR-003)', function (mixed $confirm, string $status) {
    $answer = postModeChange(['corex_mode' => 'coming-soon', 'corex_confirm' => $confirm]);

    expect($answer['query']['corex_status'])->toBe($status);
})->with([
    'its own among others' => [['maintenance', 'coming-soon'], 'saved'],
    'another mode only'    => [['maintenance'], 'confirm'],
    'the old single value' => ['1', 'saved'],
    'the old mode value'   => ['coming-soon', 'saved'],
    'a nested value'       => [[['coming-soon']], 'confirm'],
]);

it('answers a mode already in force without its tick or phrase (US-OPS-01)', function (string $mode) {
    $this->mode = $mode;

    expect(postModeChange(['corex_mode' => $mode])['query']['corex_status'])->toBe('unchanged');
})->with(['production', 'maintenance', 'forms-paused']);
