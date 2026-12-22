<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Operations;

use Corex\Config\Security\HardeningChecks;
use Corex\Support\DateTime\AdminDateTime;

defined('ABSPATH') || exit;

/**
 * The history card of the Environment tab: every mode change, launch and preview-link action
 * {@see OperationsModeStore} kept, newest first, in words (spec 124, FR-006). It never shows a
 * preview link, only what was done to it.
 */
final class ModeHistory
{
    private const SHOWN = 8;

    public function __construct(
        private readonly OperationsMode $modes,
        private readonly OperationsModeStore $store,
        private readonly AdminDateTime $dateTime,
        private readonly HardeningChecks $checks,
    ) {
    }

    public function render(): string
    {
        $rows = implode('', array_map($this->row(...), $this->store->timeline(self::SHOWN)));

        return '<section class="corex-surface corex-mode"><h2>' . esc_html__('Mode and preview link history', 'corex') . '</h2>'
            . ($rows === ''
                ? '<p class="corex-mode__help">' . esc_html__('No mode change is recorded yet.', 'corex') . '</p>'
                : '<ul class="corex-mode__log">' . $rows . '</ul>')
            . '</section>';
    }

    /** @param array{time:int,user:int,from:string,to:string,event:string,overridden:list<array{key:string,label:string}>} $entry */
    private function row(array $entry): string
    {
        $when    = $this->dateTime->format($entry['time'], AdminDateTime::FULL, __('Time not recorded', 'corex'));
        $skipped = $this->checks->names($entry['overridden']);

        /* translators: %s: the names of the checks a launch went ahead over. */
        $named = $skipped === [] ? '' : sprintf(__('Overridden: %s', 'corex'), wp_sprintf_l('%l', $skipped));

        return '<li><span><strong>' . esc_html($this->what($entry)) . '</strong></span>'
            . '<span class="is-by">' . $this->who($entry['user']) . ' · ' . $when->toHtml() . '</span>'
            . ($named === '' ? '' : '<span class="is-what">' . esc_html($named) . '</span>')
            . '</li>';
    }

    /** @param array{from:string,to:string,event:string,overridden:list<array{key:string,label:string}>} $entry */
    private function what(array $entry): string
    {
        if ($entry['event'] !== '') {
            return match ($entry['event']) {
                OperationsModeStore::EVENT_PREVIEW_CREATED     => __('Preview link created', 'corex'),
                OperationsModeStore::EVENT_PREVIEW_REGENERATED => __('Preview link regenerated', 'corex'),
                OperationsModeStore::EVENT_PREVIEW_REVOKED     => __('Preview link revoked', 'corex'),
                default                                        => $entry['event'],
            };
        }

        if ($entry['from'] === $entry['to']) {
            /* translators: %s: operations mode. WordPress's environment type had put the site in it. */
            return sprintf(__('%s chosen here (inherited until then)', 'corex'), $this->modes->describe($entry['to'])['label']);
        }

        if ($entry['to'] !== OperationsMode::PRODUCTION) {
            // The arrow points the way the line is read.
            return $this->modes->describe($entry['from'])['label']
                . (is_rtl() ? ' ← ' : ' → ')
                . $this->modes->describe($entry['to'])['label'];
        }

        $skipped = count($entry['overridden']);

        return $skipped === 0 ? __('Went live', 'corex') : sprintf(
            /* translators: %d: how many checks still blocked going live and were skipped. */
            _n('Went live with %d blocker overridden', 'Went live with %d blockers overridden', $skipped, 'corex'),
            $skipped,
        );
    }

    private function who(int $userId): string
    {
        $user = $userId > 0 ? get_userdata($userId) : false;
        if ($user) {
            // A person's name is data, not a word to translate, and keeps its own direction.
            return '<span translate="no"><bdi>' . esc_html($user->display_name) . '</bdi></span>';
        }

        return $userId > 0
            ? esc_html__('Somebody whose account was deleted', 'corex')
            : esc_html__('System, from the command line', 'corex');
    }
}
