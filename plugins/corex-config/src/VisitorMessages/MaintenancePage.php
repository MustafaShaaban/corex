<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\VisitorMessages;

defined('ABSPATH') || exit;

use Corex\Support\Config\ConfigInterface;
use Corex\Http\PublicSubmissionPause;
use Corex\Http\VisitorMessage;
use Corex\Http\VisitorMessages;
use DateTimeImmutable;

/**
 * What the maintenance page says (spec 124, FR-007): the site's name, then in each of its languages,
 * the main one first, that the site will be back, the owner's message or CoreX's own words, and the
 * back-by time; then the site's email address, if it has one.
 *
 * CoreX's words are said in a language only when they can be: WordPress must have that language
 * installed and CoreX a catalogue for it. Where they cannot, that language shows the owner's message
 * alone, and is left out when there is none, so English is never announced as another language.
 */
final class MaintenancePage
{
    private const ENGLISH = 'en';

    public function __construct(
        private readonly VisitorMessages $messages,
        private readonly MessageLanguages $languages,
        private readonly ConfigInterface $config,
    ) {
    }

    public function title(): string
    {
        return __('We’ll be back soon', 'corex');
    }

    public function bodyHtml(DateTimeImmutable $now): string
    {
        $message = $this->messages->for(PublicSubmissionPause::MAINTENANCE);
        $name    = trim((string) get_bloginfo('name'));

        $html = $name === '' ? '' : '<p class="corex-maintenance__site"><bdi>' . esc_html($name) . '</bdi></p>';
        foreach ($this->languages->all() as $index => $language) {
            $html .= $this->languageHtml($language, $index === 0, $message, $now);
        }

        return '<main class="corex-maintenance">' . $html . $this->contactHtml() . '</main>';
    }

    private function languageHtml(MessageLanguage $language, bool $isMain, VisitorMessage $message, DateTimeImmutable $now): string
    {
        $owner = $message->in($language->tag);
        $words = $this->words($language, $message->backBy, $now);

        if (! $isMain && $words['language'] !== VisitorMessage::language($language->tag)) {
            $words = ['title' => '', 'text' => '', 'when' => '', 'language' => '', 'direction' => ''];
        }

        $text = $owner === '' ? $words['text'] : $owner;
        if ($text === '') {
            return '';
        }

        // Only the main language can be left with words that are not its own: the page must say something.
        $own   = VisitorMessage::language($language->tag);
        $as    = in_array($words['language'], ['', $own], true) ? '' : ' lang="' . esc_attr($words['language']) . '" dir="' . esc_attr($words['direction']) . '"';
        $level = $isMain ? 'h1' : 'h2';

        return '<div class="corex-maintenance__language" lang="' . esc_attr($language->tag) . '" dir="' . esc_attr($language->direction) . '">'
            . $this->line($level, 'title', $as, $words['title'])
            . $this->line('p', 'text', $owner === '' ? $as : '', $text)
            . $this->line('p', 'when', $as, $words['when'])
            . '</div>';
    }

    private function line(string $element, string $part, string $attributes, string $text): string
    {
        return $text === '' ? '' : '<' . $element . ' class="corex-maintenance__' . $part . '"' . $attributes . '>'
            . esc_html($text) . '</' . $element . '>';
    }

    /**
     * CoreX's own words and the back-by line, as WordPress can say them for this language, and the
     * language they came out in, with its direction.
     *
     * @return array{title:string,text:string,when:string,language:string,direction:string}
     */
    private function words(MessageLanguage $language, ?DateTimeImmutable $backBy, DateTimeImmutable $now): array
    {
        $hasSwitched = determine_locale() !== $language->locale && switch_to_locale($language->locale);

        try {
            $words = [
                'title' => $this->title(),
                'text'  => __('The site is undergoing brief maintenance. Please check back shortly.', 'corex'),
                'when'  => $this->when($backBy, $now),
            ];
            $isTranslated = is_textdomain_loaded('corex');

            return $words + [
                'language'  => $isTranslated ? VisitorMessage::language(str_replace('_', '-', determine_locale())) : self::ENGLISH,
                'direction' => $isTranslated && is_rtl() ? 'rtl' : 'ltr',
            ];
        } finally {
            if ($hasSwitched) {
                restore_previous_locale();
            }
        }
    }

    /** The back-by line in the site's date and time formats; late once the time has passed (FR-008). */
    private function when(?DateTimeImmutable $backBy, DateTimeImmutable $now): string
    {
        if ($backBy === null) {
            return '';
        }

        return $backBy <= $now ? __('This is taking longer than planned.', 'corex') : sprintf(
            /* translators: 1: a date, 2: a time of day, both in the site's formats. A line of its own, with no full stop. */
            __('Back by %1$s at %2$s', 'corex'),
            wp_date((string) get_option('date_format'), $backBy->getTimestamp()),
            wp_date((string) get_option('time_format'), $backBy->getTimestamp()),
        );
    }

    private function contactHtml(): string
    {
        $email = $this->config->get('brand.email');
        $email = is_string($email) ? trim($email) : '';

        return is_email($email) === false ? '' : '<p class="corex-maintenance__contact"><a href="'
            . esc_url('mailto:' . $email) . '" dir="ltr">' . esc_html($email) . '</a></p>';
    }
}
