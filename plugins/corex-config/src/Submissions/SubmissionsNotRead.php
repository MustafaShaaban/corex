<?php

declare(strict_types=1);

namespace Corex\Config\Submissions;

defined('ABSPATH') || exit;

use RuntimeException;

/** The database refused a question about submissions, which is not the same as there being none. */
final class SubmissionsNotRead extends RuntimeException
{
}
