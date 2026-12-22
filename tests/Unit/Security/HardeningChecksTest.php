<?php

/**
 * Unit tests for the pure Security Center hardening checks (spec 063, Phase 4). No WordPress.
 * Contract: each row reflects a REAL verified fact; pass/warn is truthful; nothing invented.
 *
 * @package Corex\Tests\Unit\Security
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Config\Security\HardeningChecks;

beforeEach(function () {
    Functions\when('__')->returnArg();
});

/**
 * @return array{ssl:bool,fileEditDisabled:bool,debugDisplayOff:bool,defaultAdminAbsent:bool,indexingAllowed:bool,authSaltsConfigured:bool}
 */
function hardeningFacts(array $overrides = []): array
{
    return array_merge([
        'ssl'                => true,
        'fileEditDisabled'   => true,
        'debugDisplayOff'    => true,
        'defaultAdminAbsent' => true,
        'indexingAllowed'    => true,
        'authSaltsConfigured' => true,
        'trustedProxiesNarrow' => true,
        'trustedProxiesWellFormed' => true,
    ], $overrides);
}

it('passes every check on a fully hardened install', function () {
    $checks = (new HardeningChecks())->checks(hardeningFacts());

    expect($checks)->toHaveCount(7)
        ->and(array_column($checks, 'status'))->each->toBe(HardeningChecks::PASS);
});

it('warns on the exact check whose fact is false — never a fabricated pass', function () {
    $checks = (new HardeningChecks())->checks(hardeningFacts(['ssl' => false]));
    $ssl    = array_values(array_filter($checks, static fn (array $c): bool => $c['key'] === 'ssl'))[0];
    $others = array_filter($checks, static fn (array $c): bool => $c['key'] !== 'ssl');

    expect($ssl['status'])->toBe(HardeningChecks::WARN)
        ->and(array_column($others, 'status'))->each->toBe(HardeningChecks::PASS);
});

it('spec 124 FR-015: warns when the trusted proxies include a range that trusts every address, and says how to fix it', function () {
    $checks = array_column((new HardeningChecks())->checks(hardeningFacts(['trustedProxiesNarrow' => false])), null, 'key');

    expect($checks['trusted_proxies']['status'])->toBe(HardeningChecks::WARN)
        ->and($checks['trusted_proxies']['detail'])->toContain('every address')
        ->and($checks['trusted_proxies']['detail'])->toContain('wp corex security trusted-proxies');
});

it('spec 124 FR-015: warns, with its own sentence, when a trusted proxy line is not an address or range', function () {
    $checks = array_column((new HardeningChecks())->checks(hardeningFacts(['trustedProxiesWellFormed' => false])), null, 'key');

    expect($checks['trusted_proxies']['status'])->toBe(HardeningChecks::WARN)
        ->and($checks['trusted_proxies']['detail'])->toContain('not an address or a range')
        ->and($checks['trusted_proxies']['detail'])->toContain('ignores');
});

it('spec 124 FR-015: names the range that trusts every address first when a list has both problems', function () {
    $checks = array_column((new HardeningChecks())->checks(hardeningFacts([
        'trustedProxiesNarrow'     => false,
        'trustedProxiesWellFormed' => false,
    ])), null, 'key');

    expect($checks['trusted_proxies']['detail'])->toContain('every address');
});

it('passes the trusted proxy check for facts gathered before it existed', function () {
    $facts = hardeningFacts();
    unset($facts['trustedProxiesNarrow'], $facts['trustedProxiesWellFormed']);

    $checks = array_column((new HardeningChecks())->checks($facts), null, 'key');

    expect($checks['trusted_proxies']['status'])->toBe(HardeningChecks::PASS);
});

it('counts the warnings truthfully', function () {
    $engine = new HardeningChecks();

    expect($engine->warnings($engine->checks(hardeningFacts())))->toBe(0)
        ->and($engine->warnings($engine->checks(hardeningFacts(['ssl' => false, 'defaultAdminAbsent' => false]))))->toBe(2);
});

it('gives a warning check an actionable remediation detail', function () {
    $checks    = (new HardeningChecks())->checks(hardeningFacts(['fileEditDisabled' => false]));
    $fileEdit  = array_values(array_filter($checks, static fn (array $c): bool => $c['key'] === 'file_edit'))[0];

    expect($fileEdit['status'])->toBe(HardeningChecks::WARN)
        ->and($fileEdit['detail'])->toContain('DISALLOW_FILE_EDIT');
});

it('checks search indexing and authentication salts as explicit launch hardening signals', function () {
    $checks = (new HardeningChecks())->checks(hardeningFacts([
        'indexingAllowed' => false,
        'authSaltsConfigured' => false,
    ]));
    $byKey = array_column($checks, null, 'key');

    expect($byKey['search_indexing']['status'])->toBe(HardeningChecks::WARN)
        ->and($byKey['search_indexing']['detail'])->toContain('Settings › Reading')
        ->and($byKey['auth_salts']['status'])->toBe(HardeningChecks::WARN)
        ->and($byKey['auth_salts']['detail'])->toContain('wp-config.php');
});

it('spec 124 FR-018: says each check in short words that name no production site and carry no em dash', function () {
    $met   = (new HardeningChecks())->checks(hardeningFacts());
    $unmet = (new HardeningChecks())->checks(array_fill_keys(array_keys(hardeningFacts()), false));

    foreach ([...array_column($met, 'detail'), ...array_column($unmet, 'detail')] as $detail) {
        expect($detail)->not->toMatch('/production/i')->not->toContain("\u{2014}");
    }
});

it('spec 124 FR-018: names the three checks that matter only on a live site', function () {
    $keys = array_column((new HardeningChecks())->checks(hardeningFacts()), 'key');

    expect(array_values(array_filter($keys, HardeningChecks::isLiveOnly(...))))
        ->toBe(['ssl', 'debug_display', 'search_indexing']);
});

it('spec 124 FR-018: words a live-only check for a mode that comes before going live', function (string $key, bool $passes, string $note) {
    expect((new HardeningChecks())->beforeLiveNote($key, $passes, 'Staging'))->toBe($note);
})->with([
    'no HTTPS'          => ['ssl', false, 'This site is not served over HTTPS yet. The live site needs a certificate.'],
    'errors shown'      => ['debug_display', false, 'Errors are shown on the page. Set WP_DEBUG_DISPLAY to false before going live.'],
    'search allowed'    => ['search_indexing', true, 'Staging keeps search engines out for now. Settings › Reading will allow them once the site is live.'],
    'HTTPS in place'    => ['ssl', true, ''],
    'errors hidden'     => ['debug_display', true, ''],
    'search refused'    => ['search_indexing', false, ''],
    'a check for every mode' => ['file_edit', false, ''],
]);
