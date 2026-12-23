<?php

/**
 * What applying the retention from the Inbox says it will do, and what it says it did
 * (DECISIONS #233; spec 133, FR-041).
 *
 * The form offers Archive, Move to trash and Anonymize personal data. Its confirmation box and its
 * result notice both said "trash" for all three, so an operator who anonymized 40 submissions, which
 * cannot be undone, was asked to confirm a move to "the recoverable trash" and then told 40
 * submissions had been moved there.
 *
 * @package Corex\Tests\Integration\Submissions
 */

declare(strict_types=1);

use Corex\Boot;
use Corex\Config\Retention\RetentionCards;
use Corex\Config\Submissions\SubmissionsInboxScreen;

/** The Inbox's page as it is printed for the person signed in. */
function inboxPagePrinted(): string
{
    ob_start();
    Boot::app()->container()->make(SubmissionsInboxScreen::class)->render();

    return (string) ob_get_clean();
}

beforeEach(function () {
    $administrators = get_users(['role' => 'administrator', 'number' => 1, 'fields' => 'ID']);
    wp_set_current_user((int) ($administrators[0] ?? 0));
    $this->keptDays = get_option('corex_retention_submissions_days', null);
    update_option('corex_retention_submissions_days', 30, false);
    $this->due = (int) wp_insert_post([
        'post_type' => 'corex_submission',
        'post_status' => 'private',
        'post_title' => 'Retention copy due',
        'post_date' => '2020-01-01 10:00:00',
    ]);
});

afterEach(function () {
    wp_delete_post($this->due, true);
    $this->keptDays === null
        ? delete_option('corex_retention_submissions_days')
        : update_option('corex_retention_submissions_days', $this->keptDays, false);
    wp_set_current_user(0);
});

/**
 * The notice the screen renders after a retention handler redirects back to it.
 *
 * @param array<string,string> $query What the redirect carried. The status is a completed run
 *                                    unless the query names another.
 */
function retentionResultNotice(array $query): string
{
    $saved = $_GET;
    $_GET  = $query + ['corex_status' => 'retention-pruned'];

    try {
        // The notice stands before the list, the card and its choices after it.
        return (string) strstr(inboxPagePrinted(), '<div id="corex-submissions-app"', true);
    } finally {
        $_GET = $saved;
    }
}

it('says which action ran, in the singular and the plural', function (string $action, string $count, string $sentence) {
    $notice = retentionResultNotice(['corex_action' => $action, 'corex_count' => $count]);

    expect($notice)->toContain($sentence);
})->with([
    'one archived'    => ['archive', '1', '1 submission archived.'],
    'many archived'   => ['archive', '3', '3 submissions archived.'],
    'one trashed'     => ['trash', '1', '1 submission moved to trash.'],
    'many trashed'    => ['trash', '3', '3 submissions moved to trash.'],
    'one anonymized'  => ['anonymize', '1', '1 submission anonymized.'],
    'many anonymized' => ['anonymize', '3', '3 submissions anonymized.'],
]);

/**
 * The regression itself: these two runs leave every record out of the trash, and the notice said
 * otherwise.
 */
it('does not report a move to trash for a run that trashed nothing', function (string $action) {
    $notice = retentionResultNotice(['corex_action' => $action, 'corex_count' => '3']);

    expect($notice)->not->toContain('to trash');
})->with(['archive', 'anonymize']);

/**
 * `corex_action` arrives in the address bar, so it is whatever somebody typed — and a link saved
 * before this change carries none. Neither may be answered with a guess at what ran.
 */
it('names no action when the redirect carries none it knows', function (array $query) {
    $notice = retentionResultNotice($query + ['corex_count' => '3']);

    expect($notice)->toContain('Retention applied to 3 submissions.')
        ->and($notice)->not->toContain('to trash');
})->with([
    'no action'         => [[]],
    'an unknown action' => [['corex_action' => 'delete']],
]);

/**
 * Applying retention without ticking the confirmation box runs nothing. The notice that said so
 * was drawn as a success, tick and all, so a refused run looked like one that worked.
 */
it('does not draw a run that was refused as a success', function () {
    $notice = retentionResultNotice(['corex_status' => 'retention-confirm']);

    expect($notice)->toContain('Confirm the retention action before applying it.')
        ->and($notice)->toContain('corex-state--warning')
        ->and($notice)->not->toContain('corex-state--success');
});

it('answers an action the form does not offer with an error that says nothing changed', function () {
    $notice = retentionResultNotice(['corex_status' => 'retention-invalid']);

    expect($notice)->toContain('That is not a valid retention action. Nothing was changed.')
        ->and($notice)->toContain('corex-state--error');
});

it('still draws a completed run as a success', function () {
    expect(retentionResultNotice(['corex_action' => 'archive', 'corex_count' => '3']))->toContain('corex-state--success');
});

it('asks the operator to confirm the action they selected, not a move to trash', function () {
    expect(inboxPagePrinted())->toContain('Confirm applying the action to the due submissions.')
        ->not->toContain('recoverable');
});

it('FR-024: warns that anonymizing deletes uploaded files too and cannot be undone, beside the confirmation', function () {
    expect(inboxPagePrinted())->toContain('Anonymizing also deletes the files people uploaded and cannot be undone.');
});

it('FR-041: comes back to the Inbox after a run, and to Settings from Settings', function () {
    $cards = Boot::app()->container()->make(RetentionCards::class);

    expect($cards->onInbox())->toContain('corex_retention_prune')->not->toContain('name="corex_return"')
        ->and($cards->form(false))->toContain('name="corex_return" value="settings"');
});

it('FR-041: offers nothing to apply while nothing is due', function () {
    update_option('corex_retention_submissions_days', 0, false);

    expect(inboxPagePrinted())->not->toContain('corex_retention_prune');
});

it('FR-041: says how long submissions are kept, with a way to change it only for who may', function () {
    $screen = Boot::app()->container()->make(SubmissionsInboxScreen::class);
    $administrator = $screen->configuration()['keeping'];
    update_option('corex_retention_submissions_days', 0, false);
    $forever = $screen->configuration()['keeping'];
    wp_set_current_user(0);

    expect($administrator['text'])->toBe('Kept for 30 days. Applied by hand.')
        ->and($administrator['url'])->toContain('section=retention')
        ->and($forever['text'])->toBe('Kept until someone deletes them.')
        ->and($screen->configuration()['keeping']['url'])->toBe('');
});

it('US3: prints the counts under the name of the page, and no second description', function () {
    expect(inboxPagePrinted())->toMatch('/corex-admin__description">[\d,]+ open, [\d,]+ unread\. [\d,]+ arrived in the last 30 days\./');
});

it('FR-024c: says how many submissions were left because of a file, and not as a success', function (string $left, string $sentence) {
    $notice = retentionResultNotice(['corex_action' => 'anonymize', 'corex_count' => '3', 'corex_left' => $left]);

    expect($notice)->toContain('3 submissions anonymized. ' . $sentence)
        ->and($notice)->toContain('corex-state--error')
        ->and($notice)->not->toContain('corex-state--success');
})->with([
    'one left'  => ['1', '1 submission was left as it was: a file could not be removed.'],
    'many left' => ['2', '2 submissions were left as they were: a file could not be removed.'],
]);

it('FR-024c: says nothing of files when none was left', function (string $left) {
    $notice = retentionResultNotice(['corex_action' => 'anonymize', 'corex_count' => '3', 'corex_left' => $left]);

    expect($notice)->toContain('corex-state--success')
        ->and($notice)->not->toContain('could not be removed');
})->with(['none' => '0', 'not a number' => 'some']);

it('spec 133 FR-036: leaves the list out of any live region, so a filter announces the number found and not every row', function () {
    preg_match('/<div id="corex-submissions-app"[^>]*>/', inboxPagePrinted(), $mount);

    expect($mount[0] ?? '')->toBe('<div id="corex-submissions-app">');
});
