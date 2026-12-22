<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\VisitorMessages;

defined('ABSPATH') || exit;

use Corex\Config\Operations\MaintenanceGuard;
use Corex\Config\Operations\OperationsModeStore;
use Corex\Config\Readiness\ChecklistMarkup;
use Corex\Http\PublicSubmissionPause;
use DateTimeImmutable;
use IntlDateFormatter;

/**
 * The "Messages for visitors" card of the Environment tab (spec 124, FR-007): each closing mode's
 * message in the site's languages and its back-by time, in one plain form that works without
 * scripts. After a refused save it draws what the person typed, and why nothing was saved.
 */
final class VisitorMessagesCard
{
    /** The refusal's id: the form posts to it, so the page opens there with scripts off too. */
    public const REFUSAL_ID = 'corex-messages-refusal';

    /** The heading's id: a save that worked returns to it. */
    public const HEADING_ID = 'corex-messages-title';

    public function __construct(
        private readonly VisitorMessageStore $store,
        private readonly MessageLanguages $languages,
        private readonly OwnMaintenancePage $ownPage,
        private readonly OperationsModeStore $modes,
    ) {
    }

    public function render(?MessagesOutcome $refusal, DateTimeImmutable $now): string
    {
        $action = admin_url('admin.php?page=corex-operations-security&tab=environment') . '#' . self::REFUSAL_ID;

        return '<section class="corex-surface corex-mode" aria-labelledby="' . esc_attr(self::HEADING_ID) . '"><header><p class="corex-admin__eyebrow">'
            . esc_html__('Messages for visitors', 'corex') . '</p><h2 id="' . esc_attr(self::HEADING_ID) . '">'
            . esc_html__('What visitors read while something is closed', 'corex') . '</h2></header><p class="corex-mode__help">'
            . esc_html__('Write them ahead of time. Saving a message does not change the mode.', 'corex') . '</p>'
            // Without it a browser may put typed text back over fingerprints of newer words on a reload.
            . '<form method="post" action="' . esc_url($action) . '" autocomplete="off" novalidate data-corex-messages>'
            . wp_nonce_field(VisitorMessagesController::ACTION, VisitorMessagesController::NONCE, true, false)
            . $this->maintenancePart($refusal, $now) . $this->formsPausedPart($refusal, $now)
            . $this->refusalBox($refusal) . $this->saveRow($refusal !== null) . '</form></section>';
    }

    private function maintenancePart(?MessagesOutcome $refusal, DateTimeImmutable $now): string
    {
        $mode    = PublicSubmissionPause::MAINTENANCE;
        $preview = '<a class="button" target="_blank" rel="noopener" href="'
            . esc_url(add_query_arg(MaintenanceGuard::PREVIEW, '1', home_url('/'))) . '">'
            . esc_html__('Preview the maintenance page', 'corex') . ' <span class="screen-reader-text">'
            . esc_html__('(opens in a new tab)', 'corex') . '</span></a>';

        if ($this->ownPage->exists()) {
            $sentence = sprintf(
                /* translators: %s: the path of a file, wp-content/maintenance.php. */
                esc_html__('This site has its own page, %s, and visitors get that page in Maintenance. The message and time here would not be shown, so they are not offered.', 'corex'),
                '<code dir="ltr">wp-content/maintenance.php</code>',
            );

            return $this->part($mode, false, $preview, '<div class="corex-mode__box is-neutral"><p>' . $sentence . '</p></div>');
        }

        $help = sprintf(
            /* translators: %s: the sentence CoreX shows visitors. */
            __('Empty shows CoreX’s own words: “%s”', 'corex'),
            __('The site is undergoing brief maintenance. Please check back shortly.', 'corex'),
        );

        return $this->part($mode, $this->modes->current() === $mode, $preview, $this->fields($mode, $help, $refusal, $now));
    }

    private function formsPausedPart(?MessagesOutcome $refusal, DateTimeImmutable $now): string
    {
        $mode = PublicSubmissionPause::FORMS_PAUSED;
        $help = sprintf(
            /* translators: %s: the sentence CoreX shows visitors. */
            __('Shown in place of every form. Empty shows CoreX’s own words: “%s”', 'corex'),
            __('Forms are paused for a short while. Please try again later.', 'corex'),
        );

        return $this->part($mode, $this->modes->current() === $mode, '', $this->fields($mode, $help, $refusal, $now));
    }

    private function partTitle(string $mode): string
    {
        return $mode === PublicSubmissionPause::MAINTENANCE ? __('Maintenance page', 'corex') : __('Forms paused notice', 'corex');
    }

    private function part(string $mode, bool $isInForce, string $action, string $body): string
    {
        $id = 'corex-messages-' . $mode;

        return '<div class="corex-mode__part" role="group" aria-labelledby="' . esc_attr($id) . '"><div class="corex-mode__parthead"><div>'
            . '<h3 class="corex-mode__sub" id="' . esc_attr($id) . '">' . esc_html($this->partTitle($mode)) . '</h3>'
            . ($isInForce ? ChecklistMarkup::chip('done', __('Shown to visitors now', 'corex')) : '')
            . '</div>' . $action . '</div>' . $body . '</div>';
    }

    private function fields(string $mode, string $help, ?MessagesOutcome $refusal, DateTimeImmutable $now): string
    {
        $saved    = $this->store->for($mode);
        $current  = MessageDraft::of($saved, $this->languages->tags());
        $draft    = $refusal->drafts[$mode] ?? $current;
        $problems = array_filter($refusal->problems ?? [], static fn (MessageProblem $problem): bool => $problem->mode === $mode);

        $texts = '';
        foreach ($this->languages->all() as $language) {
            $texts .= $this->textField($mode, $language, $draft->texts[$language->tag] ?? '', $problems)
                . $this->drawnFrom($mode, "[drawn][{$language->tag}]", $current->drawn[$language->tag]);
        }
        if (count($this->languages->all()) > 1) {
            $texts = '<div class="corex-mode__msgs">' . $texts . '</div>';
        }

        return '<p class="corex-mode__help">' . esc_html($help) . '</p>' . $texts
            . '<div class="corex-mode__field">' . $this->timeFields($mode, $draft, $problems)
            . $this->drawnFrom($mode, '[drawn_when]', $current->drawnWhen)
            . ($saved->backBy !== null && $saved->backBy <= $now && $draft->when() === $current->when() ? $this->passedTimeBox($mode) : '')
            . '</div>';
    }

    /** What a field was drawn from, so a save can tell what the person changed (MessageDraft). */
    private function drawnFrom(string $mode, string $field, string $fingerprint): string
    {
        return '<input type="hidden" name="' . esc_attr(VisitorMessagesController::ACTION . "[{$mode}]{$field}") . '" value="' . esc_attr($fingerprint) . '">';
    }

    private function passedTimeBox(string $mode): string
    {
        $sentence = $this->modes->current() === $mode
            ? __('This time has passed. Visitors now read that the work is taking longer than planned.', 'corex')
            : __('This time has passed. It is cleared when this mode is turned on.', 'corex');

        return '<div class="corex-mode__box"><p>' . esc_html($sentence) . '</p></div>';
    }

    /** @param array<MessageProblem> $problems */
    private function textField(string $mode, MessageLanguage $language, string $text, array $problems): string
    {
        $id     = $this->fieldId($mode, MessageProblem::TEXT, $language->tag);
        $reason = $this->reason($problems, [MessageProblem::TEXT], $language->tag);
        $count  = sprintf(
            /* translators: 1: how many characters a message has, 2: the most it may have. */
            __('%1$s of %2$s characters', 'corex'),
            '{n}',
            number_format_i18n(VisitorMessagesService::LIMIT),
        );

        return '<div class="corex-mode__field"><label for="' . esc_attr($id) . '">' . esc_html($this->textLabel($language)) . '</label>'
            . '<textarea id="' . esc_attr($id) . '" name="' . esc_attr(VisitorMessagesController::ACTION . "[{$mode}][text][{$language->tag}]") . '" rows="4" lang="'
            . esc_attr($language->tag) . '" dir="' . esc_attr($language->direction) . '"' . $this->describedBy($id, $reason) . '>'
            . "\n" . esc_textarea($text) . '</textarea>' . $this->reasonHtml($id, $reason)
            . '<p class="corex-mode__help" id="' . esc_attr($id . '-help') . '" data-corex-count="' . esc_attr($count) . '">'
            . esc_html(str_replace('{n}', number_format_i18n(mb_strlen($text, 'UTF-8')), $count)) . '</p></div>';
    }

    /** @param array<MessageProblem> $problems */
    private function timeFields(string $mode, MessageDraft $draft, array $problems): string
    {
        $group  = 'corex-messages-' . $mode . '-when';
        $reason = $this->reason($problems, [MessageProblem::DATE, MessageProblem::TIME], '');
        // A date with no time is a problem of the time alone; a time in the past is one of both.
        $isBoth = $draft->date !== '' && $draft->time !== '';
        $input  = fn (string $field, string $label, string $value): string => '<div class="corex-mode__field"><label for="'
            . esc_attr($this->fieldId($mode, $field)) . '">' . esc_html($label) . '</label><input type="' . $field . '" id="'
            . esc_attr($this->fieldId($mode, $field)) . '" name="' . esc_attr(VisitorMessagesController::ACTION . "[{$mode}][{$field}]") . '" value="'
            . esc_attr($value) . '"' . $this->describedBy($group, $isBoth || $value === '' ? $reason : '') . '></div>';
        $hint   = sprintf(
            /* translators: %s: the site's time zone, usually a city. */
            __('Site time zone: %s. Leave both empty to show no time.', 'corex'),
            $this->timeZoneName(),
        );

        return '<div class="corex-mode__when" data-corex-when>' . $input(MessageProblem::DATE, __('Back by, date', 'corex'), $draft->date)
            . $input(MessageProblem::TIME, __('Time', 'corex'), $draft->time)
            . '<button type="button" class="button" hidden data-corex-clear>' . esc_html_x('Clear', 'button that empties the date and the time', 'corex') . '</button></div>'
            . $this->reasonHtml($group, $reason) . '<p class="corex-mode__help" id="' . esc_attr($group . '-help') . '">' . esc_html($hint) . '</p>';
    }

    private function refusalBox(?MessagesOutcome $refusal): string
    {
        if ($refusal === null) {
            return '';
        }

        $links = '';
        foreach ($refusal->problems as $problem) {
            $links .= '<li><a href="#' . esc_attr($this->fieldId($problem->mode, $problem->field, $problem->tag)) . '">'
                . esc_html($this->partTitle($problem->mode) . ': ' . $this->problemLabel($problem)) . '</a></li>';
        }
        $sentence = match (true) {
            $links !== ''                 => __('Nothing was saved. Correct these and save again.', 'corex'),
            $refusal->withoutField !== [] => __('Nothing was saved.', 'corex'),
            default                       => __('Nothing was saved: WordPress could not store the messages. Save again.', 'corex'),
        };

        return '<div class="corex-mode__box is-error" id="' . esc_attr(self::REFUSAL_ID) . '" role="alert" tabindex="-1"><p>'
            . esc_html($sentence) . '</p>' . ($links === '' ? '' : '<ul>' . $links . '</ul>') . $this->textsToCopy($refusal->withoutField) . '</div>';
    }

    /** @param array<string,array<string,string>> $withoutField texts by mode and language tag */
    private function textsToCopy(array $withoutField): string
    {
        $texts = '';
        foreach ($withoutField as $mode => $byTag) {
            foreach ($byTag as $tag => $text) {
                $label  = $this->partTitle($mode) . ': ' . $this->inLanguage($this->languages->nameOf($tag));
                $texts .= '<p>' . esc_html($label) . '</p>' . ($text === ''
                    ? '<p>' . esc_html__('You had emptied this message.', 'corex') . '</p>'
                    : '<p class="corex-mode__copy" lang="' . esc_attr($tag) . '" dir="auto">' . esc_html($text) . '</p>');
            }
        }

        return $texts === '' ? '' : '<p>'
            . esc_html__('The site’s languages changed while you had the page open, so these messages have no field now. Copy what you want to keep, then save again.', 'corex')
            . '</p>' . $texts;
    }

    private function saveRow(bool $isUnsaved): string
    {
        $unsaved = __('You have unsaved changes. The preview shows what is saved.', 'corex');

        return '<div class="corex-mode__save"><p class="corex-mode__help" role="status" data-corex-unsaved="' . esc_attr($unsaved) . '">'
            . ($isUnsaved ? esc_html($unsaved) : '') . '</p><button type="submit" class="button button-primary">'
            . esc_html__('Save messages', 'corex') . '</button></div>';
    }

    /**
     * @param array<MessageProblem> $problems
     * @param list<string>          $fields
     */
    private function reason(array $problems, array $fields, string $tag): string
    {
        foreach ($problems as $problem) {
            if (in_array($problem->field, $fields, true) && $problem->tag === $tag) {
                return $problem->reason;
            }
        }

        return '';
    }

    private function describedBy(string $id, string $reason): string
    {
        return ($reason === '' ? '' : ' aria-invalid="true"') . ' aria-describedby="' . ($reason === '' ? '' : esc_attr($id . '-error') . ' ') . esc_attr($id . '-help') . '"';
    }

    private function reasonHtml(string $id, string $reason): string
    {
        return $reason === '' ? '' : '<p class="corex-mode__error" id="' . esc_attr($id . '-error') . '">' . esc_html($reason) . '</p>';
    }

    private function problemLabel(MessageProblem $problem): string
    {
        foreach ($this->languages->all() as $language) {
            if ($language->tag === $problem->tag) {
                return $this->textLabel($language);
            }
        }

        return __('Back by', 'corex');
    }

    private function textLabel(MessageLanguage $language): string
    {
        return count($this->languages->all()) === 1
            ? __('Message', 'corex')
            : $this->inLanguage($language->name);
    }

    private function inLanguage(string $name): string
    {
        /* translators: %s: the name of a language, as in "Message in Arabic". */
        return sprintf(__('Message in %s', 'corex'), $name);
    }

    private function fieldId(string $mode, string $field, string $tag = ''): string
    {
        return 'corex-messages-' . $mode . '-' . $field . ($tag === '' ? '' : '-' . $tag);
    }

    /** The site's time zone as a person names it: its city in their language, else `UTC+02:00`. */
    private function timeZoneName(): string
    {
        $zone = wp_timezone();
        $name = $zone->getName();
        if (! str_contains($name, '/')) {
            return $name === 'UTC' || $name === '+00:00' ? 'UTC' : 'UTC' . $name;
        }

        $city = extension_loaded('intl')
            ? (new IntlDateFormatter(determine_locale(), IntlDateFormatter::NONE, IntlDateFormatter::NONE, $zone, null, 'VVV'))->format(0)
            : false;

        return is_string($city) && $city !== '' ? $city : str_replace('_', ' ', substr((string) strrchr($name, '/'), 1));
    }
}
