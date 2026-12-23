<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Facts;

defined('ABSPATH') || exit;

/**
 * What needs this person, most urgent first (spec 133, user story 2). Pure: it is built from the
 * facts {@see NeedsYouFacts} reads.
 *
 * A source has three answers. Left out: the person may not open the screen that settles it, so it is
 * not mentioned. Null: it could not be read, and it is named among the unchecked, never taken for
 * good. Read: it is an item when something is wrong, and nothing when all is well.
 */
final class NeedsYou
{
    public const HEALTH    = 'health';
    public const WAITING   = 'waiting';
    public const EMAIL     = 'email';
    public const UPDATE    = 'update';
    public const CAPTCHA   = 'captcha';
    public const MAIL_FROM = 'mailFrom';
    public const LOGIN     = 'login';

    private const DANGER  = 'danger';
    private const WARNING = 'warning';
    private const INFO    = 'info';

    /**
     * @param array{
     *   health?: array{issues:list<string>,fatal:array{date:string,source:string}|null}|null,
     *   waiting?: array{total:int,unowned:int}|null,
     *   email?: array{failed:int,addresses:int|null,unlisted:int}|null,
     *   update?: array{version:string|null}|null,
     *   captcha?: array{missing:list<string>}|null,
     *   mailFrom?: array{set:bool}|null,
     *   login?: array{off:bool}|null
     * } $facts
     *
     * @return array{
     *   items: list<array{key:string,title:string,detail:string,href:string,link:string,tone:string}>,
     *   unchecked: list<array{key:string,name:string}>
     * } `href` is an address inside wp-admin, for `admin_url()`
     */
    public function build(array $facts): array
    {
        $items     = [];
        $unchecked = [];
        foreach ($this->sources() as $key => [$name, $item]) {
            if (! array_key_exists($key, $facts)) {
                continue;
            }
            if ($facts[$key] === null) {
                $unchecked[] = ['key' => $key, 'name' => $name];

                continue;
            }
            $found = $item($facts[$key]);
            if ($found !== null) {
                $items[] = ['key' => $key] + $found;
            }
        }

        return ['items' => $items, 'unchecked' => $unchecked];
    }

    /** @return array<string,array{0:string,1:callable(array<string,mixed>):?array<string,string>}> by urgency */
    private function sources(): array
    {
        return [
            self::HEALTH    => [__('Site health', 'corex'), $this->health(...)],
            self::WAITING   => [__('Waiting submissions', 'corex'), $this->waiting(...)],
            self::EMAIL     => [__('Email delivery', 'corex'), $this->email(...)],
            self::UPDATE    => [__('CoreX updates', 'corex'), $this->update(...)],
            self::CAPTCHA   => [__('Captcha', 'corex'), $this->captcha(...)],
            self::MAIL_FROM => [__('The From address of email', 'corex'), $this->mailFrom(...)],
            self::LOGIN     => [__('Login protection', 'corex'), $this->login(...)],
        ];
    }

    /**
     * @param array{issues:list<string>,fatal:array{date:string,source:string}|null} $health
     *
     * @return array<string,string>|null
     */
    private function health(array $health): ?array
    {
        if ($health['issues'] === [] && $health['fatal'] === null) {
            return null;
        }

        return [
            'title'  => __('Site health needs attention', 'corex'),
            'detail' => $health['fatal'] !== null ? $this->fatal($health['fatal']) : implode(' ', $health['issues']),
            'href'   => 'site-health.php',
            'link'   => __('Open Site Health', 'corex'),
            'tone'   => self::DANGER,
        ];
    }

    /** @param array{date:string,source:string} $fatal */
    private function fatal(array $fatal): string
    {
        return $fatal['source'] === ''
            ? sprintf(
                /* translators: %s: the date of the last PHP fatal error. */
                __('Last PHP fatal error: %s', 'corex'),
                $fatal['date'],
            )
            : sprintf(
                /* translators: 1: the date of the last PHP fatal error, 2: the plugin or theme it came from. */
                __('Last PHP fatal error: %1$s, in %2$s', 'corex'),
                $fatal['date'],
                $fatal['source'],
            );
    }

    /**
     * @param array{total:int,unowned:int} $waiting
     *
     * @return array<string,string>|null
     */
    private function waiting(array $waiting): ?array
    {
        if ($waiting['total'] < 1) {
            return null;
        }

        return [
            'title'  => sprintf(
                /* translators: %s: number of submissions. */
                _n(
                    '%s submission has waited more than 2 days',
                    '%s submissions have waited more than 2 days',
                    $waiting['total'],
                    'corex',
                ),
                number_format_i18n($waiting['total']),
            ),
            'detail' => $this->owners($waiting['total'], $waiting['unowned']),
            'href'   => 'admin.php?page=corex-submissions&status=open',
            'link'   => __('Open the inbox', 'corex'),
            'tone'   => self::WARNING,
        ];
    }

    private function owners(int $total, int $unowned): string
    {
        return match (true) {
            $total === 1 && $unowned === 0 => __('It has an owner.', 'corex'),
            $total === 1                   => __('It has no owner.', 'corex'),
            $unowned === 0                 => __('Each has an owner.', 'corex'),
            $unowned >= $total             => __('None has an owner.', 'corex'),
            $unowned === 1                 => __('One has no owner.', 'corex'),
            default                        => sprintf(
                /* translators: %s: number of waiting submissions nobody owns, two or more. */
                _n('%s has no owner.', '%s have no owner.', $unowned, 'corex'),
                number_format_i18n($unowned),
            ),
        };
    }

    /**
     * @param array{failed:int,addresses:int|null,unlisted:int} $email
     *
     * @return array<string,string>|null
     */
    private function email(array $email): ?array
    {
        if ($email['failed'] < 1) {
            return null;
        }

        return [
            'title'  => sprintf(
                /* translators: %s: number of emails that failed in the last 7 days. */
                _n('%s email failed this week', '%s emails failed this week', $email['failed'], 'corex'),
                number_format_i18n($email['failed']),
            ),
            'detail' => trim($this->addresses($email['failed'], $email['addresses']) . ' ' . $this->unlisted($email['failed'], $email['unlisted'])),
            'href'   => 'admin.php?page=corex-email-studio&tab=logs',
            'link'   => __('See the email log', 'corex'),
            'tone'   => self::DANGER,
        ];
    }

    private function addresses(int $failed, ?int $addresses): string
    {
        return match (true) {
            $failed === 1 || $addresses === null || $addresses < 1 => __('The email log says what went wrong.', 'corex'),
            $addresses === 1 => __('All were to one address.', 'corex'),
            default          => sprintf(
                /* translators: %s: number of different addresses, two or more. */
                _n('They were to %s address.', 'They were to %s different addresses.', $addresses, 'corex'),
                number_format_i18n($addresses),
            ),
        };
    }

    /** The email log the link opens lists Email Studio's emails only: the others are said here. */
    private function unlisted(int $failed, int $unlisted): string
    {
        return match (true) {
            $unlisted < 1        => '',
            $failed === 1        => __('It is not in that log: it was not sent with Email Studio.', 'corex'),
            $unlisted >= $failed => __('None of them is in that log: they were not sent with Email Studio.', 'corex'),
            default              => sprintf(
                /* translators: %s: how many of the failed emails the email log does not list. */
                _n(
                    '%s of them is not in that log: it was not sent with Email Studio.',
                    '%s of them are not in that log: they were not sent with Email Studio.',
                    $unlisted,
                    'corex',
                ),
                number_format_i18n($unlisted),
            ),
        };
    }

    /**
     * @param array{version:string|null} $update
     *
     * @return array<string,string>|null
     */
    private function update(array $update): ?array
    {
        return $update['version'] === null ? null : [
            'title'  => __('A CoreX update is ready', 'corex'),
            'detail' => __('Read what changed before you install it.', 'corex'),
            'href'   => 'admin.php?page=corex-releases',
            'link'   => __('Review the update', 'corex'),
            'tone'   => self::INFO,
        ];
    }

    /**
     * @param array{missing:list<string>} $captcha
     *
     * @return array<string,string>|null
     */
    private function captcha(array $captcha): ?array
    {
        return $captcha['missing'] === [] ? null : [
            'title'  => __('Captcha setup is not finished', 'corex'),
            'detail' => match ($captcha['missing']) {
                ['site_key'] => __('The site key is missing.', 'corex'),
                ['secret']   => __('The secret key is missing.', 'corex'),
                default      => __('The site key and the secret key are missing.', 'corex'),
            },
            'href'   => 'admin.php?page=corex-settings-config&section=captcha',
            'link'   => __('Finish captcha setup', 'corex'),
            'tone'   => self::WARNING,
        ];
    }

    /**
     * @param array{set:bool} $mailFrom
     *
     * @return array<string,string>|null
     */
    private function mailFrom(array $mailFrom): ?array
    {
        return $mailFrom['set'] ? null : [
            'title'  => __('No From address is set for email', 'corex'),
            'detail' => __('Email goes out from an address WordPress makes up, which mail services often refuse.', 'corex'),
            'href'   => 'admin.php?page=corex-settings-config&section=email',
            'link'   => __('Set the From address', 'corex'),
            'tone'   => self::WARNING,
        ];
    }

    /**
     * @param array{off:bool} $login
     *
     * @return array<string,string>|null
     */
    private function login(array $login): ?array
    {
        return ! $login['off'] ? null : [
            'title'  => __('Login protection is off', 'corex'),
            'detail' => __('The site is live and failed sign-ins are not limited.', 'corex'),
            'href'   => 'admin.php?page=corex-operations-security&tab=login',
            'link'   => __('Set up login protection', 'corex'),
            'tone'   => self::WARNING,
        ];
    }
}
