<?php

/**
 * One request asks each question once (spec 133, FR-050), and the page keeps its order. No WordPress.
 *
 * The headline, Needs you and the cards want the same facts, and each costs a query or more: a
 * reading asks its source the first time and remembers the answer, a failure included, so a source
 * that is down is not waited for by every card that wants it.
 *
 * @package Corex\Tests\Unit\Overview
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Config\Overview\Facts\OverviewHeadline;
use Corex\Config\Overview\Facts\OverviewPeriod;
use Corex\Config\Overview\Facts\OverviewReading;
use Corex\Config\Overview\OverviewCard;
use Corex\Config\Overview\OverviewCardFailure;
use Corex\Config\Overview\OverviewHeader;
use Corex\Config\Overview\OverviewRenderer;

beforeEach(function () {
    foreach (['__', '_x', 'esc_html', 'esc_attr', 'esc_url', 'esc_html__', 'esc_attr__', 'admin_url'] as $same) {
        Functions\when($same)->returnArg();
    }
    Functions\when('_n')->alias(static fn (string $one, string $many, int $number): string => $number === 1 ? $one : $many);
    Functions\when('number_format_i18n')->alias(static fn ($number): string => (string) $number);
    Functions\when('add_query_arg')->alias(static fn (array $query, string $url): string => $url . '?' . urldecode(http_build_query($query)));
});

/** @param array<string,callable> $sources */
function readingOf(array $sources, mixed $days = 30, string $form = ''): OverviewReading
{
    return new OverviewReading(OverviewPeriod::of($days, new DateTimeImmutable('2026-12-23 12:00')), $form, $sources);
}

/** A card that says its own name, or nothing. */
function namedCard(string $name, bool $drawn = true): OverviewCard
{
    return new class ($name, $drawn) implements OverviewCard {
        public function __construct(private readonly string $name, private readonly bool $drawn)
        {
        }

        public function key(): string
        {
            return $this->name;
        }

        public function title(): string
        {
            return $this->name;
        }

        public function render(OverviewReading $reading): string
        {
            return $this->drawn ? '[' . $this->name . ']' : '';
        }
    };
}

it('asks a source once however many cards want its answer', function () {
    $asked   = 0;
    $reading = readingOf(['inbox' => static function () use (&$asked): array {
        $asked++;

        return ['open' => 4, 'yours' => 1, 'unread' => 2];
    }]);

    expect($reading->inbox())->toBe($reading->inbox())
        ->and($asked)->toBe(1);
});

it('asks a source that failed once, and gives every card the same failure', function () {
    $asked   = 0;
    $reading = readingOf(['email' => static function () use (&$asked): never {
        $asked++;
        throw new RuntimeException('The log could not be read.');
    }]);

    expect(static fn (): array => $reading->email())->toThrow(RuntimeException::class, 'The log could not be read.')
        ->and(static fn (): array => $reading->email())->toThrow(RuntimeException::class, 'The log could not be read.')
        ->and($asked)->toBe(1);
});

it('lets one answer be worked out from another without asking again', function () {
    $asked   = 0;
    $reading = readingOf([
        'failedEmails'   => static function () use (&$asked): array {
            $asked++;

            return ['failed' => 3, 'addresses' => 1, 'unlisted' => 0];
        },
        'failedThisWeek' => static fn (OverviewReading $same): array => $same->failedEmails(),
    ], 7);

    expect($reading->failedThisWeek())->toBe($reading->failedEmails())
        ->and($asked)->toBe(1);
});

it('draws tiles, needs you, submissions and the rest in one order, for the eye and for a screen reader (FR-036)', function () {
    $places = ['data', 'performance', 'activity', 'readiness', 'signIns', 'email', 'forms', 'submissions', 'needs', 'tiles'];
    $html   = (new OverviewRenderer(new OverviewCardFailure(), array_combine($places, array_map(namedCard(...), $places))))
        ->render(readingOf([]));

    preg_match_all('/\[(\w+)\]/', $html, $drawn);
    expect($drawn[1])->toBe(['tiles', 'needs', 'submissions', 'forms', 'email', 'signIns', 'readiness', 'activity', 'performance', 'data']);
});

it('leaves out a card that has nothing for the person, and a row whose cards are all left out (FR-052)', function () {
    $html = (new OverviewRenderer(new OverviewCardFailure(), [
        'needs'       => namedCard('needs'),
        'submissions' => namedCard('submissions', false),
        'forms'       => namedCard('forms', false),
        'email'       => namedCard('email', false),
        'signIns'     => namedCard('signIns', false),
        'data'        => namedCard('data'),
    ]))->render(readingOf([]));

    expect(substr_count($html, 'class="corex-overview__row '))->toBe(2)
        ->and($html)->toContain('corex-overview__row--lead">[needs]</div>')
        ->and($html)->not->toContain('corex-overview__row--thirds');
});

it('says in the title how the site is and how much needs the person (FR-030)', function () {
    $header = new OverviewHeader(new OverviewHeadline());
    $tiles  = static fn (): array => ['environment' => ['mode' => 'production']];

    expect($header->title(readingOf([
        'tiles' => $tiles,
        'needs' => static fn (): array => ['items' => [[], []], 'unchecked' => []],
    ])))->toBe('Your site is live. Two things need you.')
        ->and($header->title(readingOf([
            'tiles' => static fn (): array => ['environment' => null],
            'needs' => static fn (): array => ['items' => [], 'unchecked' => []],
        ])))->toBe('Overview')
        ->and($header->title(readingOf([
            'tiles' => $tiles,
            'needs' => static fn (): never => throw new RuntimeException('no'),
        ])))->toBe('Overview');
});

it('offers the three periods as links that keep the form, and marks the one shown (FR-032)', function () {
    $html = (new OverviewHeader(new OverviewHeadline()))->periods(readingOf([], 7, 'contact'));

    preg_match_all('/<a href="([^"]+)"( aria-current="true")?>([^<]+)</', $html, $links, PREG_SET_ORDER);
    expect(array_column($links, 1))->toBe([
        'admin.php?page=corex-settings&period=7&form=contact',
        'admin.php?page=corex-settings&form=contact',
        'admin.php?page=corex-settings&period=90&form=contact',
    ])->and(array_column($links, 3))->toBe(['7 days', '30 days', '90 days'])
        ->and(array_map(static fn (array $link): bool => $link[2] !== '', $links))->toBe([true, false, false])
        ->and($html)->toContain('aria-label="Period"');
});
