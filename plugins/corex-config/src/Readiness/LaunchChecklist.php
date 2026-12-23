<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Readiness;

defined('ABSPATH') || exit;

use Corex\Config\Operations\OperationsMode;
use Corex\Config\Operations\ReadinessSnapshot;
use Corex\Config\Security\HardeningChecks;

/**
 * The launch checklist as every screen draws it (spec 118): the one readiness snapshot in its two
 * groups, each row with its state, the word and chip for it, what is missing, and a link to the fix
 * only while it is open. The counts are the same wherever they are shown: done over every check
 * that applies (US-OVR-01, US-SEC-09). Pure, so the Overview, Operations, the Dashboard widget and
 * the wizard's route cannot draw it two ways.
 *
 * It has two forms (spec 124, FR-018). {@see build()} is the launch gate's own answer and counts
 * every check in every mode. {@see forMode()} is the site's standing today: in Development and
 * Staging the checks that matter only on a live site are listed apart and counted nowhere.
 */
final class LaunchChecklist
{
    /** The group of the live-only checks, in the modes that come before going live. */
    public const GROUP_BEFORE_LIVE = 'before_live';

    private const GROUP_ORDER = [ReadinessSnapshot::GROUP_SECURITY, self::GROUP_BEFORE_LIVE, ReadinessSnapshot::GROUP_SITE];

    public function __construct(
        private readonly OperationsMode $modes = new OperationsMode(),
        private readonly HardeningChecks $hardening = new HardeningChecks(),
    ) {
    }

    /**
     * Every check, counted: what the launch gate says.
     *
     * @param string $mode The site's mode, which only words the live-only notes; '' leaves the
     *                     snapshot's words, as before the mode was passed.
     *
     * @return array{
     *   groups: list<array{key:string,title:string,done:int,total:int,count:string,rows:list<array<string,mixed>>}>,
     *   done: int,
     *   total: int,
     *   blocking: int,
     *   count: string,
     *   blockingText: string
     * }
     */
    public function build(ReadinessSnapshot $snapshot, string $voice, string $mode = ''): array
    {
        return $this->shape($snapshot, $this->rows($snapshot, $voice, $mode), $voice);
    }

    /**
     * The checks as they stand in this mode: {@see build()}, except that before going live the
     * live-only checks are in their own group, whose `count` is '' and which no count includes. What
     * is left to settle there is still its `total` less its `done`.
     *
     * @return array{
     *   groups: list<array{key:string,title:string,done:int,total:int,count:string,rows:list<array<string,mixed>>}>,
     *   done: int,
     *   total: int,
     *   blocking: int,
     *   count: string,
     *   blockingText: string
     * }
     */
    public function forMode(ReadinessSnapshot $snapshot, string $voice, string $mode): array
    {
        $rows = $this->rows($snapshot, $voice, $mode);

        if ($this->modes->comesBeforeLive($mode)) {
            $rows = array_map(
                static fn (array $row): array => HardeningChecks::isLiveOnly($row['key'])
                    ? ['group' => self::GROUP_BEFORE_LIVE] + $row
                    : $row,
                $rows,
            );
        }

        return $this->shape($snapshot, $rows, $voice);
    }

    /** @return list<array<string,mixed>> */
    private function rows(ReadinessSnapshot $snapshot, string $voice, string $mode): array
    {
        return array_map(fn (array $check): array => $this->row($check, $voice, $mode), $snapshot->checks());
    }

    /**
     * @param list<array<string,mixed>> $rows
     *
     * @return array<string,mixed>
     */
    private function shape(ReadinessSnapshot $snapshot, array $rows, string $voice): array
    {
        $groups = [];
        foreach (self::GROUP_ORDER as $key) {
            $members = array_values(array_filter($rows, static fn (array $row): bool => $row['group'] === $key));
            if ($members === []) {
                continue;
            }

            [$done, $total] = $this->tally($members);
            $groups[] = [
                'key'   => $key,
                'title' => ReadinessWords::group($key),
                'done'  => $done,
                'total' => $total,
                'count' => $key === self::GROUP_BEFORE_LIVE ? '' : ReadinessWords::count($done, $total, $voice),
                'rows'  => $members,
            ];
        }

        [$done, $total] = $this->tally(array_filter(
            $rows,
            static fn (array $row): bool => $row['group'] !== self::GROUP_BEFORE_LIVE,
        ));
        $blocking = count($snapshot->blockingKeys());

        return [
            'groups'       => $groups,
            'done'         => $done,
            'total'        => $total,
            'blocking'     => $blocking,
            'count'        => ReadinessWords::count($done, $total, $voice),
            'blockingText' => ReadinessWords::blocking($blocking),
        ];
    }

    /**
     * @param array{key:string,group:string,label:string,state:string,summary:string,resolution_url:string} $check
     *
     * @return array{key:string,group:string,label:string,state:string,chip:string,word:string,note:string,href:string,blocks:bool}
     */
    private function row(array $check, string $voice, string $mode): array
    {
        $open = $check['state'] !== ReadinessSnapshot::PASS;

        return [
            'key'    => $check['key'],
            'group'  => $check['group'],
            'label'  => $check['label'],
            'state'  => $check['state'],
            'chip'   => ReadinessWords::chip($check['state']),
            'word'   => ReadinessWords::state($check['state'], $voice),
            'note'   => $this->note($check, $mode),
            // A done row is not a link (US-OVR-02): there is nothing to fix.
            'href'   => $open ? $check['resolution_url'] : '',
            'blocks' => $check['state'] === ReadinessSnapshot::BLOCKING,
        ];
    }

    /**
     * The check's own words, or the ones a live-only check has before the site is live. A check that
     * could not be read says so in every mode.
     *
     * @param array{key:string,state:string,summary:string} $check
     */
    private function note(array $check, string $mode): string
    {
        if ($check['state'] === ReadinessSnapshot::UNAVAILABLE || ! $this->modes->comesBeforeLive($mode)) {
            return $check['summary'];
        }

        $note = $this->hardening->beforeLiveNote(
            $check['key'],
            $check['state'] === ReadinessSnapshot::PASS,
            $this->modes->describe($mode)['label'],
        );

        return $note === '' ? $check['summary'] : $note;
    }

    /**
     * Done and counted: a check that does not apply to the site is in neither number.
     *
     * @param array<int,array{state:string}> $rows
     *
     * @return array{0:int,1:int}
     */
    private function tally(array $rows): array
    {
        $counted = array_filter($rows, static fn (array $row): bool => $row['state'] !== ReadinessSnapshot::NOT_APPLICABLE);
        $done    = array_filter($counted, static fn (array $row): bool => $row['state'] === ReadinessSnapshot::PASS);

        return [count($done), count($counted)];
    }
}
