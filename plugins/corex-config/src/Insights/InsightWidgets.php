<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Insights;

defined('ABSPATH') || exit;

use Corex\Config\Operations\OperationsMode;

/**
 * Pure model for the designed Insights widget set (spec 067, design: "Corex Insights"):
 * Performance · Cloudflare · Security events · SEO & indexing · AI and agent readiness ·
 * Operations health · Forms & Flows analytics. Every widget's state is derived from REAL
 * facts passed in by the screen (stored check results, configured secrets, live local
 * signals, recorded security events) — never invented. Widgets whose data comes from a
 * runnable provider carry a `mount` id for the live run-check card; the rest render
 * truthful server-side rows or an honest disconnected/empty state with a real
 * call-to-action key. WordPress-free, so it is unit-testable.
 */
final class InsightWidgets
{
    public const STATE_LIVE         = 'live';
    public const STATE_CONNECTED    = 'connected';
    public const STATE_DISCONNECTED = 'disconnected';
    public const STATE_EMPTY        = 'empty';
    public const STATE_FAILED       = 'failed';
    /** A widget whose facts could not be read: "Could not load", never a zero (spec 118). */
    public const STATE_UNAVAILABLE  = 'unavailable';

    /**
     * The decorative icon for each widget's subject (spec 118, US-INS-02), from the admin's own set
     * so a subject carries the mark it has elsewhere in CoreX.
     */
    private const SUBJECT_ICONS = [
        'performance' => 'insights',
        'cloudflare'  => 'security',
        'security'    => 'access',
        'seo'         => 'blog',
        'ai'          => 'guides',
        'ops'         => 'settings',
        'forms'       => 'forms',
    ];

    public function __construct(private readonly OperationsMode $modes = new OperationsMode())
    {
    }

    /**
     * @param array{
     *   psiKeyConfigured:bool,
     *   cfConfigured:bool,
     *   performanceLatest:?array<string,mixed>,
     *   readinessLatest:?array<string,mixed>,
     *   searchVisible:bool,
     *   prettyPermalinks:bool,
     *   securityEvents:list<array{text:string,meta:string,datetime:string,tone:string}>,
     *   securityEventsSince?:string,
     *   cronDisabledByConstant:bool,
     *   cronOverdue:int,
     *   phpVersion:string,
     *   wpVersion:string,
     *   environment:string,
     *   operationsMode:string,
     *   modeDeclared:bool,
     *   formsSubmissions:int|null,
     *   formsPublishedFlows:int|null,
     *   formsTotalFlows:int|null
     * } $facts
     *
     * @return list<array<string,mixed>>
     */
    public function widgets(array $facts): array
    {
        return $this->byUrgency([
            $this->performance($facts),
            $this->cloudflare($facts),
            $this->security($facts),
            $this->seo($facts),
            $this->agentReadiness($facts),
            $this->operations($facts),
            $this->forms($facts),
        ]);
    }

    /**
     * Order by how much the widget wants attention, not by the order they happen to be built in
     * (FR-027). Anything flagged for attention comes first — a warning is the whole reason to
     * open this screen — then widgets carrying real signal, and anything with nothing to show
     * sinks to the bottom.
     *
     * `disconnected` sorts below `empty`: an unconfigured integration is a standing fact about
     * the site, whereas "no data yet" is about something already wired up and therefore closer
     * to becoming useful.
     *
     * @param list<array<string,mixed>> $widgets
     *
     * @return list<array<string,mixed>>
     */
    private function byUrgency(array $widgets): array
    {
        // Decorate with the original index so ties keep registration order. usort() is not
        // guaranteed stable for equal elements, and without this the screen would reshuffle
        // between requests for no visible reason.
        $ordered = array_values(array_map(
            static fn (int $index, array $widget): array => ['index' => $index, 'widget' => $widget],
            array_keys($widgets),
            $widgets,
        ));

        usort($ordered, function (array $a, array $b): int {
            return [$this->rank($a['widget']), $a['index']] <=> [$this->rank($b['widget']), $b['index']];
        });

        return array_column($ordered, 'widget');
    }

    /**
     * @param array<string,mixed> $widget
     */
    private function rank(array $widget): int
    {
        if (in_array($widget['chipTone'] ?? '', ['error', 'warning'], true)) {
            return 0;
        }

        return match ($widget['state'] ?? '') {
            self::STATE_LIVE         => 1,
            self::STATE_CONNECTED    => 2,
            self::STATE_EMPTY        => 3,
            self::STATE_DISCONNECTED => 4,
            default                  => 5,
        };
    }

    /**
     * @param array<string,mixed> $facts
     *
     * @return array<string,mixed>
     */
    private function performance(array $facts): array
    {
        $latest = $facts['performanceLatest'];

        $widget = $this->base(
            'performance',
            __('Performance', 'corex'),
            __('PageSpeed · Core Web Vitals', 'corex'),
            $this->providerState($latest),
        );
        $widget['mount'] = 'performance';

        if (! $facts['psiKeyConfigured']) {
            $widget['note'] = __('No PageSpeed API key is configured — checks run keyless (low volume). Add a key in Settings → Performance checks for reliable runs.', 'corex');
        }

        return $widget;
    }

    /**
     * @param array<string,mixed> $facts
     *
     * @return array<string,mixed>
     */
    private function cloudflare(array $facts): array
    {
        if (! $facts['cfConfigured']) {
            $widget = $this->base(
                'cloudflare',
                __('Cloudflare', 'corex'),
                __('URL scan · security signal', 'corex'),
                self::STATE_DISCONNECTED,
            );
            $widget['alt'] = [
                'title'    => __('Not connected', 'corex'),
                'message'  => __('Add a Cloudflare API token and account ID to include the URL-scan security signal in AI and agent readiness runs.', 'corex'),
                'ctaLabel' => __('Open Insights settings', 'corex'),
                'ctaHref'  => 'settings',
            ];

            return $widget;
        }

        $widget = $this->base(
            'cloudflare',
            __('Cloudflare', 'corex'),
            __('URL scan · security signal', 'corex'),
            self::STATE_CONNECTED,
        );
        $widget['rows'] = [
            ['label' => __('API token', 'corex'), 'value' => __('Configured', 'corex'), 'tone' => 'success'],
            ['label' => __('Account ID', 'corex'), 'value' => __('Configured', 'corex'), 'tone' => 'success'],
            ['label' => __('URL-scan signal', 'corex'), 'value' => __('Included in AI and agent readiness runs', 'corex'), 'tone' => 'info'],
            ['label' => __('Zone analytics (cache · WAF)', 'corex'), 'value' => __('Not tracked', 'corex'), 'tone' => 'subtle'],
        ];

        return $widget;
    }

    /**
     * @param array<string,mixed> $facts
     *
     * @return array<string,mixed>
     */
    private function security(array $facts): array
    {
        $events = array_slice($facts['securityEvents'], 0, 5);
        // From when there are records (spec 114, FR-016): events before it are in their own logs.
        $since = sprintf(
            /* translators: %s: the date from which security events are recorded */
            __('Recorded since %s', 'corex'),
            (string) ($facts['securityEventsSince'] ?? ''),
        );

        if ($events === []) {
            $widget = $this->base('security', __('Security events', 'corex'), $since, self::STATE_EMPTY);
            $widget['alt'] = [
                'title'    => __('No security events recorded', 'corex'),
                // Only what is in fact recorded here; it named events that were not.
                'message'  => __('CoreX records here operations-mode changes, refused visits to CoreX screens, sign-in lockouts and access-request decisions. None has happened since the date above.', 'corex'),
                'ctaLabel' => __('Open Security & mode', 'corex'),
                'ctaHref'  => 'operations',
            ];

            return $widget;
        }

        $widget = $this->base('security', __('Security events', 'corex'), $since, self::STATE_LIVE);
        $widget['events'] = $events;

        return $widget;
    }

    /**
     * @param array<string,mixed> $facts
     *
     * @return array<string,mixed>
     */
    private function seo(array $facts): array
    {
        $visibility = $this->searchVisibility((bool) $facts['searchVisible'], (string) $facts['operationsMode']);

        $widget = $this->base(
            'seo',
            __('SEO & indexing readiness', 'corex'),
            __('Visibility · permalinks · coverage', 'corex'),
            self::STATE_LIVE,
            $visibility['tone'] === 'warning' ? 'warning' : null,
        );
        $widget['rows'] = [
            [
                'label' => __('Search engine visibility', 'corex'),
            ] + $visibility,
            [
                'label' => __('Pretty permalinks', 'corex'),
                'value' => $facts['prettyPermalinks'] ? __('Enabled', 'corex') : __('Plain (not SEO-friendly)', 'corex'),
                'tone'  => $facts['prettyPermalinks'] ? 'success' : 'warning',
            ],
            [
                'label' => __('Sitemap · robots · llms.txt', 'corex'),
                'value' => $facts['readinessLatest'] === null
                    ? __('Not probed yet — run AI and agent readiness', 'corex')
                    : __('Probed by the AI and agent readiness check', 'corex'),
                'tone'  => $facts['readinessLatest'] === null ? 'subtle' : 'info',
            ],
        ];

        return $widget;
    }

    /**
     * Whether search engines may show the site. Development and Staging keep them out themselves, so
     * neither answer is a warning there (spec 124, FR-018).
     *
     * @return array{value:string,tone:string}
     */
    private function searchVisibility(bool $allowed, string $mode): array
    {
        $beforeLive = $this->modes->comesBeforeLive($mode);

        return match (true) {
            ! $allowed  => [
                'value' => __('Discouraged (Settings › Reading)', 'corex'),
                'tone'  => $beforeLive ? 'info' : 'warning',
            ],
            $beforeLive => [
                /* translators: %s: the name of the site's mode, Development or Staging. */
                'value' => sprintf(__('Kept out by %s for now', 'corex'), $this->modes->describe($mode)['label']),
                'tone'  => 'info',
            ],
            default     => ['value' => __('Visible to search engines', 'corex'), 'tone' => 'success'],
        };
    }

    /**
     * @param array<string,mixed> $facts
     *
     * @return array<string,mixed>
     */
    private function agentReadiness(array $facts): array
    {
        $widget = $this->base(
            'ai',
            __('AI and agent readiness', 'corex'),
            __('llms.txt · sitemap · robots · MCP', 'corex'),
            $this->providerState($facts['readinessLatest']),
        );
        $widget['mount'] = 'readiness';

        return $widget;
    }

    /**
     * @param array<string,mixed> $facts
     *
     * @return array<string,mixed>
     */
    private function operations(array $facts): array
    {
        $cron = $this->cronRow($facts);

        $widget = $this->base(
            'ops',
            __('Operations health', 'corex'),
            __('Mode · cron · runtime versions', 'corex'),
            self::STATE_LIVE,
            $cron['tone'] === 'warning' ? 'warning' : null,
        );
        $widget['rows'] = [
            [
                'label' => __('Operations mode', 'corex'),
                'value' => $facts['operationsMode']
                    . ($facts['modeDeclared'] ? '' : ' ' . __('(inherited from environment)', 'corex')),
                'tone'  => 'info',
            ],
            ['label' => __('Environment', 'corex'), 'value' => $facts['environment'], 'tone' => 'info'],
            $cron,
            ['label' => __('PHP version', 'corex'), 'value' => $facts['phpVersion'], 'tone' => 'info'],
            ['label' => __('WordPress version', 'corex'), 'value' => $facts['wpVersion'], 'tone' => 'info'],
            ['label' => __('Uptime monitor', 'corex'), 'value' => __('Not tracked', 'corex'), 'tone' => 'subtle'],
        ];

        return $widget;
    }

    /**
     * @param array<string,mixed> $facts
     *
     * @return array<string,mixed>
     */
    private function forms(array $facts): array
    {
        $counts = [$facts['formsSubmissions'], $facts['formsPublishedFlows'], $facts['formsTotalFlows']];

        // A count that could not be read is said, never drawn as 0 (spec 118, US-OVR-06).
        if (in_array(null, $counts, true)) {
            $widget = $this->base(
                'forms',
                __('Forms & Flows analytics', 'corex'),
                __('Submissions · flows · routing', 'corex'),
                self::STATE_UNAVAILABLE,
            );
            $widget['alt'] = [
                'title'    => __('Could not load', 'corex'),
                'message'  => __('The submission and flow counts could not be read. Reload the page to try again.', 'corex'),
                'ctaLabel' => '',
                'ctaHref'  => '',
            ];

            return $widget;
        }

        $published = (int) $facts['formsPublishedFlows'];

        $widget = $this->base(
            'forms',
            __('Forms & Flows analytics', 'corex'),
            __('Submissions · flows · routing', 'corex'),
            self::STATE_LIVE,
        );
        $widget['rows'] = [
            ['label' => __('Stored submissions', 'corex'), 'value' => (string) max(0, (int) $facts['formsSubmissions']), 'tone' => 'info'],
            ['label' => __('Published flows', 'corex'), 'value' => (string) max(0, $published), 'tone' => $published > 0 ? 'success' : 'subtle'],
            ['label' => __('Total flows', 'corex'), 'value' => (string) max(0, (int) $facts['formsTotalFlows']), 'tone' => 'info'],
        ];

        return $widget;
    }

    /**
     * @param array<string,mixed> $facts
     *
     * @return array{label:string,value:string,tone:string}
     */
    private function cronRow(array $facts): array
    {
        if ($facts['cronDisabledByConstant']) {
            return [
                'label' => __('WP-Cron', 'corex'),
                'value' => __('Disabled by constant (needs a server cron)', 'corex'),
                'tone'  => 'warning',
            ];
        }

        if ($facts['cronOverdue'] > 0) {
            return [
                'label' => __('WP-Cron', 'corex'),
                'value' => sprintf(
                    /* translators: %d: number of overdue scheduled events. */
                    _n('%d overdue event', '%d overdue events', $facts['cronOverdue'], 'corex'),
                    $facts['cronOverdue'],
                ),
                'tone'  => 'warning',
            ];
        }

        return ['label' => __('WP-Cron', 'corex'), 'value' => __('On schedule', 'corex'), 'tone' => 'success'];
    }

    /**
     * The chip state for a runnable provider from its REAL stored latest result: no run yet is an
     * honest empty; a run maps the shared good/recommended/critical health status.
     *
     * @param array<string,mixed>|null $latest
     */
    private function providerState(?array $latest): string
    {
        if ($latest === null) {
            return self::STATE_EMPTY;
        }

        // The last run could not complete: not a connection that works (spec 114, US-SAFE-12).
        return ($latest['status'] ?? '') === InsightResult::STATUS_FAILED ? self::STATE_FAILED : self::STATE_CONNECTED;
    }

    /**
     * @return array<string,mixed>
     */
    private function base(string $key, string $title, string $sub, string $state, ?string $attention = null): array
    {
        return [
            'key'       => $key,
            'title'     => $title,
            'sub'       => $sub,
            'state'     => $state,
            'chip'      => $attention === null ? $this->chipLabel($state) : __('Needs attention', 'corex'),
            'chipKey'   => $attention === null ? $state : 'attention',
            'chipTone'  => $attention ?? $this->chipTone($state),
            'icon'      => self::SUBJECT_ICONS[$key] ?? 'insights',
            'mount'     => null,
            'note'      => '',
            'rows'      => [],
            'events'    => [],
            'alt'       => null,
        ];
    }

    private function chipLabel(string $state): string
    {
        return match ($state) {
            self::STATE_LIVE         => __('Live', 'corex'),
            self::STATE_CONNECTED    => __('Connected', 'corex'),
            self::STATE_DISCONNECTED => __('Not connected', 'corex'),
            self::STATE_EMPTY        => __('No data yet', 'corex'),
            self::STATE_FAILED       => __('Could not run', 'corex'),
            self::STATE_UNAVAILABLE  => __('Could not load', 'corex'),
            default                  => $state,
        };
    }

    private function chipTone(string $state): string
    {
        return match ($state) {
            self::STATE_LIVE, self::STATE_CONNECTED => 'success',
            self::STATE_FAILED, self::STATE_UNAVAILABLE => 'warning',
            default                                 => 'subtle',
        };
    }
}
