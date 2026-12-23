<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Submissions;

defined('ABSPATH') || exit;

use Corex\Access\CorexAbility;
use Corex\Admin\AdminPage;
use Corex\Admin\Frame\ScreenList;
use Corex\Config\AdminUi\ScreenAsset;
use Corex\Config\Forms\FlowFilterOptions;
use Corex\Config\Retention\RetentionController;
use Corex\Config\Retention\RetentionSettings;
use Corex\Config\Retention\SubmissionRetention;
use Corex\Security\Admin\AdminGuard;

/**
 * Guarded mount for the functional Inbox client and confirmed retention controls.
 */
final class SubmissionsInboxScreen
{
    private string $hook = '';

    public function __construct(
        private readonly AdminGuard $guard,
        private readonly AdminPage $page,
        private readonly SubmissionRetention $retention,
        private readonly FlowFilterOptions $flows,
        private readonly SubmissionTrashRetention $trash,
        private readonly SubmissionAccessPolicy $access,
        private readonly SubmissionInboxReader $submissions,
    ) {
    }

    public function register(): void
    {
        add_action('admin_menu', [$this, 'menu']);
        add_action('admin_enqueue_scripts', [$this, 'maybeEnqueue']);
    }

    public function menu(): void
    {
        $this->hook = (string) add_submenu_page(
            'corex-settings',
            ScreenList::titleOf('submissions'),
            ScreenList::titleOf('submissions'),
            $this->capability(),
            'corex-submissions',
            [$this, 'render'],
            26,
        );
    }

    public function maybeEnqueue(string $hook): void
    {
        if ($hook !== $this->hook || $this->hook === '') {
            return;
        }

        $base = dirname(__DIR__, 2);
        $asset = is_file($base . '/build/admin/index.asset.php')
            ? require $base . '/build/admin/index.asset.php'
            : ['dependencies' => [], 'version' => 'dev'];
        $dependencies = array_map('strval', (array) ($asset['dependencies'] ?? []));
        $dependencies[] = 'corex-runtime';

        wp_enqueue_script(
            'corex-submissions-inbox',
            plugins_url('build/admin/index.js', $base . '/corex-config.php'),
            array_values(array_unique($dependencies)),
            (string) ($asset['version'] ?? 'dev'),
            true,
        );
        wp_enqueue_style(
            'corex-submissions-inbox',
            plugins_url('assets/submissions-admin.css', $base . '/corex-config.php'),
            ['corex-admin-shell'],
            ScreenAsset::version($base . '/assets/submissions-admin.css'),
        );
        wp_localize_script('corex-submissions-inbox', 'corexSubmissions', $this->configuration());
        wp_set_script_translations('corex-submissions-inbox', 'corex', $base . '/languages');
    }

    /**
     * What the inbox's script is told about this site and this person.
     *
     * @return array{restUrl:string,nonce:string,flows:array<int|string,mixed>,mailSettingsUrl:string}
     */
    public function configuration(): array
    {
        return [
            'restUrl' => esc_url_raw(rest_url('corex/v1/submissions')),
            'nonce' => wp_create_nonce('wp_rest'),
            // Real form names to filter by. The inbox asked for a numeric flow ID, which nobody
            // knows. Empty when the forms add-on is absent — the filter drops, the screen works.
            'flows' => $this->formsToFilterBy(),
            // Where delivery is switched on, for a person who may switch it. The reply box links
            // there when replies are not being delivered; anybody else is told who can (spec 106).
            'mailSettingsUrl' => $this->guard->authorized(CorexAbility::MANAGE_SETTINGS)
                ? esc_url_raw(admin_url('admin.php?page=corex-settings-config&corex_tab=mail'))
                : '',
        ];
    }

    /**
     * Every form for a manager. For someone with an assigned-only inbox, only the flows they have
     * work in: the names of the others are not theirs to read (spec 122, FR-013).
     *
     * @return list<array{id:int,name:string,slug:string}>
     */
    private function formsToFilterBy(): array
    {
        if ($this->manages()) {
            return $this->flows->all();
        }
        $scope = $this->access->scopeFor(get_current_user_id());
        $theirs = $scope === null ? [] : $this->submissions->flowIdsIn($scope);

        return array_values(array_filter(
            $this->flows->all(),
            static fn (array $form): bool => in_array((int) $form['id'], $theirs, true),
        ));
    }

    public function render(): void
    {
        if (! $this->authorized()) {
            echo $this->page->permissionDenied('submissions');

            return;
        }

        echo $this->page->open(
            'submissions',
            ScreenList::titleOf('submissions'),
            __('Search, assign, reply, export, and retain every accessible real or marked-test flow response.', 'corex'),
        );
        echo '<div id="corex-submissions-app" aria-live="polite"></div>';
        if ($this->manages()) {
            echo $this->retentionNotice() . $this->retentionPanel();
        }
        echo $this->page->close();
    }

    /**
     * Managers open the screen by their ability. Someone routing gave work to opens it as anyone
     * signed in may, and sees only what is theirs (spec 122, FR-013): WordPress asks for this
     * capability before the screen draws, so it is the one they hold.
     */
    private function capability(): string
    {
        return ! $this->manages() && $this->authorized() ? 'read' : CorexAbility::MANAGE_SUBMISSIONS;
    }

    private function manages(): bool
    {
        return $this->guard->authorized(CorexAbility::MANAGE_SUBMISSIONS)
            || $this->guard->authorized('manage_options');
    }

    private function authorized(): bool
    {
        return $this->manages() || $this->access->scopeFor(get_current_user_id()) !== null;
    }

    private function retentionPanel(): string
    {
        $days = $this->retention->days();
        $preview = $this->retention->preview();
        $status = $preview['enabled']
            ? sprintf(
                /* translators: 1: retention days, 2: matching submissions */
                __('%1$d-day policy · %2$d currently due', 'corex'),
                $days,
                (int) $preview['count'],
            )
            : __('Retention is off; submissions are kept indefinitely.', 'corex');
        // Each form only for the people its handler lets use it (spec 117, FR-004): saving the
        // policy is a setting; applying it removes or rewrites submissions.
        $prune = $preview['willPrune'] && $this->guard->authorized(CorexAbility::RUN_DANGEROUS_ACTIONS) ? $this->pruneForm() : '';
        $save  = $this->guard->authorized(CorexAbility::MANAGE_SETTINGS) ? $this->retentionForm($days) : '';

        return '<section class="corex-inbox-retention corex-surface">'
            // The same heading class the inbox header uses, so the eyebrow and the title get the one
            // grid rhythm rather than two. Without it the bare div fell through to the panel's
            // generic paragraph margin and the two lines collided (spec 087, FR-020).
            . '<header><div class="corex-inbox__heading"><p class="corex-inbox__eyebrow">'
            . esc_html__('Privacy operations', 'corex') . '</p>'
            . '<h2>' . esc_html__('Submission retention', 'corex') . '</h2></div><span>' . esc_html($status) . '</span></header>'
            . $save . $prune . '</section>';
    }

    private function retentionForm(int $days): string
    {
        return '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '">'
            . '<input type="hidden" name="action" value="' . esc_attr(RetentionController::SAVE_ACTION) . '" />'
            . wp_nonce_field(RetentionController::SAVE_ACTION, RetentionController::NONCE, true, false)
            . '<label for="corex-retention-days">' . esc_html__('Keep for days (0 = forever)', 'corex') . '</label>'
            . '<input id="corex-retention-days" type="number" name="corex_retention_days" min="0" max="'
            . esc_attr((string) RetentionSettings::MAX_DAYS) . '" value="' . esc_attr((string) $days) . '" />'
            // How long the trash keeps a submission before deleting it for good (spec 105, FR-018).
            . '<label for="corex-trash-days">' . esc_html__('Keep in the trash for days (0 = until somebody deletes it)', 'corex') . '</label>'
            . '<input id="corex-trash-days" type="number" name="corex_trash_days" min="0" max="'
            . esc_attr((string) RetentionSettings::MAX_DAYS) . '" value="' . esc_attr((string) $this->trash->retentionDays()) . '" />'
            . '<button type="submit" class="button button-primary">' . esc_html__('Save policy', 'corex') . '</button>'
            . '</form>';
    }

    private function pruneForm(): string
    {
        return '<form class="corex-inbox-retention__apply" method="post" action="'
            . esc_url(admin_url('admin-post.php')) . '">'
            . '<input type="hidden" name="action" value="' . esc_attr(RetentionController::PRUNE_ACTION) . '" />'
            . wp_nonce_field(RetentionController::PRUNE_ACTION, RetentionController::NONCE, true, false)
            . '<label>' . esc_html__('Action', 'corex') . '<select name="corex_retention_action" data-corex-select>'
            . '<option value="archive">' . esc_html__('Archive', 'corex') . '</option>'
            . '<option value="trash">' . esc_html__('Move to trash', 'corex') . '</option>'
            . '<option value="anonymize">' . esc_html__('Anonymize personal data', 'corex') . '</option></select></label>'
            . '<label><input type="checkbox" name="corex_include_test" value="1" /> '
            . esc_html__('Include marked-test submissions', 'corex') . '</label>'
            . '<label><input type="checkbox" name="corex_confirm" value="1" /> '
            . esc_html__(
                'Confirm applying the selected action to the due submissions. Anonymizing also deletes the files people uploaded and cannot be undone. An export made earlier keeps its copy until it expires.',
                'corex',
            ) . '</label>'
            . '<button type="submit" class="button">' . esc_html__('Apply retention', 'corex') . '</button></form>';
    }

    private function retentionNotice(): string
    {
        // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- read-only PRG result.
        $status = isset($_GET['corex_status']) ? sanitize_key(wp_unslash($_GET['corex_status'])) : '';
        if (! str_starts_with($status, 'retention-')) {
            return '';
        }
        [$tone, $message] = match ($status) {
            'retention-saved' => ['success', __('Retention policy saved.', 'corex')],
            // Not a success: the box was not ticked, so nothing ran.
            'retention-confirm' => ['warning', __('Confirm the retention action before applying it.', 'corex')],
            'retention-invalid' => [
                'error',
                __('That is not a valid retention action. Nothing was changed.', 'corex'),
            ],
            'retention-pruned' => $this->prunedNotice(),
            default => ['', ''],
        };

        return $message === '' ? '' : $this->page->state($tone, __('Retention', 'corex'), $message);
    }

    /**
     * A run that left submissions because a file could not be removed is a warning that says so
     * after what it did (spec 105, FR-024c).
     *
     * @return array{0:string,1:string} the notice's tone and its message
     */
    private function prunedNotice(): array
    {
        // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- read-only PRG result.
        $left = isset($_GET['corex_left']) ? absint(wp_unslash($_GET['corex_left'])) : 0;
        if ($left === 0) {
            return ['success', $this->prunedMessage()];
        }

        return ['warning', $this->prunedMessage() . ' ' . sprintf(
            /* translators: %d: number of submissions left unchanged because a file uploaded with them could not be removed */
            _n(
                '%d submission was left as it was: a file could not be removed.',
                '%d submissions were left as they were: a file could not be removed.',
                $left,
                'corex',
            ),
            $left,
        )];
    }

    /**
     * What a retention run did, in the words of the action that ran. The action arrives in the
     * address bar, so one this screen does not offer — or none, on a link saved before the redirect
     * carried it — gets a sentence that names no action rather than a guess at one.
     */
    private function prunedMessage(): string
    {
        // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- read-only PRG result.
        $count = isset($_GET['corex_count']) ? absint(wp_unslash($_GET['corex_count'])) : 0;
        // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- read-only PRG result.
        $action = isset($_GET['corex_action']) ? sanitize_key(wp_unslash($_GET['corex_action'])) : '';
        $sentence = match ($action) {
            /* translators: %d: number of submissions archived */
            'archive' => _n('%d submission archived.', '%d submissions archived.', $count, 'corex'),
            /* translators: %d: number of submissions moved to trash */
            'trash' => _n('%d submission moved to trash.', '%d submissions moved to trash.', $count, 'corex'),
            /* translators: %d: number of submissions whose personal data was removed */
            'anonymize' => _n('%d submission anonymized.', '%d submissions anonymized.', $count, 'corex'),
            /* translators: %d: number of submissions a retention action was applied to */
            default => _n(
                'Retention applied to %d submission.',
                'Retention applied to %d submissions.',
                $count,
                'corex',
            ),
        };

        return sprintf($sentence, $count);
    }
}
