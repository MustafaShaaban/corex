<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Cards;

defined('ABSPATH') || exit;

use Corex\Config\Overview\Drawing\OverviewCardMarkup;
use Corex\Config\Overview\Drawing\OverviewIcon;
use Corex\Config\Overview\Facts\EmailFacts;
use Corex\Config\Overview\Facts\OverviewReading;
use Corex\Config\Overview\OverviewCard;

/** What became of the period's emails, and what is in the queue now (spec 133, FR-034, FR-050). */
final class EmailCard implements OverviewCard
{
    public function __construct(private readonly OverviewCardMarkup $markup)
    {
    }

    public function key(): string
    {
        return 'email';
    }

    public function title(): string
    {
        return __('Email delivery', 'corex');
    }

    public function render(OverviewReading $reading): string
    {
        $facts = $reading->email();
        if ($facts['state'] === EmailFacts::OFF) {
            return $this->markup->nothing(
                $this,
                __('The email add-on is off, so CoreX keeps no record of emails.', 'corex'),
                'corex-addons',
                __('Open Add-ons', 'corex'),
            );
        }
        if ($facts['state'] !== EmailFacts::READY) {
            return '';
        }

        return $this->markup->card($this, $this->bar($facts['sent'], $facts['failed'])
            . '<ul class="corex-overview__delivery">'
            . $this->figure('sent', 'check', $facts['sent'], __('Sent', 'corex'))
            . $this->figure('failed', 'failed', $facts['failed'], __('Failed', 'corex'))
            . $this->figure('waiting', 'clock', $facts['waiting'], __('Waiting', 'corex'))
            . ($facts['captured'] > 0 ? $this->figure('kept', 'document', $facts['captured'], __('Kept, not sent', 'corex')) : '')
            . '</ul>' . $this->lines($reading, $facts));
    }

    private function bar(int $sent, int $failed): string
    {
        if ($sent + $failed === 0) {
            return '';
        }

        $name = sprintf(
            /* translators: 1: emails sent, 2: emails that failed. */
            __('%1$s sent, %2$s failed', 'corex'),
            number_format_i18n($sent),
            number_format_i18n($failed),
        );
        $parts = '';
        foreach (['sent' => $sent, 'failed' => $failed] as $what => $count) {
            $parts .= $count === 0 ? '' : '<span class="is-' . $what . '" style="flex-grow:' . $count . '"></span>';
        }

        return '<div class="corex-overview__split" role="img" aria-label="' . esc_attr($name) . '">' . $parts . '</div>';
    }

    private function figure(string $what, string $icon, int $count, string $word): string
    {
        return '<li class="is-' . $what . '"><strong>' . esc_html(number_format_i18n($count)) . '</strong><span class="corex-overview__small">'
            . OverviewIcon::svg($icon) . esc_html($word) . '</span></li>';
    }

    /** @param array{sent:int,failed:int,captured:int,waiting:int} $facts */
    private function lines(OverviewReading $reading, array $facts): string
    {
        $lines = [];
        if ($facts['sent'] + $facts['failed'] === 0) {
            $lines[] = __('No email was sent in this period.', 'corex');
        }
        if ($facts['failed'] > 1) {
            $lines[] = $this->addresses($facts['failed'], $reading->failedEmails()['addresses']);
        }
        if ($facts['waiting'] > 0) {
            $lines[] = __('Waiting is what is in the queue now.', 'corex');
        }

        $html = '';
        foreach (array_filter($lines) as $line) {
            $html .= '<p class="corex-overview__small">' . esc_html($line) . '</p>';
        }

        return $html;
    }

    /** One address that refuses mail and a server that refuses all of it are different faults. */
    private function addresses(int $failed, ?int $addresses): string
    {
        return match (true) {
            $addresses === null || $addresses < 1 => '',
            $addresses === 1 => sprintf(
                /* translators: %s: how many emails failed, two or more. */
                _n('The %s failed one went to the same address.', 'The %s failed ones went to the same address.', $failed, 'corex'),
                number_format_i18n($failed),
            ),
            default => sprintf(
                /* translators: %s: to how many addresses the failed emails went, two or more. */
                _n('The failed ones went to %s address.', 'The failed ones went to %s addresses.', $addresses, 'corex'),
                number_format_i18n($addresses),
            ),
        };
    }
}
