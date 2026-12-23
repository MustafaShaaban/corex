<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Cards;

defined('ABSPATH') || exit;

use Corex\Activity\ActivityService;
use Corex\Config\Activity\ActivitySentences;
use Corex\Config\Overview\Drawing\DayWords;
use Corex\Config\Overview\Drawing\OverviewCardMarkup;
use Corex\Config\Overview\Facts\OverviewReading;
use Corex\Config\Overview\OverviewCard;
use Corex\Support\DateTime\AdminDateTime;

/**
 * Recent activity, as sentences (spec 118, US-OVR-07): who did what, in words, with a link to what
 * it was done to while that can still be opened. The card has no link to a list: the only list
 * CoreX has is of refused visits, which is not this, and a link to it called "Audit log" said it
 * was (TC-OVR-07-05). The time is short; the whole of it is in its title (spec 133).
 */
final class ActivityCard implements OverviewCard
{
    public function __construct(
        private readonly ActivityService $activity,
        private readonly ActivitySentences $sentences,
        private readonly AdminDateTime $dateTime,
        private readonly OverviewCardMarkup $markup,
        private readonly DayWords $words,
    ) {
    }

    public function key(): string
    {
        return 'activity';
    }

    public function title(): string
    {
        return __('Recent activity', 'corex');
    }

    public function render(OverviewReading $reading): string
    {
        $events = $this->activity->query([], 1, 5);
        if ($events === []) {
            return $this->markup->card($this, '<p class="corex-overview__note">'
                . esc_html__('No recent framework events yet.', 'corex') . '</p><p class="corex-overview__small">'
                . esc_html__('Activity appears here as forms, data, access, and security events occur.', 'corex') . '</p>');
        }

        $rows = '';
        foreach ($events as $event) {
            $said = $this->sentences->of($event);
            $text = $said['href'] !== ''
                ? '<a href="' . esc_url($said['href']) . '">' . esc_html($said['text']) . '</a>'
                : esc_html($said['text']);
            $time = $event->occurredAt->getTimestamp();
            $full = $this->dateTime->format($time, AdminDateTime::FULL, __('Not recorded', 'corex'));
            $rows .= '<li><span>' . $text . '</span>'
                . '<time class="corex-overview__small" datetime="' . esc_attr($full->machine) . '" title="' . esc_attr($full->human) . '">'
                . esc_html($this->words->moment($time, $reading->period->today)) . '</time></li>';
        }

        return $this->markup->card($this, '<ul class="corex-overview__events">' . $rows . '</ul>', '', 'corex-overview__activity');
    }
}
