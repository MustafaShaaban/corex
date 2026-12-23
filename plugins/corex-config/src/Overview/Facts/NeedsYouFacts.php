<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Facts;

defined('ABSPATH') || exit;

use Throwable;

/**
 * Reads the facts {@see NeedsYou} is built from, each on its own: one that cannot be read is null
 * and the others still stand. A source whose screen this person may not open is left out.
 */
final class NeedsYouFacts
{
    public function __construct(
        private readonly InboxReach $reach,
        private readonly EmailFacts $email,
        private readonly SetupFacts $setup,
    ) {
    }

    /**
     * @param OverviewReading $reading what the cards read too, so nothing is asked twice
     *
     * @return array<string,array<string,mixed>|null> what {@see NeedsYou::build()} takes
     */
    public function gather(OverviewReading $reading): array
    {
        $facts = [];
        foreach ($this->sources($reading) as $key => [$mayOpen, $read]) {
            try {
                if ($mayOpen()) {
                    $facts[$key] = $read();
                }
            } catch (Throwable) {
                $facts[$key] = null;
            }
        }

        return $facts;
    }

    /** @return array<string,array{0:callable():bool,1:callable():(array<string,mixed>|null)}> */
    private function sources(OverviewReading $reading): array
    {
        return [
            NeedsYou::HEALTH    => [
                static fn (): bool => current_user_can('view_site_health_checks'),
                static fn (): ?array => $reading->tiles()['health'],
            ],
            NeedsYou::WAITING   => [
                fn (): bool => $this->reach->state() === InboxReach::READY,
                $reading->waiting(...),
            ],
            NeedsYou::EMAIL     => [
                fn (): bool => $this->email->state() === EmailFacts::READY,
                $reading->failedThisWeek(...),
            ],
            NeedsYou::UPDATE    => [$this->setup->seesUpdates(...), $this->setup->update(...)],
            NeedsYou::CAPTCHA   => [$this->setup->seesCaptcha(...), $this->setup->captcha(...)],
            NeedsYou::MAIL_FROM => [$this->setup->seesMailFrom(...), $this->setup->mailFrom(...)],
            NeedsYou::LOGIN     => [$this->setup->seesLogin(...), $this->setup->login(...)],
        ];
    }
}
