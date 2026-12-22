<?php

/**
 * Unit tests for the pure Operations Mode model (spec 065; Coming soon added by spec 101). No
 * WordPress. Contract: valid modes only; production, maintenance and coming soon need confirmation;
 * maintenance and coming soon change what the public receives; unknown values normalise to
 * production (the safe default).
 *
 * @package Corex\Tests\Unit\Operations
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Config\Operations\OperationsMode;

beforeEach(function () {
    Functions\when('__')->returnArg();
    Functions\when('_x')->returnArg();
    $this->modes = new OperationsMode();
});

it('lists the six real modes in the order spec 124 gives them, and validates them (FR-003)', function () {
    expect($this->modes->all())->toBe(['development', 'staging', 'production', 'coming-soon', 'forms-paused', 'maintenance'])
        ->and($this->modes->isValid('forms-paused'))->toBeTrue()
        ->and(OperationsMode::FORMS_PAUSED)->toBe('forms-paused')
        ->and($this->modes->isValid('production'))->toBeTrue()
        // Until spec 101 this line asserted the opposite: spec 063 named coming soon as a mode and
        // spec 065 shipped without it. It is replaced rather than deleted (FR-022) so the history
        // of the claim stays in one place.
        ->and($this->modes->isValid('coming-soon'))->toBeTrue()
        ->and($this->modes->isValid('coming_soon'))->toBeFalse()
        ->and(OperationsMode::COMING_SOON)->toBe('coming-soon');
});

it('normalises an unknown mode to production, never an invented mode', function () {
    expect($this->modes->normalize('banana'))->toBe('production')
        ->and($this->modes->normalize(''))->toBe('production')
        ->and($this->modes->normalize('staging'))->toBe('staging');
});

it('requires confirmation for production and for the two modes that close the site to visitors', function () {
    expect($this->modes->requiresConfirmation('production'))->toBeTrue()
        ->and($this->modes->requiresConfirmation('maintenance'))->toBeTrue()
        ->and($this->modes->requiresConfirmation('coming-soon'))->toBeTrue()
        ->and($this->modes->requiresConfirmation('forms-paused'))->toBeTrue()
        ->and($this->modes->requiresConfirmation('development'))->toBeFalse()
        ->and($this->modes->requiresConfirmation('staging'))->toBeFalse();
});

it('marks maintenance, coming soon and forms paused, and nothing else, as changing public behaviour', function () {
    expect($this->modes->affectsPublic('maintenance'))->toBeTrue()
        ->and($this->modes->affectsPublic('forms-paused'))->toBeTrue()
        ->and($this->modes->affectsPublic('coming-soon'))->toBeTrue()
        ->and($this->modes->affectsPublic('staging'))->toBeFalse()
        ->and($this->modes->affectsPublic('production'))->toBeFalse()
        ->and($this->modes->affectsPublic('development'))->toBeFalse();
});

it('describes each mode with a label, tone, and detail', function () {
    expect($this->modes->describe('development')['tone'])->toBe(OperationsMode::TONE_INFO)
        ->and($this->modes->describe('staging')['tone'])->toBe(OperationsMode::TONE_WARNING)
        ->and($this->modes->describe('production')['tone'])->toBe(OperationsMode::TONE_SUCCESS)
        ->and($this->modes->describe('maintenance')['tone'])->toBe(OperationsMode::TONE_DANGER)
        ->and($this->modes->describe('banana')['mode'])->toBe('production');
});

it('describes coming soon as itself, not as the production it would otherwise fall back to', function () {
    $described = $this->modes->describe('coming-soon');

    expect($described['mode'])->toBe('coming-soon')
        ->and($described['label'])->toBe('Coming soon')
        // A warning, not the danger maintenance carries: the site is closed on purpose and is
        // answering 200, which is the difference between the two modes.
        ->and($described['tone'])->toBe(OperationsMode::TONE_WARNING)
        // The detail says who is served what, because that is what the mode does (FR-003).
        ->and($described['detail'])->toContain('coming-soon page')
        ->and($described['detail'])->toContain('edit posts');
});

it('warns that coming soon closes the public site, and says how it is opened again', function () {
    $warnings = implode(' ', $this->modes->warnings('coming-soon'));

    expect($this->modes->warnings('coming-soon'))->not->toBe($this->modes->warnings('production'))
        ->and($warnings)->toContain('coming-soon page')
        ->and($warnings)->toContain('redirected')
        // Published content stays readable through the REST API. Saying so here is the point of
        // FR-003: the screen must not let an operator believe the mode keeps content secret.
        ->and($warnings)->toContain('REST API')
        ->and($warnings)->toContain('Switch to production');
});

it('gives maintenance a lockout-prevention warning', function () {
    $warnings = implode(' ', $this->modes->warnings('maintenance'));

    expect($warnings)->toContain('admin access')
        ->and($this->modes->warnings('production'))->not->toBe([]);
});

/**
 * The mode panel said one thing three or four times: the mode's detail, a warning that restated
 * it, and the selected mode's summary and consequences (reported 2026-10-07 with a screenshot of
 * Coming soon). A caution is a warning the detail does not already make, and the panel shows only
 * those under the current mode.
 */
it('keeps as cautions only what the description of the mode does not already say', function () {
    expect($this->modes->cautions('coming-soon'))->toHaveCount(1)
        ->and($this->modes->cautions('coming-soon')[0])->toContain('REST API')
        ->and($this->modes->cautions('staging'))->toHaveCount(1)
        ->and($this->modes->cautions('staging')[0])->toContain('External services')
        ->and($this->modes->cautions('maintenance'))->toBe([])
        ->and($this->modes->cautions('development'))->toBe([])
        ->and($this->modes->cautions('production'))->toBe([]);
});

it('counts every caution among the warnings of its mode, so the two lists cannot drift apart', function (string $mode) {
    expect(array_diff($this->modes->cautions($mode), $this->modes->warnings($mode)))->toBe([]);
})->with(['development', 'staging', 'production', 'maintenance', 'coming-soon', 'forms-paused']);

it('describes forms paused as itself, not as the production it would otherwise fall back to (FR-003)', function () {
    $described = $this->modes->describe('forms-paused');

    expect($described['mode'])->toBe('forms-paused')
        ->and($described['label'])->toBe('Forms paused')
        ->and($described['tone'])->toBe(OperationsMode::TONE_WARNING)
        ->and($described['detail'])->toContain('stays open')
        ->and($this->modes->warnings('forms-paused'))->not->toBe($this->modes->warnings('production'));
});

it('offers all six modes, in the order spec 124 gives them, whatever mode the site is in (FR-001)', function () {
    expect($this->modes->offered())->toBe(['development', 'staging', 'production', 'coming-soon', 'forms-paused', 'maintenance'])
        ->and($this->modes->offered('forms-paused'))->toBe($this->modes->offered());
});

it('says in a few words what each mode means for the public (US-OPS-01)', function (string $mode, string $standing) {
    expect($this->modes->standing($mode))->toBe($standing);
})->with([
    ['development', 'Being built'],
    ['staging', 'For review'],
    ['production', 'Live'],
    ['coming-soon', 'Not open yet'],
    ['forms-paused', 'Open, forms closed'],
    ['maintenance', 'Closed to visitors'],
]);

it('no longer says Staging leaves search engines or email to the operator (FR-002, FR-011)', function () {
    $staging = $this->modes->describe('staging')['detail'] . ' ' . implode(' ', $this->modes->warnings('staging'));

    expect($staging)->toContain('search engines are kept out')
        ->and($staging)->not->toContain('should be discouraged')
        ->and($staging)->not->toContain('Double-check email');
});
