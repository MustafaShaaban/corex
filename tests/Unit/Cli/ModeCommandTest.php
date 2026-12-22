<?php

/**
 * Unit tests for `wp corex mode get|set` (spec 101, T048; FR-017, User Story 5).
 *
 * The command decides nothing about a mode change: it hands the request to the same
 * ModeChangeService the Operations screen uses, and these tests hold it to that. What it owns is
 * reading its arguments, and turning the service's answer into words and an exit code a deploy
 * script can act on. No WP-CLI here — `execute()` is the command without the printing.
 *
 * @package Corex\Tests\Unit\Cli
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Cli\Commands\ModeCommand;
use Corex\Config\Operations\ModeChangeRequest;
use Corex\Config\Operations\ModeChangeService;
use Corex\Config\Operations\OperationsMode;
use Corex\Config\Operations\OperationsModeStore;
use Corex\Config\Operations\PreviewAccess;
use Corex\Config\Operations\ProductionLaunchService;
use Corex\Config\Operations\ProductionReadinessSnapshotFactory;
use Corex\Config\Security\HardeningChecks;
use Corex\Environment\SiteEnvironment;
use Corex\Tests\Fixtures\Operations\FixedHardeningFacts;
use Corex\Tests\Fixtures\Operations\InMemoryPreviewAccessStore;

beforeEach(function () {
    Functions\when('__')->returnArg();
    // The checklist names where each check is fixed (spec 118).
    \Corex\Tests\Support\AdminUrlStubs::install();

    $GLOBALS['corex_test_options'] = [];
    Functions\when('get_option')->alias(
        static fn (string $key, $default = false) => $GLOBALS['corex_test_options'][$key] ?? $default,
    );
    Functions\when('wp_set_option_autoload')->justReturn(true);
    Functions\when('update_option')->alias(static function (string $key, $value): bool {
        $GLOBALS['corex_test_options'][$key] = $value;

        return true;
    });
    Functions\when('wp_get_environment_type')->justReturn(OperationsMode::STAGING);
    Functions\when('_n')->alias(static fn (string $one, string $many, int $n): string => $n === 1 ? $one : $many);
    Functions\when('_x')->returnArg();
    Functions\when('number_format_i18n')->alias(static fn ($n): string => (string) $n);

    $modes         = new OperationsMode();
    $this->store   = new OperationsModeStore($modes);
    $this->preview = new PreviewAccess(new InMemoryPreviewAccessStore(), 'a-key-only-the-site-knows');
    $this->service = new ModeChangeService(
        $modes,
        $this->store,
        new ProductionReadinessSnapshotFactory(new HardeningChecks(), hardeningFacts: new FixedHardeningFacts()),
        new ProductionLaunchService($this->store),
        $this->preview,
    );
    $this->command = new ModeCommand($this->service, $this->store, $modes);
    $this->now     = new DateTimeImmutable('2026-10-04T12:00:00+00:00');
});

/** @return list<array<string,mixed>> */
function modeCommandLog(): array
{
    return $GLOBALS['corex_test_options']['corex_operations_mode_log'] ?? [];
}

// get

it('reports a mode the site has only inherited, and says where it came from', function () {
    $result = $this->command->execute('get', [], [], 0, $this->now);

    expect($result->ok)->toBeTrue()
        ->and($result->shouldExitNonZero())->toBeFalse()
        ->and($result->mode)->toBe(OperationsMode::STAGING)
        ->and($result->message)->toContain('staging')
        ->and($result->message)->toContain('inherited')
        ->and($result->message)->toContain('WordPress environment type');
});

it('reports a declared mode as declared', function () {
    $this->store->set(OperationsMode::COMING_SOON, 3);

    $result = $this->command->execute('get', [], [], 0, $this->now);

    expect($result->mode)->toBe(OperationsMode::COMING_SOON)
        ->and($result->message)->toContain('coming-soon')
        ->and($result->message)->toContain('declared')
        ->and($result->message)->not->toContain('inherited');
});

it('names the lock, not an inheritance, when nothing is stored under one (US-OPS-01)', function () {
    $locked = new class implements \Corex\Support\Config\Source {
        public function has(string $key): bool
        {
            return $key === 'app.env';
        }

        public function get(string $key): mixed
        {
            return 'production';
        }
    };
    $modes = new OperationsMode();
    $store = new OperationsModeStore($modes, new SiteEnvironment([[SiteEnvironment::BY_DOTENV, $locked]]));

    $result = (new ModeCommand($this->service, $store, $modes))->execute('get', [], [], 0, $this->now);

    expect($result->mode)->toBe(OperationsMode::PRODUCTION)
        ->and($result->message)->toBe('Operations mode: production (set by APP_ENV).');
});

it('changes nothing when it reads the mode', function () {
    $this->command->execute('get', [], [], 0, $this->now);

    expect($this->store->isDeclared())->toBeFalse()
        ->and(modeCommandLog())->toBe([]);
});

// set — the same rules as the screen

it('puts the site into Coming soon when the acknowledgement is given, with the same history row the screen writes', function () {
    $result = $this->command->execute('set', ['coming-soon'], ['acknowledge' => true], 7, $this->now);
    $fromTheCommand = modeCommandLog();

    // The same change, made the way the screen makes it, on a clean slate.
    $GLOBALS['corex_test_options'] = [];
    $this->service->apply(new ModeChangeRequest('coming-soon', 7, $this->now, acknowledged: true));
    $fromTheScreen = modeCommandLog();

    $withoutTime = static fn (array $rows): array => array_map(
        static fn (array $row): array => array_diff_key($row, ['time' => 0]),
        $rows,
    );

    expect($result->ok)->toBeTrue()
        ->and($result->shouldExitNonZero())->toBeFalse()
        ->and($result->mode)->toBe(OperationsMode::COMING_SOON)
        ->and($result->message)->toBe('The site is now in Coming soon.')
        ->and($fromTheCommand)->toHaveCount(1)
        ->and($withoutTime($fromTheCommand))->toBe($withoutTime($fromTheScreen));
});

it('refuses a mode that changes what visitors get without --acknowledge, changes nothing, and fails', function (string $mode) {
    // FR-017: a change from the command line does not bypass the acknowledgement.
    $result = $this->command->execute('set', [$mode], [], 7, $this->now);

    expect($result->ok)->toBeFalse()
        ->and($result->shouldExitNonZero())->toBeTrue()
        ->and($result->message)->toContain('--acknowledge')
        ->and($this->store->isDeclared())->toBeFalse()
        ->and(modeCommandLog())->toBe([]);
})->with([OperationsMode::COMING_SOON, OperationsMode::MAINTENANCE, OperationsMode::FORMS_PAUSED]);

it('pauses forms with --acknowledge and leaves the pause again, writing the rows the screen writes (spec 124, FR-012)', function () {
    $paused = $this->command->execute('set', ['forms-paused'], ['acknowledge' => true], 7, $this->now);
    $left   = $this->command->execute('set', ['staging'], [], 7, $this->now);
    $fromTheCommand = modeCommandLog();

    // The same two changes, made the way the screen makes them, on a clean slate.
    $GLOBALS['corex_test_options'] = [];
    $this->service->apply(new ModeChangeRequest('forms-paused', 7, $this->now, acknowledged: true));
    $this->service->apply(new ModeChangeRequest('staging', 7, $this->now));
    $fromTheScreen = modeCommandLog();

    $withoutTime = static fn (array $rows): array => array_map(
        static fn (array $row): array => array_diff_key($row, ['time' => 0]),
        $rows,
    );

    expect($paused->ok)->toBeTrue()
        ->and($paused->mode)->toBe(OperationsMode::FORMS_PAUSED)
        ->and($left->ok)->toBeTrue()
        ->and($left->mode)->toBe(OperationsMode::STAGING)
        ->and($fromTheCommand)->toHaveCount(2)
        ->and($withoutTime($fromTheCommand))->toBe($withoutTime($fromTheScreen));
});

it('sets a mode that needs no confirmation without asking for one', function () {
    $result = $this->command->execute('set', ['development'], [], 7, $this->now);

    expect($result->ok)->toBeTrue()
        ->and($this->store->current())->toBe(OperationsMode::DEVELOPMENT)
        ->and(modeCommandLog())->toHaveCount(1);
});

it('refuses to go live without the typed phrase, and does not take --acknowledge for it', function (array $flags) {
    $result = $this->command->execute('set', ['production'], $flags, 7, $this->now);

    expect($result->ok)->toBeFalse()
        ->and($result->shouldExitNonZero())->toBeTrue()
        ->and($result->message)->toContain('--phrase=PRODUCTION')
        ->and($this->store->isDeclared())->toBeFalse()
        ->and(modeCommandLog())->toBe([]);
})->with([
    'no confirmation'   => [[]],
    'the wrong phrase'  => [['phrase' => 'production']],
    'an acknowledgement' => [['acknowledge' => true]],
]);

it('goes live with the typed phrase and a user to record it against', function () {
    $result = $this->command->execute('set', ['production'], ['phrase' => 'PRODUCTION'], 7, $this->now);

    expect($result->ok)->toBeTrue()
        ->and($this->store->current())->toBe(OperationsMode::PRODUCTION)
        ->and(modeCommandLog())->toHaveCount(1)
        ->and(modeCommandLog()[0]['user'])->toBe(7);
});

/** The command on a site where the named hardening facts fail. */
function blockedModeCommand(OperationsModeStore $store, PreviewAccess $preview, string ...$failing): ModeCommand
{
    $modes = new OperationsMode();

    return new ModeCommand(new ModeChangeService(
        $modes,
        $store,
        new ProductionReadinessSnapshotFactory(new HardeningChecks(), hardeningFacts: new FixedHardeningFacts(...$failing)),
        new ProductionLaunchService($store),
        $preview,
    ), $store, $modes);
}

it('names what blocks a launch and the phrase that goes over it, and changes nothing (FR-005, FR-012)', function (array $flags) {
    $result = blockedModeCommand($this->store, $this->preview, 'ssl', 'fileEditDisabled')
        ->execute('set', ['production'], $flags, 7, $this->now);

    expect($result->shouldExitNonZero())->toBeTrue()
        ->and($result->message)->toStartWith('2 checks still block going live: HTTPS')
        ->and($result->message)->toEndWith('Nothing was changed. Fix them, or run it again with --phrase="GO LIVE ANYWAY".')
        ->and(modeCommandLog())->toBe([]);
})->with(['no phrase' => [[]], 'the clean phrase' => [['phrase' => 'PRODUCTION']]]);

it('goes live over one blocker on its own phrase, saying which (FR-006, FR-012)', function () {
    $result = blockedModeCommand($this->store, $this->preview, 'ssl')
        ->execute('set', ['production'], ['phrase' => 'GO LIVE ANYWAY'], 7, $this->now);

    expect($result->ok)->toBeTrue()
        ->and($result->message)->toStartWith('The site is live. 1 blocker was overridden: HTTPS')
        ->and(array_column(modeCommandLog()[0]['overridden'], 'key'))->toBe(['ssl']);
});

it('says the site is live after a clean launch, and what Forms paused would do before it is acknowledged (FR-012)', function () {
    $paused = $this->command->execute('set', ['forms-paused'], [], 7, $this->now);
    $live   = $this->command->execute('set', ['production'], ['phrase' => 'PRODUCTION'], 7, $this->now);

    expect($paused->message)->toBe('Forms paused makes every form refuse visitors. Nothing was changed. Run it again with --acknowledge if that is what you intend.')
        ->and($live->message)->toBe('The site is live.');
});

it('will not go live as nobody, and says how to name somebody', function () {
    // WP-CLI runs as user 0 unless told otherwise, and a launch is recorded against a person.
    // Without this the launch service throws; the command says what to do instead.
    $result = $this->command->execute('set', ['production'], ['phrase' => 'PRODUCTION'], 0, $this->now);

    expect($result->ok)->toBeFalse()
        ->and($result->shouldExitNonZero())->toBeTrue()
        ->and($result->message)->toContain('--user')
        ->and($this->store->isDeclared())->toBeFalse()
        ->and(modeCommandLog())->toBe([]);
});

it('fails on a mode that does not exist, and lists the ones that do', function () {
    $result = $this->command->execute('set', ['holiday'], ['acknowledge' => true], 7, $this->now);

    expect($result->ok)->toBeFalse()
        ->and($result->shouldExitNonZero())->toBeTrue()
        ->and($result->message)->toContain('holiday')
        ->and($result->message)->toContain('development, staging, production, coming-soon, forms-paused, maintenance')
        ->and(modeCommandLog())->toBe([]);
});

it('fails when no mode is named', function () {
    $result = $this->command->execute('set', [], [], 7, $this->now);

    expect($result->ok)->toBeFalse()
        ->and($result->message)->toContain('wp corex mode set <mode>');
});

it('succeeds, and says nothing changed, when the site is already in the mode asked for', function () {
    // A deploy script that sets the mode on every run must not fail on the second run: the state
    // it wanted is the state it found.
    $this->command->execute('set', ['coming-soon'], ['acknowledge' => true], 7, $this->now);

    $again = $this->command->execute('set', ['coming-soon'], ['acknowledge' => true], 7, $this->now);

    expect($again->ok)->toBeTrue()
        ->and($again->shouldExitNonZero())->toBeFalse()
        ->and($again->message)->toContain('already')
        ->and(modeCommandLog())->toHaveCount(1);
});

it('removes the preview link when the command takes the site out of Coming soon', function () {
    // FR-012a, "from the screen and from the command line alike".
    $this->command->execute('set', ['coming-soon'], ['acknowledge' => true], 7, $this->now);
    $token = $this->preview->create(7, $this->now);

    $this->command->execute('set', ['staging'], [], 7, $this->now);

    expect($this->preview->exists())->toBeFalse()
        ->and($this->preview->accepts($token))->toBeFalse();
});

it('fails on an action that is neither get nor set', function () {
    $result = $this->command->execute('toggle', [], [], 7, $this->now);

    expect($result->ok)->toBeFalse()
        ->and($result->shouldExitNonZero())->toBeTrue();
});

it('succeeds with no flag at all when the site is already in a mode that would ask for one (FR-012)', function (string $mode) {
    $GLOBALS['corex_test_options'][OperationsModeStore::OPTION] = $mode;

    // Nobody (actor 0) and nothing acknowledged: a deploy script that runs again.
    $result = $this->command->execute('set', [$mode], [], 0, new DateTimeImmutable());

    expect($result->shouldExitNonZero())->toBeFalse()
        ->and($result->message)->toStartWith('No change: the site was already in ')
        ->and(modeCommandLog())->toBe([]);
})->with([OperationsMode::MAINTENANCE, OperationsMode::PRODUCTION]);

it('says that a mode only inherited is now chosen here, not that the site changed (FR-012)', function () {
    $result = $this->command->execute('set', [OperationsMode::STAGING], [], 0, new DateTimeImmutable());

    expect($result->shouldExitNonZero())->toBeFalse()
        ->and($result->message)->toContain('The site stays in')
        ->and(modeCommandLog())->toHaveCount(1);
});
