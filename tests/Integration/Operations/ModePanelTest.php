<?php

/**
 * Spec 124, User Stories 1, 2, 3 and 5: the mode panel and the history as WordPress draws them.
 *
 * @package Corex\Tests\Integration\Operations
 */

declare(strict_types=1);

use Corex\Access\CorexAbility;
use Corex\Config\Operations\ModeHistory;
use Corex\Config\Operations\ModePanel;
use Corex\Config\Operations\ReadinessSnapshot;
use Corex\Config\Operations\OperationsMode;
use Corex\Config\Operations\OperationsModeStore;
use Corex\Config\Operations\ProductionReadinessSnapshotFactory;
use Corex\Config\Security\HardeningChecks;
use Corex\Tests\Fixtures\Operations\FixedHardeningFacts;
use Corex\Tests\Support\SavedOption;

beforeEach(function () {
    $this->savedMode = get_option('corex_operations_mode', null);
    $this->savedLog  = get_option('corex_operations_mode_log', null);
    $this->savedUser = get_current_user_id();
    $this->mode      = 'production';
    $this->pinned    = fn (): string => $this->mode;
    add_filter('pre_option_corex_operations_mode', $this->pinned);

    $admins = get_users(['role' => 'administrator', 'number' => 1, 'fields' => 'ID']);
    wp_set_current_user((int) $admins[0]);

    $this->panel = \Corex\Boot::app()->container()->make(ModePanel::class);
});

afterEach(function () {
    remove_filter('pre_option_corex_operations_mode', $this->pinned);
    SavedOption::restore('corex_operations_mode', $this->savedMode);
    SavedOption::restore('corex_operations_mode_log', $this->savedLog);
    wp_set_current_user($this->savedUser);
});

function panelSnapshot(string ...$failing): ReadinessSnapshot
{
    return (new ProductionReadinessSnapshotFactory(new HardeningChecks(), hardeningFacts: new FixedHardeningFacts(...$failing)))
        ->fromCurrentSite(new DateTimeImmutable('now'));
}

function panelPage(string $html): DOMXPath
{
    $document = new DOMDocument();
    // libxml knows no HTML5 element and warns about each one.
    $before = libxml_use_internal_errors(true);
    $document->loadHTML('<?xml encoding="utf-8"?>' . $html);
    libxml_clear_errors();
    libxml_use_internal_errors($before);

    return new DOMXPath($document);
}

/** @return list<string> the value of every node an expression finds */
function panelValues(DOMXPath $page, string $expression): array
{
    return array_map(
        static fn (DOMNode $node): string => trim((string) preg_replace('/\s+/', ' ', $node->textContent)),
        iterator_to_array($page->query($expression), false),
    );
}

it('draws the six modes as one group of radio cards and marks the one in force (FR-001, US-OPS-01)', function () {
    $page = panelPage($this->panel->render(panelSnapshot()));

    expect(panelValues($page, '//fieldset//input[@type="radio" and @name="corex_mode"]/@value'))
        ->toBe(['development', 'staging', 'production', 'coming-soon', 'forms-paused', 'maintenance'])
        ->and(panelValues($page, '//input[@checked]/@value'))->toBe(['production'])
        ->and(panelValues($page, '//label[.//span[@class="corex-mode__now"]]//input/@value'))->toBe(['production']);
});

it('says what the current mode does with all four areas and asks for nothing (US-OPS-01)', function () {
    $page = panelPage($this->panel->render(panelSnapshot()));
    $plan = '//div[@data-mode="production"]';

    expect(panelValues($page, $plan . '//caption'))->toBe(['What this mode does'])
        ->and(panelValues($page, $plan . '//tbody//th'))->toBe(['Email', 'Form submissions', 'Search engines', 'Analytics'])
        ->and(panelValues($page, $plan . '//input'))->toBe([]);
});

it('sets a considered mode beside the current one, and says where nothing changes (FR-001, US-OPS-02)', function () {
    $page  = panelPage($this->panel->render(panelSnapshot(), 'maintenance'));
    $after = '//div[@data-mode="maintenance"]//tbody/tr/td[2]';

    expect(panelValues($page, '//div[contains(@class, "is-active")]/@data-mode'))->toBe(['maintenance'])
        ->and(panelValues($page, '//div[@data-mode="maintenance"]//caption'))->toBe(['Switching to Maintenance: what would change'])
        ->and(panelValues($page, '//div[@data-mode="maintenance"]//thead//th'))->toBe(['Now: Production', 'After: Maintenance'])
        ->and(panelValues($page, $after))->toBe(['No change', 'Closed to visitors', 'Told to come back later', 'No change'])
        ->and(panelValues($page, $after . '[@class="is-change"]'))->toHaveCount(2);
});

it('gives each tick its own mode as its value, so one never confirms another (FR-003)', function () {
    $page = panelPage($this->panel->render(panelSnapshot()));

    expect(panelValues($page, '//input[@name="corex_confirm[]"]/@value'))->toBe(['coming-soon', 'forms-paused', 'maintenance']);
});

it('lists each blocker as a link to its fix and asks for GO LIVE ANYWAY (FR-005)', function () {
    $this->mode = 'staging';
    $snapshot   = panelSnapshot('indexingAllowed', 'ssl');
    $page       = panelPage($this->panel->render($snapshot, 'production'));
    $box        = '//div[@data-mode="production"]';

    expect(panelValues($page, $box . '//li/a'))->toBe(array_column($snapshot->blockers(), 'label'))
        ->and(panelValues($page, $box . '//li/a/@href'))->toBe(array_column($snapshot->blockers(), 'url'))
        ->and(panelValues($page, $box . '//label/code'))->toBe(['GO LIVE ANYWAY'])
        ->and(panelValues($page, $box . '//div[@class="corex-mode__box"]//input'))->toBe([])
        ->and(panelValues($page, $box . '//input[@type="hidden"]/@value'))->toBe([implode(',', $snapshot->blockingKeys())]);
});

it('asks for PRODUCTION when nothing blocks, and says that nothing does (US-OPS-03)', function () {
    $this->mode = 'staging';
    $page       = panelPage($this->panel->render(panelSnapshot(), 'production'));

    expect(panelValues($page, '//div[@data-mode="production"]//label'))
        ->toBe(['Nothing blocks going live. To go live, type PRODUCTION'])
        ->and(panelValues($page, '//div[@data-mode="production"]//*[contains(@class, "corex-mode__box")]'))->toBe([]);
});

it('says in the panel why a launch did not happen, naming a check that began to block (US-OPS-04)', function () {
    $this->mode = 'staging';
    $snapshot   = panelSnapshot('indexingAllowed');
    $key        = $snapshot->blockingKeys();
    $label      = $snapshot->blockers()[0]['label'];

    $wrong   = panelPage($this->panel->render($snapshot, 'production', 'blocked'));
    $started = panelPage($this->panel->render($snapshot, 'production', 'blocked', $key));

    expect(panelValues($wrong, '//*[@role="alert"]')[0])->toContain('PRODUCTION is enough only when nothing blocks')
        ->and(panelValues($started, '//*[@role="alert"]')[0])->toContain('A check started to block it')->toContain($label)
        ->and(panelValues($started, '//*[@id="corex-mode-refusal"]/@tabindex'))->toBe(['-1']);
});

it('names several checks that began to block, in the plural (US-OPS-04)', function () {
    $this->mode = 'staging';
    $snapshot   = panelSnapshot('indexingAllowed', 'ssl');

    $page = panelPage($this->panel->render($snapshot, 'production', 'blocked', $snapshot->blockingKeys()));

    expect(panelValues($page, '//*[@role="alert"]')[0])
        ->toContain('These checks started to block it since you opened this page: ' . wp_sprintf_l('%l', array_column($snapshot->blockers(), 'label')) . '.');
});

it('lets an inherited Production be kept without a phrase, a tick or a blocker list (US-OPS-01)', function () {
    $this->mode = '';
    $type       = wp_get_environment_type();
    $page       = panelPage($this->panel->render(panelSnapshot('indexingAllowed')));

    expect(panelValues($page, '//form/@data-mode-settled'))->toBe(['0'])
        ->and(panelValues($page, '//input[@checked]/@value'))->toBe([$type])
        ->and(panelValues($page, '//div[@data-mode="' . $type . '"]//*[self::input or contains(@class, "corex-mode__box")]'))->toBe([])
        ->and($page->document->textContent)->toContain('Inherited from WordPress');
})->skip(fn (): bool => ! in_array(wp_get_environment_type(), ['production', 'staging', 'development'], true), 'this site has no environment type a mode is named after');

it('refuses an inherited Production to a person the server would refuse, and not a chosen one (FR-004c)', function () {
    $deny = static fn (array $caps): array => [...$caps, CorexAbility::RUN_DANGEROUS_ACTIONS => false];
    add_filter('user_has_cap', $deny, 9999);
    $production = '//input[@type="radio" and @value="production" and @disabled]';

    try {
        $chosen     = panelValues(panelPage($this->panel->render(panelSnapshot())), $production . '/@value');
        $this->mode = '';
        $inherited  = panelValues(panelPage($this->panel->render(panelSnapshot())), $production . '/@value');
    } finally {
        remove_filter('user_has_cap', $deny, 9999);
    }

    expect($chosen)->toBe([])->and($inherited)->toBe(['production']);
});

it('shows a mode that needs an ability the person does not have as a card that says so (FR-004c)', function () {
    $deny = static fn (array $caps): array => [...$caps, CorexAbility::RUN_DANGEROUS_ACTIONS => false];
    add_filter('user_has_cap', $deny, 9999);
    $this->mode = 'staging';

    try {
        $page = panelPage($this->panel->render(panelSnapshot(), 'maintenance'));
    } finally {
        remove_filter('user_has_cap', $deny, 9999);
    }

    expect(panelValues($page, '//input[@type="radio" and @disabled]/@value'))->toBe(['production', 'forms-paused', 'maintenance'])
        ->and(panelValues($page, '//div[@data-mode="maintenance"]'))->toBe([])
        ->and(panelValues($page, '//span[@class="corex-mode__why"]')[0])->toBe('Needs the ability “Run dangerous actions”.')
        // The proposal it cannot make falls back to the mode the site is in.
        ->and(panelValues($page, '//input[@checked]/@value'))->toBe(['staging']);
});

it('writes a history row in words, with what a launch went ahead over (FR-006)', function () {
    remove_filter('pre_option_corex_operations_mode', $this->pinned);
    delete_option('corex_operations_mode_log');
    $user  = get_current_user_id();
    $store = \Corex\Boot::app()->container()->make(OperationsModeStore::class);
    update_option('corex_operations_mode', 'staging', false);
    $store->set(OperationsMode::PRODUCTION, $user, [['key' => 'ssl', 'label' => 'HTTPS', 'url' => '']]);
    $store->set(OperationsMode::FORMS_PAUSED, 0);

    $page = panelPage(\Corex\Boot::app()->container()->make(ModeHistory::class)->render());
    $rows = panelValues($page, '//ul[@class="corex-mode__log"]/li');

    expect($rows[0])->toContain('Production → Forms paused')->toContain('System, from the command line')
        ->and($rows[1])->toContain('Went live with 1 blocker overridden')
        ->toContain('Overridden: HTTPS')
        ->toContain(wp_get_current_user()->display_name);
});

it('says so when no change is recorded', function () {
    delete_option('corex_operations_mode_log');

    expect(\Corex\Boot::app()->container()->make(ModeHistory::class)->render())->toContain('No mode change is recorded yet.');
});

/** @return array<string,mixed> what the Setup Wizard's launch step is given */
function wizardGoLive(): array
{
    return \Corex\Boot::app()->container()->make(\Corex\Config\Readiness\ReadinessController::class)
        ->show()->get_data()['data']['goLive'];
}

it('gives the Setup Wizard the phrase and the blockers the mode service will hold it to (FR-005)', function () {
    $this->mode = 'staging';
    $snapshot   = \Corex\Boot::app()->container()->make(ProductionReadinessSnapshotFactory::class)
        ->fromCurrentSite(new DateTimeImmutable('now'));

    $goLive = wizardGoLive();

    expect($goLive['blockers'])->toBe($snapshot->blockers())
        ->and($goLive['phrase'])->toBe($snapshot->blockers() === [] ? 'PRODUCTION' : 'GO LIVE ANYWAY')
        ->and($goLive['seenField'])->toBe('corex_seen_blockers')
        ->and($goLive['unavailable'])->toBe('')
        ->and($goLive['overridden'])->toBe(0);
});

it('tells the Setup Wizard why a person without "Run dangerous actions" cannot go live (FR-004c)', function () {
    $this->mode = 'staging';
    $refuse     = static fn (array $caps): array => array_diff_key($caps, [CorexAbility::RUN_DANGEROUS_ACTIONS => true, 'administrator' => true]);
    add_filter('user_has_cap', $refuse, 99);

    try {
        expect(wizardGoLive()['unavailable'])->toBe('Needs the ability “Run dangerous actions”.');
    } finally {
        remove_filter('user_has_cap', $refuse, 99);
    }
});
