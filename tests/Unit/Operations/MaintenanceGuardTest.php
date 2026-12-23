<?php

/**
 * Unit tests for the Maintenance guard decision (spec 065) — the lockout-prevention contract.
 * A signed-in administrator (or any admin/cron/AJAX/REST context) is never blocked.
 *
 * @package Corex\Tests\Unit\Operations
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Config\Operations\MaintenanceDecision;
use Corex\Config\Operations\MaintenanceGuard;
use Corex\Config\Operations\ModeRobots;
use Corex\Config\Operations\OperationsMode;
use Corex\Config\VisitorMessages\MaintenancePage;
use Corex\Config\VisitorMessages\OwnMaintenancePage;
use Corex\Environment\SiteEnvironment;
use Corex\Http\PublicSubmissionPause;
use Corex\Http\VisitorMessages;
use Corex\Tests\Unit\VisitorMessages\Fixtures;

function maintenanceGuard(string $mode, string $environment = 'production'): MaintenanceGuard
{
    Fixtures::site(['corex_operations_mode' => $mode]);
    $pause = new PublicSubmissionPause();

    return new MaintenanceGuard(
        new MaintenanceDecision($pause),
        $pause,
        new MaintenancePage(new VisitorMessages(), Fixtures::languages(), Fixtures::config()),
        new OwnMaintenancePage(__DIR__ . '/no-such-maintenance.php'),
        new ModeRobots(new SiteEnvironment([[SiteEnvironment::BY_DOTENV, Fixtures::config(['app.env' => $environment])]])),
    );
}

function maintenanceContext(bool $isAdmin, bool $loggedIn, bool $canManage): void
{
    Functions\when('is_admin')->justReturn($isAdmin);
    Functions\when('wp_doing_cron')->justReturn(false);
    Functions\when('wp_doing_ajax')->justReturn(false);
    Functions\when('is_user_logged_in')->justReturn($loggedIn);
    Functions\when('current_user_can')->justReturn($canManage);
}

it('does not block when the mode is not maintenance', function () {
    $guard = maintenanceGuard(OperationsMode::PRODUCTION);
    maintenanceContext(false, false, false);

    expect($guard->shouldBlock())->toBeFalse();
});

it('blocks an anonymous front-end visitor in maintenance mode', function () {
    $guard = maintenanceGuard(OperationsMode::MAINTENANCE);
    maintenanceContext(false, false, false);

    expect($guard->shouldBlock())->toBeTrue();
});

it('never blocks a signed-in administrator (no lockout)', function () {
    $guard = maintenanceGuard(OperationsMode::MAINTENANCE);
    maintenanceContext(false, true, true);

    expect($guard->shouldBlock())->toBeFalse();
});

it('never intercepts the wp-admin context', function () {
    $guard = maintenanceGuard(OperationsMode::MAINTENANCE);
    maintenanceContext(true, false, false);

    expect($guard->shouldBlock())->toBeFalse();
});

it('blocks a logged-in non-admin visitor in maintenance mode', function () {
    $guard = maintenanceGuard(OperationsMode::MAINTENANCE);
    maintenanceContext(false, true, false);

    expect($guard->shouldBlock())->toBeTrue();
});

it('FR-010: takes a preview from a person who manages operations, in any mode, and from nobody else', function (bool $canManage, bool $isAsked, bool $isPreview) {
    $guard = maintenanceGuard(OperationsMode::PRODUCTION);
    maintenanceContext(false, true, $canManage);
    if ($isAsked) {
        $_GET[MaintenanceGuard::PREVIEW] = '1';
    }

    $answer = $guard->isPreview();
    unset($_GET[MaintenanceGuard::PREVIEW]);

    expect($answer)->toBe($isPreview);
})->with([
    'asked by a manager'       => [true, true, true],
    'asked by somebody else'   => [false, true, false],
    'a manager who did not ask' => [true, false, false],
]);

it('FR-002: keeps the maintenance page out of search results only where the environment keeps the site out', function (string $environment, bool $isKeptOut) {
    Functions\when('plugin_dir_path')->justReturn(dirname(__DIR__, 3) . '/plugins/corex-core/');
    Functions\when('plugins_url')->justReturn('https://site.test/assets');
    $page = maintenanceGuard(OperationsMode::MAINTENANCE, $environment)->page(new DateTimeImmutable('2026-12-22 10:00:00'));

    expect(str_contains($page, 'noindex'))->toBe($isKeptOut)
        ->and($page)->toContain('corex-standalone--maintenance');
})->with([
    'production' => ['production', false],
    'staging'    => ['staging', true],
]);
