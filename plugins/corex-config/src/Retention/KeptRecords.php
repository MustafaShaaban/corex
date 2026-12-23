<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Retention;

use Corex\Config\Access\AccessHistory;
use Corex\Config\Access\ScreenAccess;
use Corex\Mail\MailRecordRetention;
use Corex\Multisite\PluginActivationInspector;

defined('ABSPATH') || exit;

/**
 * How long CoreX keeps the records nobody sets a period for on this page (spec 133), each read from
 * what deletes it, so the list cannot say one number while the clean-up uses another.
 */
final class KeptRecords
{
    private const SECURITY = 'corex-operations-security';

    /** The email add-on's own store of captured emails; the add-on may not be there. */
    private const CAPTURED_EMAILS = 'Corex\Email\Capture\CapturedEmailRepository::RETENTION_DAYS';

    /** The add-on that deletes the records of email; while it is off, nothing does. */
    private const EMAIL = 'corex-email/corex-email.php';

    public function __construct(
        private readonly RetentionSweep $sweep,
        private readonly ScreenAccess $access,
        private readonly PluginActivationInspector $plugins,
    ) {
    }

    /** @return list<array{label:string,days:int,note:string,link:string}> days 0: nothing deletes them by age */
    public function all(): array
    {
        $records = [];
        foreach ($this->sweep->preview() as $store) {
            // A trashed submission's period is a field of this page.
            if ($store['key'] === 'submission_trash') {
                continue;
            }

            $records[] = [
                'label' => $store['label'],
                'days'  => $store['enabled'] ? $store['retentionDays'] : 0,
                // Each entry goes by the date it was written with, and those are written with a year.
                'note'  => $store['key'] === 'activity' ? __('After a year for work on submissions, exports and updates.', 'corex') : '',
                'link'  => $store['key'] === 'login_attempts' && $this->access->opens(self::SECURITY)
                    ? admin_url('admin.php?page=' . self::SECURITY)
                    : '',
            ];
        }

        $emailOn   = $this->plugins->isActive(self::EMAIL);
        $records[] = $this->record(__('Email log and delivery records', 'corex'), $emailOn ? MailRecordRetention::DAYS : 0);
        if (defined(self::CAPTURED_EMAILS)) {
            $records[] = $this->record(__('Captured emails', 'corex'), $emailOn ? (int) constant(self::CAPTURED_EMAILS) : 0);
        }
        $records[] = $this->record(__('Refused access attempts', 'corex'), AccessHistory::REFUSAL_DAYS);

        return [...$records, ...$this->keptByAddons()];
    }

    /** @return list<array{label:string,days:int,note:string,link:string}> what add-ons that are on keep about people */
    private function keptByAddons(): array
    {
        $stores = [
            'corex-careers/corex-careers.php'       => __('Job applications', 'corex'),
            'corex-newsletter/corex-newsletter.php' => __('Newsletter subscribers', 'corex'),
            'corex-bookings/corex-bookings.php'     => __('Call requests', 'corex'),
        ];

        return array_map(
            fn (string $label): array => $this->record($label, 0),
            array_values(array_filter($stores, $this->plugins->isActive(...), ARRAY_FILTER_USE_KEY)),
        );
    }

    /** @return array{label:string,days:int,note:string,link:string} */
    private function record(string $label, int $days): array
    {
        return ['label' => $label, 'days' => $days, 'note' => '', 'link' => ''];
    }
}
