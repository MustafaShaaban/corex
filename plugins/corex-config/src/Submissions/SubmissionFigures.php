<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Submissions;

defined('ABSPATH') || exit;

/**
 * Submissions counted for the Overview (spec 133, user story 2): counts alone, which read no
 * submission. Each counts within a person's scope and leaves out tests, the trash and spam.
 *
 * Days are the site's own, as `Y-m-d`: `$from` is in the count and `$before` is not.
 */
interface SubmissionFigures
{
    /** @return array<string,int> by day, oldest first; a day that had none is left out */
    public function countByDay(SubmissionAccessScope $scope, string $from, string $before, string $form = ''): array;

    /** @return array<string,int> by the form's slug, most first; '' for a submission that names no form */
    public function countByForm(SubmissionAccessScope $scope, string $from, string $before): array;

    /**
     * The open submissions that arrived before a moment, and how many of those nobody owns.
     *
     * @param string $before the site's own time, as `Y-m-d H:i:s`
     *
     * @return array{total:int,unowned:int}
     */
    public function countWaiting(SubmissionAccessScope $scope, string $before): array;

    /**
     * What tells whether days are recorded whole: the day of the oldest submission kept, the trash
     * included, and how many of those since `$from` are in the trash.
     *
     * @return array{first:string|null,trashed:int}
     */
    public function kept(SubmissionAccessScope $scope, string $from, string $form = ''): array;
}
