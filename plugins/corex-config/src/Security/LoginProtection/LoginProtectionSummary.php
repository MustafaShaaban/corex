<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Security\LoginProtection;

defined('ABSPATH') || exit;

/**
 * Login protection in one word, one tone and one sentence, for the Overview's tile, the Overview's row
 * and the Operations summary (spec 124, FR-013). The three used to choose their own words, and called a
 * site "On" for hiding an address while passwords could still be guessed without end.
 *
 * "On" is only for a site that limits failed sign-ins. Hiding alone is "Partly on".
 *
 * Every sentence is whole, so a translator never meets half of one.
 */
final readonly class LoginProtectionSummary
{
    public const TONE_SUCCESS = 'success';
    public const TONE_WARNING = 'warning';

    /**
     * @param string $detail what is and is not protected; empty when it could not be read
     * @param string $line   the word and the detail as one sentence, for a place with one line
     */
    private function __construct(
        public string $word,
        public string $tone,
        public string $detail,
        public string $line,
    ) {
    }

    public static function of(LoginSwitches $switches, bool $recoveryActive): self
    {
        if ($recoveryActive) {
            return self::recovery($switches->limitAttempts);
        }

        if ($switches->limitAttempts) {
            return self::on($switches);
        }

        return $switches->any() ? self::partlyOn($switches) : self::off();
    }

    /** The settings could not be read: never drawn as a success. */
    public static function unreadable(): self
    {
        $word = _x('Could not check', 'login protection', 'corex');

        return new self($word, self::TONE_WARNING, '', $word);
    }

    /** While the constant is set wp-login.php answers everyone, whatever the two hide switches say. */
    private static function recovery(bool $limited): self
    {
        [$detail, $line] = $limited
            ? [
                __('Failed sign-ins limited, wp-login.php open to everyone', 'corex'),
                __('Recovery on: failed sign-ins limited, wp-login.php open to everyone', 'corex'),
            ]
            : [
                __('Failed sign-ins not limited, wp-login.php open to everyone', 'corex'),
                __('Recovery on: failed sign-ins not limited, wp-login.php open to everyone', 'corex'),
            ];

        return new self(__('Recovery on', 'corex'), self::TONE_WARNING, $detail, $line);
    }

    private static function on(LoginSwitches $switches): self
    {
        [$detail, $line] = match (true) {
            $switches->hideWpLogin && $switches->hideAdmin => [
                __('Failed sign-ins limited, login address private', 'corex'),
                __('On: failed sign-ins limited, login address private', 'corex'),
            ],
            $switches->hideWpLogin => [
                __('Failed sign-ins limited, login address moved but public', 'corex'),
                __('On: failed sign-ins limited, login address moved but public', 'corex'),
            ],
            $switches->hideAdmin => [
                __('Failed sign-ins limited, admin hidden', 'corex'),
                __('On: failed sign-ins limited, admin hidden', 'corex'),
            ],
            default => [
                __('Failed sign-ins limited, login address not hidden', 'corex'),
                __('On: failed sign-ins limited, login address not hidden', 'corex'),
            ],
        };

        return new self(_x('On', 'login protection', 'corex'), self::TONE_SUCCESS, $detail, $line);
    }

    private static function partlyOn(LoginSwitches $switches): self
    {
        [$detail, $line] = match (true) {
            $switches->hideWpLogin && $switches->hideAdmin => [
                __('Failed sign-ins not limited, login address private', 'corex'),
                __('Partly on: failed sign-ins not limited, login address private', 'corex'),
            ],
            $switches->hideWpLogin => [
                __('Failed sign-ins not limited, login address moved but public', 'corex'),
                __('Partly on: failed sign-ins not limited, login address moved but public', 'corex'),
            ],
            default => [
                __('Failed sign-ins not limited, admin hidden', 'corex'),
                __('Partly on: failed sign-ins not limited, admin hidden', 'corex'),
            ],
        };

        return new self(__('Partly on', 'corex'), self::TONE_WARNING, $detail, $line);
    }

    private static function off(): self
    {
        return new self(
            _x('Off', 'login protection', 'corex'),
            self::TONE_WARNING,
            __('Failed sign-ins not limited, login address not hidden', 'corex'),
            __('Off: failed sign-ins not limited, login address not hidden', 'corex'),
        );
    }
}
