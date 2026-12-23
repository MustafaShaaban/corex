<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Notifications\Producers;

defined('ABSPATH') || exit;

use Corex\Access\CorexAbility;
use Corex\Email\Design\EmailDesignFailedEvent;
use Corex\Events\ListenerProvider;
use Corex\Notifications\Notification;
use Corex\Notifications\NotificationAction;
use Corex\Notifications\NotificationCategory;
use Corex\Notifications\NotificationProducer;
use Corex\Notifications\NotificationRecipient;
use Corex\Notifications\NotificationService;
use Corex\Notifications\NotificationSeverity;
use DateTimeImmutable;

/**
 * Tells the email managers when the site's own email design could not be used and an email went
 * out in CoreX's standard one instead (spec 106, FR-017).
 *
 * Keyed by the design, so a template that fails on every reply is one notification that says so,
 * not one for each reply. It is a condition: the design is broken until somebody mends it, and every
 * email drawn says so again, a preview too, so a person who dismissed it is not told each time.
 * Available only where the email add-on is present.
 */
final class EmailDesignFailureNotificationProducer implements NotificationProducer
{
    public function __construct(
        private readonly NotificationService $notifications,
        private readonly ListenerProvider $listeners,
    ) {
    }

    public function key(): string
    {
        return 'email.design_failures';
    }

    public function isAvailable(): bool
    {
        return class_exists(EmailDesignFailedEvent::class);
    }

    public function register(): void
    {
        $this->listeners->listen(EmailDesignFailedEvent::class, function (object $event): void {
            if ($event instanceof EmailDesignFailedEvent) {
                $this->notifications->publish($this->failure($event));
            }
        });
    }

    private function failure(EmailDesignFailedEvent $event): Notification
    {
        return Notification::create(
            type: 'email.design_failed',
            category: NotificationCategory::EMAIL,
            severity: NotificationSeverity::WARNING,
            sourceModule: 'email',
            titleKey: 'notifications.email.design_failed.title',
            messageKey: 'notifications.email.design_failed.body',
            rendered: [
                'title' => $event->reason === EmailDesignFailedEvent::TEMPLATE_FAILED
                    ? __('An email template could not be drawn', 'corex')
                    : __('This site\'s email design could not be used', 'corex'),
                'body'  => $this->said($event),
            ],
            // The key's column is 191 characters wide; a class name can be longer.
            dedupKey: 'email.design_failed:' . mb_substr($event->design, 0, 150),
            recipient: NotificationRecipient::forAbility(CorexAbility::MANAGE_EMAIL),
            occurredAt: new DateTimeImmutable('now'),
            sourceType: 'email_design',
            sourceId: $event->design,
            metadata: ['reason' => $event->reason],
            action: NotificationAction::to(
                'notifications.email.design_failed.action',
                add_query_arg(['page' => 'corex-email-studio'], admin_url('admin.php')),
                CorexAbility::MANAGE_EMAIL,
                __('Open Email Studio', 'corex'),
            ),
            isCondition: true,
        );
    }

    /**
     * What went wrong and what was done about it, for somebody who did not write the design and
     * has to ask who did.
     */
    private function said(EmailDesignFailedEvent $event): string
    {
        if ($event->reason === EmailDesignFailedEvent::TEMPLATE_FAILED) {
            return sprintf(
                /* translators: 1: an Email Studio template's slug. 2: why it could not be drawn. */
                __('The Email Studio template %1$s could not be drawn, so the site\'s own email was sent in its place. %2$s', 'corex'),
                $event->design,
                $event->detail,
            );
        }

        if ($event->reason === EmailDesignFailedEvent::BRAND_THREW) {
            return sprintf(
                /* translators: 1: the name of a WordPress filter. 2: one line of an error message, or nothing. */
                __('The site\'s filter %1$s stopped with an error, so the email was drawn in the colours and logo from Settings instead. %2$s', 'corex'),
                $event->design,
                $event->detail,
            );
        }

        $wrong = match ($event->reason) {
            EmailDesignFailedEvent::THREW => $event->detail === ''
                ? __('It stopped with an error.', 'corex')
                : sprintf(
                    /* translators: %s: one line of the error the design's code raised. */
                    __('It stopped with an error: %s', 'corex'),
                    $event->detail,
                ),
            EmailDesignFailedEvent::EMPTY => __('It answered with an empty email.', 'corex'),
            EmailDesignFailedEvent::WITHOUT_MESSAGE => __('It answered with an email that did not hold the message.', 'corex'),
            default => __('What the site supplied is not an email design.', 'corex'),
        };

        return sprintf(
            /* translators: 1: what went wrong with the design. 2: the PHP class of the design, or the filter it came through. */
            __('%1$s CoreX used its standard design for the email instead. The design is %2$s.', 'corex'),
            $wrong,
            $event->design,
        );
    }
}
