<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Operations;

use Corex\Access\AbilityNames;
use Corex\Access\CorexAbility;
use Corex\Config\Readiness\ChecklistMarkup;

defined('ABSPATH') || exit;

/**
 * The mode panel of the Environment tab (spec 124, US-OPS-01 to 05): the mode in force, one card for
 * each mode, what the chosen mode would change, and the confirmation it asks for.
 *
 * One plain form, whole without scripts: every mode's part is in the page, and only a page whose
 * scripts run hides the parts of the modes not chosen. {@see OperationsModeController} reads it and
 * {@see ModeChangeService} decides, so nothing here is what keeps a change from happening.
 */
final class ModePanel
{
    /** The blockers the person was shown, so one that starts to block meanwhile is not skipped unseen. */
    public const SEEN_FIELD = 'corex_seen_blockers';

    /** The element that says why a change did not happen: the answer's address leads to it. */
    public const REFUSAL_ID = 'corex-mode-refusal';

    public function __construct(
        private readonly OperationsMode $modes,
        private readonly OperationsModeStore $store,
        private readonly ModeDisclosure $disclosure,
        private readonly ModeGuardrails $guardrails,
    ) {
    }

    /**
     * @param string       $proposed the mode a refused change asked for, or '' for none
     * @param string       $refusal  the {@see ModeChangeResult} status of that refusal, or ''
     * @param list<string> $started  the keys of the checks that began to block meanwhile
     */
    public function render(ReadinessSnapshot $snapshot, string $proposed = '', string $refusal = '', array $started = []): string
    {
        $current  = $this->store->current();
        $selected = $this->offers($proposed) ? $proposed : $current;
        $plans    = '';

        foreach ($this->modes->offered() as $mode) {
            if ($mode === $current || $this->reasonNotOffered($mode) === '') {
                $plans .= $this->plan($mode, $mode === $selected, $snapshot, $mode === $selected ? $refusal : '', $started);
            }
        }

        return '<section class="corex-surface corex-mode corex-mode__main"><header>'
            . '<p class="corex-admin__eyebrow">' . esc_html__('OPERATIONS MODE', 'corex') . '</p>'
            . '<div class="corex-opsec__mode-now"><h2>' . esc_html($this->label($current)) . '</h2>'
            . '<span class="corex-opsec__mode-pill">' . esc_html__('Current mode', 'corex') . '</span></div></header>'
            . $this->origin()
            . '<form class="corex-mode" method="post" action="' . esc_url(admin_url('admin-post.php')) . '" data-corex-mode-form'
            . ' data-current-mode="' . esc_attr($current) . '" data-mode-settled="' . ($this->store->isSettled() ? '1' : '0') . '"'
            . ' data-reason-current="' . esc_attr__('This is the mode the site is in. Choose another to see what it would change.', 'corex') . '"'
            . ' data-reason-inherited="' . esc_attr__('Applying keeps this mode even if WordPress\'s environment type changes.', 'corex') . '"'
            . ' data-label-busy="' . esc_attr__('Applying…', 'corex') . '">'
            . '<input type="hidden" name="action" value="' . esc_attr(OperationsModeController::ACTION) . '" />'
            . wp_nonce_field(OperationsModeController::ACTION, OperationsModeController::NONCE, true, false)
            . $this->cards($current, $selected)
            . '<div class="corex-mode__plans" aria-live="polite">' . $plans . '</div>'
            . '<div class="corex-mode__apply"><button type="submit" class="button button-primary" data-corex-mode-apply'
            . ' aria-describedby="corex-mode-reason">' . esc_html__('Apply mode', 'corex') . '</button>'
            . '<p class="corex-mode__help" id="corex-mode-reason" data-corex-mode-reason></p></div>'
            . '</form></section>';
    }

    /** What the mode in force comes from, when nobody chose it here. */
    private function origin(): string
    {
        $lock = $this->store->decidingLock();
        if ($lock === null && $this->store->isDeclared()) {
            return '';
        }

        $sentence = $lock === null
            ? __('Inherited from WordPress\'s environment type. Applying a mode here replaces it.', 'corex')
            : sprintf(
                /* translators: 1: what sets the environment, such as APP_ENV, 2: the environment, such as Staging. */
                __('This site is set to %2$s by %1$s.', 'corex'),
                $lock->lockName(),
                $lock->label(),
            );

        return '<p class="corex-mode__help">' . esc_html($sentence) . '</p>';
    }

    /** Whether the panel would let this person choose the mode on this site. */
    private function offers(string $mode): bool
    {
        return in_array($mode, $this->modes->offered(), true) && $this->reasonNotOffered($mode) === '';
    }

    private function cards(string $current, string $selected): string
    {
        $cards = '';
        foreach ($this->modes->offered() as $mode) {
            // The mode in force changes nothing, so it is never refused; one only inherited can be.
            $why   = $mode === $current && $this->store->isSettled() ? '' : $this->reasonNotOffered($mode);
            $id    = 'corex-mode-' . $mode;
            $class = 'corex-mode__card' . ($mode === $selected ? ' is-selected' : '') . ($why === '' ? '' : ' is-off');

            $cards .= '<label class="' . esc_attr($class) . '"><input type="radio" name="corex_mode" value="' . esc_attr($mode) . '"'
                . ' aria-labelledby="' . esc_attr($id . '-name') . '" aria-describedby="' . esc_attr($id . '-tone ' . $id . '-help') . '"'
                . checked($mode, $selected, false) . disabled($why !== '', true, false) . ' />'
                . '<span class="corex-mode__name" id="' . esc_attr($id . '-name') . '"><span>' . esc_html($this->label($mode)) . '</span>'
                . ($mode === $current ? ' <span class="corex-mode__now">' . esc_html__('Current mode', 'corex') . '</span>' : '')
                . '</span><span class="corex-mode__tone" id="' . esc_attr($id . '-tone') . '">' . esc_html($this->modes->standing($mode)) . '</span>'
                . '<span class="corex-mode__help" id="' . esc_attr($id . '-help') . '">'
                . esc_html($this->modes->describe($mode)['detail'])
                . ($why === '' ? '' : ' <span class="corex-mode__why">' . esc_html($why) . '</span>') . '</span></label>';
        }

        return '<fieldset class="corex-mode__set" aria-labelledby="corex-mode-title">'
            . '<h3 class="corex-mode__sub" id="corex-mode-title">' . esc_html__('Change mode', 'corex') . '</h3>'
            . '<div class="corex-mode__cards">' . $cards . '</div></fieldset>';
    }

    /** Why a card cannot be chosen, or '' when it can. */
    public function reasonNotOffered(string $mode): string
    {
        $lock = $this->store->lock();
        if ($lock !== null && ! $this->store->allows($mode)) {
            return sprintf(
                /* translators: 1: what sets the environment, such as APP_ENV, 2: the environment, such as Staging. */
                __('Not available: %1$s sets this site to %2$s.', 'corex'),
                $lock->lockName(),
                $lock->label(),
            );
        }

        $needed = [CorexAbility::MANAGE_OPERATIONS];
        if (in_array($mode, OperationsModeController::DANGEROUS_MODES, true)) {
            $needed[] = CorexAbility::RUN_DANGEROUS_ACTIONS;
        }

        foreach ($needed as $ability) {
            if (! current_user_can($ability)) {
                /* translators: %s: the name of a CoreX ability, such as "Run dangerous actions". */
                return sprintf(__('Needs the ability “%s”.', 'corex'), AbilityNames::label($ability));
            }
        }

        return '';
    }

    /**
     * What one mode does or would change, and what it asks for. The stylesheet hides it unless it is
     * the active one, on a page whose scripts run.
     *
     * @param list<string> $started
     */
    private function plan(string $mode, bool $active, ReadinessSnapshot $snapshot, string $refusal, array $started): string
    {
        $isCurrent = $mode === $this->store->current();
        $lines     = '';
        foreach ($isCurrent ? [] : $this->disclosure->describe($mode)['consequences'] as $consequence) {
            $lines .= '<li>' . esc_html($consequence) . '</li>';
        }

        return '<div class="corex-mode__plan' . ($active ? ' is-active' : '') . '" data-mode="' . esc_attr($mode) . '">'
            . ($isCurrent ? $this->currentTable($mode) : $this->changeTable($mode, $this->store->current()))
            . ($lines === '' ? '' : '<ul class="corex-opsec__mode-consequences">' . $lines . '</ul>')
            // The mode in force changes nothing for visitors, chosen or inherited, so it asks nothing.
            . ($isCurrent ? '' : $this->confirmation($mode, $snapshot, $refusal, $started))
            . '</div>';
    }

    private function currentTable(string $mode): string
    {
        $body = '';
        foreach ($this->guardrails->rows($mode) as $row) {
            $body .= '<tr><th scope="row">' . esc_html($row['label']) . '</th><td>' . $this->answer($row) . '</td></tr>';
        }

        return '<table class="corex-mode__rows"><caption>' . esc_html__('What this mode does', 'corex') . '</caption><tbody>'
            . $body . '</tbody></table>';
    }

    private function changeTable(string $mode, string $current): string
    {
        $before = $this->guardrails->rows($current);
        $body   = '';

        foreach ($this->guardrails->rows($mode) as $index => $after) {
            // An answer nobody could read is never "No change"; a note that only words the same
            // answer differently is no change either.
            $now  = $before[$index];
            $same = $after['known'] && $now['known'] && $after['value'] === $now['value'];
            $note = $after['note'] === '' || $after['note'] === $now['note'] ? '' : ' <small>' . esc_html($after['note']) . '</small>';

            $body .= '<tr><th scope="row">' . esc_html($after['label']) . '</th>'
                . '<td data-label="' . esc_attr_x('Now', 'the mode the site is in', 'corex') . '">' . $this->answer($now) . '</td>'
                . '<td data-label="' . esc_attr_x('After', 'the mode being considered', 'corex') . '"'
                . ($same ? '>' : ' class="is-change">')
                . ($same ? esc_html__('No change', 'corex') . $note : $this->answer($after)) . '</td></tr>';
        }

        /* translators: %s: operations mode. */
        $caption = sprintf(__('Switching to %s: what would change', 'corex'), $this->label($mode));
        /* translators: %s: operations mode. */
        $here = sprintf(__('Now: %s', 'corex'), $this->label($current));
        /* translators: %s: operations mode. */
        $then = sprintf(__('After: %s', 'corex'), $this->label($mode));

        return '<table class="corex-mode__rows"><caption>' . esc_html($caption) . '</caption>'
            . '<thead><tr><td></td><th scope="col">' . esc_html($here) . '</th><th scope="col">' . esc_html($then) . '</th></tr></thead>'
            . '<tbody>' . $body . '</tbody></table>';
    }

    /** @param array{value:string,note:string,known:bool} $row */
    private function answer(array $row): string
    {
        if (! $row['known']) {
            return ChecklistMarkup::chip('unchecked', $row['value']);
        }

        return esc_html($row['value']) . ($row['note'] === '' ? '' : ' <small>' . esc_html($row['note']) . '</small>');
    }

    /** @param list<string> $started */
    private function confirmation(string $mode, ReadinessSnapshot $snapshot, string $refusal, array $started): string
    {
        if ($this->disclosure->requiresPhrase($mode)) {
            return $this->launch($snapshot, $refusal, $started);
        }

        if (! $this->disclosure->requiresAcknowledgement($mode)) {
            return '';
        }

        $refused = $refusal !== ModeChangeResult::NEEDS_ACKNOWLEDGEMENT ? '' : $this->refused(sprintf(
            /* translators: %s: the operations mode the site is still in. */
            __('The mode was not changed: the site is still in %s. Tick the box to continue.', 'corex'),
            $this->label($this->store->current()),
        ));

        return $refused . '<label class="corex-mode__tick"><input type="checkbox" name="corex_confirm[]" value="' . esc_attr($mode) . '"'
            . ' data-reason="' . esc_attr__('Tick the box to continue.', 'corex') . '" /><span>'
            . esc_html($this->disclosure->acknowledgement($mode)) . '</span></label>';
    }

    /** @param list<string> $started */
    private function launch(ReadinessSnapshot $snapshot, string $refusal, array $started): string
    {
        $blockers = $snapshot->blockers();
        $phrase   = ProductionLaunchService::phraseFor($snapshot);
        $prompt   = $blockers === []
            /* translators: %s: the phrase to type, in English. */
            ? esc_html__('Nothing blocks going live. To go live, type %s', 'corex')
            /* translators: %s: the phrase to type, in English. */
            : esc_html__('To go live anyway, type %s', 'corex');
        /* translators: %s: the phrase to type, in English. */
        $reason = sprintf(__('Type %s to continue.', 'corex'), $phrase);

        return $this->launchRefusal($blockers, $phrase, $refusal, $started)
            . ($blockers === [] ? '' : '<div class="corex-mode__box">' . $this->blockers($blockers) . '</div>')
            . '<div class="corex-mode__confirm"><label for="corex-mode-phrase">'
            . sprintf($prompt, '<code dir="ltr" translate="no">' . esc_html($phrase) . '</code>') . '</label>'
            . '<input type="text" id="corex-mode-phrase" name="corex_confirm_phrase" dir="ltr" autocomplete="off" spellcheck="false"'
            . ' data-phrase="' . esc_attr($phrase) . '" data-reason="' . esc_attr($reason) . '" /></div>'
            . '<input type="hidden" name="' . esc_attr(self::SEEN_FIELD) . '" value="'
            . esc_attr(implode(',', array_column($blockers, 'key'))) . '" />';
    }

    /** @param list<array{key:string,label:string,url:string}> $blockers */
    private function blockers(array $blockers): string
    {
        $count = count($blockers);
        $items = '';
        foreach ($blockers as $blocker) {
            $items .= '<li>' . ($blocker['url'] === ''
                ? esc_html($blocker['label'])
                : '<a href="' . esc_url($blocker['url']) . '">' . esc_html($blocker['label']) . '</a>') . '</li>';
        }

        return '<p><strong>' . esc_html(sprintf(
            /* translators: %d: how many launch checks block going live. */
            _n('%d check still blocks going live', '%d checks still block going live', $count, 'corex'),
            $count,
        )) . '</strong></p><ul>' . $items . '</ul><p>' . esc_html(_n(
            'Fix it first, or go live anyway. Going live anyway is recorded in the history and the activity log with your name and what was skipped.',
            'Fix them first, or go live anyway. Going live anyway is recorded in the history and the activity log with your name and what was skipped.',
            $count,
            'corex',
        )) . '</p>';
    }

    /**
     * Why the launch just asked for did not happen, or '' when none was refused.
     *
     * @param list<array{key:string,label:string,url:string}> $blockers
     * @param list<string>                                    $started
     */
    private function launchRefusal(array $blockers, string $phrase, string $refusal, array $started): string
    {
        if (! in_array($refusal, [ModeChangeResult::BLOCKED, ModeChangeResult::NEEDS_PHRASE], true)) {
            return '';
        }

        $new = array_column(array_filter($blockers, static fn (array $row): bool => in_array($row['key'], $started, true)), 'label');
        if ($new !== []) {
            return $this->refused(sprintf(
                /* translators: %s: the names of the checks. */
                _n(
                    'The site did not go live, and the mode has not changed. A check started to block it since you opened this page: %s.',
                    'The site did not go live, and the mode has not changed. These checks started to block it since you opened this page: %s.',
                    count($new),
                    'corex',
                ),
                wp_sprintf_l('%l', $new),
            ));
        }

        /* translators: %s: the phrase to type, in English. */
        $sentence = $blockers === [] ? __('The site did not go live, and the mode has not changed. Type %s to continue.', 'corex')
            /* translators: %s: the phrase PRODUCTION, in English. */
            : __('The site did not go live, and the mode has not changed. %s is enough only when nothing blocks.', 'corex');

        return $this->refused(sprintf($sentence, $blockers === [] ? $phrase : ProductionLaunchService::REQUIRED_PHRASE));
    }

    private function refused(string $sentence): string
    {
        return '<div class="corex-mode__box is-error" id="' . esc_attr(self::REFUSAL_ID) . '" role="alert" tabindex="-1"><p>' . esc_html($sentence) . '</p></div>';
    }

    private function label(string $mode): string
    {
        return $this->modes->describe($mode)['label'];
    }
}
