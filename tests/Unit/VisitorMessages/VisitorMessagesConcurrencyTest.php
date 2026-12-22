<?php

/**
 * A save of the messages for visitors writes only what the person changed (spec 124, FR-007): the
 * stored messages, or the languages of the site, may have moved while the page was open.
 *
 * @package Corex\Tests\Unit\VisitorMessages
 */

declare(strict_types=1);

use Corex\Config\Operations\PageCachePurge;
use Corex\Config\VisitorMessages\MessageDraft;
use Corex\Config\VisitorMessages\MessageProblem;
use Corex\Config\VisitorMessages\MessagesOutcome;
use Corex\Config\VisitorMessages\OwnMaintenancePage;
use Corex\Config\VisitorMessages\VisitorMessagesService;
use Corex\Config\VisitorMessages\VisitorMessageStore;
use Corex\Tests\Unit\VisitorMessages\Fixtures;

/** @param array<string,string> $messages */
function storeMaintenance(array $messages, string $backBy = ''): void
{
    Fixtures::$options[VisitorMessageStore::OPTION]['maintenance'] = ['messages' => $messages, 'back_by' => $backBy];
}

function storedMaintenance(): array
{
    return Fixtures::$options[VisitorMessageStore::OPTION]['maintenance'] ?? [];
}

/** The Maintenance fields as the card draws them now, for these languages. */
function openedMaintenance(string ...$tags): MessageDraft
{
    return MessageDraft::of((new VisitorMessageStore())->for('maintenance'), $tags);
}

/** @param array<string,string> $texts what was typed over the drawn texts */
function typedOver(MessageDraft $opened, array $texts = [], ?string $date = null, ?string $time = null): MessageDraft
{
    return new MessageDraft($texts + $opened->texts, $date ?? $opened->date, $time ?? $opened->time, $opened->drawn, $opened->drawnWhen);
}

function saveMaintenance(MessageDraft $draft, string ...$languages): MessagesOutcome
{
    $service = new VisitorMessagesService(
        new VisitorMessageStore(),
        Fixtures::languages(...$languages),
        new OwnMaintenancePage(__DIR__ . '/none.php'),
        Fixtures::modes(),
        new PageCachePurge([]),
    );

    return $service->save(['maintenance' => $draft], 7, new DateTimeImmutable('2026-12-22T10:00:00Z'));
}

/** @return list<array{string,string,string}> */
function refusals(MessagesOutcome $outcome): array
{
    return array_map(static fn (MessageProblem $problem): array => [$problem->field, $problem->tag, $problem->reason], $outcome->problems);
}

beforeEach(fn () => Fixtures::site());

it('FR-007: a language added while the page was open keeps its stored message', function () {
    storeMaintenance(['en' => 'Old', 'ar' => 'مخزن']);
    $opened = openedMaintenance('en');

    $outcome = saveMaintenance(typedOver($opened, ['en' => 'New']), 'en', 'ar');

    expect($outcome->isSaved)->toBeTrue()->and(storedMaintenance()['messages'])->toBe(['en' => 'New', 'ar' => 'مخزن']);
});

it('FR-007: refuses words typed for a language that has no field now, and hands them back', function () {
    storeMaintenance(['en' => 'Old', 'ar' => 'مخزن']);
    $opened = openedMaintenance('en', 'ar');

    $outcome = saveMaintenance(typedOver($opened, ['ar' => 'كلام جديد']), 'en', 'fr');

    expect($outcome->isSaved)->toBeFalse()
        ->and($outcome->withoutField)->toBe(['maintenance' => ['ar' => 'كلام جديد']])
        ->and(storedMaintenance()['messages'])->toBe(['en' => 'Old', 'ar' => 'مخزن']);
});

it('FR-007: an untouched language that has no field now changes nothing and refuses nothing', function () {
    storeMaintenance(['en' => 'Old', 'ar' => 'مخزن']);
    $opened = openedMaintenance('en', 'ar');

    $outcome = saveMaintenance(typedOver($opened, ['en' => 'New']), 'en', 'fr');

    expect($outcome->isSaved)->toBeTrue()->and(storedMaintenance()['messages'])->toBe(['en' => 'New', 'ar' => 'مخزن']);
});

it('FR-007: a site language changed while the page was open refuses the typed words and keeps the rest', function () {
    storeMaintenance(['en-US' => 'Old']);
    $opened = openedMaintenance('en-US');
    Fixtures::site(Fixtures::$options, 'ar');

    $refused   = saveMaintenance(typedOver($opened, ['en-US' => 'New']));
    $untouched = saveMaintenance($opened);

    expect($refused->withoutField)->toBe(['maintenance' => ['en-US' => 'New']])
        ->and($untouched->isSaved)->toBeTrue()
        ->and(storedMaintenance()['messages'])->toBe(['en-US' => 'Old']);
});

it('FR-007: saving one variant of a language keeps the other', function () {
    storeMaintenance(['pt-BR' => 'Voltamos já', 'pt-PT' => 'Voltamos em breve']);
    $opened = openedMaintenance('pt-BR');

    saveMaintenance(typedOver($opened, ['pt-BR' => 'Até logo']), 'pt-BR', 'en');

    expect(storedMaintenance()['messages'])->toBe(['pt-BR' => 'Até logo', 'pt-PT' => 'Voltamos em breve']);
});

it('FR-007: a field that showed the words of a variant with no field does not remove them', function (string $typed) {
    storeMaintenance(['pt-PT' => 'Voltamos em breve']);
    $opened = openedMaintenance('pt-BR');

    saveMaintenance(typedOver($opened, ['pt-BR' => $typed]), 'pt-BR', 'en');

    expect($opened->texts)->toBe(['pt-BR' => 'Voltamos em breve'])
        ->and(storedMaintenance()['messages'])->toEqual(['pt-BR' => $typed, 'pt-PT' => 'Voltamos em breve'])
        ->and(openedMaintenance('pt-BR')->texts)->toBe(['pt-BR' => $typed]);
})->with(['other words' => ['Até logo'], 'emptied' => ['']]);

it('FR-007: a variant with no words of its own shows the newest ones of its language', function () {
    storeMaintenance(['en' => 'Old']);

    saveMaintenance(typedOver(openedMaintenance('en-US'), ['en-US' => 'New']));

    expect(openedMaintenance('en-GB')->texts)->toBe(['en-GB' => 'New']);
});

it('FR-007: changing one variant leaves the other showing what it showed', function () {
    storeMaintenance(['en' => 'Shared']);
    $both = openedMaintenance('en-US', 'en-GB');

    saveMaintenance(typedOver($both, ['en-US' => 'American']), 'en-US', 'en-GB');
    $first = openedMaintenance('en-US', 'en-GB');
    saveMaintenance(typedOver($first, ['en-GB' => 'British']), 'en-US', 'en-GB');

    expect($first->texts)->toBe(['en-US' => 'American', 'en-GB' => 'Shared'])
        ->and(openedMaintenance('en-US', 'en-GB')->texts)->toBe(['en-US' => 'American', 'en-GB' => 'British']);
});

it('FR-007: two people who change different parts keep both changes', function () {
    storeMaintenance(['en-US' => 'Old']);
    $first  = openedMaintenance('en-US');
    $second = openedMaintenance('en-US');

    saveMaintenance(typedOver($first, ['en-US' => 'New words']));
    $outcome = saveMaintenance(typedOver($second, [], '2026-12-23', '09:00'));

    expect($outcome->isSaved)->toBeTrue()
        ->and(storedMaintenance())->toBe(['messages' => ['en-US' => 'New words'], 'back_by' => '2026-12-23T07:00:00Z']);
});

it('FR-007: refuses a message someone else changed meanwhile, and a second save replaces it knowingly', function () {
    storeMaintenance(['en-US' => 'Old']);
    $opened = openedMaintenance('en-US');
    storeMaintenance(['en-US' => 'Theirs']);

    $refused = saveMaintenance(typedOver($opened, ['en-US' => 'Mine']));
    $stored  = storedMaintenance()['messages'];
    // The redraw carries what was typed over what is stored now, as the card does.
    $again = saveMaintenance(typedOver(openedMaintenance('en-US'), $refused->drafts['maintenance']->texts));

    expect(refusals($refused))->toBe([['text', 'en-US', 'This was changed while you had the page open. It now says: “Theirs”. Save again to replace it.']])
        ->and($refused->drafts['maintenance']->texts)->toBe(['en-US' => 'Mine'])
        ->and($stored)->toBe(['en-US' => 'Theirs'])
        ->and($again->isSaved)->toBeTrue()
        ->and(storedMaintenance()['messages'])->toBe(['en-US' => 'Mine']);
});

it('FR-007: says so when the message was emptied, or the time moved or was removed, meanwhile', function (string $text, string $backBy, array $typed, array $problem) {
    storeMaintenance(['en-US' => 'Old'], '2026-12-23T07:00:00Z');
    $opened = openedMaintenance('en-US');
    storeMaintenance(['en-US' => $text], $backBy);

    expect(refusals(saveMaintenance(typedOver($opened, ...$typed))))->toBe([$problem]);
})->with([
    'emptied text' => ['', '2026-12-23T07:00:00Z', [['en-US' => 'Mine']], ['text', 'en-US', 'This was emptied while you had the page open. Save again to use your message.']],
    'moved time'   => ['Old', '2026-12-23T08:00:00Z', [[], '2026-12-24', '09:00'], ['date', '', 'This time was changed while you had the page open. It is now 23 December 2026 10:00. Save again to replace it.']],
    'removed time' => ['Old', '', [[], '2026-12-24', '09:00'], ['date', '', 'This time was removed while you had the page open. Save again to use yours.']],
]);

it('FR-007: two people who typed the same words do not refuse each other', function () {
    storeMaintenance(['en-US' => 'Old']);
    $opened = openedMaintenance('en-US');
    storeMaintenance(['en-US' => 'Same']);

    expect(saveMaintenance(typedOver($opened, ['en-US' => 'Same']))->isSaved)->toBeTrue();
});

it('FR-007: a refusal redraws an untouched field as it is stored now', function () {
    storeMaintenance(['en' => 'Old', 'ar' => 'قديم']);
    $opened = openedMaintenance('en', 'ar');
    storeMaintenance(['en' => 'Old', 'ar' => 'جديد']);

    $refused = saveMaintenance(typedOver($opened, ['en' => str_repeat('x', 301)]), 'en', 'ar');

    expect($refused->drafts['maintenance']->texts['ar'])->toBe('جديد');
});

it('FR-007: a form with no record of what it was drawn from never replaces a stored message unasked', function () {
    storeMaintenance(['en-US' => 'Stored']);

    expect(refusals(saveMaintenance(new MessageDraft(['en-US' => 'Typed'])))[0][0])->toBe('text')
        ->and(saveMaintenance(new MessageDraft(['en-US' => '']))->isSaved)->toBeTrue()
        ->and(storedMaintenance()['messages'])->toBe(['en-US' => 'Stored']);
});

it('FR-007: line ends and outer spaces of a stored message are not a change', function () {
    storeMaintenance(['en-US' => " First\r\nSecond "]);

    expect(openedMaintenance('en-US')->isTextChanged('en-US'))->toBeFalse();
});

it('FR-008: a time that has passed is cleared when its mode is turned on, and no other time is', function (string $entered, string $backBy, string $expected) {
    storeMaintenance(['en-US' => 'Kept'], $backBy);
    $service = new VisitorMessagesService(new VisitorMessageStore(), Fixtures::languages(), new OwnMaintenancePage(__DIR__ . '/none.php'), Fixtures::modes(), new PageCachePurge([]));

    $service->clearPassedTime($entered, 7, new DateTimeImmutable('2026-12-22T10:00:00Z'));

    expect(storedMaintenance())->toBe(['messages' => ['en-US' => 'Kept'], 'back_by' => $expected]);
})->with([
    'passed'          => ['maintenance', '2026-12-22T08:00:00Z', ''],
    'still to come'   => ['maintenance', '2026-12-22T12:00:00Z', '2026-12-22T12:00:00Z'],
    'another mode'    => ['forms-paused', '2026-12-22T08:00:00Z', '2026-12-22T08:00:00Z'],
    'an opening mode' => ['production', '2026-12-22T08:00:00Z', '2026-12-22T08:00:00Z'],
]);

it('FR-009: turning Maintenance on leaves the hidden time alone while the site has its own page', function () {
    storeMaintenance(['en-US' => 'Kept'], '2026-12-22T08:00:00Z');
    $service = new VisitorMessagesService(new VisitorMessageStore(), Fixtures::languages(), new OwnMaintenancePage(__FILE__), Fixtures::modes(), new PageCachePurge([]));

    $service->clearPassedTime('maintenance', 7, new DateTimeImmutable('2026-12-22T10:00:00Z'));

    expect(storedMaintenance())->toBe(['messages' => ['en-US' => 'Kept'], 'back_by' => '2026-12-22T08:00:00Z']);
});
