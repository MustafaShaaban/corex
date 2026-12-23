<?php

/**
 * What each card of the Overview draws for each state of its source (spec 133, user story 2,
 * FR-031 to FR-037, FR-050 and FR-051): the container's own cards, given answers written here.
 *
 * @package Corex\Tests\Integration\Overview
 */

declare(strict_types=1);

use Corex\Boot;
use Corex\Config\Overview\Cards\EmailCard;
use Corex\Config\Overview\Cards\FormsCard;
use Corex\Config\Overview\Cards\NeedsYouCard;
use Corex\Config\Overview\Cards\PerformanceCard;
use Corex\Config\Overview\Cards\SignInsCard;
use Corex\Config\Overview\Cards\SubmissionsCard;
use Corex\Config\Overview\Facts\EmailFacts;
use Corex\Config\Overview\Facts\InboxReach;
use Corex\Config\Overview\Facts\PerformanceFacts;
use Corex\Config\Overview\Facts\SignInFacts;
use Corex\Tests\Support\OverviewReadings;

beforeEach(function () {
    $administrators = get_users(['role' => 'administrator', 'number' => 1, 'fields' => 'ID']);
    wp_set_current_user((int) ($administrators[0] ?? 0));
    $this->draw = static fn (string $card, array $answers = [], string $form = ''): string => Boot::app()->container()
        ->make($card)->render(OverviewReadings::week($answers, $form));
});

afterEach(function () {
    wp_set_current_user(0);
});

/** @return list<string> the text of every element the query finds */
function drawnTexts(string $html, string $query): array
{
    $document = new DOMDocument();
    $document->loadHTML('<?xml encoding="utf-8"?><body>' . $html . '</body>', LIBXML_NOERROR);

    return array_map(
        static fn (DOMNode $node): string => trim((string) $node->textContent),
        iterator_to_array((new DOMXPath($document))->query($query), false),
    );
}

/** @return array<string,mixed> submissions that can be read, with what the test is about in place */
function drawnSubmissions(array $counted, array $more = []): array
{
    return [
        'state' => InboxReach::READY, 'form' => '', 'days' => OverviewReadings::days($counted),
        'change' => null, 'removed' => false, 'forms' => [], 'choices' => [], ...$more,
    ];
}

it('FR-032, FR-051: draws the submissions of the period, their chart and the same numbers as a table', function () {
    $html = ($this->draw)(SubmissionsCard::class, [
        'submissions' => drawnSubmissions(['2026-03-09' => 3, '2026-03-12' => 15], ['change' => 18]),
        'inbox'       => ['open' => 12, 'yours' => 4, 'unread' => 7],
    ]);

    expect(drawnTexts($html, '//p[@class="corex-overview__sum"]/strong'))->toBe(['18'])
        ->and($html)->toContain('18% more than the 7 days before')
        ->and($html)->toContain('Submissions per day over 7 days: between 0 and 15, highest on Thursday 12 March')
        ->and($html)->toContain('15 on Thu 12 Mar')
        ->and(drawnTexts($html, '//details//tbody/tr/td'))->toHaveCount(7)
        ->and(array_sum(array_map(intval(...), drawnTexts($html, '//details//tbody/tr/td'))))->toBe(18)
        ->and(drawnTexts($html, '//*[@class="corex-overview__inbox"]//strong'))->toBe(['12', '4', '7'])
        ->and($html)->not->toContain('These three count every form.');
});

it('FR-032: says the change only when it is known, and in words when there is none', function (?int $change, string $said) {
    $html = ($this->draw)(SubmissionsCard::class, ['submissions' => drawnSubmissions(['2026-03-12' => 4], ['change' => $change])]);

    expect(drawnTexts($html, '//p[@class="corex-overview__sum"]/span'))->toBe([$said]);
})->with([
    'fewer'     => [-25, '25% fewer than the 7 days before'],
    'the same'  => [0, 'The same as the 7 days before'],
    'not known' => [null, 'In the last 7 days'],
]);

it('FR-050: says that deleted submissions are not counted, when any was deleted', function (bool $removed) {
    $html = ($this->draw)(SubmissionsCard::class, ['submissions' => drawnSubmissions(['2026-03-12' => 4], ['removed' => $removed])]);

    expect(str_contains($html, 'Deleted submissions and those in the trash are not counted.'))->toBe($removed);
})->with([true, false]);

it('FR-033: keeps the period in the form filter, marks the chosen form and works without a script', function () {
    $html = ($this->draw)(SubmissionsCard::class, ['submissions' => drawnSubmissions(['2026-03-12' => 4], [
        'form'    => 'contact',
        'choices' => [['slug' => 'contact', 'title' => 'Contact <us>'], ['slug' => 'quote', 'title' => 'Quote']],
    ])], 'contact');

    expect(drawnTexts($html, '//select[@name="form"]/option'))->toBe(['All forms', 'Contact <us>', 'Quote'])
        ->and(drawnTexts($html, '//option[@selected]'))->toBe(['Contact <us>'])
        ->and(drawnTexts($html, '//form[@method="get"]/input[@name="period"]/@value'))->toBe(['7'])
        ->and(drawnTexts($html, '//label[@for="corex-overview-form"]'))->toBe(['Form'])
        ->and(drawnTexts($html, '//form/button[@type="submit"]'))->toBe(['Show'])
        ->and($html)->toContain('These three count every form.');
});

it('FR-050: says that nothing was sent in, in place of a flat chart', function () {
    $html = ($this->draw)(SubmissionsCard::class);

    expect($html)->toContain('No submissions in these 7 days.')
        ->and($html)->not->toContain('role="img"');
});

it('FR-050: says that the forms add-on is off, and leaves both cards out for whoever may not see the inbox', function () {
    $off    = ['submissions' => ['state' => InboxReach::OFF]];
    $hidden = ['submissions' => ['state' => InboxReach::HIDDEN]];

    expect(($this->draw)(SubmissionsCard::class, $off))->toContain('The forms add-on is off')
        ->and(($this->draw)(SubmissionsCard::class, $off))->toContain('page=corex-addons')
        ->and(($this->draw)(FormsCard::class, $off))->toBe('')
        ->and(($this->draw)(SubmissionsCard::class, $hidden))->toBe('')
        ->and(($this->draw)(FormsCard::class, $hidden))->toBe('');
});

it('FR-032: lists the five forms that received the most, and the others behind "Show all"', function () {
    $forms = array_map(
        static fn (int $n): array => ['slug' => 'form-' . $n, 'title' => 'Form ' . $n, 'count' => 80 - 10 * $n],
        range(0, 6),
    );
    $html = ($this->draw)(FormsCard::class, ['submissions' => drawnSubmissions([], ['forms' => $forms])]);

    expect(drawnTexts($html, '//section/table//tbody/tr'))->toHaveCount(5)
        ->and(drawnTexts($html, '//details/summary'))->toBe(['Show all 7 forms'])
        ->and(drawnTexts($html, '//details//tbody//th'))->toBe(['Form 5', 'Form 6'])
        ->and($html)->toContain('inline-size:50.00%')
        ->and(($this->draw)(FormsCard::class))->toContain('No form received anything in this period.');
});

it('FR-034: draws what was sent, what failed and what waits, each with its word', function () {
    $html = ($this->draw)(EmailCard::class, [
        'email'        => ['state' => EmailFacts::READY, 'sent' => 412, 'failed' => 6, 'captured' => 0, 'waiting' => 2],
        'failedEmails' => ['failed' => 6, 'addresses' => 1, 'unlisted' => 0],
    ]);

    expect(drawnTexts($html, '//ul/li'))->toBe(['412Sent', '6Failed', '2Waiting'])
        ->and($html)->toContain('aria-label="412 sent, 6 failed"')
        ->and($html)->toContain('The 6 failed ones went to the same address.')
        ->and($html)->toContain('Waiting is what is in the queue now.')
        ->and($html)->not->toContain('Kept, not sent');
});

it('FR-034: names the emails that were kept, and to how many addresses the failed ones went', function () {
    $html = ($this->draw)(EmailCard::class, [
        'email'        => ['state' => EmailFacts::READY, 'sent' => 1, 'failed' => 3, 'captured' => 9, 'waiting' => 0],
        'failedEmails' => ['failed' => 3, 'addresses' => 2, 'unlisted' => 0],
    ]);

    expect($html)->toContain('The failed ones went to 2 addresses.')
        ->and(drawnTexts($html, '//ul/li[last()]'))->toBe(['9Kept, not sent'])
        ->and($html)->not->toContain('in the queue now');
});

it('FR-050: says that no email was sent, that the add-on is off, or nothing to whoever may not see it', function () {
    expect(($this->draw)(EmailCard::class))->toContain('No email was sent in this period.')->not->toContain('role="img"')
        ->and(($this->draw)(EmailCard::class, ['email' => ['state' => EmailFacts::OFF]]))->toContain('The email add-on is off')->toContain('page=corex-addons')
        ->and(($this->draw)(EmailCard::class, ['email' => ['state' => 'hidden']]))->toBe('');
});

it('FR-034: says what the busiest day of refused sign-ins was', function (int $networks, int $locked, string $said) {
    $html = ($this->draw)(SignInsCard::class, ['signIns' => [
        'state' => SignInFacts::READY, 'days' => OverviewReadings::days(['2026-03-09' => 58, '2026-03-10' => 2]),
        'recordedDays' => 7, 'retainDays' => 30, 'busiest' => ['networks' => $networks, 'locked' => $locked],
    ]]);

    expect($html)->toContain($said)
        ->and(drawnTexts($html, '//strong[@class="corex-overview__number"]'))->toBe(['60'])
        ->and($html)->not->toContain('Recorded for')
        ->and(drawnTexts($html, '//details//tbody/tr'))->toHaveCount(7);
})->with([
    'one network, locked out' => [1, 1, '58 on 9 March, from 1 network. It was locked out.'],
    'four, all locked out'    => [4, 4, '58 on 9 March, from 4 networks. All of them were locked out.'],
    'four, one locked out'    => [4, 1, '58 on 9 March, from 4 networks. 1 of them was locked out.'],
    'four, none locked out'   => [4, 0, '58 on 9 March, from 4 networks. None was locked out.'],
]);

it('FR-050: draws the days before the record as not recorded, never as a 0', function () {
    $html = ($this->draw)(SignInsCard::class, ['signIns' => [
        'state' => SignInFacts::READY, 'days' => OverviewReadings::days(['2026-03-12' => 5], '2026-03-11'),
        'recordedDays' => 4, 'retainDays' => 30, 'busiest' => ['networks' => 1, 'locked' => 0],
    ]]);

    expect($html)->toContain('Recorded for 4 of the 7 days.')
        ->and(array_count_values(drawnTexts($html, '//details//tbody/tr/td')))->toBe(['Not recorded' => 3, '0' => 3, '5' => 1]);
});

it('FR-050: says that sign-ins are not limited, that none was ever refused, or that none was in the period', function () {
    $quiet = ['state' => SignInFacts::READY, 'days' => OverviewReadings::days(), 'recordedDays' => 7, 'retainDays' => 30, 'busiest' => null];

    expect(($this->draw)(SignInsCard::class, ['signIns' => ['state' => SignInFacts::OFF]]))
        ->toContain('Failed sign-ins are not limited on this site')->toContain('tab=login')
        ->and(($this->draw)(SignInsCard::class))->toContain('No refused sign-in has been recorded yet.')
        ->and(($this->draw)(SignInsCard::class, ['signIns' => $quiet]))->toContain('No sign-in was refused in this period.')->not->toContain('role="img"')
        ->and(($this->draw)(SignInsCard::class, ['signIns' => ['state' => SignInFacts::HIDDEN]]))->toBe('');
});

it('FR-035: lists what needs the person, the first one with the button, and what could not be checked', function () {
    $item = static fn (string $key, string $title): array => [
        'key' => $key, 'title' => $title, 'detail' => '', 'href' => 'site-health.php', 'link' => 'Open ' . $title, 'tone' => 'warning',
    ];
    $html = ($this->draw)(NeedsYouCard::class, ['needs' => [
        'items'     => [$item('health', 'Health'), $item('email', 'Email')],
        'unchecked' => [['key' => 'update', 'name' => 'Updates'], ['key' => 'login', 'name' => 'Login protection']],
    ]]);

    expect(drawnTexts($html, '//li/div/strong'))->toBe(['Health', 'Email'])
        ->and(drawnTexts($html, '//a[@class="corex-overview__button"]'))->toBe(['Open Health'])
        ->and($html)->toContain('Could not check: Updates and Login protection.');
});

it('FR-035: says that nothing needs the person only when everything could be checked', function () {
    $unchecked = ['needs' => ['items' => [], 'unchecked' => [['key' => 'email', 'name' => 'Email']]]];

    expect(($this->draw)(NeedsYouCard::class))->toContain('Nothing needs you right now.')
        ->and(($this->draw)(NeedsYouCard::class, $unchecked))->toContain('Could not check: Email.')->not->toContain('Nothing needs you');
});

it('FR-036: draws the phone score, the last checks as a line and a table, and a failed last check', function () {
    $noon   = (new DateTimeImmutable('2026-03-14 12:00:00', wp_timezone()))->getTimestamp();
    $checks = [];
    foreach ([null, 92, 90, 89, 88] as $age => $score) {
        $checks[] = ['score' => $score, 'checkedAt' => $noon - $age * DAY_IN_SECONDS];
    }
    $html = ($this->draw)(PerformanceCard::class, ['performance' => [
        'state' => 'ready', 'score' => 92, 'grade' => 'A', 'summary' => '', 'scoredAt' => $noon - DAY_IN_SECONDS, 'lastFailed' => true, 'checks' => $checks,
    ]]);

    expect($html)->toContain('Last check failed')
        ->and($html)->toContain('Phone score, yesterday')
        ->and($html)->toContain('Last 5 checks, from 88')
        ->and(drawnTexts($html, '//details//tbody/tr/td'))->toBe(['Failed', '92', '90', '89', '88']);
});

it('FR-036, FR-050: says that the speed was never checked, or that no check gave a score', function () {
    $failed = ['state' => 'ready', 'score' => null, 'grade' => '', 'summary' => '', 'scoredAt' => null, 'lastFailed' => true, 'checks' => [['score' => null, 'checkedAt' => 1700000000]]];

    expect(($this->draw)(PerformanceCard::class))->toContain('The speed of the site has not been checked yet.')->toContain('page=corex-insights')
        ->and(($this->draw)(PerformanceCard::class, ['performance' => $failed]))->toContain('No check has given a score yet.')->not->toMatch('/<strong>0</');

    wp_set_current_user(0);
    expect(($this->draw)(PerformanceCard::class, ['performance' => $failed]))->toBe('');
});
