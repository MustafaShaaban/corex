<?php

/**
 * @package Corex
 */

declare(strict_types=1);

namespace Corex\Admin;

defined('ABSPATH') || exit;

use Corex\Access\AbilityNames;
use Corex\Access\AccessRequestSurfaceState;
use Corex\Access\RequestableAbilities;
use Corex\Access\ScreenAbilities;
use Corex\Admin\Frame\Rail;
use Corex\Admin\Frame\ScreenList;
use Corex\Admin\Frame\TopBar;
use Corex\Support\Facades\AdminDate;

/**
 * Shared, presentation-only markup for CoreX-owned wp-admin pages.
 */
final class AdminPage
{
    /**
     * Read once and consumed, so `false` means "not looked at yet" and `null` means "looked, and
     * there was nothing". Two renders of the surface in one request would otherwise show the error
     * on the first and a blank field on the second.
     *
     * @var array{problem:string,reason:string,reference:string}|null|false
     */
    private array|null|false $problem = false;

    /**
     * Null on a CoreX install without the config plugin, and in unit tests. The surface then
     * renders exactly what it rendered before spec 079 — the plain form — rather than failing.
     */
    /**
     * @param RequestableAbilities|null $requestable Which abilities a request may ask for (spec 112).
     *                                               Without it every screen offers the form, as
     *                                               before spec 112.
     */
    public function __construct(
        private readonly ?AccessRequestSurfaceState $requestState = null,
        private readonly ?RequestableAbilities $requestable = null,
        private readonly Rail $rail = new Rail(),
        private readonly TopBar $bar = new TopBar(),
    ) {
    }

    /**
     * @param list<array{label:string,url:string,current:bool}> $subnav   the pages of this screen, drawn
     *                                                                  under its entry in the rail
     *                                                                  (spec 119: the Settings pages)
     * @param bool                                              $readOnly the screen opens without its controls for
     *                                                                  the holder of the view ability (spec 117,
     *                                                                  US-SHL-06): a "Read only" chip in the
     *                                                                  header, a sentence saying which ability
     *                                                                  makes changes and how to ask for it, and
     *                                                                  the content marked for the read-only script
     */
    public function open(
        string $section,
        string $title,
        string $description = '',
        string $crumbSuffix = '',
        array $subnav = [],
        bool $readOnly = false,
    ): string {
        $descriptionHtml = $description === ''
            ? ''
            : '<p class="corex-admin__description">' . esc_html($description) . '</p>';

        $breadcrumb = $this->breadcrumb($section)
            . ($crumbSuffix === '' ? '' : ' / ' . $crumbSuffix);

        // Appearance (System/Light/Dark) is a CoreX setting surfaced through a filter so this
        // presentation class stays decoupled from the config layer. 'system' adds no attribute
        // and falls back to prefers-color-scheme; light/dark pin the theme explicitly.
        $appearance = (string) apply_filters('corex_admin_appearance', 'system');
        $themeAttr = in_array($appearance, ['light', 'dark'], true)
            ? ' data-corex-theme="' . esc_attr($appearance) . '"'
            : '';

        // What an add-on or a client's site adds at the end of the heading's row. It is trusted
        // HTML: each contributor escapes its own content, as in the WordPress admin bar.
        $actions = (string) apply_filters('corex_admin_header_actions', '');
        $actionsHtml = $actions === '' ? '' : '<div class="corex-admin__header-actions">' . $actions . '</div>';

        // What WordPress printed on `admin_notices` before this page was called, the core update
        // nag among it: printed here, under the page header, so that nothing sits in a band above
        // the shell. The contributor captured that output and hands it over unchanged. It is not
        // escaped again, which would remove the links and forms a notice is made of.
        //
        // The region is always printed, and core's `wp-header-end` marker closes it: WordPress's
        // own script moves every notice not marked `inline` to after that marker, and without one
        // it moves them to after the first heading, which is inside the page header. The marker
        // is last so that a notice which is moved lands below the ones that stay, the order they
        // were printed in.
        $notices = (string) apply_filters('corex_admin_notices', '');

        return sprintf(
            '<div class="wrap corex-admin corex-admin--%1$s"' . $themeAttr . '>%11$s<div class="corex-admin__shell">%2$s'
            . '<main class="corex-admin__main" aria-labelledby="corex-page-title">'
            . '<header class="corex-admin__header"><div class="corex-admin__heading">'
            . '<p class="corex-admin__eyebrow">%3$s</p><h1 id="corex-page-title" tabindex="-1">%4$s%8$s</h1>%5$s'
            . '</div>%6$s</header>'
            . '<div class="corex-admin__notices">%7$s<hr class="wp-header-end" /></div>%9$s'
            . '<div class="corex-admin__content"%10$s>',
            esc_attr($section),
            $this->rail->render($section, $subnav) . $this->bar->render(),
            esc_html($breadcrumb),
            esc_html($title),
            $descriptionHtml,
            $actionsHtml,
            $notices,
            $readOnly ? ' <span class="corex-admin__chip corex-admin__chip--readonly">' . esc_html__('Read only', 'corex') . '</span>' : '',
            $readOnly ? $this->readOnlyNote($section) : '',
            $readOnly ? ' data-corex-readonly="corex-readonly-note"' : '',
            // The frame's script moves it to the start of the page (spec 133, FR-015).
            '<a class="corex-skip-link" href="#corex-page-title">' . esc_html__('Skip to content', 'corex') . '</a>',
        );
    }

    /**
     * What a read-only screen says under its header (spec 117, FR-013): that it can be read and not
     * changed, which ability makes changes and who holds it, and how to ask for it. Controls point
     * at this sentence when focused, so its id is fixed.
     */
    private function readOnlyNote(string $section): string
    {
        $ability = ScreenAbilities::abilityFor($section);
        $name    = AbilityNames::label($ability);

        // A locked ability, "Access CoreX admin" on Overview and Insights, is held by site
        // administrators alone: no role can be given it and nobody can ask for it.
        if ($this->requestable?->isLocked($ability) ?? false) {
            return '<section class="corex-readonly-note corex-surface" aria-label="' . esc_attr__('Read only', 'corex') . '">'
                . '<p class="corex-readonly-note__text" id="corex-readonly-note">'
                . sprintf(
                    /* translators: %s: the name of a CoreX ability only site administrators hold, e.g. "Access CoreX admin". */
                    esc_html__('You can read this screen but not change it. Changes need “%s”, which only site administrators hold: it cannot be given to a role or requested.', 'corex'),
                    esc_html($name),
                )
                . '</p></section>';
        }

        $ask = $this->canBeRequested($section)
            ? '<details class="corex-readonly-note__request"><summary>'
                . esc_html__('Request access', 'corex') . '</summary>'
                . $this->requestState($section) . '</details>'
            : '<p class="corex-readonly-note__text">'
                . esc_html__('An administrator grants access to this area through the role matrix.', 'corex') . '</p>';

        return '<section class="corex-readonly-note corex-surface" aria-label="' . esc_attr__('Read only', 'corex') . '">'
            . '<p class="corex-readonly-note__text" id="corex-readonly-note">'
            . sprintf(
                /* translators: %s: the name of the CoreX ability that makes changes, e.g. "Manage settings". */
                esc_html__('You can read this screen but not change it. Changes need “%s”, which site administrators hold and an owner can give in Access & Abilities.', 'corex'),
                esc_html($name),
            )
            . '</p>' . $ask . '</section>';
    }

    public function close(): string
    {
        return '</div></main></div></div>';
    }

    /**
     * The admin page slug a section belongs to, or null when the section is not a CoreX screen.
     *
     * Returning null rather than a fallback slug is deliberate: this answers "where did this person
     * come from", and the only honest answer for an unknown section is "nowhere I know of". A
     * caller that guessed `corex-settings` would send someone who was refused one screen to a
     * different screen they may also be refused from.
     */
    public static function pageSlugForSection(string $section): ?string
    {
        foreach (ScreenList::sections() as $slug => $sectionKey) {
            if ($section === $slug || $section === $sectionKey) {
                return $slug;
            }
        }

        return null;
    }

    /**
     * The mono breadcrumb kicker shown in the topbar, e.g. "Corex / Overview".
     */
    private function breadcrumb(string $section): string
    {
        $labels = [
            'overview' => __('Overview', 'corex'),
            'addons' => __('Add-ons', 'corex'),
            'data-models' => __('Data', 'corex'),
            'forms' => __('Forms & Flows', 'corex'),
            'submissions' => __('Submissions', 'corex'),
            'email' => __('Email Studio', 'corex'),
            'operations-security' => __('Operations & Security', 'corex'),
            'notifications' => __('Notifications', 'corex'),
            'releases' => __('Releases', 'corex'),
            'access' => __('Access & Abilities', 'corex'),
            'blog-pro' => __('Blog Pro', 'corex'),
            'settings' => __('Settings', 'corex'),
            'insights' => __('Insights', 'corex'),
            'setup' => __('Setup Wizard', 'corex'),
            // The Guides screen has passed 'guides' since spec 084 and this map never learned it,
            // so the one screen somebody opens *because they are lost* introduced itself as
            // "Corex / Framework" while its own heading said Guides. Found by spec 097 widening the
            // browser route matrix to every CoreX route, which is exactly the kind of gap a matrix
            // that lists twelve of fourteen screens cannot find.
            'guides' => __('Guides', 'corex'),
            'assistant' => __('Assistant', 'corex'),
            'option-page' => __('Options', 'corex'),
        ];

        return 'Corex / ' . ($labels[$section] ?? __('Framework', 'corex'));
    }

    public function state(string $tone, string $title, string $message): string
    {
        $role = in_array($tone, ['error', 'permission-denied'], true) ? 'alert' : 'status';
        $icon = match ($tone) {
            'success' => 'yes-alt',
            'warning' => 'warning',
            'error', 'permission-denied' => 'dismiss',
            'loading' => 'update',
            default => 'info-outline',
        };

        return sprintf(
            '<section class="corex-state corex-state--%1$s" role="%2$s">'
            . '<span class="dashicons dashicons-%3$s" aria-hidden="true"></span>'
            . '<div><h2>%4$s</h2><p>%5$s</p></div></section>',
            esc_attr($tone),
            esc_attr($role),
            esc_attr($icon),
            esc_html($title),
            esc_html($message),
        );
    }

    /**
     * A tokenized CoreX tab strip (no browser-default links). Each tab links to the same page with a
     * `tab` query arg; the active tab carries `is-active` + `aria-current`. Shared by every multi-tab
     * CoreX screen so tabs look and behave identically.
     *
     * @param array<string,string> $tabs   key => label, in display order
     */
    public function tabs(string $pageSlug, array $tabs, string $active, string $label = 'Sections'): string
    {
        $items = '';
        foreach ($tabs as $key => $tabLabel) {
            $isActive = $key === $active;
            $items .= sprintf(
                '<a class="corex-admin__tab%1$s" href="%2$s"%3$s>%4$s</a>',
                $isActive ? ' is-active' : '',
                esc_url(add_query_arg(['page' => $pageSlug, 'tab' => $key], admin_url('admin.php'))),
                $isActive ? ' aria-current="page"' : '',
                esc_html($tabLabel),
            );
        }

        return '<nav class="corex-admin__tabs" aria-label="' . esc_attr($label) . '">' . $items . '</nav>';
    }

    public function permissionDenied(string $section): string
    {
        /**
         * A CoreX screen refused the current user (in-page defense-in-depth; the menu-level
         * capability gate normally refuses first). The access audit log records this event.
         *
         * @param string $section The refused screen's section key.
         */
        do_action('corex_admin_access_denied', $section);

        return $this->open(
            $section,
            __('Access denied', 'corex'),
            __('This CoreX screen needs a CoreX ability you do not hold.', 'corex'),
        ) . $this->deniedSurface($section) . $this->close();
    }

    /**
     * The designed denied surface framed as an explicit preview — what the Access screen's
     * "Access denied" tab embeds for administrators. Never fires the audit event: the viewer
     * has access; nothing was denied.
     */
    public function deniedPreview(string $section = 'access'): string
    {
        return '<section class="corex-denied corex-denied--preview">'
            . '<p class="corex-denied__preview">'
            . esc_html__('Preview — this is the state a user without access sees.', 'corex') . '</p>'
            . $this->deniedBody($section)
            . '</section>';
    }

    /**
     * The designed access-denied surface (design: "Corex Access & Abilities" → Access denied):
     * lock mark, the missing capability named precisely, a real way back, and a real request-access
     * form that submits to the CoreX access request workflow.
     * Rendered for real by {@see permissionDenied()}.
     */
    public function deniedSurface(string $section = 'access'): string
    {
        return '<section class="corex-denied">' . $this->deniedBody($section) . '</section>';
    }

    /**
     * The lock mark, the explanation, the way back — then whichever request state applies.
     *
     * The shared half is not split into four render methods, tempting as the line count makes it:
     * it is byte-identical in every state, and four copies is how three of them fall behind while
     * one is updated.
     *
     * **It no longer names the WordPress capability, because this page cannot know it.** Until spec
     * 083 the explanation said "your role doesn't include `manage_options`" on every screen, which
     * is false on `corex-notifications` (`corex_manage_notifications`), `corex-submissions`
     * (`corex_manage_submissions`), `corex-data-models` and every `corex-page-*` option page — a
     * false statement made at the moment somebody is trying to understand why they were stopped.
     * The honest source is unavailable: `add_submenu_page()` records a refused page in
     * `$_wp_submenu_nopriv` as a bare `true` and discards the capability, so by the time anything
     * here runs the requirement is gone. Restating it from a second map in this file would put the
     * screens' declaration and this sentence in two places, which is how it came to be wrong once
     * already. What the page does know for certain is the ability a request from here asks for —
     * {@see requestAbilityFor()} is the same resolution the submission handler performs — so that
     * is what it names, framed as what will be requested rather than as what the role lacks.
     */
    private function deniedBody(string $section): string
    {
        return '<span class="corex-denied__icon" aria-hidden="true">'
            . '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" '
            . 'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'
            . '<rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></span>'
            . '<h2 class="corex-denied__title">' . esc_html__('You don’t have access to this area', 'corex') . '</h2>'
            . '<p class="corex-denied__text">' . $this->deniedExplanation($section)
            . '</p><div class="corex-denied__actions">'
            . '<a class="button button-primary" href="' . esc_url(admin_url()) . '">'
            . esc_html__('Back to Dashboard', 'corex') . '</a>'
            . '</div>'
            . $this->requestState($section)
            . '<p class="corex-denied__meta">'
            . esc_html__('Denied attempts are recorded in the access audit log.', 'corex')
            . '</p>';
    }

    /**
     * What the screen requires, named as the ability a request from here asks for, or, where it
     * cannot be requested, as the ability an administrator grants (spec 112, FR-008a).
     */
    private function deniedExplanation(string $section): string
    {
        // The ability by its name in the site's language; the key is for developers and stays in
        // the tooltip (spec 117, US-ACC-05).
        $key     = self::requestAbilityFor($section);
        $ability = '<strong title="' . esc_attr($key) . '">“' . esc_html(AbilityNames::label($key)) . '”</strong>';

        if (! $this->canBeRequested($section)) {
            return sprintf(
                /* translators: %s: the CoreX ability this screen requires. */
                esc_html__('Your role doesn’t include the access this screen requires, %s.', 'corex'),
                $ability,
            );
        }

        return sprintf(
            /* translators: %s: the CoreX ability an access request from this screen asks for. */
            esc_html__('Your role doesn’t include the access this screen requires. A request from here asks a site administrator for %s.', 'corex'),
            $ability,
        );
    }

    private function canBeRequested(string $section): bool
    {
        return $this->requestable?->isRequestable(self::requestAbilityFor($section)) ?? true;
    }

    /**
     * One of five: no form, where the screen's ability is granted only through the role matrix
     * (spec 112, FR-008a); the request already sent; or the form — plain, with a validation error,
     * or with a failure notice.
     *
     * The first comes before "already sent": a request made before spec 112 for an ability that can
     * no longer be requested is cancelled, so it is not shown as waiting.
     *
     * "Already sent" is read from stored state rather than from a redirect flag, so it survives a
     * refresh, a bookmark and tomorrow, and cannot be conjured by editing the URL.
     */
    private function requestState(string $section): string
    {
        if (! $this->canBeRequested($section)) {
            return '<p class="corex-denied__reason">'
                . esc_html__('An administrator grants access to this area through the role matrix.', 'corex')
                . '</p>';
        }

        $pending = $this->requestState?->pendingForCurrentUser(self::requestAbilityFor($section));

        if ($pending !== null) {
            $sent = AdminDate::full($pending->requestedAt);

            return '<div class="corex-denied__sent">'
                . '<p class="corex-denied__sent-title">'
                . esc_html__('Your request has been sent', 'corex') . '</p>'
                . '<p class="corex-denied__sent-detail">'
                . sprintf(
                    /* translators: %s: when the access request was sent, e.g. "1 August 2026 at 10:20 PM". */
                    esc_html__('Sent %s. An administrator has been notified and can approve or deny it.', 'corex'),
                    $sent->toHtml('corex-denied__sent-when'),
                )
                . '</p></div>';
        }

        $problem = $this->requestProblem();

        return $this->requestForm($section, $problem)
            . '<p class="corex-denied__reason">'
            . esc_html__('Your request is tracked in CoreX Access & Abilities so an administrator can approve or deny it.', 'corex')
            . '</p>';
    }

    /**
     * @param array{problem:string,reason:string,reference:string}|null $problem
     */
    private function requestForm(string $section, ?array $problem): string
    {
        $failed  = $problem !== null && $problem['problem'] === AccessRequestSurfaceState::PROBLEM_FAILED;
        $invalid = $problem !== null && $problem['problem'] === AccessRequestSurfaceState::PROBLEM_INVALID;

        $notice = '';
        if ($failed) {
            $notice = '<p class="corex-denied__error" role="alert">'
                . sprintf(
                    /* translators: %s: a short reference code an administrator can search for. */
                    esc_html__('CoreX could not send that request. Nothing was recorded, so it is safe to try again. Reference %s.', 'corex'),
                    '<code>' . esc_html($problem['reference']) . '</code>',
                )
                . '</p>';
        }

        $fieldError = $invalid
            ? '<p class="corex-denied__field-error" id="corex-denied-request-error" role="alert">'
                . esc_html__('Tell the administrator why you need access — a request with no reason cannot be judged.', 'corex')
                . '</p>'
            : '';

        return $notice
            . '<form class="corex-denied__request" method="post" action="'
            . esc_url(admin_url('admin-post.php')) . '">'
            . '<input type="hidden" name="action" value="corex_access_request" />'
            . '<input type="hidden" name="corex_access_request_nonce" value="'
            . esc_attr(wp_create_nonce('corex_access_request')) . '" />'
            // The section, not the ability: the browser says which screen refused it and the
            // server decides what that screen requires. A posted ability key would let anyone
            // request anything from anywhere, indistinguishably from a real request.
            . '<input type="hidden" name="corex_section" value="' . esc_attr($section) . '" />'
            . '<label for="corex-denied-request-reason">' . esc_html__('Why do you need access?', 'corex') . '</label>'
            . $fieldError
            . '<textarea id="corex-denied-request-reason" name="reason" rows="3" maxlength="2000" required'
            . ($invalid ? ' autofocus aria-invalid="true" aria-describedby="corex-denied-request-error"' : '')
            . '>' . esc_textarea($problem['reason'] ?? '') . '</textarea>'
            . '<button type="submit" class="button">'
            . esc_html__('Request access', 'corex') . '</button></form>';
    }

    /**
     * Read once per render, because taking it deletes it — calling this twice would show the error
     * on the first form and a blank one on the second.
     *
     * @return array{problem:string,reason:string,reference:string}|null
     */
    private function requestProblem(): ?array
    {
        if ($this->problem === false) {
            $this->problem = $this->requestState?->problemForCurrentUser();
        }

        return $this->problem;
    }

    /**
     * The CoreX ability an access request from this section should ask for.
     *
     * Public and static because the submission handler resolves it from the posted section rather
     * than trusting a posted ability. The browser says which screen it was refused from; the server
     * decides what that screen requires. A client-supplied ability key would let anyone request any
     * ability from any screen, and the request would be indistinguishable from a legitimate one in
     * the approval queue.
     */
    public static function requestAbilityFor(string $section): string
    {
        // The screen's own ability, from the one map every check reads (spec 117, FR-001).
        return ScreenAbilities::abilityFor($section);
    }
}
