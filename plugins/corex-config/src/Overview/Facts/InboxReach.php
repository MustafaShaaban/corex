<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Facts;

defined('ABSPATH') || exit;

use Corex\Config\Submissions\SubmissionAccessPolicy;
use Corex\Config\Submissions\SubmissionAccessScope;
use Corex\Multisite\PluginActivationInspector;

/**
 * Whether the person reading the Overview has an inbox, and which submissions are in it.
 *
 * It asks the policy the Inbox asks, so somebody who is given submissions without managing them
 * all has an inbox here too, of exactly those (spec 122, FR-013).
 */
final class InboxReach
{
    public const FORMS_PLUGIN = 'corex-forms/corex-forms.php';

    /** The forms add-on is off. */
    public const OFF = 'off';

    /** The forms add-on is on, and this person may not open the inbox. */
    public const HIDDEN = 'hidden';

    public const READY = 'ready';

    /** @var array<int,?SubmissionAccessScope> by person, asked once: it takes a question of the database */
    private array $scopes = [];

    public function __construct(
        private readonly SubmissionAccessPolicy $access,
        private readonly PluginActivationInspector $plugins,
    ) {
    }

    public function state(): string
    {
        if (! $this->plugins->isActive(self::FORMS_PLUGIN)) {
            return self::OFF;
        }

        return $this->scope() === null ? self::HIDDEN : self::READY;
    }

    public function scope(): ?SubmissionAccessScope
    {
        $person = get_current_user_id();
        if (! array_key_exists($person, $this->scopes)) {
            $this->scopes[$person] = $this->access->scopeFor($person);
        }

        return $this->scopes[$person];
    }
}
