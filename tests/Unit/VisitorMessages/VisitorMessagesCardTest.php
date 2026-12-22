<?php

/**
 * The "Messages for visitors" card: what is saved, and what was refused (spec 124, FR-007 to FR-010).
 *
 * @package Corex\Tests\Unit\VisitorMessages
 */

declare(strict_types=1);

use Corex\Config\VisitorMessages\MessageDraft;
use Corex\Config\VisitorMessages\MessageProblem;
use Corex\Config\VisitorMessages\MessagesOutcome;
use Corex\Config\VisitorMessages\OwnMaintenancePage;
use Corex\Config\VisitorMessages\VisitorMessagesCard;
use Corex\Config\VisitorMessages\VisitorMessageStore;
use Corex\Tests\Unit\VisitorMessages\Fixtures;

function messagesCard(?MessagesOutcome $refusal = null, string $ownPage = 'none.php', string ...$languages): string
{
    $card = new VisitorMessagesCard(new VisitorMessageStore(), Fixtures::languages(...$languages), new OwnMaintenancePage(__DIR__ . '/' . $ownPage), Fixtures::modes());

    return $card->render($refusal, new DateTimeImmutable('2026-12-22T10:00:00Z'));
}

it('FR-007: offers one message per language and the saved time on the site\'s clock', function () {
    Fixtures::site(Fixtures::stored(['maintenance' => ['messages' => ['en' => 'Back & better'], 'back_by' => '2026-12-22T16:00:00Z']]));

    $card = messagesCard(null, 'none.php', 'en', 'ar');

    expect($card)->toContain('name="corex_visitor_messages[maintenance][text][en]"')
        ->toContain('name="corex_visitor_messages[forms-paused][text][ar]" rows="4" lang="ar" dir="rtl"')
        ->toContain('Back &amp; better</textarea>')
        ->toContain('13 of 300 characters')
        ->toContain('name="corex_visitor_messages[maintenance][date]" value="2026-12-22"')
        ->toContain('name="corex_visitor_messages[maintenance][time]" value="18:00"')
        ->not->toContain('maxlength');
});

it('FR-007: says which message visitors are reading now', function (string $mode, int $chips) {
    Fixtures::site(['corex_operations_mode' => $mode]);

    expect(substr_count(messagesCard(), 'Shown to visitors now'))->toBe($chips);
})->with(['maintenance' => ['maintenance', 1], 'production' => ['production', 0]]);

it('FR-008: says so when the saved time has passed', function () {
    Fixtures::site(Fixtures::stored(['maintenance' => ['messages' => [], 'back_by' => '2026-12-22T08:00:00Z']]));

    expect(messagesCard())->toContain('This time has passed.');
});

it('FR-007: draws a refusal with everything typed, and links each reason to its field', function () {
    Fixtures::site(Fixtures::stored(['maintenance' => ['messages' => ['en-US' => 'Saved'], 'back_by' => '']]));
    $refusal = new MessagesOutcome(false, [
        'maintenance' => new MessageDraft(['en-US' => 'Typed'], '2026-12-01', '10:00'),
    ], [new MessageProblem('maintenance', MessageProblem::DATE, '', 'In the past.')]);

    $card = messagesCard($refusal);

    expect($card)->toContain('Typed</textarea>')->not->toContain('Saved</textarea>')
        ->toContain('value="2026-12-01" aria-invalid="true" aria-describedby="corex-messages-maintenance-when-error corex-messages-maintenance-when-help"')
        ->toContain('role="alert" tabindex="-1"')
        ->toContain('<a href="#corex-messages-maintenance-date">Maintenance page: Back by</a>')
        ->toContain('You have unsaved changes.');
});

it('FR-009: names the site\'s own page in place of the Maintenance fields, and keeps the preview', function () {
    Fixtures::site();

    expect(messagesCard(null, basename(__FILE__)))->toContain('wp-content/maintenance.php')
        ->toContain('corex_maintenance_preview=1')
        ->not->toContain('[maintenance][text]')
        ->toContain('[forms-paused][text][en-US]');
});
