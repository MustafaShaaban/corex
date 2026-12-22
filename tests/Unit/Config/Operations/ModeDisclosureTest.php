<?php

/**
 * Unit tests for ModeDisclosure (spec 077, T008 / FR-006/FR-007).
 *
 * The defect this guards: the mode form rendered the typed PRODUCTION confirmation *and* the
 * maintenance acknowledgement for every mode, so a site in Development asked its operator to
 * acknowledge consequences that could not occur. `requiresConfirmation()` knew that production and
 * maintenance need *a* confirmation; it could not say *which*, and that collapse is what put both
 * fields on screen whenever either applied.
 *
 * @package Corex\Tests\Unit\Config\Operations
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Config\Operations\ModeDisclosure;
use Corex\Config\Operations\OperationsMode;

beforeEach(function () {
    Functions\when('__')->returnArg();
    Functions\when('_x')->returnArg();

    $this->disclosure = new ModeDisclosure(new OperationsMode());
});

it('asks each mode for its own confirmation and no other', function (string $mode, string $expected) {
    expect($this->disclosure->confirmationFor($mode))->toBe($expected);
})->with([
    'development' => [OperationsMode::DEVELOPMENT, ModeDisclosure::CONFIRM_NONE],
    'staging'     => [OperationsMode::STAGING, ModeDisclosure::CONFIRM_NONE],
    'production'  => [OperationsMode::PRODUCTION, ModeDisclosure::CONFIRM_PHRASE],
    'maintenance' => [OperationsMode::MAINTENANCE, ModeDisclosure::CONFIRM_ACKNOWLEDGEMENT],
    // Spec 101, FR-002: closing the site to visitors is acknowledged, not typed. The phrase stays
    // reserved for going live.
    'coming soon' => [OperationsMode::COMING_SOON, ModeDisclosure::CONFIRM_ACKNOWLEDGEMENT],
    // Spec 124, FR-003: pausing every form is acknowledged, as closing the site is.
    'forms paused' => [OperationsMode::FORMS_PAUSED, ModeDisclosure::CONFIRM_ACKNOWLEDGEMENT],
]);

it('never asks for both confirmations at once', function (string $mode) {
    // The defect, stated directly: no mode may require the typed phrase AND the acknowledgement.
    $bothRequired = $this->disclosure->requiresPhrase($mode)
        && $this->disclosure->requiresAcknowledgement($mode);

    expect($bothRequired)->toBeFalse();
})->with([
    OperationsMode::DEVELOPMENT,
    OperationsMode::STAGING,
    OperationsMode::PRODUCTION,
    OperationsMode::MAINTENANCE,
    OperationsMode::COMING_SOON,
    OperationsMode::FORMS_PAUSED,
]);

it('asks for the phrase only when going live', function () {
    expect($this->disclosure->requiresPhrase(OperationsMode::PRODUCTION))->toBeTrue()
        ->and($this->disclosure->requiresPhrase(OperationsMode::MAINTENANCE))->toBeFalse()
        ->and($this->disclosure->requiresPhrase(OperationsMode::COMING_SOON))->toBeFalse()
        ->and($this->disclosure->requiresPhrase(OperationsMode::DEVELOPMENT))->toBeFalse()
        ->and($this->disclosure->requiresPhrase(OperationsMode::STAGING))->toBeFalse();
});

it('asks for the acknowledgement only when visitors are affected', function () {
    expect($this->disclosure->requiresAcknowledgement(OperationsMode::MAINTENANCE))->toBeTrue()
        ->and($this->disclosure->requiresAcknowledgement(OperationsMode::COMING_SOON))->toBeTrue()
        ->and($this->disclosure->requiresAcknowledgement(OperationsMode::PRODUCTION))->toBeFalse()
        ->and($this->disclosure->requiresAcknowledgement(OperationsMode::DEVELOPMENT))->toBeFalse()
        ->and($this->disclosure->requiresAcknowledgement(OperationsMode::STAGING))->toBeFalse();
});

it('agrees with OperationsMode about which modes need confirming at all', function (string $mode) {
    // Two sources on one question is how they drift. This asserts they cannot: whenever the older
    // boolean says a confirmation is needed, this must name one, and vice versa.
    $modes = new OperationsMode();

    expect($this->disclosure->confirmationFor($mode) !== ModeDisclosure::CONFIRM_NONE)
        ->toBe($modes->requiresConfirmation($mode));
})->with([
    OperationsMode::DEVELOPMENT,
    OperationsMode::STAGING,
    OperationsMode::PRODUCTION,
    OperationsMode::MAINTENANCE,
    OperationsMode::COMING_SOON,
    OperationsMode::FORMS_PAUSED,
]);

it('describes all six modes, each by the sentence of its card, in the order of the cards (spec 124, FR-001)', function () {
    $modes     = new OperationsMode();
    $described = $this->disclosure->describeAll();

    expect(array_column($described, 'mode'))->toBe($modes->all());
    foreach ($described as $mode) {
        expect($mode['summary'])->toBe($modes->describe($mode['mode'])['detail']);
    }
});

it('says beside the table only what the table does not (spec 124, US-OPS-02)', function (string $mode, int $lines, array $contains) {
    $consequences = $this->disclosure->describe($mode)['consequences'];

    expect($consequences)->toHaveCount($lines);
    foreach ($contains as $text) {
        expect(implode(' ', $consequences))->toContain($text);
    }
})->with([
    'development'  => [OperationsMode::DEVELOPMENT, 0, []],
    'staging'      => [OperationsMode::STAGING, 1, ['External services still receive real requests']],
    'production'   => [OperationsMode::PRODUCTION, 1, ['recorded in the history with your name']],
    'coming soon'  => [OperationsMode::COMING_SOON, 2, ['coming-soon page', 'REST API']],
    'forms paused' => [OperationsMode::FORMS_PAUSED, 2, ['Nothing is stored or emailed', 'Sign-in, password reset and WordPress comments keep working']],
    'maintenance'  => [OperationsMode::MAINTENANCE, 2, ['Nothing is stored or emailed', 'sign-in and password reset stay open']],
]);

it('asks for the acknowledgement in words that name what this mode does to visitors (spec 124, FR-003)', function (string $mode, string $names) {
    expect($this->disclosure->acknowledgement($mode))->toContain('I understand')->toContain($names);
})->with([
    [OperationsMode::COMING_SOON, 'coming-soon page'],
    [OperationsMode::FORMS_PAUSED, 'every form will refuse visitors'],
    [OperationsMode::MAINTENANCE, 'maintenance page'],
]);

it('has an acknowledgement for exactly the modes that ask for one', function () {
    foreach ((new OperationsMode())->all() as $mode) {
        expect($this->disclosure->acknowledgement($mode) !== '')->toBe($this->disclosure->requiresAcknowledgement($mode));
    }
});

it('normalises an unknown mode rather than describing nothing', function () {
    // `normalize()` falls back to production, which is the safe direction: an unrecognised mode
    // must not silently become the one with no confirmation.
    $described = $this->disclosure->describe('not-a-mode');

    expect($described['mode'])->toBe(OperationsMode::PRODUCTION)
        ->and($described['confirmation'])->toBe(ModeDisclosure::CONFIRM_PHRASE);
});
