<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Activity;

defined('ABSPATH') || exit;

use Corex\Activity\ActivityEvent;
use Corex\Admin\Frame\ScreenList;
use Corex\Config\Access\ScreenNames;
use Corex\Config\Operations\OperationsMode;
use Corex\Config\Operations\PageCachePurge;
use Corex\Config\Security\HardeningChecks;
use Corex\Config\Security\LoginProtection\LoginAccounts;

/**
 * What happened, in a sentence a site owner reads (spec 118, US-OVR-07). The one source of activity
 * wording: the Overview's recent activity, the Insights security card and the Access audit log all
 * ask it, so the same event reads the same everywhere.
 *
 * The person is named by their display name today, read from WordPress, not the label the record
 * kept ("User #7"); somebody who no longer exists is "A deleted user". A kind with no sentence yet
 * reads "Something changed in <area>", never its key. Where the object of the event can still be
 * opened, the sentence carries a link to it.
 */
final class ActivitySentences
{
    public function __construct(
        private readonly OperationsMode $modes,
        private readonly LoginAccounts $accounts,
        private readonly HardeningChecks $checks,
    ) {
    }

    /**
     * @return array{text:string,href:string}
     */
    public function of(ActivityEvent $event): array
    {
        $who   = $this->who($event);
        $count = max(1, (int) ($event->context['count'] ?? 1));

        return match ($event->kind) {
            'submission.trashed' => $this->said(
                sprintf(
                    /* translators: 1: who, 2: how many submissions. */
                    _n('%1$s moved %2$s submission to the trash', '%1$s moved %2$s submissions to the trash', $count, 'corex'),
                    $who,
                    number_format_i18n($count),
                ),
                'admin.php?page=corex-submissions&view=trash',
            ),
            'submission.restored' => $this->said(
                sprintf(
                    /* translators: 1: who, 2: how many submissions. */
                    _n('%1$s restored %2$s submission from the trash', '%1$s restored %2$s submissions from the trash', $count, 'corex'),
                    $who,
                    number_format_i18n($count),
                ),
                'admin.php?page=corex-submissions',
            ),
            'submission.deleted' => $this->said($this->deleted($event, $who)),
            'submission.anonymized' => $this->said($this->anonymized($event, $who)),
            'submission.export.queued' => $this->said(
                sprintf(
                    /* translators: 1: who, 2: how many submissions. */
                    _n('%1$s exported %2$s submission', '%1$s exported %2$s submissions', $count, 'corex'),
                    $who,
                    number_format_i18n($count),
                ),
                'admin.php?page=corex-submissions',
            ),
            'submission.export.deleted', 'data.export.deleted' => $this->said(sprintf(
                /* translators: %s: who. */
                __('%s deleted an export', 'corex'),
                $who,
            )),
            SecurityActivityRecorder::MODE_CHANGED => $this->said(
                $this->modeChanged($event, $who),
                'admin.php?page=corex-operations-security&tab=environment',
            ),
            SecurityActivityRecorder::MESSAGES_CHANGED => $this->said(
                $this->messagesChanged($event, $who),
                'admin.php?page=corex-operations-security&tab=environment',
            ),
            SecurityActivityRecorder::LAUNCH_OVERRIDDEN => $this->said(
                $this->launchOverridden($event, $who),
                'admin.php?page=corex-operations-security&tab=environment',
            ),
            SecurityActivityRecorder::ACCESS_DENIED => $this->said(
                ($event->context['refusal'] ?? '') === 'data'
                    ? $this->refusedRecords($who, $event->targetId)
                    : $this->refused($who, $event->targetId),
                'admin.php?page=corex-access&tab=audit',
            ),
            SecurityActivityRecorder::LOGIN_LOCKED => $this->said(
                __('A sign-in was locked out after too many failed attempts', 'corex'),
                'admin.php?page=corex-operations-security&tab=login',
            ),
            SecurityActivityRecorder::LOGIN_RELEASED => $this->said(
                $this->lockoutReleased($event, $who),
                'admin.php?page=corex-operations-security&tab=login',
            ),
            SecurityActivityRecorder::LOGIN_RELEASED_ALL => $this->said(
                sprintf(
                    /* translators: 1: who released them, 2: how many sign-in lockouts were active. */
                    _n('%1$s released the %2$s active sign-in lockout', '%1$s released all %2$s active sign-in lockouts', $count, 'corex'),
                    $who,
                    number_format_i18n($count),
                ),
                'admin.php?page=corex-operations-security&tab=login',
            ),
            'access.request.created' => $this->access(sprintf(/* translators: %s: who asked. */ __('%s asked for access', 'corex'), $who)),
            'access.request.approved' => $this->access(sprintf(/* translators: %s: who approved. */ __('%s approved an access request', 'corex'), $who)),
            'access.request.denied' => $this->access(sprintf(/* translators: %s: who denied. */ __('%s denied an access request', 'corex'), $who)),
            'access.request.cancelled' => $this->access(sprintf(/* translators: %s: who cancelled. */ __('%s cancelled an access request', 'corex'), $who)),
            'access.role.changed' => $this->access(sprintf(/* translators: %s: who changed them. */ __('%s changed the abilities of a role', 'corex'), $who)),
            'access.grant.revoked' => $this->access(sprintf(/* translators: %s: who revoked it. */ __('%s revoked an access grant', 'corex'), $who)),
            'access.grant.expired' => $this->access(__('An access grant ended', 'corex')),
            'addon.enabled', 'addon.disabled' => $this->said($this->addon($event, $who), 'admin.php?page=corex-addons'),
            'data.record.created', 'data.record.updated', 'data.record.deleted' => $this->said(
                $this->records($event, $who),
                'admin.php?page=corex-data-models&tab=records&source=' . rawurlencode($event->targetId),
            ),
            'data.import.completed' => $this->said(sprintf(/* translators: %s: who. */ __('%s imported records', 'corex'), $who)),
            'data.export.completed' => $this->said(sprintf(/* translators: %s: who. */ __('%s exported records', 'corex'), $who)),
            default => $this->said(sprintf(
                /* translators: %s: the part of CoreX where something changed, e.g. "Inbox". */
                __('Something changed in %s', 'corex'),
                $this->area($event->area),
            )),
        };
    }

    /** Submissions anonymized: how many really were, and how many a file that stayed kept back (spec 105, FR-024d). */
    private function anonymized(ActivityEvent $event, string $who): string
    {
        $count = $this->counted($event);
        $left  = (int) ($event->context['not_anonymized'] ?? 0);

        if ($left > 0) {
            return sprintf(
                /* translators: 1: who, 2: how many submissions were anonymized, 3: how many were not, as a number on its own. */
                _n('%1$s anonymized %2$s submission. Left because a file could not be removed: %3$s', '%1$s anonymized %2$s submissions. Left because a file could not be removed: %3$s', $count, 'corex'),
                $who,
                number_format_i18n($count),
                number_format_i18n($left),
            );
        }

        return sprintf(
            /* translators: 1: who, 2: how many submissions. */
            _n('%1$s anonymized %2$s submission', '%1$s anonymized %2$s submissions', $count, 'corex'),
            $who,
            number_format_i18n($count),
        );
    }

    /**
     * Submissions deleted for good. Only the trash's own clock says what it left: nobody was looking.
     * A person was told about each one when they deleted.
     */
    private function deleted(ActivityEvent $event, string $who): string
    {
        $count = $this->counted($event);
        $left  = ($event->context['by'] ?? '') === 'expiry' ? (int) ($event->context['not_deleted'] ?? 0) : 0;

        if ($left > 0) {
            return sprintf(
                /* translators: 1: who, 2: how many submissions were deleted, 3: how many were not, as a number on its own. */
                _n('%1$s deleted %2$s submission for good. Left because they could not be removed: %3$s', '%1$s deleted %2$s submissions for good. Left because they could not be removed: %3$s', $count, 'corex'),
                $who,
                number_format_i18n($count),
                number_format_i18n($left),
            );
        }

        return sprintf(
            /* translators: 1: who, 2: how many submissions. */
            _n('%1$s deleted %2$s submission for good', '%1$s deleted %2$s submissions for good', $count, 'corex'),
            $who,
            number_format_i18n($count),
        );
    }

    /** How many the event counted. A run can end with none, so only a missing count reads as one. */
    private function counted(ActivityEvent $event): int
    {
        return max(0, (int) ($event->context['count'] ?? 1));
    }

    /** A refusal of a CoreX screen, as the Access audit log and the activity log both say it. */
    public function refused(string $who, string $screen): string
    {
        return sprintf(
            /* translators: 1: who was refused. 2: the CoreX screen, e.g. Settings. */
            __('%1$s was refused access to %2$s', 'corex'),
            $who,
            ScreenNames::of($screen),
        );
    }

    /** A refusal of one data model's records on the Data screen. */
    public function refusedRecords(string $who, string $model): string
    {
        return sprintf(
            /* translators: 1: who was refused. 2: the key of a data model, e.g. "table-access-requests". */
            __('%1$s was refused the records of %2$s on the Data screen', 'corex'),
            $who,
            $model,
        );
    }

    /** A person by their display name now, or that they are gone. */
    public function person(int $userId): string
    {
        $user = $userId > 0 ? get_userdata($userId) : false;

        $name = is_object($user) ? (string) ($user->display_name ?? '') : '';

        return $name !== ''
            ? $name
            : __('A deleted user', 'corex');
    }

    private function who(ActivityEvent $event): string
    {
        if ($event->actorKind === ActivityEvent::ACTOR_USER) {
            return $this->person($event->actorId);
        }

        return match ($event->actorKind) {
            ActivityEvent::ACTOR_CLI  => __('The command line', 'corex'),
            ActivityEvent::ACTOR_CRON => __('A scheduled task', 'corex'),
            default                   => __('CoreX', 'corex'),
        };
    }

    /**
     * One lockout released from the screen (spec 124, FR-017): the account named as the lockout
     * notice names it ({@see LoginAccounts::nameOf()}, DECISIONS #626); a username that is no account
     * by its fingerprint, never what was typed.
     */
    private function lockoutReleased(ActivityEvent $event, string $who): string
    {
        $accountId = (int) ($event->context['account_id'] ?? 0);

        if ($accountId < 1) {
            return sprintf(
                /* translators: 1: who released it, 2: a short fingerprint of the username that was typed, e.g. 0123456789ab. */
                __('%1$s released the sign-in lockout of an unknown username (fingerprint %2$s)', 'corex'),
                $who,
                (string) ($event->context['identity'] ?? ''),
            );
        }

        return sprintf(
            /* translators: 1: who released it, 2: the account that was locked out, e.g. "Sara Adel (sara)". */
            __('%1$s released the sign-in lockout of %2$s', 'corex'),
            $who,
            $this->accounts->nameOf($accountId),
        );
    }

    /**
     * A change of mode, and the page-cache plugins it asked to clear (spec 124, FR-004b). It says
     * what CoreX knows: that it asked, not that the pages are gone, since a plugin can return early
     * without saying so (DECISIONS #625). A change recorded before caches were cleared on one has
     * no `page_caches` and reads as it did then.
     */
    private function modeChanged(ActivityEvent $event, string $who): string
    {
        $mode   = $this->modes->describe((string) ($event->context['to'] ?? $event->targetId))['label'];
        $caches = $event->context['page_caches'] ?? null;

        if (($event->context['from'] ?? null) === ($event->context['to'] ?? '')) {
            /* translators: 1: who, 2: operations mode. The site was already in it, following WordPress's environment type. */
            return sprintf(__('%1$s chose %2$s as the mode, which the site had only inherited', 'corex'), $who, $mode);
        }

        if (! is_array($caches)) {
            /* translators: 1: who changed the mode. 2: the mode the site moved to, e.g. Production. */
            return sprintf(__('%1$s changed the mode to %2$s', 'corex'), $who, $mode);
        }

        $askedKeys = is_array($caches['asked'] ?? null) ? $caches['asked'] : [];
        $asked     = $this->pageCaches($askedKeys);
        $failed    = $this->pageCaches($caches['failed'] ?? []);

        return match (true) {
            $asked !== '' && $failed !== '' => sprintf(
                /* translators: 1: who changed the mode. 2: the mode, e.g. Production. 3: the cache plugins asked, e.g. "WP Rocket". 4: the ones whose cache could not be cleared. */
                _n(
                    '%1$s changed the mode to %2$s and asked %3$s to clear its page cache. The page cache of %4$s could not be cleared',
                    '%1$s changed the mode to %2$s and asked %3$s to clear their page caches. The page cache of %4$s could not be cleared',
                    count($askedKeys),
                    'corex',
                ),
                $who,
                $mode,
                $asked,
                $failed,
            ),
            $asked !== '' => sprintf(
                /* translators: 1: who changed the mode. 2: the mode, e.g. Production. 3: the cache plugins asked, e.g. "WP Rocket and LiteSpeed Cache". */
                _n(
                    '%1$s changed the mode to %2$s and asked %3$s to clear its page cache',
                    '%1$s changed the mode to %2$s and asked %3$s to clear their page caches',
                    count($askedKeys),
                    'corex',
                ),
                $who,
                $mode,
                $asked,
            ),
            $failed !== '' => sprintf(
                /* translators: 1: who changed the mode. 2: the mode, e.g. Production. 3: the cache plugins whose cache could not be cleared, e.g. "WP Rocket". */
                __('%1$s changed the mode to %2$s. The page cache of %3$s could not be cleared', 'corex'),
                $who,
                $mode,
                $failed,
            ),
            default => sprintf(
                /* translators: 1: who changed the mode. 2: the mode the site moved to, e.g. Production. */
                __('%1$s changed the mode to %2$s. No page-cache plugin CoreX can ask was active', 'corex'),
                $who,
                $mode,
            ),
        };
    }

    /** The messages for visitors changed (spec 124, FR-007): which modes, never what they say. */
    private function messagesChanged(ActivityEvent $event, string $who): string
    {
        $changes = is_array($event->context['changed'] ?? null) ? $event->context['changed'] : [];
        $modes   = array_map(
            fn (string $mode): string => $this->modes->describe($mode)['label'],
            array_filter(array_keys($changes), is_string(...)),
        );

        return sprintf(
            /* translators: 1: who, 2: the modes whose messages changed, as a list. */
            __('%1$s changed what visitors read in: %2$s', 'corex'),
            $who,
            wp_sprintf_l('%l', array_values($modes)),
        );
    }

    /** A launch over checks that block it, naming them (spec 124, FR-006). */
    private function launchOverridden(ActivityEvent $event, string $who): string
    {
        $checks = is_array($event->context['overridden'] ?? null) ? $event->context['overridden'] : [];
        $names  = $this->checks->names(array_values(array_filter($checks, is_array(...))));

        return sprintf(
            /* translators: 1: who, 2: how many checks, 3: their names. */
            _n(
                '%1$s went live with %2$s blocker overridden: %3$s',
                '%1$s went live with %2$s blockers overridden: %3$s',
                count($names),
                'corex',
            ),
            $who,
            number_format_i18n(count($names)),
            wp_sprintf_l('%l', $names),
        );
    }

    /** Cache plugins by their product names, as a list in the reader's language; empty for none. */
    private function pageCaches(mixed $keys): string
    {
        $names = is_array($keys)
            ? array_map(static fn (mixed $key): string => PageCachePurge::label((string) $key), array_values($keys))
            : [];

        return $names === [] ? '' : wp_sprintf_l('%l', $names);
    }

    private function addon(ActivityEvent $event, string $who): string
    {
        $failed = $event->outcome === ActivityEvent::OUTCOME_FAILURE;

        if ($event->kind === 'addon.enabled') {
            return $failed
                /* translators: 1: who, 2: an add-on's name. */
                ? sprintf(__('%1$s tried to turn on %2$s, and it did not turn on', 'corex'), $who, $event->targetLabel)
                /* translators: 1: who, 2: an add-on's name. */
                : sprintf(__('%1$s turned on %2$s', 'corex'), $who, $event->targetLabel);
        }

        return $failed
            /* translators: 1: who, 2: an add-on's name. */
            ? sprintf(__('%1$s tried to turn off %2$s, and it did not turn off', 'corex'), $who, $event->targetLabel)
            /* translators: 1: who, 2: an add-on's name. */
            : sprintf(__('%1$s turned off %2$s', 'corex'), $who, $event->targetLabel);
    }

    private function records(ActivityEvent $event, string $who): string
    {
        $count = max(1, (int) ($event->context['affected_count'] ?? 1));

        return match ($event->kind) {
            'data.record.created' => sprintf(
                /* translators: 1: who, 2: how many records. */
                _n('%1$s added %2$s record', '%1$s added %2$s records', $count, 'corex'),
                $who,
                number_format_i18n($count),
            ),
            'data.record.deleted' => sprintf(
                /* translators: 1: who, 2: how many records. */
                _n('%1$s deleted %2$s record', '%1$s deleted %2$s records', $count, 'corex'),
                $who,
                number_format_i18n($count),
            ),
            default => sprintf(
                /* translators: 1: who, 2: how many records. */
                _n('%1$s changed %2$s record', '%1$s changed %2$s records', $count, 'corex'),
                $who,
                number_format_i18n($count),
            ),
        };
    }

    /** @return array{text:string,href:string} */
    private function access(string $text): array
    {
        return $this->said($text, 'admin.php?page=corex-access');
    }

    /** @return array{text:string,href:string} */
    private function said(string $text, string $path = ''): array
    {
        return ['text' => $text, 'href' => $path === '' ? '' : admin_url($path)];
    }

    /** The name a person reads for an area of CoreX. */
    private function area(string $area): string
    {
        return match ($area) {
            ActivityEvent::AREA_ADDONS        => ScreenList::titleOf('addons'),
            ActivityEvent::AREA_FORMS         => ScreenList::titleOf('forms'),
            ActivityEvent::AREA_SUBMISSIONS   => ScreenList::titleOf('submissions'),
            ActivityEvent::AREA_DATA, ActivityEvent::AREA_DATA_MODELS => ScreenList::titleOf('data-models'),
            ActivityEvent::AREA_EMAIL         => ScreenList::titleOf('email'),
            ActivityEvent::AREA_BLOG          => ScreenList::titleOf('blog-pro'),
            ActivityEvent::AREA_INSIGHTS      => ScreenList::titleOf('insights'),
            ActivityEvent::AREA_SETUP         => ScreenList::titleOf('setup'),
            ActivityEvent::AREA_SETTINGS      => ScreenList::titleOf('settings'),
            ActivityEvent::AREA_OPERATIONS    => ScreenList::titleOf('operations-security'),
            ActivityEvent::AREA_SECURITY      => __('Security', 'corex'),
            ActivityEvent::AREA_NOTIFICATIONS => ScreenList::titleOf('notifications'),
            ActivityEvent::AREA_ACCESS        => ScreenList::titleOf('access'),
            ActivityEvent::AREA_THEME         => __('Theme', 'corex'),
            ActivityEvent::AREA_DOCS          => ScreenList::titleOf('guides'),
            default                           => __('CoreX', 'corex'),
        };
    }
}
