<?php

/**
 * Each Overview card loads on its own (spec 118, US-OVR-06; spec 133, FR-031), on real WordPress.
 *
 * Each card's source is made to throw in turn. The card then says "Could not load", never a 0, an
 * empty state or another cause; every other card still renders; and an administrator reads a short
 * reference that is the same one written to the PHP error log.
 *
 * @package Corex\Tests\Integration\Config
 */

declare(strict_types=1);

use Corex\Activity\ActivityRepository;
use Corex\Activity\ActivityService;
use Corex\Boot;
use Corex\Config\Activity\ActivitySentences;
use Corex\Config\Data\DataRegistry;
use Corex\Config\Data\DataSource;
use Corex\Config\Overview\Cards\ActivityCard;
use Corex\Config\Overview\Cards\DataSourcesCard;
use Corex\Config\Overview\Drawing\DayWords;
use Corex\Config\Overview\Drawing\OverviewCardMarkup;
use Corex\Config\Overview\OverviewCard;
use Corex\Config\Overview\OverviewCardFailure;
use Corex\Config\Overview\OverviewHeader;
use Corex\Config\Overview\OverviewRenderer;
use Corex\Container\ContainerInterface;
use Corex\Support\DateTime\AdminDateTime;
use Corex\Tests\Support\AdminScreen;
use Corex\Tests\Support\OverviewReadings;

beforeEach(function () {
    $administrators = get_users(['role' => 'administrator', 'number' => 1, 'fields' => 'ID']);
    wp_set_current_user((int) ($administrators[0] ?? 0));
    $this->container = Boot::app()->container();

    // The failure's line goes to the PHP error log: read it from a file of this test's own.
    $this->log      = tempnam(sys_get_temp_dir(), 'corex-overview-log');
    $this->errorLog = ini_set('error_log', $this->log);
});

afterEach(function () {
    ini_set('error_log', (string) $this->errorLog);
    @unlink($this->log);
    wp_set_current_user(0);
    AdminScreen::set('front');
});

/** A source that fails the way a broken one does. */
function failingRead(): never
{
    throw new RuntimeException('The source could not be read.');
}

/** The Overview with one card in place of the one the container builds. */
function overviewWith(ContainerInterface $c, string $place, OverviewCard $card): string
{
    $real = new ReflectionProperty(OverviewRenderer::class, 'cards');
    $cards = $real->getValue($c->make(OverviewRenderer::class));
    $cards[$place] = $card;

    return (new OverviewRenderer(
        $c->make(OverviewCardFailure::class),
        $cards,
    ))->render(OverviewReadings::week());
}

/** The markup of one card, by its `data-card`. */
function overviewCardHtml(string $html, string $key): string
{
    preg_match('/<section[^>]*data-card="' . preg_quote($key, '/') . '".*?<\/section>/s', $html, $match);

    return $match[0] ?? '';
}

/** What a failed card says, that every other card is there, and the reference in the PHP error log. */
function expectOnlyThisCardFailed(string $html, string $place, string $log, array $alsoFailed = []): void
{
    $failed = overviewCardHtml($html, $place);

    expect($failed)->toContain('Could not load')
        ->and($failed)->toContain('Try again')
        ->and($failed)->not->toMatch('/>\s*0\s*</')
        ->and($failed)->not->toContain('add-on is off')
        ->and($failed)->not->toContain('No recent framework events yet');

    foreach (['needs', 'submissions', 'forms', 'email', 'signIns', 'readiness', 'activity', 'performance', 'data'] as $other) {
        expect($html)->toContain('data-card="' . $other . '"');
        if ($other !== $place && ! in_array($other, $alsoFailed, true)) {
            expect(overviewCardHtml($html, $other))->not->toContain('Try again');
        }
    }
    expect($html)->toContain('data-card="tiles"');

    // The reference an administrator reads is the one in the PHP error log.
    preg_match('/Reference: ([0-9A-F]{8})/', $failed, $reference);
    expect($reference[1] ?? '')->not->toBe('')
        ->and($log)->toContain('reference ' . $reference[1]);
}

it('says "Could not load" on a card whose source throws, and renders every other card', function (string $source, string $place, array $alsoFailed = []) {
    $html = $this->container->make(OverviewRenderer::class)->render(OverviewReadings::failing($source));

    expectOnlyThisCardFailed($html, $place, (string) file_get_contents($this->log), $alsoFailed);
})->with([
    // Two cards are drawn from the submissions, so both say so.
    'the submissions'     => ['submissions', 'submissions', ['forms']],
    'the inbox'           => ['inbox', 'submissions'],
    'the email records'   => ['email', 'email'],
    'the sign-ins'        => ['signIns', 'signIns'],
    'the speed checks'    => ['performance', 'performance'],
    'what needs somebody' => ['needs', 'needs'],
]);

it('says "Could not load" where the activity is, when its record cannot be read', function () {
    $events = new class implements ActivityRepository {
        public function append(\Corex\Activity\ActivityEvent $event): \Corex\Activity\ActivityEvent
        {
            failingRead();
        }

        public function find(int $id): ?\Corex\Activity\ActivityEvent
        {
            failingRead();
        }

        public function query(array $filters = [], int $page = 1, int $perPage = 20): array
        {
            failingRead();
        }

        public function pruneExpired(DateTimeImmutable $now, int $limit = 500): int
        {
            failingRead();
        }
    };
    $html = overviewWith($this->container, 'activity', new ActivityCard(
        new ActivityService($events),
        $this->container->make(ActivitySentences::class),
        $this->container->make(AdminDateTime::class),
        $this->container->make(OverviewCardMarkup::class),
        $this->container->make(DayWords::class),
    ));

    expectOnlyThisCardFailed($html, 'activity', (string) file_get_contents($this->log));
});

it('says "Could not load" in place of the four tiles, and the page still has its heading', function () {
    $reading = OverviewReadings::failing('tiles');
    $html    = $this->container->make(OverviewRenderer::class)->render($reading);

    expect($html)->toContain('Could not load')
        ->and($html)->not->toContain('data-tile=')
        ->and($this->container->make(OverviewHeader::class)->title($reading))->not->toBe('');
});

it('lists a data source that fails with "Could not load" instead of leaving it out', function () {
    $registry = new DataRegistry();
    $registry->register(new class implements DataSource {
        public function key(): string
        {
            return 'broken';
        }

        public function label(): string
        {
            return 'Broken leads';
        }

        public function columns(): array
        {
            return [];
        }

        public function rows(int $page, int $perPage): array
        {
            failingRead();
        }

        public function total(): int
        {
            failingRead();
        }

        public function delete(int $id): bool
        {
            return false;
        }
    });

    $html = (new DataSourcesCard($registry, $this->container->make(OverviewCardMarkup::class)))->render(OverviewReadings::week());

    expect($html)->toContain('Broken leads')
        ->and($html)->toContain('Could not load');
});

it('lists only the owner\'s data on the data card, never the logs', function () {
    $html = $this->container->make(DataSourcesCard::class)->render(OverviewReadings::week());

    expect($html)->toContain('Form submissions')
        ->and($html)->not->toContain('Activity events')
        ->and($html)->not->toContain('Bounded jobs')
        ->and($html)->not->toContain('Login attempts')
        ->and($html)->toContain('page=corex-data-models&#038;tab=records&#038;source=submissions');
});
