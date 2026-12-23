<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Submissions;

defined('ABSPATH') || exit;

use Corex\Http\Middleware\Request;
use Corex\Http\Middleware\Response;
use Corex\Http\RouteParam;
use Corex\Mail\SubjectLine;
use DomainException;
use WP_REST_Request;
use WP_REST_Response;

/**
 * Thin REST boundary for the complete permission-scoped Submissions Inbox.
 */
final readonly class SubmissionsController
{
    public function __construct(
        private SubmissionControllerServices $services,
        private SubmissionRestGateway $gateway,
    ) {
    }

    public function register(): void
    {
        $this->route('/submissions', 'GET', 'index');
        $this->route('/submissions', 'POST', 'createExport');
        $this->route('/submissions/(?P<id>\d+)', 'GET', 'show');
        $this->route('/submissions/(?P<id>\d+)', 'PATCH', 'update');
        $this->route('/submissions/(?P<id>\d+)/notes', 'POST', 'addNote');
        $this->route('/submissions/(?P<id>\d+)/reply', 'POST', 'reply');
        $this->route('/submissions/(?P<id>\d+)/reply/preview', 'POST', 'previewReply');
        $this->route('/submissions/(?P<id>\d+)/reply/draft', 'POST', 'keepReplyDraft');
        $this->route('/submissions/(?P<id>\d+)/reply/draft', 'DELETE', 'discardReplyDraft');
        $this->route('/submissions/(?P<id>\d+)/replies/(?P<reply>[0-9a-f-]{36})/send', 'POST', 'sendReplyAgain');
        $this->route('/submissions/(?P<id>\d+)/resend', 'POST', 'resend');
        $this->route('/submissions/(?P<id>\d+)/email-log', 'GET', 'emailLog');
        $this->route('/submissions/(?P<id>\d+)', 'DELETE', 'destroy');
        $this->route('/submissions/(?P<id>\d+)/trash', 'POST', 'trash');
        $this->route('/submissions/(?P<id>\d+)/restore', 'POST', 'restore');
        $this->route('/submissions/(?P<id>\d+)/anonymize', 'POST', 'anonymize');
        $this->route('/submissions/bulk/preview', 'POST', 'bulkPreview');
        $this->route('/submissions/bulk/apply', 'POST', 'bulkApply');
        $this->route('/submissions/exports', 'GET', 'exports');
        $this->route('/submissions/exports', 'POST', 'createExport');
        $this->route('/submissions/exports/preview', 'POST', 'previewExport');
        $this->route('/submissions/exports/(?P<export>\d+)/advance', 'POST', 'advanceExport');
        $this->route('/submissions/exports/(?P<export>\d+)/download', 'GET', 'downloadExport');
        $this->route('/submissions/exports/(?P<export>\d+)', 'DELETE', 'deleteExport');
    }

    public function index(WP_REST_Request $request): WP_REST_Response
    {
        return $this->gateway->read($request, fn (): Response => Response::ok(
            $this->services->inbox->page(get_current_user_id(), SubmissionInboxQuery::from($request->get_params())),
        ));
    }

    public function show(WP_REST_Request $request): WP_REST_Response
    {
        return $this->gateway->read($request, function () use ($request): Response {
            $record = $this->services->queries->detail(get_current_user_id(), RouteParam::int($request));
            if ($record === null) {
                throw new DomainException(__('Submission was not found.', 'corex'));
            }
            // Each email named by what it is, and whether it can be sent again (spec 112, FR-033).
            if (isset($record['related_emails']['bindings'])) {
                $record['related_emails']['bindings'] = $this->services->email->describe($record);
            }

            $record['assignable'] = $this->services->inbox->ownersToGive(get_current_user_id());

            return Response::ok(['submission' => $record]);
        });
    }

    /** Move one submission to the trash (spec 105). Several go through the bulk routes. */
    public function trash(WP_REST_Request $request): WP_REST_Response
    {
        return $this->gateway->mutate($request, ['expected_updated_at' => 'sanitize_text_field'], function (Request $safe) use ($request): Response {
            $id = RouteParam::int($request);
            $this->services->trash->trash($this->scope(), [$id => (string) ($safe->input['expected_updated_at'] ?? '')]);

            return Response::ok(['trashed' => [$id]]);
        });
    }

    /**
     * Delete one trashed submission for good (spec 105, US2). Several go through the bulk routes.
     */
    public function destroy(WP_REST_Request $request): WP_REST_Response
    {
        return $this->gateway->mutate($request, [], function () use ($request): Response {
            $id = RouteParam::int($request);
            $result = $this->services->trash->delete($this->scope(), [$id]);
            if ($result['failed'] !== []) {
                throw new DomainException($this->notDeleted($result['failed'][0]['reason']));
            }

            return Response::ok(['deleted' => $result['deleted']]);
        });
    }

    public function restore(WP_REST_Request $request): WP_REST_Response
    {
        return $this->gateway->mutate($request, [], function () use ($request): Response {
            $id = RouteParam::int($request);
            $this->services->trash->restore($this->scope(), [$id]);

            return Response::ok(['restored' => [$id]]);
        });
    }

    /** Take the person out of one submission and leave the record of it (spec 133, FR-030). */
    public function anonymize(WP_REST_Request $request): WP_REST_Response
    {
        return $this->gateway->mutate($request, ['expected_updated_at' => 'sanitize_text_field'], function (Request $safe) use ($request): Response {
            $id = RouteParam::int($request);
            $this->refuseTrashed($this->scope(), $id);
            $run = $this->services->anonymizer->anonymizeOne($this->scope(), $id, (string) ($safe->input['expected_updated_at'] ?? ''));
            if ($run->applied !== 1 && $run->leftForAFile === 0) {
                throw new DomainException(__('The submission could not be anonymized. Try again.', 'corex'));
            }
            if ($run->applied !== 1) {
                throw new DomainException(__('A file uploaded with this submission could not be removed, so the submission was not anonymized. The site’s host can remove the file.', 'corex'));
            }

            return Response::ok(['anonymized' => [$id]]);
        });
    }

    public function update(WP_REST_Request $request): WP_REST_Response
    {
        return $this->gateway->mutate($request, $this->updateShape(), function (Request $safe) use ($request): Response {
            $scope = $this->scope();
            $id = RouteParam::int($request);
            $this->refuseTrashed($scope, $id);
            $expected = (string) ($safe->input['expected_updated_at'] ?? '');
            $record = null;
            if (($safe->input['status'] ?? '') !== '') {
                $record = $this->services->workflow->changeStatus($scope, $id, (string) $safe->input['status'], $expected);
                $expected = (string) $record['updated_at'];
            }
            if ((bool) ($safe->input['mark_read'] ?? false)) {
                $record = $this->services->workflow->markRead($scope, $id, $expected);
                $expected = (string) $record['updated_at'];
            }
            if ((bool) ($safe->input['mark_unread'] ?? false)) {
                $record = $this->services->workflow->markUnread($scope, $id, $expected);
                $expected = (string) $record['updated_at'];
            }
            if (($safe->input['owner_type'] ?? '') !== '') {
                $record = $this->services->workflow->assign($scope, $id, new SubmissionAssignment(
                    (string) $safe->input['owner_type'],
                    (string) ($safe->input['owner_key'] ?? ''),
                ), $expected);
            }
            if ($record === null) {
                throw new DomainException(__('No submission workflow change was requested.', 'corex'));
            }

            return Response::ok(['submission' => $record]);
        });
    }

    public function addNote(WP_REST_Request $request): WP_REST_Response
    {
        return $this->gateway->mutate($request, [
            'body' => 'sanitize_textarea_field',
            'visibility' => 'sanitize_key',
        ], fn (Request $safe): Response => Response::ok(['note' => $this->services->workflow->addNote(
            $this->scope(),
            $this->changeable($request),
            (string) ($safe->input['body'] ?? ''),
            (string) ($safe->input['visibility'] ?? 'corex-team'),
        )]));
    }

    public function reply(WP_REST_Request $request): WP_REST_Response
    {
        return $this->gateway->mutate($request, $this->replyShape(), function (Request $safe) use ($request): Response {
            $sent = $this->services->email->reply(
                $this->scope(),
                $this->changeable($request),
                $this->written($safe),
                // Under the emails the person already has, or as a new one. A request that
                // does not say is one from before there was a choice: a new email.
                ($safe->input['thread'] ?? '') === 'conversation',
            );

            return Response::ok(['result' => $sent->result->toArray(), 'recorded' => $sent->recorded]);
        });
    }

    /**
     * Sends a reply that did not go another time, as it was written (spec 106, FR-022). The
     * request names the reply and carries nothing else: what is sent is what is kept.
     */
    public function sendReplyAgain(WP_REST_Request $request): WP_REST_Response
    {
        return $this->gateway->mutate($request, [], function () use ($request): Response {
            $sent = $this->services->email->sendAgain(
                $this->scope(),
                $this->changeable($request),
                // From the path, which a body or a query string cannot answer for.
                RouteParam::string($request, 'reply'),
            );

            return Response::ok([
                'result' => $sent->result->toArray(),
                'recorded' => $sent->recorded,
                'draft_ended' => $sent->draftEnded,
            ]);
        });
    }

    /**
     * The email a reply would be sent as (spec 106, FR-005). It sends nothing and keeps nothing
     * of the reply. The subject is answered as it would be sent: as typed, but for a line break
     * or a length no subject has ({@see SubjectLine}).
     */
    public function previewReply(WP_REST_Request $request): WP_REST_Response
    {
        return $this->gateway->mutate($request, $this->replyShape(), function (Request $safe) use ($request): Response {
            $reply = $this->written($safe);
            $email = $this->services->email->preview($this->scope(), $this->changeable($request), $reply);

            return Response::ok(['preview' => ['subject' => $reply->subject] + $email]);
        });
    }

    /**
     * Writes down the reply somebody has begun, for them alone (spec 106, FR-006). Either
     * half may be missing: it is not a reply yet. With neither, there is nothing to keep.
     */
    public function keepReplyDraft(WP_REST_Request $request): WP_REST_Response
    {
        return $this->gateway->mutate($request, $this->replyShape(), function (Request $safe) use ($request): Response {
            // Reduced, it would be nothing, and nothing is what discards a draft: the one
            // already kept would be removed for a message that was only too long.
            if (ReplyBody::isTooLong($request->get_param('body'))) {
                throw new DomainException(__('This message is too long to keep as a draft.', 'corex'));
            }

            return Response::ok(['draft' => $this->services->drafts->keep(
                $this->scope(),
                $this->changeable($request),
                (string) ($safe->input['subject'] ?? ''),
                (string) ($safe->input['body'] ?? ''),
                (string) ($safe->input['thread'] ?? ''),
            )]);
        });
    }

    public function discardReplyDraft(WP_REST_Request $request): WP_REST_Response
    {
        return $this->gateway->mutate($request, [], function () use ($request): Response {
            $this->services->drafts->discard($this->scope(), $this->changeable($request));

            return Response::ok(['draft' => null]);
        });
    }

    public function resend(WP_REST_Request $request): WP_REST_Response
    {
        return $this->gateway->mutate($request, ['attempt_id' => 'sanitize_text_field'], function (Request $safe) use ($request): Response {
            $resent = $this->services->email->resend(
                $this->scope(),
                $this->changeable($request),
                (string) ($safe->input['attempt_id'] ?? ''),
            );

            // Who it went to, in full, for the person handling the submission (spec 112, FR-034).
            return Response::ok([
                'result' => $resent->result->toArray(),
                'recipients' => $resent->recipients,
                'basis' => $resent->basis,
            ]);
        });
    }

    public function emailLog(WP_REST_Request $request): WP_REST_Response
    {
        return $this->gateway->read($request, fn (): Response => Response::ok(['log' => $this->services->email->log(
            $this->scope(),
            RouteParam::int($request),
            sanitize_text_field((string) $request->get_param('attempt_id')),
        )]));
    }

    public function bulkPreview(WP_REST_Request $request): WP_REST_Response
    {
        return $this->gateway->mutate($request, $this->bulkShape(), fn (Request $safe): Response => Response::ok([
            'preview' => $this->previewArray($this->services->bulk->preview(
                $this->scope(),
                (string) ($safe->input['action'] ?? ''),
                (array) ($safe->input['submission_ids'] ?? []),
                (array) ($safe->input['parameters'] ?? []),
            )),
        ]));
    }

    public function bulkApply(WP_REST_Request $request): WP_REST_Response
    {
        return $this->gateway->mutate($request, ['token' => 'sanitize_text_field'], fn (Request $safe): Response =>
            Response::ok(['result' => $this->services->bulk->apply(
                $this->scope(),
                (string) ($safe->input['token'] ?? ''),
            )]));
    }

    public function createExport(WP_REST_Request $request): WP_REST_Response
    {
        return $this->gateway->mutate($request, $this->exportShape(), fn (Request $safe): Response => Response::ok([
            'export' => $this->services->exports->request(
                $this->scope(),
                SubmissionExportRequest::from($safe->input),
            )->toArray(),
        ]));
    }

    public function exports(WP_REST_Request $request): WP_REST_Response
    {
        return $this->gateway->read($request, fn (): Response => Response::ok([
            'exports' => $this->services->exportHistory->entries($this->scope()),
        ]));
    }

    public function previewExport(WP_REST_Request $request): WP_REST_Response
    {
        return $this->gateway->mutate($request, $this->exportShape(), fn (Request $safe): Response => Response::ok([
            'counts' => $this->services->exports->preview(
                $this->scope(),
                (array) ($safe->input['selected_ids'] ?? []),
                (array) ($safe->input['query'] ?? []),
                (bool) ($safe->input['include_test'] ?? false),
            ),
            // The dialog offers the columns that hold personal data only to somebody who may
            // export it. The export itself refuses them regardless.
            'permissions' => ['personal_data' => $this->scope()->canExportPersonalData],
            // A format is offered only where it can be written, with the most a PDF holds.
            'formats' => $this->services->exportFormats->describe(),
        ]));
    }

    public function advanceExport(WP_REST_Request $request): WP_REST_Response
    {
        return $this->gateway->mutate($request, [], fn (): Response => Response::ok([
            'progress' => $this->services->exports->advance($this->scope(), RouteParam::int($request, 'export')),
        ]));
    }

    public function deleteExport(WP_REST_Request $request): WP_REST_Response
    {
        return $this->gateway->mutate($request, [], function () use ($request): Response {
            $this->services->exportHistory->delete($this->scope(), RouteParam::int($request, 'export'));

            return Response::ok(['exports' => $this->services->exportHistory->entries($this->scope())]);
        });
    }

    public function downloadExport(WP_REST_Request $request): WP_REST_Response
    {
        return $this->gateway->read($request, fn (): Response => Response::ok([
            'artifact' => $this->artifact(
                $this->services->exportHistory->download($this->scope(), RouteParam::int($request, 'export')),
            ),
        ]));
    }

    /**
     * An export as the screen saves it: named for the site, with its bytes.
     *
     * The bytes travel base64 inside the JSON answer, because an archive is not text. An export
     * made before files were kept on disk has only its CSV text, and is sent as that.
     *
     * @param array{name:string,content_type:string,path:?string,csv:?string} $download
     *
     * @return array{filename:string,content_type:string,base64?:string,csv?:string}
     */
    private function artifact(array $download): array
    {
        $artifact = [
            'filename' => sanitize_file_name(sanitize_title(get_bloginfo('name')) . '-' . $download['name']),
            'content_type' => $download['content_type'],
        ];

        if ($download['path'] === null) {
            return $artifact + ['csv' => (string) $download['csv']];
        }

        // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- a local file CoreX wrote, in its protected directory.
        $bytes = is_file($download['path']) ? file_get_contents($download['path']) : false;
        if ($bytes === false) {
            throw new DomainException(__('The exported file is no longer on the server.', 'corex'));
        }

        // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode -- carrying a file's bytes in a JSON answer.
        return $artifact + ['base64' => base64_encode($bytes)];
    }

    /**
     * A trashed submission can be read and nothing else, and says so (FR-006). Without this the
     * change is refused as "unavailable", which is true of a submission that never existed too.
     */
    private function refuseTrashed(SubmissionAccessScope $scope, int $id): void
    {
        if ($this->services->trash->trashed($scope, $id) !== null) {
            throw new DomainException(__('This submission is in the trash. Restore it to change it.', 'corex'));
        }
    }

    /** Why a submission was not deleted, in words. */
    private function notDeleted(string $reason): string
    {
        return $reason === SubmissionTrashService::FILE_REMAINS
            ? __('A file uploaded with this submission could not be removed, so the submission was not deleted.', 'corex')
            : __('Submission was not found in the trash.', 'corex');
    }

    /** The id a change is asked for, once it is known not to be in the trash. */
    private function changeable(WP_REST_Request $request): int
    {
        $id = RouteParam::int($request);
        $this->refuseTrashed($this->scope(), $id);

        return $id;
    }

    private function scope(): SubmissionAccessScope
    {
        return $this->services->access->scopeFor(get_current_user_id())
            ?? throw new DomainException(__('You cannot manage submissions.', 'corex'));
    }

    /**
     * What a reply is posted as: for sending, for previewing and for keeping as a draft alike,
     * so that a draft gives back what would be sent. Its subject is kept as it was typed, on
     * one line: it is an email's header and not markup, and cleaned as a form's text
     * "Price <500 EGP" reached the customer as "Price &lt;500 EGP".
     *
     * @return array<string,callable|string>
     */
    private function replyShape(): array
    {
        return [
            'subject' => [SubjectLine::class, 'of'],
            // To a reply's own formatting, which is narrower than a post's (spec 106, FR-004).
            'body' => [ReplyBody::class, 'reduce'],
            // `conversation` or `new` (FR-039). A preview is the same email either way.
            'thread' => 'sanitize_key',
        ];
    }

    private function written(Request $safe): SubmissionReply
    {
        return new SubmissionReply((string) ($safe->input['subject'] ?? ''), (string) ($safe->input['body'] ?? ''));
    }

    /** @return array<string,callable|string> */
    private function updateShape(): array
    {
        return [
            'status' => 'sanitize_key',
            'mark_read' => 'rest_sanitize_boolean',
            'mark_unread' => 'rest_sanitize_boolean',
            'owner_type' => 'sanitize_key',
            'owner_key' => 'sanitize_key',
            'expected_updated_at' => 'sanitize_text_field',
        ];
    }

    /** @return array<string,callable|string> */
    private function bulkShape(): array
    {
        return [
            'action' => 'sanitize_key',
            'submission_ids' => $this->integerList(...),
            'parameters' => $this->parameters(...),
        ];
    }

    /** @return array<string,callable|string> */
    private function exportShape(): array
    {
        return [
            'scope' => 'sanitize_key',
            'selected_ids' => $this->integerList(...),
            'columns' => $this->columnList(...),
            'query' => $this->query(...),
            'include_test' => 'rest_sanitize_boolean',
            'personal_data_acknowledged' => 'rest_sanitize_boolean',
            'format' => 'sanitize_key',
            'separator' => 'sanitize_key',
        ];
    }

    /** @return list<int> */
    private function integerList(mixed $value): array
    {
        return array_values(array_filter(array_map('absint', is_array($value) ? $value : [])));
    }

    /**
     * Column names, which may name one answer as `answer:<key>`. `sanitize_key()` would drop the
     * colon and turn that into a column nobody asked for.
     *
     * @return list<string>
     */
    private function columnList(mixed $value): array
    {
        return array_values(array_filter(array_map(
            static fn (mixed $column): string => (string) preg_replace('/[^A-Za-z0-9_:\-]/', '', (string) $column),
            is_array($value) ? $value : [],
        )));
    }

    /** @return array<string,string> */
    private function parameters(mixed $value): array
    {
        $value = is_array($value) ? $value : [];

        return [
            'owner_type' => sanitize_key((string) ($value['owner_type'] ?? '')),
            'owner_key' => sanitize_key((string) ($value['owner_key'] ?? '')),
        ];
    }

    /** @return array<string,mixed> */
    private function query(mixed $value): array
    {
        $value = is_array($value) ? $value : [];

        return [
            'search' => sanitize_text_field((string) ($value['search'] ?? '')),
            // Not absint(): `flow` may be `slug:<form-slug>` for a form registered in code, and
            // absint() would flatten that to 0 — so a filtered export would quietly cover every
            // form instead of the one that was chosen. SubmissionInboxQuery validates both shapes.
            'flow' => $this->flowFilter($value['flow'] ?? 0),
            'status' => sanitize_key((string) ($value['status'] ?? '')),
            'owner' => sanitize_text_field((string) ($value['owner'] ?? '')),
            'date_from' => sanitize_text_field((string) ($value['date_from'] ?? '')),
            'date_to' => sanitize_text_field((string) ($value['date_to'] ?? '')),
        ];
    }

    /** Either a flow id or `slug:<form-slug>`; anything else narrows to nothing. */
    private function flowFilter(mixed $value): string
    {
        $value = trim((string) (is_scalar($value) ? $value : ''));

        if (str_starts_with($value, SubmissionInboxQuery::SLUG_PREFIX)) {
            return SubmissionInboxQuery::SLUG_PREFIX
                . sanitize_key(substr($value, strlen(SubmissionInboxQuery::SLUG_PREFIX)));
        }

        return (string) absint($value);
    }

    /** @return array<string,mixed> */
    private function previewArray(SubmissionBulkPreview $preview): array
    {
        return [
            'token' => $preview->token,
            'action' => $preview->action,
            'submission_ids' => $preview->submissionIds,
            'parameters' => $preview->parameters,
            'count' => $preview->count(),
            'expires_at' => $preview->expiresAt,
        ];
    }

    private function route(string $path, string $method, string $callback): void
    {
        register_rest_route('corex/v1', $path, [
            'methods' => $method,
            'callback' => [$this, $callback],
            'permission_callback' => [$this->gateway, 'permits'],
            'args' => [
                'id' => ['sanitize_callback' => 'absint'],
                'export' => ['sanitize_callback' => 'absint'],
                'reply' => ['sanitize_callback' => 'sanitize_key'],
            ],
        ]);
    }
}
