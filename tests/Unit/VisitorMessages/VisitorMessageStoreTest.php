<?php

/**
 * Where the messages for visitors are kept (spec 124, FR-007).
 *
 * @package Corex\Tests\Unit\VisitorMessages
 */

declare(strict_types=1);

use Corex\Config\VisitorMessages\VisitorMessageStore;
use Corex\Http\PublicSubmissionPause;
use Corex\Http\VisitorMessage;
use Corex\Tests\Unit\VisitorMessages\Fixtures;

it('FR-007: keeps each mode apart, its text by language and its time in UTC', function () {
    Fixtures::site();
    $store = new VisitorMessageStore();

    $isWritten = $store->write([
        'maintenance' => new VisitorMessage(['en-US' => 'Back soon', 'ar' => 'نعود قريبًا'], new DateTimeImmutable('2026-12-22 18:00', new DateTimeZone('Africa/Cairo'))),
    ]);

    expect($isWritten)->toBeTrue()
        ->and(Fixtures::$options[VisitorMessageStore::OPTION])->toBe([
            'maintenance'  => ['messages' => ['en-US' => 'Back soon', 'ar' => 'نعود قريبًا'], 'back_by' => '2026-12-22T16:00:00Z'],
            'forms-paused' => ['messages' => [], 'back_by' => ''],
        ])
        ->and($store->for('maintenance')->backBy?->format(DATE_ATOM))->toBe('2026-12-22T16:00:00+00:00')
        ->and($store->for(PublicSubmissionPause::FORMS_PAUSED)->messages)->toBe([]);
});

it('FR-007: a mode that is not written keeps what it had', function () {
    Fixtures::site(Fixtures::stored(['maintenance' => ['messages' => ['en-US' => 'Kept'], 'back_by' => '']]));
    $store = new VisitorMessageStore();

    $store->write(['forms-paused' => new VisitorMessage(['en-US' => 'Paused'])]);

    expect($store->for('maintenance')->in('en-US'))->toBe('Kept')
        ->and($store->for('forms-paused')->in('en-US'))->toBe('Paused');
});

it('FR-007: reads a stored value it did not write as nothing set', function (mixed $stored) {
    Fixtures::site([VisitorMessageStore::OPTION => $stored]);

    $message = (new VisitorMessageStore())->for('maintenance');

    expect($message->messages)->toBe([])->and($message->backBy)->toBeNull();
})->with([
    'not an array'       => ['broken'],
    'a mode as text'     => [['maintenance' => 'broken']],
    'messages as text'   => [['maintenance' => ['messages' => 'broken', 'back_by' => 12]]],
    'a message as array' => [['maintenance' => ['messages' => ['en-US' => ['x'], 4 => 'numbered'], 'back_by' => 'tomorrow']]],
]);
