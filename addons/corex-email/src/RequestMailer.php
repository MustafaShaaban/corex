<?php

/**
 * @package Corex\Email
 */

declare(strict_types=1);

namespace Corex\Email;

defined('ABSPATH') || exit;

use Corex\Email\Capture\MailPathNames;
use Corex\Email\Message\MessageBuilder;
use Corex\Email\Recipients\RecipientResolver;
use Corex\Email\Template\TemplateRegistry;
use Corex\Email\Template\TemplateRenderer;
use Corex\Mail\AttemptingMailer;
use Corex\Mail\Capture\MailPath;
use Corex\Mail\MailRequest;
use Corex\Mail\MailResult;
use Corex\Mail\MessageId;
use Corex\Support\Uuid;
use DateTimeImmutable;

/**
 * The corex-core Mailer seam, implemented by Corex Mail. Turns a transport-neutral
 * MailRequest into a real send through the engine — so a consumer (e.g. the Forms
 * email listener) depends only on the seam, never on this engine's types. Best-effort:
 * the underlying service catches and logs, so this never throws.
 */
final class RequestMailer implements AttemptingMailer
{
    /** The only ids a {@see MailResult} takes. */
    private const UUID_V4 = '/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i';

    public function __construct(
        private readonly TemplateRegistry $templates,
        private readonly TemplateRenderer $renderer,
        private readonly RecipientResolver $resolver,
        private readonly MailService $service,
        /** The host an email's id is made of: the site's own. '' sends as before. */
        private readonly string $messageHost = '',
        /** Names the email for the Email Studio log (spec 113). */
        private readonly ?MailPath $paths = null,
    ) {
    }

    public function send(MailRequest $request): void
    {
        $this->attempt($request);
    }

    public function attempt(MailRequest $request): MailResult
    {
        $builder = new MessageBuilder($request->to, $this->templates, $this->renderer, $this->resolver, $this->service);

        if ($request->templateName !== null) {
            $builder->template($request->templateName)->with($request->context);
        } else {
            $builder->subject((string) $request->subject)->body((string) $request->body);
            // A finished message's own text version, as it was given (spec 120, story 7).
            if ($request->plainText !== null) {
                $builder->plainText($request->plainText);
            }
        }

        if ($request->from !== null && $request->from !== '') {
            $builder->from($request->from);
        }

        // Sent under an id made of the request's own, which the request keeps through the
        // queue: whoever made the request can say which email a reply answers (spec 106,
        // FR-042), whenever it is sent.
        $builder->sentUnder(MessageId::of($request->requestId, $this->messageHost));

        foreach ($request->attachments as $attachmentId) {
            $builder->attachMedia($attachmentId);
        }

        if ($request->replyTo !== null && $request->replyTo !== '') {
            $builder->replyTo($request->replyTo);
        }

        // Named by its template unless whatever sent it named it already.
        $result = $this->paths === null || $this->paths->current() !== null
            ? $builder->send()
            : $this->paths->during(MailPathNames::forTemplate($request->templateName), $builder->send(...));

        return new MailResult(
            attemptId: $this->attemptIdFor($result),
            requestId: $request->requestId,
            state: $result->status,
            provider: 'corex-mail',
            message: $result->message,
            occurredAt: new DateTimeImmutable('now'),
            retryable: $result->status === MailResult::STATE_FAILED,
            logId: $result->logId,
            parentAttemptId: $request->parentAttemptId,
        );
    }

    /**
     * A captured email is named by the id it was kept under, so that whoever writes the attempt
     * down can find the copy again, and remove it with what it was about (spec 105, FR-011). A
     * capture store may name its copies its own way; one that is no attempt id is not passed on.
     */
    private function attemptIdFor(EmailResult $result): string
    {
        $captureId = (string) $result->captureId;

        return preg_match(self::UUID_V4, $captureId) === 1 ? $captureId : Uuid::v4();
    }
}
