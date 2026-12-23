<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Submissions;

defined('ABSPATH') || exit;

/**
 * What a person reading one submission needs that the submission does not hold itself: who the
 * people in its history are, which version of the form it came through, and how long it is kept.
 */
interface SubmissionDetailContext
{
    /**
     * @param array<string,mixed> $record
     *
     * @return array{
     *     actors:array<string,string>,
     *     owner_names:array<string,string>,
     *     form_version:array{number:int,saved_at:string}|null,
     *     retention:array{days:int,due_at:string|null}
     * } `actors` holds each person of the history by their id, with '' for an account that is
     *   gone. `owner_names` holds each owner it names, as `type:key`.
     */
    public function of(array $record): array;
}
