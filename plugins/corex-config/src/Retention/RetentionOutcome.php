<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Retention;

use Corex\Config\Settings\SettingsNotice;

defined('ABSPATH') || exit;

/** What a run of the submissions' retention did, said on the Settings page it was asked from (spec 133). */
final class RetentionOutcome
{
    public function notice(): string
    {
        // phpcs:disable WordPress.Security.NonceVerification.Recommended -- reading which result to say.
        $status = isset($_GET['corex_status']) ? sanitize_key(wp_unslash($_GET['corex_status'])) : '';
        $action = isset($_GET['corex_action']) ? sanitize_key(wp_unslash($_GET['corex_action'])) : '';
        $count  = isset($_GET['corex_count']) ? absint($_GET['corex_count']) : 0;
        $left   = isset($_GET['corex_left']) ? absint($_GET['corex_left']) : 0;
        // phpcs:enable

        return match ($status) {
            'retention-confirm' => $this->message('warning', __('Confirm the retention action before applying it.', 'corex')),
            'retention-invalid' => $this->message('error', __('That is not a valid retention action. Nothing was changed.', 'corex')),
            'retention-pruned'  => $this->message($left > 0 ? 'error' : 'success', trim($this->done($action, $count) . ' ' . $this->left($left))),
            default             => '',
        };
    }

    private function done(string $action, int $count): string
    {
        $words = match ($action) {
            /* translators: %d: how many submissions. */
            'archive'   => _n('%d submission archived.', '%d submissions archived.', $count, 'corex'),
            /* translators: %d: how many submissions. */
            'trash'     => _n('%d submission moved to trash.', '%d submissions moved to trash.', $count, 'corex'),
            /* translators: %d: how many submissions. */
            'anonymize' => _n('%d submission anonymized.', '%d submissions anonymized.', $count, 'corex'),
            /* translators: %d: how many submissions. */
            default     => _n('Retention applied to %d submission.', 'Retention applied to %d submissions.', $count, 'corex'),
        };

        return sprintf($words, $count);
    }

    private function left(int $count): string
    {
        return $count === 0 ? '' : sprintf(
            /* translators: %d: how many submissions. */
            _n('%d submission was left as it was: a file could not be removed.', '%d submissions were left as they were: a file could not be removed.', $count, 'corex'),
            $count,
        );
    }

    private function message(string $kind, string $words): string
    {
        // What went wrong is given focus as the page opens, by the page's script: an alert already in
        // a page as it arrives is not reliably read out. What went right is written in again.
        return SettingsNotice::draw($kind, $words, attrs: $kind === 'success'
            ? ' role="status" data-corex-arrived'
            : ' role="alert" tabindex="-1" data-corex-arrived');
    }
}
