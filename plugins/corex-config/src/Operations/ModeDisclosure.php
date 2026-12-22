<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Operations;

defined('ABSPATH') || exit;

/**
 * What a proposed operations mode actually asks of the operator (spec 077, FR-006/FR-007).
 *
 * One answer, three consumers: the server renders the block this describes, the client swaps
 * between blocks using the same description, and the controller validates against it. Before this,
 * the form rendered *every* confirmation for *every* mode: a site in Development still showed the
 * "Type PRODUCTION" field and the "I understand maintenance affects real visitors" checkbox. Being
 * asked to acknowledge consequences that cannot occur teaches an operator that confirmations are
 * noise, which is the lesson that makes them dangerous when they are real.
 *
 * Deliberately a pure description. It evaluates no readiness, checks no capability and reads no
 * option, so the same object answers identically on the server, in a unit test with no WordPress
 * booted, and for a mode the site is merely *considering*. Readiness and capability are decided by
 * the services that own them; this only says which questions belong to which mode.
 *
 * `OperationsMode::requiresConfirmation()` already knew that production and maintenance need a
 * confirmation. What it could not say is **which** confirmation, and that distinction is the whole
 * defect: two different questions had collapsed into one boolean, so both fields were rendered
 * whenever either applied.
 */
final class ModeDisclosure
{
    /** A typed phrase, because going live is not something to agree to by reflex. */
    public const CONFIRM_PHRASE = 'phrase';

    /** A ticked acknowledgement, because the consequence is immediate and visible to strangers. */
    public const CONFIRM_ACKNOWLEDGEMENT = 'acknowledgement';

    /** Nothing to confirm. Changing to this mode harms nobody. */
    public const CONFIRM_NONE = 'none';

    public function __construct(private readonly OperationsMode $modes)
    {
    }

    /**
     * Which confirmation this mode requires: the question, not merely whether there is one.
     */
    public function confirmationFor(string $mode): string
    {
        return match ($this->modes->normalize($mode)) {
            OperationsMode::PRODUCTION  => self::CONFIRM_PHRASE,
            OperationsMode::MAINTENANCE,
            OperationsMode::COMING_SOON,
            OperationsMode::FORMS_PAUSED => self::CONFIRM_ACKNOWLEDGEMENT,
            default                     => self::CONFIRM_NONE,
        };
    }

    public function requiresPhrase(string $mode): bool
    {
        return $this->confirmationFor($mode) === self::CONFIRM_PHRASE;
    }

    public function requiresAcknowledgement(string $mode): bool
    {
        return $this->confirmationFor($mode) === self::CONFIRM_ACKNOWLEDGEMENT;
    }

    /**
     * What this mode means, in the operator's terms, and what it is fair to warn them about.
     *
     * Every line is something the code actually does. The maintenance lines in particular are
     * verifiable against {@see MaintenanceGuard}: anonymous front-end visitors get a 503 with a
     * `Retry-After`, and admin, cron, AJAX and REST contexts are never intercepted. The coming-soon
     * lines are the rows of {@see ComingSoonDecision}, in the operator's words.
     *
     * `summary` is the sentence of the mode's card ({@see OperationsMode::describe()}), and
     * `consequences` what a switch means beyond it: what the operator is agreeing to.
     *
     * @return array{
     *     mode: string,
     *     confirmation: string,
     *     summary: string,
     *     consequences: list<string>
     * }
     */
    public function describe(string $mode): array
    {
        $mode = $this->modes->normalize($mode);

        return [
            'mode'         => $mode,
            'confirmation' => $this->confirmationFor($mode),
            'summary'      => $this->modes->describe($mode)['detail'],
            'consequences' => $this->consequences($mode),
        ];
    }

    /**
     * The description of every mode the chooser offers ({@see OperationsMode::offered()}), for the
     * renderer that draws all of them and hides the inactive ones.
     *
     * @return list<array{mode:string,confirmation:string,summary:string,consequences:list<string>}>
     */
    public function describeAll(): array
    {
        return array_map(
            fn (string $mode): array => $this->describe($mode),
            $this->modes->offered(),
        );
    }

    /**
     * The sentence the operator ticks: what will happen to visitors, in the operator's own voice.
     * '' for a mode that asks for no tick.
     */
    public function acknowledgement(string $mode): string
    {
        return match ($mode) {
            OperationsMode::COMING_SOON  => __('I understand visitors will see the coming-soon page instead of the site.', 'corex'),
            OperationsMode::FORMS_PAUSED => __('I understand every form will refuse visitors.', 'corex'),
            OperationsMode::MAINTENANCE  => __('I understand visitors will see the maintenance page instead of the site.', 'corex'),
            default                      => '',
        };
    }

    /**
     * @return list<string>
     */
    private function consequences(string $mode): array
    {
        $refused = __('Forms, newsletter sign-ups, booking requests, job applications and registration are refused. Nothing is stored or emailed.', 'corex');

        return match ($mode) {
            OperationsMode::STAGING => $this->modes->cautions($mode),
            OperationsMode::PRODUCTION => [
                __('The change is recorded in the history with your name.', 'corex'),
            ],
            OperationsMode::COMING_SOON => [
                __('Every other address sends visitors to the coming-soon page.', 'corex'),
                ...$this->modes->cautions($mode),
            ],
            OperationsMode::FORMS_PAUSED => [
                $refused,
                __('Sign-in, password reset and WordPress comments keep working. A signed-in administrator can still submit.', 'corex'),
            ],
            OperationsMode::MAINTENANCE => [
                $refused,
                __('The admin, sign-in and password reset stay open.', 'corex'),
            ],
            default => [],
        };
    }
}
