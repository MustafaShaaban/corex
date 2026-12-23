<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Submissions;

defined('ABSPATH') || exit;

use Corex\Http\Middleware\Middleware;
use Corex\Http\Middleware\MiddlewareResolver;
use Corex\Http\Middleware\Pipeline;
use Corex\Http\Middleware\Request;
use Corex\Http\Middleware\Response;
use Corex\Http\Middleware\SanitizeMiddleware;
use Corex\Http\ResponseEnvelope;
use DomainException;
use InvalidArgumentException;
use WP_Error;
use WP_REST_Request;
use WP_REST_Response;

/**
 * Applies the shared nonce pipeline and canonical envelopes to Inbox REST actions.
 */
final readonly class SubmissionRestGateway
{
    public function __construct(
        private Pipeline $pipeline,
        private MiddlewareResolver $middleware,
        private SubmissionAccessPolicy $access,
    ) {
    }

    /**
     * What every Inbox route asks before a handler runs: may this person manage submissions at all.
     *
     * The handlers ask again, and ask more: which submissions, and with a nonce for a change. This
     * is here so the route says it is guarded. Registered open, it was refused to the same people
     * and listed as public.
     */
    public function permits(): true|WP_Error
    {
        return $this->access->scopeFor(get_current_user_id()) === null
            ? new WP_Error('forbidden', $this->refusal(), ['status' => 403])
            : true;
    }

    /** @param callable(Request):Response $handler */
    public function read(WP_REST_Request $request, callable $handler): WP_REST_Response
    {
        return $this->authorized($request, $handler, []);
    }

    /** @param array<string,callable|string> $shape @param callable(Request):Response $handler */
    public function mutate(WP_REST_Request $request, array $shape, callable $handler): WP_REST_Response
    {
        return $this->authorized($request, $handler, [
            ...$this->middleware->resolveAll(['nonce']),
            new SanitizeMiddleware($shape),
        ]);
    }

    /** @param callable(Request):Response $handler @param list<Middleware> $middleware */
    private function authorized(WP_REST_Request $request, callable $handler, array $middleware): WP_REST_Response
    {
        if ($this->access->scopeFor(get_current_user_id()) === null) {
            return $this->toRest(Response::reject($this->refusal(), 403));
        }
        $safe = new Request(
            method: $request->get_method(),
            input: $this->payload($request),
            nonce: (string) $request->get_header('X-WP-Nonce'),
            nonceAction: 'wp_rest',
        );
        $domainHandler = fn (Request $input): Response => $this->domainResponse($handler, $input);

        return $this->toRest($this->pipeline->run($safe, $domainHandler, ...$middleware));
    }

    private function refusal(): string
    {
        return __('You cannot manage submissions.', 'corex');
    }

    /** @param callable(Request):Response $handler */
    private function domainResponse(callable $handler, Request $request): Response
    {
        try {
            return $handler($request);
        } catch (DomainException $exception) {
            $message = strtolower($exception->getMessage());
            $status = match (true) {
                // A refusal that says its own status can be worded in any language.
                in_array($exception->getCode(), [403, 404, 409], true) => $exception->getCode(),
                str_contains($message, 'may not') => 403,
                // Before "in the trash": "not found in the trash" is something that is not there.
                str_contains($message, 'not found'), str_contains($message, 'unavailable') => 404,
                str_contains($message, 'changed'), str_contains($message, 'in the trash') => 409,
                default => 422,
            };

            return Response::reject($exception->getMessage(), $status);
        } catch (InvalidArgumentException $exception) {
            return Response::reject($exception->getMessage(), 422);
        } catch (SubmissionsNotRead) {
            return Response::reject(__('The submissions could not be read. Try again in a moment.', 'corex'), 500);
        }
    }

    private function toRest(Response $response): WP_REST_Response
    {
        if ($response->isOk()) {
            return new WP_REST_Response(ResponseEnvelope::success((array) $response->value)->toArray(), $response->status);
        }

        $code = match ($response->status) {
            403 => 'forbidden',
            409 => 'submission_conflict',
            404 => 'submission_not_found',
            422 => 'submission_invalid',
            default => 'submission_error',
        };

        return new WP_REST_Response(ResponseEnvelope::error($code, $response->reason)->toArray(), $response->status);
    }

    /** @return array<string,mixed> */
    private function payload(WP_REST_Request $request): array
    {
        $json = $request->get_json_params();

        return is_array($json) && $json !== [] ? $json : (array) $request->get_body_params();
    }
}
