<?php

/**
 * Unit tests for the words the Overview and the Operations summary use for login protection (spec 124,
 * FR-013; design/handoffs/spec-124-slice-10-login-protection.md, section 7). No WordPress.
 *
 * @package Corex\Tests\Unit\Security
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Config\Security\LoginProtection\LoginProtectionSummary;
use Corex\Config\Security\LoginProtection\LoginSwitches;

beforeEach(function () {
    Functions\when('__')->returnArg();
    Functions\when('_x')->returnArg();
});

it('FR-013: says the word, the tone and the detail of every combination of the switches', function (
    bool $limits,
    bool $hideLogin,
    bool $hideAdmin,
    bool $recovery,
    string $word,
    string $tone,
    string $detail,
    string $line,
) {
    $summary = LoginProtectionSummary::of(new LoginSwitches($hideLogin, $hideAdmin, $limits), $recovery);

    expect([$summary->word, $summary->tone, $summary->detail, $summary->line])->toBe([$word, $tone, $detail, $line]);
})->with([
    'limits on, both hidden' => [true, true, true, false, 'On', 'success', 'Failed sign-ins limited, login address private', 'On: failed sign-ins limited, login address private'],
    'limits on, login hidden' => [true, true, false, false, 'On', 'success', 'Failed sign-ins limited, login address moved but public', 'On: failed sign-ins limited, login address moved but public'],
    'limits on, admin hidden' => [true, false, true, false, 'On', 'success', 'Failed sign-ins limited, admin hidden', 'On: failed sign-ins limited, admin hidden'],
    'limits only' => [true, false, false, false, 'On', 'success', 'Failed sign-ins limited, login address not hidden', 'On: failed sign-ins limited, login address not hidden'],
    'limits off, both hidden' => [false, true, true, false, 'Partly on', 'warning', 'Failed sign-ins not limited, login address private', 'Partly on: failed sign-ins not limited, login address private'],
    'limits off, login hidden' => [false, true, false, false, 'Partly on', 'warning', 'Failed sign-ins not limited, login address moved but public', 'Partly on: failed sign-ins not limited, login address moved but public'],
    'limits off, admin hidden' => [false, false, true, false, 'Partly on', 'warning', 'Failed sign-ins not limited, admin hidden', 'Partly on: failed sign-ins not limited, admin hidden'],
    'all off' => [false, false, false, false, 'Off', 'warning', 'Failed sign-ins not limited, login address not hidden', 'Off: failed sign-ins not limited, login address not hidden'],
    'recovery, limits on' => [true, true, true, true, 'Recovery on', 'warning', 'Failed sign-ins limited, wp-login.php open to everyone', 'Recovery on: failed sign-ins limited, wp-login.php open to everyone'],
    'recovery, limits off' => [false, true, true, true, 'Recovery on', 'warning', 'Failed sign-ins not limited, wp-login.php open to everyone', 'Recovery on: failed sign-ins not limited, wp-login.php open to everyone'],
    'recovery left behind with every switch off' => [false, false, false, true, 'Recovery on', 'warning', 'Failed sign-ins not limited, wp-login.php open to everyone', 'Recovery on: failed sign-ins not limited, wp-login.php open to everyone'],
]);

it('FR-013: says "Could not check", as a warning and with no detail, when the settings cannot be read', function () {
    $summary = LoginProtectionSummary::unreadable();

    expect([$summary->word, $summary->tone, $summary->detail, $summary->line])
        ->toBe(['Could not check', 'warning', '', 'Could not check']);
});
