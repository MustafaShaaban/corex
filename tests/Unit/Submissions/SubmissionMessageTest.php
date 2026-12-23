<?php

/**
 * The line of a submission the inbox shows under its form (spec 133, user story 3): the first real
 * answer that is not the sender's name, address or number.
 *
 * @package Corex\Tests\Unit\Submissions
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Config\Submissions\SubmissionMessage;

beforeEach(function () {
    Functions\when('is_email')->alias(static fn (string $value): string|false => filter_var($value, FILTER_VALIDATE_EMAIL));
});

/** @param array<string,string> $asked each question's type, by its key and in the form's order */
function submissionMessage(array $values, array $asked = [], array $record = []): string
{
    $questions = [];
    foreach ($asked as $key => $type) {
        $questions[] = ['key' => $key, 'label' => $key, 'type' => $type];
    }

    return (new SubmissionMessage())->of(['values' => $values] + $record, $questions);
}

it('US3: takes the first answer in the order the form asks, past who sent it', function () {
    expect(submissionMessage(
        ['message' => 'Need a quote', 'email' => 'sam@example.com', 'subject' => 'Chairs', 'name' => 'Sam'],
        ['name' => 'text', 'email' => 'email', 'subject' => 'text', 'message' => 'textarea'],
    ))->toBe('Chairs');
});

it('US3: passes what is no message', function (array $values, array $asked, array $record) {
    expect(submissionMessage($values + ['last' => 'The message'], $asked, $record))->toBe('The message');
})->with([
    'a name under another key' => [['who' => 'Sam Lee'], [], ['submitter_name' => 'Sam Lee']],
    'an address under another key' => [['reach' => 'sam@example.com'], [], []],
    'a number under another key' => [['reach' => '+20 (10) 1234-5678'], [], []],
    'a telephone question' => [['reach' => 'after five'], ['reach' => 'phone'], []],
    'a consent' => [['agree' => 'I agree'], ['agree' => 'consent'], []],
    'a tick' => [['news' => '1'], ['news' => 'checkbox'], []],
    'a true' => [['news' => true], [], []],
    'a file' => [['cv' => '18'], ['cv' => 'file'], []],
    'the id of a file of a form that is gone' => [['cv' => 18], [], []],
    'an empty answer' => [['topic' => "  \n "], ['topic' => 'text'], []],
]);

it('US3: keeps a number the form asked for, and the choices of a list', function () {
    expect(submissionMessage(['guests' => '4'], ['guests' => 'number']))->toBe('4')
        ->and(submissionMessage(['topics' => ['Prices', 'Delivery']], ['topics' => 'checkbox']))->toBe('Prices, Delivery');
});

it('US3: reads a submission whose form is gone in the order it was stored', function () {
    expect(submissionMessage(['first_name' => 'Sam', 'topic' => 'Chairs', 'message' => 'More']))->toBe('Chairs');
});

it('US3: is one line of text of a bounded length, and is empty when nothing was said', function () {
    expect(submissionMessage(['message' => "Two\n\n  lines"]))->toBe('Two lines')
        ->and(mb_strlen(submissionMessage(['message' => str_repeat('مرحبا ', 500)])))->toBe(200)
        ->and(submissionMessage(['email' => 'sam@example.com']))->toBe('');
});
