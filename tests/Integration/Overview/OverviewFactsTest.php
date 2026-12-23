<?php

/**
 * The Overview's facts on a real site, through the container (spec 133, user story 2): everything
 * resolves, and nobody is told of a thing whose screen they may not open.
 *
 * @package Corex\Tests\Integration\Overview
 */

declare(strict_types=1);

use Corex\Boot;
use Corex\Config\Operations\OperationsMode;
use Corex\Config\Operations\OperationsModeStore;
use Corex\Config\Overview\Facts\EmailFacts;
use Corex\Config\Overview\Facts\InboxFacts;
use Corex\Config\Overview\Facts\InboxReach;
use Corex\Config\Overview\Facts\NeedsYou;
use Corex\Config\Overview\Facts\NeedsYouFacts;
use Corex\Config\Overview\Facts\OverviewPeriod;
use Corex\Config\Overview\Facts\OverviewReader;
use Corex\Config\Overview\Facts\PerformanceFacts;
use Corex\Config\Overview\Facts\SetupFacts;
use Corex\Config\Overview\Facts\SignInFacts;
use Corex\Config\Overview\Facts\SubmissionFacts;
use Corex\Config\Releases\ReleaseRestGateway;
use Corex\Config\Security\LoginProtection\LoginProtectionSettingsStore;
use Corex\Multisite\PluginActivationInspector;
use Corex\Support\Config\ConfigInterface;
use Corex\Update\UpdateService;

beforeEach(function () {
    $this->make = static fn (string $class): object => Boot::app()->container()->make($class);
    $this->reading = ($this->make)(OverviewReader::class)->open(30, '', current_datetime());
    $this->people = [];
    $this->as = function (string $role): void {
        $this->people[] = $id = (int) wp_insert_user([
            'user_login' => 'cx-overview-' . wp_generate_password(8, false),
            'user_pass'  => wp_generate_password(),
            'role'       => $role,
        ]);
        wp_set_current_user($id);
    };
    $this->kept = $this->modeOption = $this->loginOption = '__return_false';
    $this->setup = function (array $config): SetupFacts {
        $values = Mockery::mock(ConfigInterface::class);
        $values->shouldReceive('get')->andReturnUsing(static fn (string $key, mixed $default = null): mixed => $config[$key] ?? $default);

        return new SetupFacts(
            $values,
            ($this->make)(PluginActivationInspector::class),
            ($this->make)(ReleaseRestGateway::class),
            ($this->make)(OperationsModeStore::class),
            ($this->make)(LoginProtectionSettingsStore::class),
        );
    };
});

afterEach(function () {
    remove_filter('pre_site_transient_update_plugins', $this->kept);
    remove_filter('pre_option_' . OperationsModeStore::OPTION, $this->modeOption);
    remove_filter('pre_option_' . LoginProtectionSettingsStore::OPTION, $this->loginOption);
    wp_set_current_user(0);
    require_once ABSPATH . 'wp-admin/includes/user.php';
    foreach ($this->people as $id) {
        wp_delete_user($id);
    }
});

it('reads every fact for an administrator', function () {
    ($this->as)('administrator');
    $period = OverviewPeriod::of(30, current_datetime());

    expect(($this->make)(SubmissionFacts::class)->gather($period)['state'])->toBe('ready')
        ->and(($this->make)(EmailFacts::class)->gather($period))->toHaveKeys(['sent', 'failed', 'captured', 'waiting'])
        ->and(($this->make)(SignInFacts::class)->gather($period)['state'])->toBeIn(['off', 'never', 'ready'])
        ->and(($this->make)(PerformanceFacts::class)->gather()['state'])->toBeIn(['none', 'ready'])
        ->and(($this->make)(InboxFacts::class)->counts())->toHaveKeys(['open', 'yours', 'unread']);

    $facts = ($this->make)(NeedsYouFacts::class)->gather($this->reading);
    expect($facts[NeedsYou::WAITING])->toHaveKeys(['total', 'unowned'])
        ->and($facts[NeedsYou::EMAIL])->toHaveKeys(['failed', 'addresses', 'unlisted'])
        ->and($facts[NeedsYou::LOGIN])->toHaveKey('off')
        ->and(($this->make)(NeedsYou::class)->build($facts))->toHaveKeys(['items', 'unchecked']);
});

it('tells a person with none of these screens nothing', function () {
    ($this->as)('subscriber');
    $period = OverviewPeriod::of(30, current_datetime());

    expect(($this->make)(NeedsYouFacts::class)->gather($this->reading))->toBe([])
        ->and(($this->make)(SubmissionFacts::class)->gather($period))->toBe(['state' => 'hidden'])
        ->and(($this->make)(EmailFacts::class)->gather($period))->toBe(['state' => 'hidden'])
        ->and(($this->make)(SignInFacts::class)->gather($period))->toBe(['state' => 'hidden']);
});

it('reads what WordPress knows of an update, and fails when it knows nothing', function () {
    ($this->as)('administrator');
    $setup = ($this->setup)(['updates.endpoint' => 'https://updates.example.com']);
    $file = plugin_basename(COREX_CORE_FILE);
    $kept = null;
    $this->kept = static function () use (&$kept): mixed {
        return $kept;
    };
    add_filter('pre_site_transient_update_plugins', $this->kept);

    $kept = (object) ['response' => [$file => (object) ['new_version' => '999.0.0']]];
    expect($setup->seesUpdates())->toBeTrue()->and($setup->update())->toBe(['version' => '999.0.0']);

    $kept = (object) ['response' => [$file => (object) ['new_version' => COREX_CORE_VERSION]]];
    expect($setup->update())->toBe(['version' => null]);

    $kept = (object) ['response' => []];
    expect($setup->update())->toBe(['version' => null]);

    $kept = (object) ['response' => [], UpdateService::FAILED => true];
    expect(static fn () => $setup->update())->toThrow(RuntimeException::class);

    $kept = 'nothing kept';
    expect(static fn () => $setup->update())->toThrow(RuntimeException::class);
});

it('names a source it could not read, and still reads the others', function () {
    ($this->as)('administrator');
    $this->kept = static fn (): string => 'nothing kept';
    add_filter('pre_site_transient_update_plugins', $this->kept);

    $facts = (new NeedsYouFacts(
        ($this->make)(InboxReach::class),
        ($this->make)(EmailFacts::class),
        ($this->setup)(['updates.endpoint' => 'https://updates.example.com']),
    ))->gather($this->reading);

    expect($facts)->toHaveKey(NeedsYou::UPDATE)
        ->and($facts[NeedsYou::UPDATE])->toBeNull()
        ->and($facts[NeedsYou::WAITING])->not->toBeNull()
        ->and((new NeedsYou())->build($facts)['unchecked'])->toContain(['key' => 'update', 'name' => 'CoreX updates']);
});

it('does not ask about updates on a site told of no update source', function () {
    ($this->as)('administrator');

    expect(($this->setup)([])->seesUpdates())->toBeFalse();
});

it('names the captcha keys that are missing, for a service that needs them', function (array $config, array $missing) {
    expect(($this->setup)($config)->captcha())->toBe(['missing' => $missing]);
})->with([
    'both'            => [['captcha.driver' => 'turnstile'], ['site_key', 'secret']],
    'the secret'      => [['captcha.driver' => 'hcaptcha', 'captcha.site_key' => 'k', 'captcha.secret' => ' '], ['secret']],
    'none'            => [['captcha.driver' => 'recaptcha', 'captcha.site_key' => 'k', 'captcha.secret' => 's'], []],
    'a keyless check' => [['captcha.driver' => 'none'], []],
]);

it('asks for a From address only where email is on, and says when there is none', function () {
    ($this->as)('administrator');

    expect(($this->setup)([])->seesMailFrom())->toBe(($this->make)(PluginActivationInspector::class)->isActive(EmailFacts::EMAIL_PLUGIN))
        ->and(($this->setup)([])->mailFrom())->toBe(['set' => false])
        ->and(($this->setup)(['mail.from.address' => 'hello@example.com'])->mailFrom())->toBe(['set' => true]);
});

it('says login protection is off only on a live site', function (string $mode, bool $switchedOn, bool $off) {
    $this->modeOption = static fn (): string => $mode;
    $this->loginOption = static fn (): array => ['enabled' => $switchedOn, 'hide_wp_login' => false, 'hide_admin' => false, 'limit_attempts' => $switchedOn];
    add_filter('pre_option_' . OperationsModeStore::OPTION, $this->modeOption);
    add_filter('pre_option_' . LoginProtectionSettingsStore::OPTION, $this->loginOption);

    expect(($this->setup)([])->login())->toBe(['off' => $off]);
})->with([
    'live and off'     => [OperationsMode::PRODUCTION, false, true],
    'live and on'      => [OperationsMode::PRODUCTION, true, false],
    'not live and off' => [OperationsMode::DEVELOPMENT, false, false],
]);
