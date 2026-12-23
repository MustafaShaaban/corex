<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Retention;

use Corex\Access\CorexAbility;
use Corex\Config\Settings\SettingsNotice;
use Corex\Config\Submissions\SubmissionAccessPolicy;
use Corex\Security\Admin\AdminGuard;

defined('ABSPATH') || exit;

/**
 * The two cards of the Settings page Data retention that are not settings (spec 133): applying the
 * submissions' period now, for those who may, and how long CoreX keeps everything else.
 *
 * The controls of "Apply it now" are drawn among the page's cards and belong to a form of their own,
 * which posts to the same handler as the Inbox's.
 */
final class RetentionCards
{
    private const FORM = 'corex-retention-apply';

    public function __construct(
        private readonly SubmissionRetention $retention,
        private readonly SubmissionAccessPolicy $access,
        private readonly AdminGuard $guard,
        private readonly KeptRecords $records,
        private readonly RetentionOutcome $outcome,
    ) {
    }

    public function render(bool $viewOnly): string
    {
        return ($this->offered($viewOnly) ? $this->applyCard() : '') . $this->recordsCard();
    }

    /** The form the controls of "Apply it now" belong to; the page prints it after its own. */
    public function form(bool $viewOnly): string
    {
        return $this->offered($viewOnly)
            ? $this->applyForm(sprintf(
                '<input type="hidden" name="%1$s" value="%2$s" />',
                esc_attr(RetentionController::RETURN_FIELD),
                esc_attr(RetentionController::RETURN_TO_SETTINGS),
            ))
            : '';
    }

    /**
     * "Apply it now" on the Inbox itself, with its form: only while something is due, as the
     * Settings page has it (FR-041). The run comes back to the Inbox, which says what it did.
     */
    public function onInbox(): string
    {
        if (! $this->offered(false)) {
            return '';
        }
        $due = $this->retention->preview();

        return $this->anyDue($due)
            ? $this->card('apply', __('Apply it now', 'corex'), $this->whenItChanges(), $this->toApply($due)) . $this->applyForm()
            : '';
    }

    private function applyForm(string $fields = ''): string
    {
        return sprintf(
            '<form id="%1$s" method="post" action="%2$s">%3$s<input type="hidden" name="action" value="%4$s" />%5$s</form>',
            esc_attr(self::FORM),
            esc_url(admin_url('admin-post.php')),
            wp_nonce_field(RetentionController::PRUNE_ACTION, RetentionController::NONCE, false, false),
            esc_attr(RetentionController::PRUNE_ACTION),
            $fields,
        );
    }

    /** To whom the Inbox offers it, and to nobody else (FR-041). */
    private function offered(bool $viewOnly): bool
    {
        return ! $viewOnly
            && $this->guard->authorized(CorexAbility::RUN_DANGEROUS_ACTIONS)
            && ($this->guard->authorized(CorexAbility::MANAGE_SUBMISSIONS) || $this->guard->authorized('manage_options'))
            && $this->access->scopeFor(get_current_user_id()) !== null;
    }

    private function applyCard(): string
    {
        $due  = $this->retention->preview();
        $body = match (true) {
            ! $due['enabled']     => SettingsNotice::draw('info', __('Retention is off; submissions are kept indefinitely.', 'corex')),
            ! $this->anyDue($due) => $this->sentence(
                /* translators: %d: how many days a submission is kept. */
                sprintf(_n('No submission is past its %d day today.', 'No submission is past its %d days today.', $due['days'], 'corex'), $due['days']),
                __('When some are, you choose here: archive, move to trash, or anonymize personal data.', 'corex'),
            ),
            default               => $this->toApply($due),
        };

        return $this->card(
            'apply',
            __('Apply it now', 'corex'),
            $this->whenItChanges(),
            $this->outcome->notice() . $body,
        );
    }

    /**
     * Those marked as a test count only when the person asks for them.
     *
     * @param array{willPrune:bool,...} $due
     */
    private function anyDue(array $due): bool
    {
        return $due['willPrune'] || $this->retention->preview(true)['willPrune'];
    }

    /** @param array{count:int,days:int,...} $due */
    private function toApply(array $due): string
    {
        return $this->sentence($this->standing($due['count'], $due['days']), $this->scopeNote()) . $this->controls();
    }

    private function whenItChanges(): string
    {
        return __('Submissions past their period change only when you apply it.', 'corex');
    }

    /**
     * How many are due. The number is every form's, and a count stops at what one run handles, so it
     * is said only to someone who may change them all, and as "or more" when it stopped (FR-050).
     */
    private function standing(int $count, int $days): string
    {
        if ($count === 0) {
            return __('Only submissions marked as a test are past their period.', 'corex');
        }

        if (! $this->access->scopeFor(get_current_user_id())?->manageAll) {
            return __('Some submissions are past their period.', 'corex');
        }

        if ($count >= RetentionSettings::MAX_PRUNE) {
            return sprintf(
                /* translators: 1: a number of submissions, the most one run handles. 2: how many days they are kept. */
                __('%1$d or more submissions are past their period (days kept: %2$d). One run handles up to %1$d.', 'corex'),
                RetentionSettings::MAX_PRUNE,
                $days,
            );
        }

        return sprintf(
            /* translators: 1: how many submissions. 2: how many days they are kept. */
            _n('%1$d submission is past its period (days kept: %2$d).', '%1$d submissions are past their period (days kept: %2$d).', $count, 'corex'),
            $count,
            $days,
        );
    }

    private function scopeNote(): string
    {
        return $this->access->scopeFor(get_current_user_id())?->manageAll
            ? __('Those already archived stay in this number until they are anonymized or deleted.', 'corex')
            : __('Moving to trash and anonymizing change only the ones you can open in the Inbox.', 'corex');
    }

    private function sentence(string $first, string $then): string
    {
        return '<div class="corex-retention-standing"><p>' . esc_html($first) . '</p>'
            . ($then === '' ? '' : '<p class="corex-field-help">' . esc_html($then) . '</p>') . '</div>';
    }

    private function controls(): string
    {
        return sprintf(
            '<div class="corex-settings-fields"><div class="corex-field"><label for="corex-retention-action">%2$s</label>'
            . '<select id="corex-retention-action" name="corex_retention_action" form="%1$s"><option value="archive">%3$s</option>'
            . '<option value="trash">%4$s</option><option value="anonymize">%5$s</option></select></div>'
            . '<label class="corex-retention-check"><input type="checkbox" name="corex_include_test" value="1" form="%1$s" /> <span>%6$s</span></label>'
            . '<label class="corex-retention-check"><input type="checkbox" name="corex_confirm" value="1" form="%1$s" aria-describedby="corex-retention-confirm-help" /> <span>%7$s</span></label>'
            . '<p class="corex-field-help corex-retention-confirm__help" id="corex-retention-confirm-help">%9$s</p></div>'
            . '<p><button type="submit" class="button button-primary" form="%1$s">%8$s</button></p>',
            esc_attr(self::FORM),
            esc_html__('What to do with them', 'corex'),
            esc_html__('Archive', 'corex'),
            esc_html__('Move to trash', 'corex'),
            esc_html__('Anonymize personal data', 'corex'),
            esc_html__('Include marked-test submissions', 'corex'),
            esc_html__('Confirm applying the action to the due submissions.', 'corex'),
            esc_html__('Apply retention now', 'corex'),
            esc_html__('Anonymizing also deletes the files people uploaded and cannot be undone. An export made earlier keeps its copy until it expires.', 'corex'),
        );
    }

    private function recordsCard(): string
    {
        $rows = '';
        foreach ($this->records->all() as $record) {
            $rows .= sprintf(
                '<tr><th scope="row">%1$s</th><td>%2$s</td><td>%3$s</td></tr>',
                esc_html($record['label']),
                esc_html($record['days'] > 0
                    /* translators: %d: a number of days. */
                    ? sprintf(_n('%d day', '%d days', $record['days'], 'corex'), $record['days'])
                    : __('Until deleted', 'corex')),
                ($record['days'] > 0 ? esc_html__('Removed automatically.', 'corex') : esc_html__('Not removed automatically.', 'corex'))
                    . ($record['note'] === '' ? '' : ' ' . esc_html($record['note']))
                    . ($record['link'] === '' ? '' : sprintf(' <a href="%1$s">%2$s</a>', esc_url($record['link']), esc_html__('Set in Security & mode', 'corex'))),
            );
        }

        return $this->card(
            'records',
            __('Everything else', 'corex'),
            __('Set by CoreX.', 'corex'),
            sprintf(
                '<table class="corex-kept-records" aria-labelledby="corex-settings-card-records-title"><thead><tr>'
                . '<th scope="col">%1$s</th><th scope="col">%2$s</th><th scope="col">%3$s</th></tr></thead><tbody>%4$s</tbody></table>',
                esc_html__('What', 'corex'),
                esc_html__('Kept for', 'corex'),
                esc_html__('Then', 'corex'),
                $rows,
            ),
        );
    }

    private function card(string $key, string $title, string $description, string $body): string
    {
        return sprintf(
            '<section id="corex-settings-card-%1$s" class="corex-settings-card" aria-labelledby="corex-settings-card-%1$s-title">'
            . '<div class="corex-settings-card__head"><h2 id="corex-settings-card-%1$s-title">%2$s</h2><p>%3$s</p></div>'
            . '<div class="corex-settings-card__body">%4$s</div></section>',
            esc_attr($key),
            esc_html($title),
            esc_html($description),
            $body,
        );
    }
}
