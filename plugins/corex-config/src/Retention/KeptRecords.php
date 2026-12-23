<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Retention;

use Corex\Config\Access\AccessHistory;
use Corex\Config\Access\ScreenAccess;
use Corex\Mail\MailRecordRetention;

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

    public function __construct(
        private readonly RetentionSweep $sweep,
        private readonly ScreenAccess $access,
    ) {
    }

    /** @return list<array{label:string,days:int,link:string}> days 0: nothing deletes them by age */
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
                'link'  => $store['key'] === 'login_attempts' && $this->access->opens(self::SECURITY)
                    ? admin_url('admin.php?page=' . self::SECURITY)
                    : '',
            ];
        }

        $records[] = ['label' => __('Email log and delivery records', 'corex'), 'days' => MailRecordRetention::DAYS, 'link' => ''];
        if (defined(self::CAPTURED_EMAILS)) {
            $records[] = ['label' => __('Captured emails', 'corex'), 'days' => (int) constant(self::CAPTURED_EMAILS), 'link' => ''];
        }
        $records[] = ['label' => __('Refused access attempts', 'corex'), 'days' => AccessHistory::REFUSAL_DAYS, 'link' => ''];

        return $records;
    }
}
