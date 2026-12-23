<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Submissions;

defined('ABSPATH') || exit;

/**
 * Who owns the submissions a person can see, so the inbox offers to filter by those owners and by
 * nobody else (spec 133, US-INB-01).
 */
interface SubmissionOwnerReader
{
    /** @return list<array{type:string,key:string}> each user, team and role that owns at least one */
    public function ownersIn(SubmissionAccessScope $scope): array;
}
