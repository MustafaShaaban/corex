<?php

/**
 * @package Corex\Forms
 */

declare(strict_types=1);

namespace Corex\Forms\Submission;

defined('ABSPATH') || exit;

use Corex\Events\EventDispatcher;
use Corex\Forms\Form;
use Corex\Forms\FormRegistry;
use Corex\Forms\Schema\SchemaResolver;
use Corex\Forms\Validation\AnswersRefused;
use Corex\Forms\Validation\Validator;
use Corex\Http\Middleware\Response;
use Corex\Mail\MailResult;
use Corex\Security\Upload\AttachmentStorage;
use Corex\Security\Upload\FormUploads;

/**
 * Orchestrates a submission once the security middleware has run: honeypot check →
 * resolve the form's schema → validate → store uploads → the form's `prepare()`, which may
 * still refuse (spec 129, FR-022) → on success, dispatch the FormSubmittedEvent, and
 * then announce the submission the listeners stored. Pure of WordPress; every rejection
 * short-circuits before any side effect (FR-008, FR-010, FR-011, SC-006), and one from `prepare()`
 * removes the uploads it was handed. The side effects
 * themselves live in the listeners.
 */
final class FormSubmissionService
{
    /** The hidden anti-bot field name, shared by the controller and the block renderer. */
    public const HONEYPOT_KEY = 'corex_hp';

    public function __construct(
        private readonly FormRegistry $forms,
        private readonly SchemaResolver $resolver,
        private readonly Validator $validator,
        private readonly EventDispatcher $events,
        /**
         * Optional so every existing construction site is untouched. A form with no file field
         * never reaches it; a form with one and no store configured refuses the submission rather
         * than accepting it and losing the file, which is the failure mode this whole spec exists
         * to remove.
         */
        private readonly ?AttachmentStorage $attachments = null,
        /** Optional for the same reason. Without it no form is challenged. */
        private readonly ?SubmissionChallenge $challenge = null,
        /** Optional for the same reason. Without it a submission's history does not name its emails. */
        private readonly ?SubmissionRepository $submissions = null,
    ) {
    }

    /**
     * The resolved field schema for a form, or [] for an unknown slug. Used by the
     * REST boundary to build a form-shaped sanitizer without duplicating resolution.
     *
     * @return array<string,\Corex\Forms\Schema\FieldSchema>
     */
    public function schemaFor(string $slug): array
    {
        $form = $this->forms->find($slug);

        return $form === null ? [] : $this->resolver->resolve($form->fields());
    }

    /**
     * @param array<string,mixed>                                                                   $input sanitized values
     *                                                                                                     (the honeypot key
     *                                                                                                     included)
     * @param array<string,array{name?:string,type?:string,size?:int,tmp_name?:string,error?:int}>  $files uploaded
     *                                                                                                     descriptors,
     *                                                                                                     keyed by field
     */
    public function handle(
        string $slug,
        array $input,
        string $honeypotKey = self::HONEYPOT_KEY,
        array $files = [],
    ): Response {
        $form = $this->forms->find($slug);

        if ($form === null) {
            return Response::reject(__('Unknown form.', 'corex'), 404);
        }

        // A filled honeypot means a bot: reject silently, no dispatch, no side effect.
        if (isset($input[$honeypotKey]) && trim((string) $input[$honeypotKey]) !== '') {
            return Response::reject(__('Submission rejected.', 'corex'), 422);
        }

        if ($this->failsChallenge($form, $input)) {
            return Response::reject(
                __('We could not verify your submission. Please try again.', 'corex'),
                422,
                new SubmissionRefusal(SubmissionRefusal::CHALLENGE_FAILED),
            );
        }
        // The token has done its work. It is not an answer, and no listener is handed it.
        unset($input[SubmissionChallenge::TOKEN_KEY]);

        $schema = $this->resolver->resolve($form->fields());

        // Descriptors are validated in place, so `mime` and `max_size` see the real file. Nothing
        // is stored yet: FR-005 says a refused submission leaves no file behind, and the simplest
        // way to guarantee that is to have written nothing when the refusal happens.
        $result = $this->validator->validate($schema, FileFieldAnswers::from($schema, $input, $files));

        if (! $result->isValid()) {
            return Response::reject(__('Validation failed.', 'corex'), 422, $result->errors);
        }

        $values = $this->storeUploads($schema, $result->values);
        if ($values === null) {
            return Response::reject(__('The file could not be stored.', 'corex'), 422);
        }

        // The form's last word on its answers; a field its schema does not declare is not let in.
        try {
            $values = array_intersect_key($form->prepare($values), $schema);
        } catch (AnswersRefused $refused) {
            // Refused as a rule refuses, and like a rule's refusal it leaves no file behind (spec 081, FR-005).
            $this->forgetUploads($schema, $values);

            return Response::reject(__('Validation failed.', 'corex'), 422, $refused->errors);
        }

        $submitted = new FormSubmittedEvent($slug, $values);
        $this->events->dispatch($submitted);
        $this->announce($submitted);

        return Response::ok($values);
    }

    /**
     * Say that a submission was stored, as a form built in Forms & Flows says it
     * ({@see FlowVisitorSubmissionService}), so the notification centre hears of both. It heard
     * only of that one, and a site whose forms are all defined in code was told of no submission.
     *
     * Said once every listener has run, so the order a form lists its listeners in does not
     * decide it. A submission nothing stored is not announced: there is nothing in the inbox to
     * be told of.
     */
    private function announce(FormSubmittedEvent $submitted): void
    {
        $submissionId = $submitted->submissionId();
        if ($submissionId === null) {
            return;
        }
        $this->recordDeliveries($submissionId, $submitted->deliveries());

        $this->events->dispatch(new SubmissionProcessedEvent(
            submissionId: $submissionId,
            flowId: SubmissionProcessedEvent::NO_FLOW,
            flowSlug: $submitted->formSlug,
            ownerId: null,
            delivery: $submitted->delivery() ?? NotificationDelivery::notAttempted(
                'not_reported',
                __('No listener of this form said how its notification email went.', 'corex'),
            ),
        ));
    }

    /**
     * Write each email on the submission's history, as the pipeline does for a form built in
     * Forms & Flows. The attempt's id is what lets deleting or anonymizing the submission find the
     * email's record and its captured copy (spec 105, FR-011 and FR-024b): nothing else named it.
     *
     * @param list<NotificationDelivery> $deliveries
     */
    private function recordDeliveries(int $submissionId, array $deliveries): void
    {
        // A site may keep its submissions in a store of its own, and then there is no history here.
        if ($deliveries === [] || $this->submissions?->find($submissionId) === null) {
            return;
        }
        foreach ($deliveries as $delivery) {
            $this->submissions->appendTimeline($submissionId, 'notification', self::outcomeOf($delivery), [
                'delivery_status' => $delivery->status,
                'provider' => $delivery->provider,
                'attempt_id' => $delivery->attemptId,
                'reason' => $delivery->safeReason,
            ]);
        }
    }

    private static function outcomeOf(NotificationDelivery $delivery): string
    {
        return match (true) {
            in_array($delivery->status, [MailResult::STATE_QUEUED, MailResult::STATE_SENDING], true) => 'pending',
            $delivery->successful() => 'success',
            $delivery->failed() => 'failure',
            default => 'info',
        };
    }

    /**
     * @param array<string,mixed> $input
     */
    private function failsChallenge(Form $form, array $input): bool
    {
        if ($this->challenge === null) {
            return false;
        }

        $token = trim((string) ($input[SubmissionChallenge::TOKEN_KEY] ?? ''));

        return ! $this->challenge->verify($token, $form->slug, CodeFormProtection::of($form))->passed;
    }

    /**
     * Remove what {@see storeUploads()} stored for a submission that was refused after it.
     *
     * @param array<string,FieldSchema> $schema
     * @param array<string,mixed>       $values the answers with each file exchanged for its attachment id
     */
    private function forgetUploads(array $schema, array $values): void
    {
        foreach ($schema as $name => $field) {
            if ($field->type === 'file' && is_int($values[$name] ?? null)) {
                $this->attachments?->forget($values[$name]);
            }
        }
    }

    /**
     * Exchange each validated descriptor for the attachment id it stored as.
     *
     * @param array<string,FieldSchema> $schema
     * @param array<string,mixed>       $values
     *
     * @return array<string,mixed>|null null when a file could not be stored, with anything already
     *                                  stored for this submission removed again
     */
    private function storeUploads(array $schema, array $values): ?array
    {
        $storedIds = [];

        foreach ($schema as $name => $field) {
            if ($field->type !== 'file' || ! is_array($values[$name] ?? null)) {
                continue;
            }

            if ($this->attachments === null) {
                return null;
            }

            $result = $this->attachments->store($values[$name], FormUploads::contextFor($name));

            if (! $result->stored) {
                // A form with two file fields whose second upload fails must not leave the first
                // one on disk with nothing referring to it — that is personal data nobody can find
                // to delete (spec 081, FR-005).
                foreach ($storedIds as $id) {
                    $this->attachments->forget($id);
                }

                return null;
            }

            $storedIds[]   = $result->attachmentId;
            $values[$name] = $result->attachmentId;
        }

        return $values;
    }
}
