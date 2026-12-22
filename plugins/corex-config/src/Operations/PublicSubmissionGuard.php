<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Operations;

defined('ABSPATH') || exit;

use Corex\Http\PublicSubmission;
use Corex\Http\PublicSubmissionPause;
use DateTimeImmutable;
use WP_Error;

/**
 * Closes public submissions while the site is in Maintenance (spec 112, User Story 3) or Forms
 * paused (spec 124, FR-004): one gate for both modes, so they cannot disagree about which endpoints
 * are closed.
 *
 * A REST route that declares {@see PublicSubmission::MARKER} is answered 503 with `Retry-After`,
 * before its permission callback and its handler run, so nothing is stored, mailed or counted
 * against a throttle. The answer carries the mode's code and message and no `errors` object, which
 * is how a form tells a refusal from a field it has to correct. Routes that do not declare it
 * (sign-in, password reset, every read, the Assistant's chat) are untouched, and so is every other
 * mode: Coming soon keeps its forms open (spec 101). Who passes is {@see PublicSubmissionPause}'s
 * answer.
 *
 * A Forms paused refusal also carries the paused panel (spec 124, FR-021), so a form whose page was
 * loaded before the pause draws the same panel a flow block draws in the form's place.
 */
final class PublicSubmissionGuard
{
    public function __construct(private readonly PublicSubmissionPause $pause)
    {
    }

    public function register(): void
    {
        add_filter('rest_request_before_callbacks', [$this, 'refuse'], 0, 2);
        add_filter('rest_request_after_callbacks', [$this, 'retryAfter'], 10, 1);
    }

    /**
     * @param mixed               $response What the REST server has so far: null, or an error.
     * @param array<string,mixed> $handler
     */
    public function refuse(mixed $response, array $handler): mixed
    {
        if (! PublicSubmission::isDeclaredBy($handler)) {
            return $response;
        }

        $mode = $this->pause->closedBy();
        if ($mode === null) {
            return $response;
        }

        $data = ['status' => 503];
        if ($mode === PublicSubmissionPause::FORMS_PAUSED) {
            $data['notice'] = $this->pause->pausedNotice(new DateTimeImmutable('now'));
        }

        return new WP_Error($this->pause->code($mode), $this->pause->message($mode), $data);
    }

    /**
     * The refusal leaves the REST server as a response carrying `Retry-After`, as the maintenance
     * page does; an error cannot carry a header. How long is the mode's own answer (FR-008).
     */
    public function retryAfter(mixed $response): mixed
    {
        $mode = $response instanceof WP_Error ? $this->refusedBy($response) : null;
        if ($mode === null) {
            return $response;
        }

        $answer = rest_convert_error_to_response($response);
        $answer->header('Retry-After', (string) $this->pause->retryAfter($mode, new DateTimeImmutable('now')));

        return $answer;
    }

    /** The mode whose refusal this error is, or null for any other error. */
    private function refusedBy(WP_Error $error): ?string
    {
        $data = $error->get_error_data();
        if (! is_array($data) || ($data['status'] ?? null) !== 503) {
            return null;
        }

        foreach ([PublicSubmissionPause::MAINTENANCE, PublicSubmissionPause::FORMS_PAUSED] as $mode) {
            if ($error->get_error_code() === $this->pause->code($mode)) {
                return $mode;
            }
        }

        return null;
    }
}
