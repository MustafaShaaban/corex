<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Operations;

defined('ABSPATH') || exit;

use Corex\Operations\OperationResult;

/**
 * The rules for changing the operations mode, in one place (spec 101).
 *
 * They lived inside {@see OperationsModeController::handle()} while the Operations screen was the
 * only way to change the mode. A command line that can change it too must be held to the same
 * confirmations and write the same history, and two copies of a rule is how one of them stops
 * being enforced. So the controller and the command both hand a {@see ModeChangeRequest} to this
 * service and report what comes back; neither decides anything.
 *
 * The rules:
 *
 * - an unknown mode is refused;
 * - a mode a lock does not allow is refused (spec 113);
 * - production is a launch: readiness is evaluated at submit, a clean site needs one typed phrase
 *   and a blocked one another, and {@see ProductionLaunchService} records what was overridden
 *   (spec 124, FR-005 and FR-006);
 * - a mode that needs an acknowledgement is not applied without one;
 * - applying the mode already declared changes nothing and is reported as such;
 * - leaving Coming soon, by any route, removes the preview link (spec 101, FR-012a).
 *
 * Capability and nonce are not here. They belong to whichever boundary received the request.
 */
final class ModeChangeService
{
    public function __construct(
        private readonly OperationsMode $modes,
        private readonly OperationsModeStore $store,
        private readonly ProductionReadinessSnapshotFactory $readiness,
        private readonly ProductionLaunchService $productionLaunch,
        private readonly PreviewAccess $preview,
    ) {
    }

    public function apply(ModeChangeRequest $request): ModeChangeResult
    {
        $before = $this->store->current();
        $result = $this->change($request);

        // Asked of the store, not inferred from the result: a launch reaches the store through
        // ProductionLaunchService and the other modes reach it directly, and what matters is
        // whether the site has in fact left the mode — by whichever route, and only if it has.
        // The link is not recorded as revoked: nobody revoked it. The mode change beside it in
        // the history is the record.
        if ($before === OperationsMode::COMING_SOON && $this->store->current() !== OperationsMode::COMING_SOON) {
            $this->preview->clear();
        }

        return $result;
    }

    private function change(ModeChangeRequest $request): ModeChangeResult
    {
        if (! $this->modes->isValid($request->mode)) {
            return ModeChangeResult::invalid();
        }

        if (! $this->store->allows($request->mode)) {
            return ModeChangeResult::locked($request->mode);
        }

        if ($request->mode === OperationsMode::PRODUCTION) {
            return $this->launchProduction($request);
        }

        if ($this->modes->requiresConfirmation($request->mode) && ! $request->acknowledged) {
            return ModeChangeResult::needsAcknowledgement($request->mode);
        }

        // Asked before applying, because `set()` deliberately makes a no-change indistinguishable
        // from a change in its return value — both answer "what is the mode now". The caller
        // needs the other answer: whether anything happened.
        $wasAlreadyInForce = $this->store->current() === $request->mode && $this->store->isDeclared();

        $applied = $this->store->set($request->mode, $request->actorId);

        if ($wasAlreadyInForce) {
            return ModeChangeResult::unchanged($applied);
        }

        return $this->kept($request->mode) ? ModeChangeResult::saved($applied) : ModeChangeResult::failed($request->mode);
    }

    private function launchProduction(ModeChangeRequest $request): ModeChangeResult
    {
        // A live site told to go live has nothing to launch, whatever its checks say today: a deploy
        // script that sets the mode on every run must not start failing when a check does.
        if ($this->store->current() === OperationsMode::PRODUCTION && $this->store->isDeclared()) {
            return ModeChangeResult::unchanged(OperationsMode::PRODUCTION);
        }

        // Evaluated at submit, and before the phrase is checked: the evaluation announces itself,
        // which is what lets the Notification Center reconcile readiness warnings, so a submit that
        // still owes the phrase refreshes them too.
        $snapshot = $this->readiness->fromCurrentSite($request->now);
        $blockers = $snapshot->blockers();
        $started  = self::unseen($blockers, $request->seenBlockers);

        if ($started !== [] || ($blockers !== [] && $request->phrase !== ProductionLaunchService::OVERRIDE_PHRASE)) {
            return ModeChangeResult::blocked(OperationsMode::PRODUCTION, $blockers, $started);
        }

        if ($request->phrase !== ProductionLaunchService::phraseFor($snapshot)) {
            return ModeChangeResult::needsPhrase(OperationsMode::PRODUCTION);
        }

        $preview = $this->productionLaunch->preview($snapshot, $request->actorId, $request->now);
        $result  = $this->productionLaunch->apply(new ProductionLaunchRequest(
            snapshot: $snapshot,
            actorId: $request->actorId,
            now: $request->now,
            override: new ProductionLaunchOverride($preview->confirmation, $request->phrase),
        ));

        if ($result->state !== OperationResult::STATE_COMPLETED) {
            return ModeChangeResult::blocked(OperationsMode::PRODUCTION, $blockers);
        }

        return $this->kept(OperationsMode::PRODUCTION)
            ? ModeChangeResult::saved(OperationsMode::PRODUCTION, $blockers)
            : ModeChangeResult::failed(OperationsMode::PRODUCTION);
    }

    /** Whether the site is now in the mode, asked of the store: a write WordPress refused changed nothing. */
    private function kept(string $mode): bool
    {
        return $this->store->isDeclared() && $this->store->current() === $mode;
    }

    /**
     * The blockers the person was not shown. Agreeing to skip one check is not agreeing to skip
     * another that started to fail while they were typing.
     *
     * @param list<array{key:string,label:string,url:string}> $blockers
     * @param list<string>|null                               $seen
     *
     * @return list<array{key:string,label:string,url:string}>
     */
    private static function unseen(array $blockers, ?array $seen): array
    {
        if ($seen === null) {
            return [];
        }

        return array_values(array_filter(
            $blockers,
            static fn (array $blocker): bool => ! in_array($blocker['key'], $seen, true),
        ));
    }
}
