<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Submissions;

defined('ABSPATH') || exit;

use Corex\Mail\MailRequest;
use Corex\Mail\MailResult;
use Corex\Mail\MessageId;
use Corex\Mail\RecordAwareSubmissionEmailGateway;
use Corex\Mail\ReplyConversation;
use Corex\Mail\SubmissionEmailGateway;

/**
 * The conversation a reply to a submission can be sent in: the emails its sender was already
 * sent about it, in order (spec 106, FR-038).
 *
 * Read from what is already kept: what a site said it sent itself, the emails a flow sent and
 * bound to the submission, and each reply's sendings. Which of a flow's emails and of the
 * replies the person really has, and under which id, is the email add-on's to say, for as long as
 * it keeps their delivery records. A submission can be kept longer (DECISIONS #794): for an email
 * with no record left, the submission's own data says whether it reached the person, and its id is
 * made again from its attempt's, as it was when it left.
 *
 * A site that sends its own confirmation through CoreX's mailer tells CoreX so, once, where it
 * sends it, with the request it sends:
 *
 *     $request = new MailRequest(to: [$email], subject: $subject, body: $html);
 *     $mailer->send($request);
 *     $conversation->began($submissionId, $request);
 *
 * Replies to that submission can then be sent under that confirmation. The request is what
 * is recorded, and not what became of it: the email may be waiting in a queue, and it leaves
 * under an id made of the request's own whenever it does.
 */
final readonly class SubmissionConversation
{
    /** The states of an email the person has. */
    private const REACHED = [MailResult::STATE_SENT, MailResult::STATE_CAPTURED, MailResult::STATE_OPENED];

    /**
     * @param string $host The site's host, which an email's id is made of.
     */
    public function __construct(
        private SubmissionReplyStore $replies,
        private SubmissionConversationStore $own,
        private SubmissionEmailGateway $email,
        private SubmissionWorkflowStore $submissions,
        private string $host,
    ) {
    }

    /**
     * @param array<string,mixed> $record A submission, as the inbox reads it.
     */
    public function of(array $record): ReplyConversation
    {
        $recipient = (string) ($record['submitter_email'] ?? '');
        $submissionId = (int) ($record['id'] ?? 0);
        if ($submissionId < 1 || filter_var($recipient, FILTER_VALIDATE_EMAIL) === false) {
            return new ReplyConversation();
        }
        // What the site sent the person itself came first: it is what they wrote in to get.
        $own = $this->own->emailsOf($submissionId);
        $replies = $this->replies->forSubmission($submissionId);
        $since = $this->email->conversation($recipient, [...$this->bound($record), ...$this->replied($replies)]);
        // Records are deleted by age, so these came before the ones still kept.
        $unrecorded = $this->unrecorded($record, $recipient, $replies);
        $latestOwn = $own === [] ? '' : $own[count($own) - 1]['subject'];

        return new ReplyConversation(
            [...array_column($own, 'message_id'), ...$unrecorded->messageIds, ...$since->messageIds],
            match (true) {
                ! $since->isEmpty() => $since->subject,
                $unrecorded->subject !== '' => $unrecorded->subject,
                default => $latestOwn,
            },
        );
    }

    /**
     * The emails with no delivery record that the person is known to have: the confirmation, where
     * they are among the recipients recorded for it, and each reply that went, oldest first. The
     * subject is the latest reply's; a confirmation's was only in its record.
     *
     * @param array<string,mixed>         $record
     * @param list<SubmissionReplyRecord> $replies
     */
    private function unrecorded(array $record, string $recipient, array $replies): ReplyConversation
    {
        if (! $this->email instanceof RecordAwareSubmissionEmailGateway) {
            return new ReplyConversation();
        }
        $ids = [];
        $subject = '';
        $confirmation = $record['related_emails']['bindings']['submitter_confirmation'] ?? null;
        if (is_array($confirmation) && $this->went($confirmation) && self::wentTo($recipient, $confirmation)) {
            $ids[] = MessageId::of((string) $confirmation['attempt_id'], $this->host);
        }
        foreach ($replies as $reply) {
            foreach ($reply->underOwnId ? $reply->attempts : [] as $attempt) {
                if ($this->went($attempt)) {
                    $ids[] = MessageId::of($attempt['attempt_id'], $this->host);
                    $subject = $reply->subject;
                }
            }
        }

        return new ReplyConversation($ids, $subject);
    }

    /**
     * Whether an email reached its recipient, by what the submission keeps, and has no record left.
     *
     * @param array<string,mixed> $email
     */
    private function went(array $email): bool
    {
        $attemptId = $email['attempt_id'] ?? '';

        return is_string($attemptId) && $attemptId !== ''
            && in_array($email['state'] ?? '', self::REACHED, true)
            && ! $this->email->hasRecordOf($attemptId);
    }

    /** @param array<string,mixed> $binding */
    private static function wentTo(string $recipient, array $binding): bool
    {
        $recorded = array_filter((array) ($binding['recipients'] ?? []), 'is_string');

        return in_array(strtolower($recipient), array_map('strtolower', $recorded), true);
    }

    /**
     * Records an email a site sends the submission's sender itself, so that replies continue
     * from it.
     *
     * Only an email that goes to the person who sent the submission: a site's listener sends
     * the team's notice from the same place, and a reply to a customer must not answer, or be
     * headed by the subject of, an email they were never sent. Nothing is recorded where the
     * site has no host to make an id of.
     */
    public function began(int $submissionId, MailRequest $request): void
    {
        $sender = strtolower(trim((string) ($this->submissions->findWorkflow($submissionId)['submitter_email'] ?? '')));
        // As the mail engine reads them: an address it would not send to is not one the
        // email went to, however close it is to the person's.
        $goesToThem = $sender !== '' && in_array($sender, array_map(
            static fn (mixed $address): string => is_string($address) && filter_var($address, FILTER_VALIDATE_EMAIL) !== false
                ? strtolower($address)
                : '',
            $request->to,
        ), true);
        $messageId = MessageId::of($request->requestId, $this->host);
        if ($goesToThem && $messageId !== '') {
            $this->own->add($submissionId, $messageId, (string) ($request->subject ?? ''));
        }
    }

    /**
     * The emails a flow sent for this submission. To whom is not said here: the gateway keeps
     * only those that went to the person.
     *
     * @param array<string,mixed> $record
     *
     * @return list<string>
     */
    private function bound(array $record): array
    {
        $bindings = $record['related_emails']['bindings'] ?? [];
        $attempts = [];
        foreach (is_array($bindings) ? $bindings : [] as $binding) {
            if (is_array($binding) && is_string($binding['attempt_id'] ?? null)) {
                $attempts[] = $binding['attempt_id'];
            }
        }

        return $attempts;
    }

    /**
     * @param list<SubmissionReplyRecord> $replies
     *
     * @return list<string> Every sending of every reply.
     */
    private function replied(array $replies): array
    {
        $attempts = [];
        foreach ($replies as $reply) {
            foreach ($reply->attempts as $attempt) {
                // A sending that was begun and has not ended has no email yet.
                if ($attempt['attempt_id'] !== '') {
                    $attempts[] = $attempt['attempt_id'];
                }
            }
        }

        return $attempts;
    }
}
