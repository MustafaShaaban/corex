<?php

/**
 * What the visitor-message tests share: a site's options, its languages, and its settings.
 *
 * @package Corex\Tests\Unit\VisitorMessages
 */

declare(strict_types=1);

namespace Corex\Tests\Unit\VisitorMessages;

use Brain\Monkey\Functions;
use Corex\Blocks\Languages\Language;
use Corex\Blocks\Languages\LanguageSource;
use Corex\Config\Operations\OperationsMode;
use Corex\Config\Operations\OperationsModeStore;
use Corex\Config\VisitorMessages\MessageLanguages;
use Corex\Config\VisitorMessages\VisitorMessageStore;
use Corex\Container\Container;
use Corex\Support\Config\ConfigInterface;

final class Fixtures
{
    /** @var array<string,mixed> */
    public static array $options = [];

    /** @param array<string,mixed> $options */
    public static function site(array $options = [], string $locale = 'en_US', string $zone = 'Africa/Cairo'): void
    {
        self::$options = $options + ['date_format' => 'j F Y', 'time_format' => 'H:i'];
        Functions\when('__')->returnArg();
        Functions\when('get_option')->alias(static fn (string $key, mixed $default = false): mixed => self::$options[$key] ?? $default);
        Functions\when('update_option')->alias(static function (string $key, mixed $value): bool {
            $isNew               = (self::$options[$key] ?? null) !== $value;
            self::$options[$key] = $value;

            return $isNew;
        });
        Functions\when('get_locale')->justReturn($locale);
        Functions\when('determine_locale')->justReturn($locale);
        Functions\when('get_available_languages')->justReturn([]);
        Functions\when('is_textdomain_loaded')->justReturn(true);
        Functions\when('is_rtl')->justReturn(str_starts_with($locale, 'ar'));
        Functions\when('wp_timezone')->justReturn(new \DateTimeZone($zone));
        Functions\when('number_format_i18n')->alias(static fn (float $number): string => number_format($number));
        Functions\when('wp_date')->alias(
            static fn (string $format, int $time): string => (new \DateTimeImmutable('@' . $time))->setTimezone(new \DateTimeZone($zone))->format($format),
        );
        Functions\when('wp_get_environment_type')->justReturn('production');
        Functions\when('get_bloginfo')->justReturn('Northline Studio');
        Functions\when('is_email')->alias(static fn (string $value): string|false => str_contains($value, '@') ? $value : false);
        Functions\when('esc_html__')->alias(static fn (string $text): string => htmlspecialchars($text, ENT_QUOTES));
        Functions\when('esc_html_x')->alias(static fn (string $text): string => htmlspecialchars($text, ENT_QUOTES));
        foreach (['esc_html', 'esc_attr', 'esc_textarea', 'esc_url'] as $escape) {
            Functions\when($escape)->alias(static fn (string $text): string => htmlspecialchars($text, ENT_QUOTES));
        }
        Functions\when('admin_url')->alias(static fn (string $path = ''): string => 'https://site.test/wp-admin/' . $path);
        Functions\when('home_url')->alias(static fn (string $path = ''): string => 'https://site.test' . $path);
        Functions\when('add_query_arg')->alias(static fn (string $key, string $value, string $url): string => $url . '?' . $key . '=' . $value);
        Functions\when('wp_nonce_field')->justReturn('');
    }

    /** The languages a language plugin would answer with, by tag. */
    public static function languages(string ...$tags): MessageLanguages
    {
        $container = new Container();
        if ($tags !== []) {
            $languages = array_map(static fn (string $tag): Language => new Language($tag, $tag, str_starts_with($tag, 'ar') ? 'rtl' : 'ltr', 'https://site.test/' . $tag, false), $tags);
            $container->singleton(LanguageSource::class, static fn (): LanguageSource => new class ($languages) implements LanguageSource {
                /** @param list<Language> $languages */
                public function __construct(private readonly array $languages)
                {
                }

                public function languages(): array
                {
                    return $this->languages;
                }
            });
        }

        return new MessageLanguages($container);
    }

    public static function modes(): OperationsModeStore
    {
        return new OperationsModeStore(new OperationsMode());
    }

    /** @param array<string,array{messages?:array<string,string>,back_by?:string}> $byMode */
    public static function stored(array $byMode): array
    {
        return [VisitorMessageStore::OPTION => $byMode];
    }

    /** @param array<string,mixed> $values */
    public static function config(array $values = []): ConfigInterface
    {
        return new class ($values) implements ConfigInterface {
            /** @param array<string,mixed> $values */
            public function __construct(private readonly array $values)
            {
            }

            public function get(string $key, mixed $default = null): mixed
            {
                return $this->values[$key] ?? $default;
            }

            public function has(string $key): bool
            {
                return isset($this->values[$key]);
            }
        };
    }
}
