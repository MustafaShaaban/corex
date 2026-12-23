<?php

/**
 * Who public submissions are closed to, by which mode, and what they are told (spec 124, FR-004;
 * spec 112, User Story 3). One answer for Maintenance and Forms paused, so the two modes cannot
 * disagree about who passes. The REST gate that acts on it is proven through the real REST server
 * in `tests/Integration/Operations/MaintenanceClosesSubmissionsTest.php`.
 *
 * @package Corex\Tests\Unit\Http
 */

declare(strict_types=1);

use Brain\Monkey\Filters;
use Brain\Monkey\Functions;
use Corex\Http\PublicSubmissionPause;
use Corex\Http\VisitorMessage;
use Corex\Http\VisitorMessages;

function submissionPause(string $mode, bool $loggedIn = false, bool $canManage = false): PublicSubmissionPause
{
    Functions\when('__')->returnArg();
    Functions\when('get_option')->alias(static fn (string $key, $default = false) => $key === 'corex_operations_mode' ? $mode : $default);
    Functions\when('is_user_logged_in')->justReturn($loggedIn);
    Functions\when('current_user_can')->justReturn($canManage);
    Functions\when('determine_locale')->justReturn('en_US');

    return new PublicSubmissionPause();
}

it('closes submissions in Maintenance and in Forms paused to everyone but a signed-in administrator (FR-004)', function (string $mode, bool $loggedIn) {
    expect(submissionPause($mode, $loggedIn)->closedBy())->toBe($mode);
})->with([
    'maintenance, not signed in'                    => ['maintenance', false],
    'maintenance, signed in, not an administrator'  => ['maintenance', true],
    'forms paused, not signed in'                   => ['forms-paused', false],
    'forms paused, signed in, not an administrator' => ['forms-paused', true],
]);

it('lets a signed-in administrator submit in either mode (FR-004)', function (string $mode) {
    expect(submissionPause($mode, true, true)->closedBy())->toBeNull();
})->with(['maintenance', 'forms-paused']);

it('keeps submissions open in every other mode (FR-004)', function (string $mode) {
    expect(submissionPause($mode)->closedBy())->toBeNull();
})->with(['development', 'staging', 'production', 'coming-soon', '', 'nonsense']);

it('keeps the Maintenance emergency bypass for Maintenance only (DECISIONS #123)', function () {
    Filters\expectApplied('corex_maintenance_bypass')->once()->andReturn(true);

    expect(submissionPause('maintenance')->closedBy())->toBeNull();
});

it('does not open Forms paused through the Maintenance bypass', function () {
    Filters\expectApplied('corex_maintenance_bypass')->never();

    expect(submissionPause('forms-paused')->closedBy())->toBe('forms-paused');
});

it('tells the visitor each mode\'s own sentence, Maintenance\'s exactly as before (FR-004)', function () {
    $pause = submissionPause('maintenance');

    expect($pause->message('maintenance'))
        ->toBe('The site is closed for maintenance and is not taking submissions. Please try again later.')
        ->and($pause->message('forms-paused'))
        ->toBe('Forms are paused for a short while. Please try again later.');
});

it('names each refusal by a code of its own, Maintenance\'s unchanged (FR-004)', function () {
    $pause = submissionPause('maintenance');

    expect($pause->code('maintenance'))->toBe('site_in_maintenance')
        ->and($pause->code('forms-paused'))->toBe('forms_paused');
});

/*
 * Spec 124, FR-021: the paused panel's words, from what the owner tells visitors (FR-007, stored by
 * slice 9) or CoreX's own: the title, the message and the back-by line.
 */

/** A pause that says what the owner set for Forms paused. */
function pauseSaying(VisitorMessage $message): PublicSubmissionPause
{
    submissionPause('forms-paused');
    Functions\when('_x')->returnArg();
    Functions\when('get_option')->alias(static fn (string $key, $default = false) => match ($key) {
        'corex_operations_mode' => 'forms-paused',
        'date_format' => 'j F Y',
        'time_format' => 'H:i',
        default => $default,
    });
    Functions\when('wp_date')->alias(static fn (string $format, int $timestamp): string => gmdate($format, $timestamp));

    return new PublicSubmissionPause(new VisitorMessages([PublicSubmissionPause::FORMS_PAUSED => $message]));
}

const PAUSE_NOW = '2026-11-20T10:00:00+00:00';

it('FR-021: says CoreX\'s own words, with no back-by line, while nothing is set', function () {
    $pause = submissionPause('forms-paused');
    Functions\when('_x')->returnArg();

    expect($pause->pausedNotice(new DateTimeImmutable(PAUSE_NOW)))->toBe([
        'title' => 'Paused',
        'message' => 'Forms are paused for a short while. Please try again later.',
        'when' => '',
    ]);
});

it('FR-021: says the owner\'s message whole, up to 300 characters, and refuses with it too', function () {
    $long = substr(str_repeat('Back after the yearly stocktake. ', 10), 0, 299) . '.';
    expect(mb_strlen($long))->toBe(300);

    $pause = pauseSaying(new VisitorMessage(['en-US' => $long]));

    expect($pause->pausedNotice(new DateTimeImmutable(PAUSE_NOW))['message'])->toBe($long)
        ->and($pause->message(PublicSubmissionPause::FORMS_PAUSED))->toBe($long);
});

it('FR-021: says when forms are back, in the site\'s formats, while that time is ahead', function () {
    $pause = pauseSaying(new VisitorMessage([], new DateTimeImmutable('2026-11-21T14:30:00+00:00')));

    expect($pause->pausedNotice(new DateTimeImmutable(PAUSE_NOW)))->toMatchArray([
        'message' => 'Forms are paused for a short while. Please try again later.',
        'when' => 'Back by 21 November 2026 at 14:30.',
    ]);
});

it('FR-021: never shows a back-by time that has passed, and says it is taking longer instead', function (string $backBy) {
    $pause = pauseSaying(new VisitorMessage([], new DateTimeImmutable($backBy)));

    expect($pause->pausedNotice(new DateTimeImmutable(PAUSE_NOW))['when'])->toBe('This is taking longer than planned.');
})->with(['an hour ago' => '2026-11-20T09:00:00+00:00', 'this very minute' => PAUSE_NOW]);

/*
 * Spec 124, FR-007 and FR-008: each mode has its own message per language and its own back-by time,
 * read only when a mode closes something.
 */

/** A pause whose two modes say what the owner set, read by a visitor in this locale. */
function pauseWith(array $messages, string $locale = 'en_US'): PublicSubmissionPause
{
    submissionPause('maintenance');
    Functions\when('determine_locale')->justReturn($locale);

    return new PublicSubmissionPause(new VisitorMessages($messages));
}

it('FR-008: tells a refused client to wait until the mode\'s own back-by time', function (?string $backBy, int $seconds) {
    $at = $backBy === null ? null : new DateTimeImmutable($backBy);
    $now = new DateTimeImmutable(PAUSE_NOW);
    $maintenance = pauseWith([PublicSubmissionPause::MAINTENANCE => new VisitorMessage([], $at)]);
    $formsPaused = pauseWith([PublicSubmissionPause::FORMS_PAUSED => new VisitorMessage([], $at)]);

    expect($maintenance->retryAfter(PublicSubmissionPause::MAINTENANCE, $now))->toBe($seconds)
        ->and($formsPaused->retryAfter(PublicSubmissionPause::FORMS_PAUSED, $now))->toBe($seconds)
        ->and($maintenance->retryAfter(PublicSubmissionPause::FORMS_PAUSED, $now))->toBe(3600);
})->with([
    'no time set' => [null, 3600],
    'two hours ahead' => ['2026-11-20T12:00:00+00:00', 7200],
    'two hours ahead, written in Cairo' => ['2026-11-20T14:00:00+02:00', 7200],
    'under a minute ahead' => ['2026-11-20T10:00:20+00:00', 60],
    'this very second' => [PAUSE_NOW, 600],
    'passed' => ['2026-11-20T09:00:00+00:00', 600],
]);

it('FR-007: answers in the visitor\'s language: the exact tag, then the same language, then CoreX\'s words', function (array $stored, string $locale, string $said) {
    $pause = pauseWith([PublicSubmissionPause::FORMS_PAUSED => new VisitorMessage($stored)], $locale);

    expect($pause->message(PublicSubmissionPause::FORMS_PAUSED))->toBe($said);
})->with([
    'the exact tag' => [['en-GB' => 'British', 'en-US' => 'American'], 'en_US', 'American'],
    'a tag in another case' => [['EN-us' => 'American'], 'en_US', 'American'],
    'the same language, another place' => [['ar' => 'Arabic'], 'ar_EG', 'Arabic'],
    'never another language\'s' => [['ar' => 'Arabic'], 'en_US', 'Forms are paused for a short while. Please try again later.'],
    'left empty in this language' => [['en-GB' => 'British', 'en-US' => ''], 'en_US', 'Forms are paused for a short while. Please try again later.'],
    'only spaces' => [['en-US' => "  \n"], 'en_US', 'Forms are paused for a short while. Please try again later.'],
]);

it('FR-007: reads what the owner stored only when a mode\'s words are asked for', function () {
    $reads = 0;
    $pause = pauseWith([]);
    $pause = new PublicSubmissionPause(new VisitorMessages(static function (string $mode) use (&$reads): VisitorMessage {
        $reads++;

        return new VisitorMessage(['en-US' => 'Set for ' . $mode]);
    }));

    $pause->closedBy();
    expect($reads)->toBe(0)
        ->and($pause->message(PublicSubmissionPause::MAINTENANCE))->toBe('Set for maintenance');
});
