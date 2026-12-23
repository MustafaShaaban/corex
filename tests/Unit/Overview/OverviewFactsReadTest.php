<?php

/**
 * What the Overview's facts say about each source: off, not theirs to see, never recorded, or its
 * numbers (spec 133, user story 2, FR-050 and FR-052). No WordPress.
 *
 * @package Corex\Tests\Unit\Overview
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Activity\ActivityEvent;
use Corex\Activity\ActivityRepository;
use Corex\Activity\ActivityService;
use Corex\Config\Insights\InsightResult;
use Corex\Config\Insights\InsightStore;
use Corex\Config\Overview\Facts\EmailFacts;
use Corex\Config\Overview\Facts\InboxReach;
use Corex\Config\Overview\Facts\OverviewPeriod;
use Corex\Config\Overview\Facts\PerformanceFacts;
use Corex\Config\Overview\Facts\SignInFacts;
use Corex\Config\Overview\Facts\SignInRefusals;
use Corex\Config\Overview\Facts\SubmissionChange;
use Corex\Config\Overview\Facts\SubmissionFacts;
use Corex\Config\Overview\Facts\SubmissionKeeping;
use Corex\Config\Retention\RetentionSettings;
use Corex\Config\Retention\SubmissionRetention;
use Corex\Config\Retention\SubmissionRetentionAnonymizer;
use Corex\Config\Retention\SubmissionRetentionStore;
use Corex\Config\Retention\SubmissionRetentionTrash;
use Corex\Config\Security\LoginProtection\LoginProtectionSettingsStore;
use Corex\Config\Submissions\SubmissionAccessPolicy;
use Corex\Config\Submissions\SubmissionAccessScope;
use Corex\Config\Submissions\SubmissionFigures;
use Corex\Config\Submissions\SubmissionInboxReader;
use Corex\Container\Container;
use Corex\Forms\Catalog\FormCatalog;
use Corex\Forms\Flow\FlowRepository;
use Corex\Forms\Flow\FlowStore;
use Corex\Forms\FormRegistry;
use Corex\Multisite\PluginActivationInspector;
use Corex\Support\BootLogger;

beforeEach(function () {
    $this->stored = [];
    Functions\when('__')->returnArg();
    Functions\when('get_current_user_id')->justReturn(3);
    Functions\when('current_user_can')->justReturn(true);
    Functions\when('sanitize_title')->returnArg();
    Functions\when('get_option')->alias(fn (string $name, mixed $default = false): mixed => $this->stored[$name] ?? $default);
    $this->period = OverviewPeriod::of(7, new DateTimeImmutable('2026-03-14 15:00:00', new DateTimeZone('Africa/Cairo')));
});

function overviewPlugins(bool $active): PluginActivationInspector
{
    $plugins = Mockery::mock(PluginActivationInspector::class);
    $plugins->shouldReceive('isActive')->andReturn($active);

    return $plugins;
}

function overviewReach(bool $formsOn = true, bool $maySee = true, bool $manageAll = true): InboxReach
{
    $policy = Mockery::mock(SubmissionAccessPolicy::class);
    $policy->shouldReceive('scopeFor')->with(3)->andReturn($maySee ? new SubmissionAccessScope(3, $manageAll) : null);

    return new InboxReach($policy, overviewPlugins($formsOn));
}

/** The forms add-on's services, on a site that has no form of its own. */
function overviewForms(): Container
{
    $flows = Mockery::mock(FlowStore::class);
    $flows->shouldReceive('all')->andReturn([]);
    $container = new Container();
    $container->bind(FormCatalog::class, static fn (): FormCatalog => new FormCatalog(
        new FlowRepository($flows, new BootLogger(false)),
        new FormRegistry(),
    ));

    return $container;
}

/** @param list<ActivityEvent> $deletions what the activity record answers when asked for deletions */
function overviewSubmissionFacts(SubmissionFigures $figures, InboxReach $reach, array $deletions = []): SubmissionFacts
{
    $events = Mockery::mock(ActivityRepository::class);
    $events->shouldReceive('query')
        ->withArgs(static fn (array $asked): bool => $asked['kind'] === 'submission.deleted'
            && $asked['date_from']->format('Y-m-d H:i') === '2026-03-01 00:00')
        ->andReturn($deletions);
    $inbox = Mockery::mock(SubmissionInboxReader::class);
    $inbox->shouldReceive('flowIdsIn')->andReturn([]);
    $retention = new SubmissionRetention(
        new RetentionSettings(),
        Mockery::mock(SubmissionRetentionStore::class),
        Mockery::mock(SubmissionRetentionTrash::class),
        Mockery::mock(SubmissionRetentionAnonymizer::class),
    );

    return new SubmissionFacts(
        $figures,
        $inbox,
        $reach,
        new SubmissionKeeping($figures, $retention, new ActivityService($events)),
        new SubmissionChange(),
        overviewForms(),
    );
}

/**
 * Six submissions in the seven days to 15:00 on 14 March and six in the seven before, two of them
 * later than 15:00 on their last day.
 */
function overviewFigures(): SubmissionFigures&Mockery\MockInterface
{
    $figures = Mockery::mock(SubmissionFigures::class);
    $figures->shouldReceive('countByDay')->once()
        ->with(Mockery::type(SubmissionAccessScope::class), '2026-03-01', '2026-03-15', 'contact')
        ->andReturn(['2026-03-02' => 4, '2026-03-07' => 2, '2026-03-08' => 1, '2026-03-12' => 5]);
    $figures->shouldReceive('countByDay')->once()
        ->with(Mockery::type(SubmissionAccessScope::class), '2026-03-07 15:00:00', '2026-03-08', 'contact')
        ->andReturn(['2026-03-07' => 2]);
    $figures->shouldReceive('countByForm')->andReturn([]);

    return $figures;
}

it('compares today so far with the same hours of the earlier period, when every submission is still there', function () {
    $figures = overviewFigures();
    $figures->shouldReceive('kept')->andReturn(['first' => '2025-01-01', 'trashed' => 0]);

    $facts = overviewSubmissionFacts($figures, overviewReach())->gather($this->period, 'contact');

    expect($facts['state'])->toBe('ready')
        ->and($facts['days']->total)->toBe(6)
        ->and($facts['days']->days)->toHaveCount(7)
        ->and($facts['days']->days['2026-03-09'])->toBe(0)
        ->and($facts['days']->busiestDay)->toBe('2026-03-12')
        ->and($facts['change'])->toBe(50)
        ->and($facts['removed'])->toBeFalse()
        ->and($facts['forms'])->toBe([]);
});

it('says no change when a submission was deleted inside the periods', function () {
    $figures = overviewFigures();
    $figures->shouldReceive('kept')->andReturn(['first' => '2025-01-01', 'trashed' => 0]);
    $deletion = (new ReflectionClass(ActivityEvent::class))->newInstanceWithoutConstructor();

    $facts = overviewSubmissionFacts($figures, overviewReach(), [$deletion])->gather($this->period, 'contact');

    expect($facts['change'])->toBeNull()->and($facts['removed'])->toBeTrue()->and($facts['days']->total)->toBe(6);
});

it('keeps the counts and says no change when what was kept cannot be read', function () {
    $figures = overviewFigures();
    $figures->shouldReceive('kept')->andThrow(new RuntimeException('The database is away.'));

    $facts = overviewSubmissionFacts($figures, overviewReach())->gather($this->period, 'contact');

    expect($facts['change'])->toBeNull()
        ->and($facts['days']->total)->toBe(6);
});

it('counts nothing without the forms add-on or without an inbox', function (bool $formsOn, bool $maySee, string $state) {
    $figures = Mockery::mock(SubmissionFigures::class);
    $figures->shouldNotReceive('countByDay');

    expect(overviewSubmissionFacts($figures, overviewReach($formsOn, $maySee))->gather($this->period))
        ->toBe(['state' => $state]);
})->with([
    'the add-on is off' => [false, true, 'off'],
    'not their inbox'   => [true, false, 'hidden'],
]);

it('says the email add-on is off, which is not a zero', function () {
    expect((new EmailFacts(overviewPlugins(false), new Container()))->gather($this->period))->toBe(['state' => 'off']);
});

it('does not count email for somebody who may not open its screen', function () {
    Functions\when('current_user_can')->justReturn(false);

    expect((new EmailFacts(overviewPlugins(true), new Container()))->gather($this->period))->toBe(['state' => 'hidden']);
});

/** @param array<string,int> $counted */
function overviewRefusals(?string $first, array $counted = []): SignInRefusals
{
    $refusals = Mockery::mock(SignInRefusals::class);
    $refusals->shouldReceive('firstRecord')->andReturn($first === null ? null : new DateTimeImmutable($first, new DateTimeZone('UTC')));
    $refusals->shouldReceive('countByDay')->andReturn($counted);
    $refusals->shouldReceive('networksOn')
        ->withArgs(static fn (DateTimeImmutable $day): bool => $day->format('Y-m-d e') === '2026-03-13 Africa/Cairo')
        ->andReturn(['networks' => 4, 'locked' => 2]);

    return $refusals;
}

function overviewSignIns(object $test, SignInRefusals $refusals, bool $limited = true, int $retainDays = 30): array
{
    $test->stored[LoginProtectionSettingsStore::OPTION] = [
        // The address is hidden throughout, so a limit that is off is told from protection that is off.
        LoginProtectionSettingsStore::HIDE_WP_LOGIN  => true,
        LoginProtectionSettingsStore::HIDE_ADMIN     => false,
        LoginProtectionSettingsStore::LIMIT_ATTEMPTS => $limited,
        'enabled'     => true,
        'retain_days' => $retainDays,
    ];

    return (new SignInFacts(new LoginProtectionSettingsStore(), $refusals))->gather($test->period);
}

it('leaves the days whose sign-in records are deleted out, and says how many are left', function () {
    $facts = overviewSignIns($this, overviewRefusals('2026-01-01 10:00:00', ['2026-03-13' => 9]), retainDays: 5);

    expect($facts['state'])->toBe('ready')
        ->and($facts['recordedDays'])->toBe(5)
        ->and($facts['days']->days['2026-03-09'])->toBeNull()
        ->and($facts['days']->days['2026-03-10'])->toBe(0)
        ->and($facts['days']->total)->toBe(9)
        ->and($facts['busiest'])->toBe(['networks' => 4, 'locked' => 2]);
});

it('starts at the first record, on the day it was at the site', function () {
    // Cairo is two hours ahead: late on the 11th in UTC is the 12th at the site.
    $facts = overviewSignIns($this, overviewRefusals('2026-03-11 22:30:00'));

    expect($facts['recordedDays'])->toBe(3)
        ->and($facts['days']->days['2026-03-11'])->toBeNull()
        ->and($facts['days']->days['2026-03-12'])->toBe(0)
        ->and($facts['busiest'])->toBeNull();
});

it('says so when sign-ins are not limited, and when none was ever recorded', function () {
    expect(overviewSignIns($this, overviewRefusals('2026-01-01 10:00:00'), limited: false))->toBe(['state' => 'off'])
        ->and(overviewSignIns($this, overviewRefusals(null)))->toBe(['state' => 'never']);

    Functions\when('current_user_can')->justReturn(false);
    expect(overviewSignIns($this, overviewRefusals(null)))->toBe(['state' => 'hidden']);
});

it('has no score before the first check', function () {
    expect((new PerformanceFacts(new InsightStore()))->gather())->toBe(['state' => 'none']);
});

it('keeps the last score beside a check that did not finish', function () {
    $store = new InsightStore();
    $state = $store->put([], new InsightResult('performance', 'Performance', 71, 'Fair.', [], [], 100));
    $state = $store->put($state, new InsightResult('performance', 'Performance', 88, 'Good.', [], [], 200));
    $this->stored['corex_insights'] = $store->put($state, InsightResult::failed('performance', 'Performance', 'quota', 'Try later.', 300));

    $facts = (new PerformanceFacts($store))->gather();

    expect($facts['score'])->toBe(88)
        ->and($facts['scoredAt'])->toBe(200)
        ->and($facts['summary'])->toBe('Good.')
        ->and($facts['lastFailed'])->toBeTrue()
        ->and($facts['checks'])->toBe([
            ['score' => null, 'checkedAt' => 300],
            ['score' => 88, 'checkedAt' => 200],
            ['score' => 71, 'checkedAt' => 100],
        ]);
});
