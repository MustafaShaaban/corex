<?php

/**
 * Spec 124, FR-001 and User Story 1: the four rows of the mode panel, each asked of the part that
 * decides it, for the mode a site is in and for one it is only considering.
 *
 * @package Corex\Tests\Unit\Operations
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Config\Operations\ModeGuardrails;
use Corex\Container\Container;
use Corex\Environment\SiteEnvironment;
use Corex\Mail\Capture\CapturedMessage;
use Corex\Mail\Capture\MailCaptureStore;
use Corex\Mail\Capture\MailGate;
use Corex\Mail\Capture\MailHold;
use Corex\Mail\Capture\MailProviderCheck;
use Corex\Support\Config\ConfigInterface;
use Corex\Support\Config\Source;

/** @param array<string,mixed> $settings `app.env` is the lock; the others are the mail settings */
function guardrails(array $settings = [], bool $keepsMail = true): ModeGuardrails
{
    $config = new class ($settings) implements ConfigInterface, Source {
        public function __construct(private readonly array $settings)
        {
        }

        public function get(string $key, mixed $default = null): mixed
        {
            return $this->settings[$key] ?? $default;
        }

        public function has(string $key): bool
        {
            return array_key_exists($key, $this->settings);
        }
    };
    $container = new Container();
    if ($keepsMail) {
        $container->instance(MailCaptureStore::class, new class () implements MailCaptureStore {
            public function keep(CapturedMessage $message): string
            {
                return 'kept';
            }
        });
    }
    $environment = new SiteEnvironment([[SiteEnvironment::BY_DOTENV, $config]]);

    return new ModeGuardrails($environment, new MailGate($environment, $config, new MailHold(), $container));
}

/** @return array<string,string> each row's value by its key */
function guardrailValues(ModeGuardrails $guardrails, string $mode): array
{
    return array_column($guardrails->rows($mode), 'value', 'key');
}

beforeEach(function () {
    Functions\when('__')->returnArg();
    Functions\when('_x')->returnArg();
    $GLOBALS['corex_test_options'] = ['blog_public' => '1', 'corex_operations_mode' => 'production'];
    Functions\when('get_option')->alias(static fn (string $key, $default = false) => $GLOBALS['corex_test_options'][$key] ?? $default);
    Functions\when('wp_get_environment_type')->justReturn('production');
});

it('says what each mode does with email, forms, search engines and analytics (US-OPS-01)', function (string $mode, string $email, string $forms, string $search) {
    expect(guardrailValues(guardrails(), $mode))->toBe([
        'email'     => $email,
        'forms'     => $forms,
        'search'    => $search,
        'analytics' => 'CoreX collects none',
    ]);
})->with([
    ['development', 'Kept on the Email screen, nothing is sent', 'Accepted', 'Kept out'],
    ['staging', 'Kept on the Email screen, nothing is sent', 'Accepted', 'Kept out'],
    ['production', 'Sent', 'Accepted', 'Allowed'],
    ['coming-soon', 'Sent', 'Accepted', 'Only the coming-soon page'],
    ['forms-paused', 'Sent', 'Closed to visitors', 'Allowed'],
    ['maintenance', 'Sent', 'Closed to visitors', 'Told to come back later'],
]);

it('says email is sent in Staging only when the mail gate would send it, and why (FR-001)', function () {
    Functions\when('current_time')->justReturn('');
    $withProvider = guardrails(['mail.provider' => 'smtp', 'mail.live_delivery' => true]);

    [$email] = $withProvider->rows('staging');

    expect($email['value'])->toBe('Sent')
        ->and($email['note'])->toBe('A mail provider and live delivery are set.')
        // Development keeps its email whatever the provider says.
        ->and(guardrailValues($withProvider, 'development')['email'])->toBe('Kept on the Email screen, nothing is sent');
});

it('does not claim nothing is sent while only CoreX mail is captured', function () {
    [$email] = guardrails(['mail.capture_scope' => 'corex'])->rows('development');

    expect($email['value'])->toBe('CoreX\'s own email is not sent')
        ->and($email['note'])->toBe('Email from other plugins is still sent.');
});

it('names the lock beside the rows it decides, for every mode (US-OPS-01)', function () {
    [$email, , $search] = guardrails(['app.env' => 'staging'])->rows('production');

    expect($email['value'])->toBe('Kept on the Email screen, nothing is sent')
        ->and($email['note'])->toBe('Locked by APP_ENV')
        ->and($search['value'])->toBe('Kept out')
        ->and($search['note'])->toBe('Locked by APP_ENV');
});

it('does not say search engines are allowed while Settings > Reading keeps them out (FR-002)', function () {
    $GLOBALS['corex_test_options']['blog_public'] = '0';

    [, , $search] = guardrails()->rows('production');

    expect($search['value'])->toBe('Kept out')
        ->and($search['note'])->toBe('Settings > Reading asks them to stay away.');
});

it('says a row could not be checked instead of what it usually is (US-OPS-05)', function () {
    Functions\when('get_option')->alias(static function (string $key, $default = false) {
        if ($key === 'blog_public') {
            throw new RuntimeException('no database');
        }

        return $GLOBALS['corex_test_options'][$key] ?? $default;
    });

    [$email, , $search] = guardrails()->rows('production');

    expect($search['value'])->toBe('Could not check')
        ->and($search['known'])->toBeFalse()
        ->and($email['known'])->toBeTrue();
});
