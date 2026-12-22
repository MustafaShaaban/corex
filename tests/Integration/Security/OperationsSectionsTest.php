<?php

/**
 * The screen's sections, and the environment/mode conflict (spec 077, T006/T020 / FR-001/014).
 *
 * @package Corex\Tests\Integration\Security
 */

declare(strict_types=1);

use Corex\Config\Security\OperationsSecurityScreen;

/**
 * Snapshot and restore, never delete: the integration suite runs against a real developer install
 * and this option is the site's declared operating state.
 */
beforeEach(function () {
    $this->savedMode = get_option('corex_operations_mode', null);
    $this->screen    = \Corex\Boot::app()->container()->make(OperationsSecurityScreen::class);
});

afterEach(function () {
    if ($this->savedMode === null) {
        delete_option('corex_operations_mode');

        return;
    }

    update_option('corex_operations_mode', $this->savedMode, false);
});

/** The one readiness evaluation every section of the screen reads (spec 118). */
function launchSnapshot(): \Corex\Config\Operations\ReadinessSnapshot
{
    return \Corex\Boot::app()->container()
        ->make(\Corex\Config\Operations\ProductionReadinessSnapshotFactory::class)
        ->fromCurrentSite(new DateTimeImmutable('now'));
}

/** Reach a private renderer without widening the production API to suit a test. */
function invokeScreen(object $screen, string $method, mixed ...$args): string
{
    $reflected = new ReflectionMethod($screen, $method);
    $reflected->setAccessible(true);

    return (string) $reflected->invoke($screen, ...$args);
}

it('offers every section and no others', function () {
    $sections = new ReflectionMethod($this->screen, 'sections');
    $sections->setAccessible(true);

    // `cache` joins the list in spec 078. It was deliberately absent from 077 so it could arrive
    // with something in it rather than as a heading promising cache management.
    expect(array_keys($sections->invoke($this->screen)))->toBe([
        'overview',
        'environment',
        'login',
        'hardening',
        'activity',
        'cache',
    ]);
});

it('falls back to the overview for a section that does not exist', function () {
    $active = new ReflectionMethod($this->screen, 'activeSection');
    $active->setAccessible(true);

    $_GET['tab'] = 'not-a-section';
    expect($active->invoke($this->screen))->toBe('overview');

    $_GET['tab'] = 'login';
    expect($active->invoke($this->screen))->toBe('login');

    unset($_GET['tab']);
    expect($active->invoke($this->screen))->toBe('overview');
});

it('says so when the declared mode and the environment disagree', function () {
    // `wp_get_environment_type()` reports 'production' on this install unless WP_ENVIRONMENT_TYPE
    // says otherwise, so declaring development is a real conflict.
    update_option('corex_operations_mode', 'development', false);

    $notice = invokeScreen($this->screen, 'environmentConflictNotice');
    $environment = wp_get_environment_type();

    if ($environment === 'development') {
        // The host declares development too, so there is nothing to warn about — and the test
        // must not pretend otherwise.
        expect($notice)->toBe('');

        return;
    }

    expect($notice)->not->toBe('')
        ->and($notice)->toContain($environment)
        ->and($notice)->toContain('development')
        // It must never suggest CoreX can change the environment.
        ->and($notice)->toContain('does not change the environment');
});

it('says nothing when they agree', function () {
    update_option('corex_operations_mode', wp_get_environment_type(), false);

    expect(invokeScreen($this->screen, 'environmentConflictNotice'))->toBe('');
});

it('says nothing when the mode was only inherited', function () {
    // An undeclared site follows `wp_get_environment_type()` by definition, so it cannot conflict
    // with it. Warning here would put a warning on every fresh install.
    delete_option('corex_operations_mode');

    expect(invokeScreen($this->screen, 'environmentConflictNotice'))->toBe('');
});

it('says on the overview what visitors are getting while the site is in Coming soon', function () {
    update_option('corex_operations_mode', 'coming-soon', false);

    $overview = invokeScreen($this->screen, 'overviewCard', launchSnapshot());

    expect($overview)->toContain('Coming soon')
        ->and($overview)->toContain('Visitors see the coming-soon page');
});

it('says on the overview that the site is open and its forms are closed while Forms are paused (spec 124, FR-003)', function () {
    update_option('corex_operations_mode', 'forms-paused', false);

    expect(invokeScreen($this->screen, 'overviewCard', launchSnapshot()))->toContain('Open to visitors, forms closed');
});

it('puts the mode panel first on the Environment tab, then the checklist and the history (spec 124, US-OPS-01)', function () {
    $tab = invokeScreen($this->screen, 'section', 'environment', launchSnapshot());

    $panel     = strpos($tab, 'data-corex-mode-form');
    $checklist = strpos($tab, 'id="corex-security-app"');
    $history   = strpos($tab, 'Mode and preview link history');

    expect($panel)->toBeInt()->toBeLessThan($checklist)
        ->and($checklist)->toBeInt()->toBeLessThan($history);
});
