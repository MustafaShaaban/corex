<?php

/**
 * Hardening by mode (spec 124, User Story 9, FR-018), as the screens draw it on a real install.
 *
 * Contract: in Development and Staging the checks that matter only on a live site are under "Before
 * going live" and in no count; every other mode counts all seven; the launch gate asks the same of
 * the site in every mode. The mode and the hardening facts are the test's, never the install's.
 *
 * @package Corex\Tests\Integration\Config
 */

declare(strict_types=1);

use Corex\Boot;
use Corex\Config\Insights\InsightRegistry;
use Corex\Config\Notifications\CommandCenterWidget;
use Corex\Config\Operations\ModePanel;
use Corex\Config\Operations\OperationsMode;
use Corex\Config\Operations\OperationsModeStore;
use Corex\Config\Operations\ProductionReadinessSnapshotFactory;
use Corex\Config\Operations\ReadinessSnapshot;
use Corex\Config\Overview\Cards\ReadinessCard;
use Corex\Config\Overview\Drawing\OverviewCardMarkup;
use Corex\Config\Readiness\ChecklistMarkup;
use Corex\Config\Readiness\HardeningFactSource;
use Corex\Config\Readiness\LaunchChecklist;
use Corex\Config\Readiness\ReadinessController;
use Corex\Config\Readiness\ReadinessWords;
use Corex\Config\Readiness\SiteReadinessFacts;
use Corex\Config\Security\HardeningChecks;
use Corex\Config\Security\OperationsSecurityScreen;
use Corex\Multisite\PluginActivationInspector;
use Corex\Tests\Fixtures\Operations\FixedHardeningFacts;
use Corex\Tests\Support\RecordingNotificationService;
use Corex\Tests\Support\OverviewReadings;

beforeEach(function () {
    $this->container = Boot::app()->container();
    $this->mode      = '';
    $this->answer    = fn (): string => $this->mode;
    add_filter('pre_option_' . OperationsModeStore::OPTION, $this->answer);
});

afterEach(function () {
    remove_filter('pre_option_' . OperationsModeStore::OPTION, $this->answer);
});

/** Readiness of this install's content with the hardening facts given; no event, so no notice. */
function modeReadiness(HardeningFactSource $facts): ProductionReadinessSnapshotFactory
{
    return new ProductionReadinessSnapshotFactory(
        new HardeningChecks(),
        null,
        $facts,
        Boot::app()->container()->make(SiteReadinessFacts::class),
    );
}

function modeSnapshot(string ...$failing): ReadinessSnapshot
{
    return modeReadiness(new FixedHardeningFacts(...$failing))->fromCurrentSite(new DateTimeImmutable('2026-12-23T10:00:00+00:00'));
}

/** One card of Operations & Security, `checksCard` or `overviewCard`, for this snapshot. */
function operationsCard(string $card, ReadinessSnapshot $snapshot): DOMXPath
{
    $screen = Boot::app()->container()->make(OperationsSecurityScreen::class);

    return modeMarkup((string) (new ReflectionMethod($screen, $card))->invoke($screen, $snapshot));
}

function overviewReadiness(string ...$failing): DOMXPath
{
    $container = Boot::app()->container();

    return modeMarkup((new ReadinessCard(
        modeReadiness(new FixedHardeningFacts(...$failing)),
        new LaunchChecklist(),
        new ChecklistMarkup(),
        $container->make(PluginActivationInspector::class),
        $container->make(OperationsModeStore::class),
        $container->make(OverviewCardMarkup::class),
    ))->render(OverviewReadings::week()));
}

function modeMarkup(string $html): DOMXPath
{
    $document = new DOMDocument();
    $document->loadHTML('<?xml encoding="utf-8"?><body>' . $html . '</body>', LIBXML_NOERROR);

    return new DOMXPath($document);
}

/** @return list<string> */
function modeTexts(DOMXPath $markup, string $query): array
{
    return array_map(
        static fn (DOMNode $node): string => trim((string) $node->textContent),
        iterator_to_array($markup->query($query), false),
    );
}

/** The summary's "Hardening warnings" row: its number and its note. */
function hardeningSummary(ReadinessSnapshot $snapshot): string
{
    $rows = modeTexts(operationsCard('overviewCard', $snapshot), '//li[contains(., "Hardening warnings")]//span[contains(@class, "summary-value")]');

    return $rows[0];
}

const LIVE_ONLY_KEYS = ['ssl', 'debug_display', 'search_indexing'];

it('spec 124 US9.1: lists the live-only checks under "Before going live" in Development, each with its state', function () {
    $this->mode = OperationsMode::DEVELOPMENT;
    $card       = operationsCard('checksCard', modeSnapshot('ssl', 'debugDisplayOff'));

    expect(modeTexts($card, '//h2'))->toBe(['Hardening checks', 'Before going live'])
        ->and(modeTexts($card, '//section[2]//li/@data-check'))->toBe(LIVE_ONLY_KEYS)
        ->and(modeTexts($card, '//section[2]//li/span[contains(@class, "corex-state-chip")]'))
        ->toBe(['Blocks going live', 'Blocks going live', 'Ready'])
        ->and(modeTexts($card, '//section[1]//p'))->toBe(['These matter in every mode, Development included.'])
        ->and(modeTexts($card, '//section[2]//p')[0])->toContain('while the site is in Development.')
        ->and($card->document->textContent)->not->toMatch('/production/i');
});

it('spec 124 US9.2: leaves the live-only checks out of the Hardening, Overview and summary counts', function (string $mode) {
    $this->mode = $mode;
    $unmet      = ['ssl', 'debugDisplayOff', 'fileEditDisabled'];
    $card       = operationsCard('checksCard', modeSnapshot(...$unmet));

    expect(modeTexts($card, '//span[@class="corex-opsec__count"]'))->toBe(['3 of 4 ready'])
        ->and(modeTexts($card, '//*[@role="progressbar"]/@aria-valuetext'))->toBe(['3 of 4 ready'])
        ->and(hardeningSummary(modeSnapshot(...$unmet)))->toBe('12 more to settle before going live, not counted now');

    // The same card with the live-only checks met: the count does not move.
    $overview = overviewReadiness(...$unmet);
    $count    = modeTexts($overview, '//span[@class="corex-overview__count"]');

    expect($count)->toBe(modeTexts(overviewReadiness('fileEditDisabled'), '//span[@class="corex-overview__count"]'))
        // The live-only checks stand in the open, outside "Show the ... done", whatever their state.
        ->and(modeTexts($overview, '//h3[not(ancestor::details)]'))->toBe(['Before going live'])
        ->and(modeTexts($overview, '//h3[.="Before going live"]/following-sibling::ul[1]/li/@data-check'))->toBe(LIVE_ONLY_KEYS)
        ->and(modeTexts($overview, '//section/ul/li[@data-check="ssl"]'))->toBe([]);
})->with([OperationsMode::DEVELOPMENT, OperationsMode::STAGING]);

it('spec 124 US9.3: says Staging keeps search engines out, with no warning', function () {
    $this->mode = OperationsMode::STAGING;
    $card       = operationsCard('checksCard', modeSnapshot());

    expect(modeTexts($card, '//li[@data-check="search_indexing"]//span[contains(@class, "note")]'))
        ->toBe(['Staging keeps search engines out for now. Settings › Reading will allow them once the site is live.'])
        ->and(modeTexts($card, '//li[contains(@class, "is-done")]'))->toHaveCount(7)
        ->and(hardeningSummary(modeSnapshot()))->toBe('0');
});

it('spec 124 FR-018: says when Settings › Reading discourages search engines, in Staging too', function () {
    $this->mode = OperationsMode::STAGING;
    $card       = operationsCard('checksCard', modeSnapshot('indexingAllowed'));

    expect(modeTexts($card, '//section[2]//li[@data-check="search_indexing"]')[0])
        ->toContain('Blocks going live')
        ->toContain('Settings › Reading asks search engines not to index this site.')
        ->and(hardeningSummary(modeSnapshot('indexingAllowed')))->toBe('01 more to settle before going live, not counted now');
});

it('spec 124 US9.4: the launch gate asks the same of the site in every mode', function () {
    $evidence = [];
    foreach ((new OperationsMode())->all() as $mode) {
        $this->mode      = $mode;
        $snapshot        = modeSnapshot('ssl');
        $evidence[$mode] = [$snapshot->blockingKeys(), $snapshot->targetHash(), $snapshot->checks()];
    }

    expect($evidence[OperationsMode::DEVELOPMENT][0])->toBe(['ssl']);
    foreach ($evidence as $gate) {
        expect($gate)->toBe($evidence[OperationsMode::PRODUCTION]);
    }
});

it('spec 124 US9.5: counts all seven in one group in every other mode', function (string $mode) {
    $this->mode = $mode;
    $card       = operationsCard('checksCard', modeSnapshot('ssl'));

    expect(modeTexts($card, '//h2'))->toBe(['Hardening checks'])
        ->and(modeTexts($card, '//li'))->toHaveCount(7)
        ->and(modeTexts($card, '//span[@class="corex-opsec__count"]'))->toBe(['6 of 7 ready'])
        ->and(modeTexts($card, '//p'))->toBe([])
        ->and(hardeningSummary(modeSnapshot('ssl')))->toBe('1')
        ->and(modeTexts(overviewReadiness('ssl'), '//h3[.="Security and hosting"]/following-sibling::ul[1]/li'))->toHaveCount(6)
        ->and(modeTexts(overviewReadiness('ssl'), '//h3[.="Before going live"]'))->toBe([])
        ->and(modeTexts(overviewReadiness('ssl'), '//section/ul/li[@data-check="ssl"]'))->toHaveCount(1);
})->with([OperationsMode::PRODUCTION, OperationsMode::COMING_SOON, OperationsMode::FORMS_PAUSED, OperationsMode::MAINTENANCE]);

it('spec 124 FR-018: says "Could not check" in both groups in Staging when the facts cannot be read', function () {
    $this->mode = OperationsMode::STAGING;
    $snapshot   = modeReadiness(new class extends HardeningFactSource {
        public function gather(): array
        {
            throw new RuntimeException('The facts could not be read.');
        }
    })->fromCurrentSite(new DateTimeImmutable('now'));
    $card = operationsCard('checksCard', $snapshot);

    expect(array_unique(modeTexts($card, '//li/span[contains(@class, "corex-state-chip")]')))->toBe(['Could not check'])
        ->and(array_unique(modeTexts($card, '//li/span[contains(@class, "note")]')))->toBe(['This could not be checked.'])
        ->and(modeTexts($card, '//span[@class="corex-opsec__count"]'))->toBe(['0 of 4 ready'])
        // Nobody knows whether these three are met, so none is said to be left to settle.
        ->and(hardeningSummary($snapshot))->toBe('4');
});

it('spec 124 FR-018: what going live asks counts every check in Staging, on each of its screens', function () {
    $this->mode = OperationsMode::STAGING;
    $snapshot   = modeSnapshot('ssl');
    $container  = Boot::app()->container();
    $readiness  = modeReadiness(new FixedHardeningFacts('ssl'));
    $gate       = (new LaunchChecklist())->build($snapshot, ReadinessWords::GATE);
    $standing   = (new LaunchChecklist())->forMode($snapshot, ReadinessWords::GATE, OperationsMode::STAGING);
    $groups     = [ReadinessSnapshot::GROUP_SECURITY, ReadinessSnapshot::GROUP_SITE];
    expect($gate['count'])->not->toBe($standing['count']);

    $summary = modeTexts(operationsCard('overviewCard', $snapshot), '//li[contains(., "Production readiness")]//span[contains(@class, "summary-value")]');

    $route = (new ReadinessController(
        $readiness,
        new LaunchChecklist(),
        new OperationsMode(),
        $container->make(OperationsModeStore::class),
        $container->make(ModePanel::class),
    ))->show()->get_data()['data']['checklist'];

    ob_start();
    (new CommandCenterWidget(
        new OperationsMode(),
        $container->make(OperationsModeStore::class),
        new RecordingNotificationService(),
        $readiness,
        new LaunchChecklist(),
    ))->render();
    $widget = (string) ob_get_clean();

    // The Environment tab reads the install's own facts, so its shape is held and not its numbers.
    $screen      = $container->make(OperationsSecurityScreen::class);
    $environment = (new ReflectionMethod($screen, 'readinessPayload'))->invoke($screen);

    expect($summary[0])->toStartWith($gate['count'])
        ->and($route['count'])->toBe($gate['count'])
        ->and(array_column($route['groups'], 'key'))->toBe($groups)
        ->and($widget)->toContain($gate['count'])
        ->and(array_column($environment['groups'], 'key'))->toBe($groups);
});

it('spec 124 FR-018: scores HTTPS in Insights only once the site is live', function (string $mode, string $said, bool $advised) {
    $this->mode = $mode;
    $http       = static fn (): string => 'http://not-secure.test';
    $offline    = static fn (): WP_Error => new WP_Error('offline', 'No request leaves this test.');
    add_filter('pre_option_home', $http);
    add_filter('pre_http_request', $offline);

    $result = Boot::app()->container()->make(InsightRegistry::class)->find('readiness')?->run('http://not-secure.test');

    remove_filter('pre_option_home', $http);
    remove_filter('pre_http_request', $offline);

    expect(array_column($result->metrics, 'value', 'label')['HTTPS enabled'])->toBe($said)
        ->and(str_contains(implode(' ', $result->recommendations), 'HTTPS'))->toBe($advised);
})->with([
    'Development' => [OperationsMode::DEVELOPMENT, 'Not yet, needed before going live', false],
    'Staging'     => [OperationsMode::STAGING, 'Not yet, needed before going live', false],
    'Production'  => [OperationsMode::PRODUCTION, 'No', true],
]);
