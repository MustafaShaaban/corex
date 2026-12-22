<?php

/**
 * Saving the messages for visitors: all of them, or none and the reasons (spec 124, FR-007).
 *
 * @package Corex\Tests\Unit\VisitorMessages
 */

declare(strict_types=1);

use Brain\Monkey\Actions;
use Corex\Config\Operations\PageCachePurge;
use Corex\Config\VisitorMessages\MessageDraft;
use Corex\Config\VisitorMessages\MessageProblem;
use Corex\Config\VisitorMessages\OwnMaintenancePage;
use Corex\Config\VisitorMessages\VisitorMessagesService;
use Corex\Config\VisitorMessages\VisitorMessageStore;
use Corex\Tests\Unit\VisitorMessages\Fixtures;

/** Noon in Cairo, where the site of these tests is. */
const MESSAGES_NOW = '2026-12-22T10:00:00Z';

function messagesService(string $ownPage = 'no-such-maintenance.php', string ...$languages): VisitorMessagesService
{
    return new VisitorMessagesService(
        new VisitorMessageStore(),
        Fixtures::languages(...$languages),
        new OwnMaintenancePage(__DIR__ . '/' . $ownPage),
        Fixtures::modes(),
        new PageCachePurge([]),
    );
}

function savedMessage(string $mode): array
{
    return Fixtures::$options[VisitorMessageStore::OPTION][$mode] ?? [];
}

it('FR-007: stores each language and the time as the site\'s clock reads it', function () {
    Fixtures::site();

    $outcome = messagesService('none.php', 'en', 'ar')->save([
        'maintenance' => new MessageDraft(['en' => 'Back tonight', 'ar' => ''], '2026-12-22', '18:00'),
    ], 7, new DateTimeImmutable(MESSAGES_NOW));

    expect($outcome->isSaved)->toBeTrue()
        ->and(savedMessage('maintenance'))->toBe(['messages' => ['en' => 'Back tonight'], 'back_by' => '2026-12-22T16:00:00Z']);
});

it('FR-007: counts characters, not bytes, and names the message that is too long', function () {
    Fixtures::site();
    $longest = str_repeat('ع', 299) . '😀';

    $kept    = messagesService()->save(['maintenance' => new MessageDraft(['en-US' => $longest])], 7, new DateTimeImmutable(MESSAGES_NOW));
    $refused = messagesService()->save(['forms-paused' => new MessageDraft(['en-US' => $longest . 'ع'])], 7, new DateTimeImmutable(MESSAGES_NOW));

    expect($kept->isSaved)->toBeTrue()
        ->and($refused->isSaved)->toBeFalse()
        ->and($refused->problems[0]->reason)->toBe('Shorten this message to 300 characters. It is 301.')
        ->and([$refused->problems[0]->mode, $refused->problems[0]->field, $refused->problems[0]->tag])->toBe(['forms-paused', 'text', 'en-US']);
});

it('FR-007: refuses a time that is not one moment to come, and saves nothing', function (string $date, string $time, string $field, string $reason) {
    Fixtures::site();

    $outcome = messagesService()->save([
        'maintenance'  => new MessageDraft(['en-US' => 'Good']),
        'forms-paused' => new MessageDraft(['en-US' => 'Good too'], $date, $time),
    ], 7, new DateTimeImmutable(MESSAGES_NOW));

    expect($outcome->isSaved)->toBeFalse()
        ->and(array_map(static fn (MessageProblem $problem): array => [$problem->field, $problem->reason], $outcome->problems))->toBe([[$field, $reason]])
        ->and(Fixtures::$options)->not->toHaveKey(VisitorMessageStore::OPTION)
        ->and($outcome->drafts['maintenance']->texts)->toBe(['en-US' => 'Good']);
})->with([
    'past'            => ['2026-12-22', '11:59', 'date', 'This time is in the past. Choose a later one, or clear it.'],
    'now'             => ['2026-12-22', '12:00', 'date', 'This time is in the past. Choose a later one, or clear it.'],
    'no time'         => ['2026-12-23', '', 'time', 'Choose a time too, or clear the date.'],
    'no date'         => ['', '10:00', 'date', 'Choose a date too, or clear the time.'],
    'no such day'     => ['2026-02-30', '10:00', 'date', 'This is not a date and a time. Choose them again, or clear both.'],
    'not a time'      => ['2026-12-23', '25:00', 'date', 'This is not a date and a time. Choose them again, or clear both.'],
]);

it('FR-008: a time that passed since it was saved may stay while something else is saved', function () {
    Fixtures::site(Fixtures::stored(['maintenance' => ['messages' => [], 'back_by' => '2026-12-22T08:00:00Z']]));

    $outcome = messagesService()->save(['maintenance' => new MessageDraft(['en-US' => 'Nearly there'], '2026-12-22', '10:00', [], MessageDraft::fingerprint('2026-12-22 10:00'))], 7, new DateTimeImmutable(MESSAGES_NOW));

    expect($outcome->isSaved)->toBeTrue()
        ->and(savedMessage('maintenance'))->toBe(['messages' => ['en-US' => 'Nearly there'], 'back_by' => '2026-12-22T08:00:00Z']);
});

it('FR-007: keeps the words of a language the site does not have now', function () {
    Fixtures::site(Fixtures::stored(['maintenance' => ['messages' => ['en' => 'Old', 'ar' => 'قديم'], 'back_by' => '']]));

    $drawn = ['en-US' => MessageDraft::fingerprint('Old')];
    messagesService()->save(['maintenance' => new MessageDraft(['en-US' => 'New'], '', '', $drawn)], 7, new DateTimeImmutable(MESSAGES_NOW));

    expect(savedMessage('maintenance')['messages'])->toEqual(['en-US' => 'New', 'en' => 'Old', 'ar' => 'قديم']);
});

it('FR-009: a site with its own page keeps the Maintenance messages stored before', function () {
    Fixtures::site(Fixtures::stored(['maintenance' => ['messages' => ['en-US' => 'Kept'], 'back_by' => '']]));

    $service = messagesService(basename(__FILE__));
    $service->save([
        'maintenance'  => new MessageDraft(['en-US' => 'Posted anyway']),
        'forms-paused' => new MessageDraft(['en-US' => 'Paused']),
    ], 7, new DateTimeImmutable(MESSAGES_NOW));

    expect($service->offeredModes())->toBe(['forms-paused'])
        ->and(savedMessage('maintenance')['messages'])->toBe(['en-US' => 'Kept'])
        ->and(savedMessage('forms-paused')['messages'])->toBe(['en-US' => 'Paused']);
});

it('FR-007: announces which parts changed, by whom, and never the words', function () {
    Fixtures::site(Fixtures::stored(['maintenance' => ['messages' => ['en-US' => 'Same'], 'back_by' => '']]));
    Actions\expectDone(VisitorMessagesService::CHANGED)->once()->with(7, ['maintenance' => ['back_by'], 'forms-paused' => ['message']]);

    messagesService()->save([
        'maintenance'  => new MessageDraft(['en-US' => 'Same'], '2026-12-23', '09:00'),
        'forms-paused' => new MessageDraft(['en-US' => 'Paused']),
    ], 7, new DateTimeImmutable(MESSAGES_NOW));
});

it('FR-007: saving what is already saved answers saved and announces nothing', function () {
    Fixtures::site(Fixtures::stored(['maintenance' => ['messages' => ['en-US' => 'Same'], 'back_by' => '']]));
    Actions\expectDone(VisitorMessagesService::CHANGED)->never();

    $outcome = messagesService()->save(['maintenance' => new MessageDraft(['en-US' => 'Same'])], 7, new DateTimeImmutable(MESSAGES_NOW));

    expect($outcome->isSaved)->toBeTrue()->and($outcome->clearing)->toBeNull();
});

it('FR-004b: asks for the page caches only when the changed message is of the mode in force', function (string $mode, bool $isAsked) {
    Fixtures::site(['corex_operations_mode' => $mode]);

    $outcome = messagesService()->save(['maintenance' => new MessageDraft(['en-US' => 'New'])], 7, new DateTimeImmutable(MESSAGES_NOW));

    expect($outcome->clearing !== null)->toBe($isAsked);
})->with(['in force' => ['maintenance', true], 'not in force' => ['forms-paused', false]]);
