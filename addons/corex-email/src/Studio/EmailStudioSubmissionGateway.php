<?php

/**
 * @package Corex\Email
 */

declare(strict_types=1);

namespace Corex\Email\Studio;

defined('ABSPATH') || exit;

use Corex\Email\Delivery\DeliveryDecision;
use Corex\Email\Delivery\DeliveryPolicy;
use Corex\Email\Delivery\EmailAttempt;
use Corex\Email\Design\EmailKind;
use Corex\Email\Design\ReplyComposer;
use Corex\Email\Routing\EmailRouteMessageFactory;
use Corex\Email\Message\EmailMessage;
use Corex\Email\Message\SenderName;
use Corex\Mail\MessageId;
use Corex\Mail\MailResult;
use Corex\Mail\ReplyConversation;
use Corex\Mail\RecipientAwareSubmissionEmailGateway;
use Corex\Mail\RecordAwareSubmissionEmailGateway;
use Corex\Mail\ReplyReadiness;
use Corex\Support\Config\ConfigInterface;
use DomainException;

/**
 * Email Studio adapter for permission-scoped submission reply, resend, and log actions.
 */
final readonly class EmailStudioSubmissionGateway implements RecipientAwareSubmissionEmailGateway, RecordAwareSubmissionEmailGateway
{
    private const AN_ATTEMPT_ID = '/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\z/i';

    public function __construct(
        private EmailStudioRepositories $repositories,
        private EmailStudioService $studio,
        private EmailTemplateService $templates,
        private ConfigInterface $config,
        private ReplyComposer $composer,
        private EmailDeliveryContextFactory $delivery,
    ) {
    }

    public function readiness(): ReplyReadiness
    {
        $decision = $this->studio->decide($this->delivery->make());
        $mode = match ($decision->action) {
            DeliveryDecision::ACTION_DELIVER => ReplyReadiness::DELIVER,
            DeliveryDecision::ACTION_CAPTURE => ReplyReadiness::CAPTURE,
            default => ReplyReadiness::REFUSE,
        };

        $reason = $this->reasonFor($decision->code);
        // A refusal is never left unexplained: an outcome this class has no sentence for yet
        // is said in the policy's own.
        if ($reason === '' && $mode !== ReplyReadiness::DELIVER) {
            $reason = $decision->reason;
        }

        return new ReplyReadiness($mode, $decision->code, $reason);
    }

    /**
     * The policy's outcome, said to somebody about to answer a customer.
     *
     * The policy's own sentences are written for Email Studio's health panel ("Production live
     * delivery must be deliberately enabled after provider setup"). The person at the reply box
     * needs to know one thing, whether the customer will get this, and where that is changed.
     */
    private function reasonFor(string $code): string
    {
        return match ($code) {
            DeliveryPolicy::NO_PROVIDER => __('Replies are not being delivered: no delivery provider is chosen in CoreX → Settings → Email & forms.', 'corex'),
            DeliveryPolicy::LIVE_OFF => __('Replies are not being delivered: live delivery is switched off in CoreX → Settings → Email & forms.', 'corex'),
            DeliveryPolicy::UNKNOWN_ENVIRONMENT => __('Replies are not being delivered: this site does not say whether it is a production, staging or development site, so its email is held back.', 'corex'),
            DeliveryPolicy::DEVELOPMENT => __('This is a development site. A reply is kept on the Email screen and is not delivered to the person who wrote.', 'corex'),
            DeliveryPolicy::STAGING_CAPTURE => __('This is a staging site with live delivery off. A reply is kept on the Email screen and is not delivered to the person who wrote.', 'corex'),
            default => '',
        };
    }

    /**
     * An operator's manual reply from the Submissions inbox.
     *
     * The operator's text used to be the *entire* message body, and `replyTo` was hard-coded null —
     * while {@see resend()} directly below looked up the template version and layout and rendered
     * through them. So every automated email a site sent was branded and every manual reply arrived
     * unstyled on the client's default background, ignoring the configured reply-to. Reported from
     * a real build (issue #138, item 3).
     *
     * The message is drawn in the site's email design, with the same words beside it as plain
     * text (spec 106). It is not run through an Email Studio template: there is no template for
     * "whatever the operator typed", and one would put a placeholder between the operator and
     * their own words.
     */
    public function reply(string $recipient, string $subject, string $htmlBody, ?ReplyConversation $within = null): MailResult
    {
        $email = $this->composer->compose($recipient, $subject, $htmlBody);

        return $this->studio->send(
            new EmailMessage(
                [$recipient],
                [],
                [],
                // Where an answer to a reply goes, and where one to any other email does.
                $this->addressSetAs('mail.reply.reply_to') ?? $this->replyToAddress(),
                $subject,
                $email->html,
                // An email says which one it answers, and names the ones before it: that is
                // what a mail program reads to put it under them (spec 106, FR-040).
                $within === null || $within->isEmpty() ? [] : [
                    'In-Reply-To' => $within->latest(),
                    'References' => implode(' ', $within->messageIds),
                ],
                // The sender a site names for its replies (spec 106, FR-024). Null is the site's
                // general one, as before.
                from: $this->addressSetAs('mail.reply.from_address'),
                plainText: $email->text,
                fromName: $this->replySenderName(),
            ),
            $this->delivery->make(),
        );
    }

    /**
     * Among the attempts named, the emails this person was sent and has: each went to them,
     * left or was kept, and was sent under an id that can be named. Oldest first.
     *
     * An email sent before CoreX chose ids is on record and cannot be continued: it left
     * under an id nothing kept.
     */
    public function conversation(string $recipient, array $attemptIds): ReplyConversation
    {
        $sent = [];
        foreach (array_unique(array_filter($attemptIds, 'is_string')) as $attemptId) {
            $attempt = $this->storedAttempt($attemptId);
            if (
                $attempt !== null
                && $this->repositories->attempts->wasSentTo($attempt, $recipient)
                && in_array($attempt->state, [EmailAttempt::STATE_SENT, EmailAttempt::STATE_CAPTURED, EmailAttempt::STATE_OPENED], true)
                && MessageId::isOne($attempt->providerMessageId)
            ) {
                $sent[] = $attempt;
            }
        }
        // By when each left, and for two in the same second by the order they were recorded in.
        usort($sent, static fn (EmailAttempt $a, EmailAttempt $b): int => [$a->occurredAt, $a->id] <=> [$b->occurredAt, $b->id]);

        return new ReplyConversation(
            array_map(static fn (EmailAttempt $attempt): string => (string) $attempt->providerMessageId, $sent),
            $sent === [] ? '' : $sent[count($sent) - 1]->subject,
        );
    }

    public function preview(string $recipient, string $subject, string $htmlBody): array
    {
        $email = $this->composer->compose($recipient, $subject, $htmlBody);

        return ['html' => $email->html, 'text' => $email->text];
    }

    /**
     * The configured reply-to, or null.
     *
     * Validated before it reaches a header. Null when nothing is configured, which is what the
     * message carried before — the difference is that it is now the answer to a question rather
     * than a hard-coded constant.
     */
    private function replyToAddress(): ?string
    {
        return $this->addressSetAs('mail.reply_to');
    }

    /**
     * The address a setting holds, or null where it holds none or what it holds is not one:
     * the settings screen refuses that, and an option can be written past the screen.
     */
    private function addressSetAs(string $setting): ?string
    {
        $configured = trim((string) $this->config->get($setting, ''));

        return $configured !== '' && is_email($configured) !== false
            ? sanitize_email($configured)
            : null;
    }

    /**
     * The name replies are sent under, as a name may stand in a header, or null where the
     * site names none. Cleaned here and not left to a driver: a site's own driver is handed
     * a name it can write as it is.
     */
    private function replySenderName(): ?string
    {
        $name = SenderName::of((string) $this->config->get('mail.reply.from_name', ''));

        return $name !== '' ? $name : null;
    }

    public function resend(string $attemptId, string $recipient, array $context): MailResult
    {
        return $this->resendTo($attemptId, [$recipient], $context);
    }

    /** One email to all of them, rendered from the template version the attempt was sent with. */
    public function resendTo(string $attemptId, array $recipients, array $context): MailResult
    {
        $attempt = $this->repositories->attempts->findByAttemptId($attemptId);
        if ($attempt === null || $attempt->templateId === null || $attempt->templateVersion === null) {
            throw new DomainException(__('The related email cannot be safely reconstructed.', 'corex'));
        }
        $version = $this->repositories->templates->findVersion($attempt->templateId, $attempt->templateVersion);
        if ($version === null) {
            throw new DomainException(__('The related email template version is unavailable.', 'corex'));
        }
        $layout = $this->repositories->layouts->findVersion($version->layoutId, $version->layoutVersion);
        $context = EmailRouteMessageFactory::withSiteContext($context, array_values($recipients));
        $rendered = $this->templates->render($version, $context, $layout, EmailKind::of($context['email']['kind'] ?? null));

        // From the template's own sender and with its plain text, as the email it resends was
        // (spec 120, story 2).
        return $this->studio->resend(
            $attemptId,
            EmailRouteMessageFactory::message($version, array_values($recipients), null, $rendered),
            $this->delivery->make(),
        );
    }

    public function wasSentTo(string $attemptId, string $address): bool
    {
        $attempt = $this->repositories->attempts->findByAttemptId($attemptId);

        return $attempt !== null && $this->repositories->attempts->wasSentTo($attempt, $address);
    }

    public function hasRecordOf(string $attemptId): bool
    {
        return $this->storedAttempt($attemptId) !== null;
    }

    /**
     * The attempt a submission names, or null when it is not kept. An id is asked for only if it is
     * one: it comes from what the submission stored, and the repository refuses anything else by
     * throwing.
     */
    private function storedAttempt(string $attemptId): ?EmailAttempt
    {
        return preg_match(self::AN_ATTEMPT_ID, $attemptId) === 1
            ? $this->repositories->attempts->findByAttemptId($attemptId)
            : null;
    }

    public function log(string $attemptId): ?array
    {
        $attempt = $this->repositories->attempts->findByAttemptId($attemptId);
        if ($attempt === null) {
            return null;
        }

        return [
            'attempt_id' => $attempt->attemptId,
            'parent_attempt_id' => $attempt->parentAttemptId,
            'recipient' => $attempt->recipient,
            'subject' => $attempt->subject,
            'state' => $attempt->state,
            'provider' => $attempt->provider,
            'provider_event' => $attempt->providerEvent,
            'retryable' => $attempt->retryable,
            'occurred_at' => $attempt->occurredAt->format(DATE_ATOM),
            'template_id' => $attempt->templateId,
            'template_version' => $attempt->templateVersion,
        ];
    }
}
