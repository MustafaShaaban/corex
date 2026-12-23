<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Operations;

use Corex\Environment\SiteEnvironment;
use Corex\Environment\SiteEnvironmentAnswer;
use Corex\Mail\Capture\MailDecision;
use Corex\Mail\Capture\MailGate;
use Throwable;

defined('ABSPATH') || exit;

/**
 * What an operations mode does with email, form submissions, search engines and analytics (spec 124,
 * FR-001). Each row is asked of the part that decides it: the mail gate for email, the site's
 * environment and Settings > Reading for search engines. A row whose answer cannot be read says so,
 * and never what it usually is.
 */
final class ModeGuardrails
{
    public const EMAIL = 'email';
    public const FORMS = 'forms';
    public const SEARCH = 'search';
    public const ANALYTICS = 'analytics';

    public function __construct(
        private readonly SiteEnvironment $environment,
        private readonly MailGate $mail,
    ) {
    }

    /**
     * The four rows for a mode, whether the site is in it or only considering it.
     *
     * @return list<array{key:string,label:string,value:string,note:string,known:bool}> `note` is a
     *         second line under the value, or ''; `known` is false when the answer could not be read.
     */
    public function rows(string $mode): array
    {
        return [
            $this->row(self::EMAIL, __('Email', 'corex'), fn (): array => $this->email($mode)),
            $this->row(self::FORMS, __('Form submissions', 'corex'), fn (): array => $this->forms($mode)),
            $this->row(self::SEARCH, __('Search engines', 'corex'), fn (): array => $this->search($mode)),
            $this->row(self::ANALYTICS, __('Analytics', 'corex'), static fn (): array => [__('CoreX collects none', 'corex'), '']),
        ];
    }

    /**
     * @param callable():array{0:string,1:string} $answer the row's value and its note
     *
     * @return array{key:string,label:string,value:string,note:string,known:bool}
     */
    private function row(string $key, string $label, callable $answer): array
    {
        try {
            [$value, $note] = $answer();
        } catch (Throwable) {
            return ['key' => $key, 'label' => $label, 'value' => __('Could not check', 'corex'), 'note' => '', 'known' => false];
        }

        return ['key' => $key, 'label' => $label, 'value' => $value, 'note' => $note, 'known' => true];
    }

    /** @return array{0:string,1:string} */
    private function email(string $mode): array
    {
        $answer   = $this->environment->answerForMode($mode);
        $decision = $this->mail->decisionFor($answer, true);
        $lock     = $answer->isLocked() ? [$this->lockedBy($answer)] : [];

        if ($decision === MailDecision::Deliver) {
            $live = $answer->isStaging() ? [__('A mail provider and live delivery are set.', 'corex')] : [];

            return [_x('Sent', 'email', 'corex'), implode(' ', [...$live, ...$lock])];
        }

        // "Capture only CoreX mail": the email of other plugins still leaves the site.
        if ($this->mail->decisionFor($answer, false) === MailDecision::Deliver) {
            $others = __('Email from other plugins is still sent.', 'corex');

            return [__('CoreX\'s own email is not sent', 'corex'), implode(' ', [$others, ...$lock])];
        }

        return [
            $decision === MailDecision::Refuse
                ? __('Refused, nothing is sent', 'corex')
                : __('Kept on the Email screen, nothing is sent', 'corex'),
            implode(' ', $lock),
        ];
    }

    /** @return array{0:string,1:string} */
    private function forms(string $mode): array
    {
        return in_array($mode, [OperationsMode::FORMS_PAUSED, OperationsMode::MAINTENANCE], true)
            ? [_x('Closed to visitors', 'form submissions', 'corex'), '']
            : [_x('Accepted', 'form submissions', 'corex'), ''];
    }

    /** @return array{0:string,1:string} */
    private function search(string $mode): array
    {
        // A 503 is what a search engine meets first, whatever the environment and the Reading setting say.
        if ($mode === OperationsMode::MAINTENANCE) {
            return [__('Told to come back later', 'corex'), ''];
        }

        $answer = $this->environment->answerForMode($mode);
        if (! $answer->isProduction()) {
            return [_x('Kept out', 'search engines', 'corex'), $answer->isLocked() ? $this->lockedBy($answer) : ''];
        }

        if ((string) get_option('blog_public') === '0') {
            return [_x('Kept out', 'search engines', 'corex'), __('Settings > Reading asks them to stay away.', 'corex')];
        }

        return $mode === OperationsMode::COMING_SOON
            ? [__('Only the coming-soon page', 'corex'), '']
            : [_x('Allowed', 'search engines', 'corex'), ''];
    }

    private function lockedBy(SiteEnvironmentAnswer $answer): string
    {
        /* translators: %s: the name of what sets the site's environment, such as APP_ENV. */
        return sprintf(__('Locked by %s', 'corex'), $answer->lockName());
    }
}
