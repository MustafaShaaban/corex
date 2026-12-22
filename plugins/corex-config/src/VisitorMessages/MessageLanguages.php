<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\VisitorMessages;

defined('ABSPATH') || exit;

use Corex\Http\VisitorMessage;
use Locale;
use Psr\Container\ContainerInterface;

/**
 * The languages a message for visitors is written in, the main one first (spec 124, FR-007).
 *
 * They come from corex-blocks' language source (spec 137), which a language plugin's bridge
 * replaces. It is looked up only when asked for and by name, because corex-config works without
 * corex-blocks. A source with one language answers the language of the request, which in the admin is
 * the signed-in person's own, so a site with one language is asked for its locale instead.
 */
final class MessageLanguages
{
    private const SOURCE = 'Corex\Blocks\Languages\LanguageSource';

    /** The languages written from right to left, for a site no source describes. */
    private const RIGHT_TO_LEFT = ['ar', 'arc', 'ary', 'azb', 'ckb', 'dv', 'fa', 'haz', 'he', 'ps', 'sd', 'skr', 'ug', 'ur', 'yi'];

    public function __construct(private readonly ContainerInterface $container)
    {
    }

    /** @return non-empty-list<MessageLanguage> */
    public function all(): array
    {
        $siteLocale = (string) get_locale();
        $siteTag    = $this->tag($siteLocale);
        $offered    = $this->container->has(self::SOURCE) ? $this->container->get(self::SOURCE)->languages() : [];

        if (count($offered) < 2) {
            $direction = in_array(VisitorMessage::language($siteTag), self::RIGHT_TO_LEFT, true) ? 'rtl' : 'ltr';

            return [new MessageLanguage($siteTag, $siteLocale, $this->name($siteTag, $siteTag), $direction)];
        }

        $own       = $this->closest(array_map(static fn (object $language): string => $language->code, $offered), $siteTag);
        $main      = $own ?? 0;
        $languages = [];
        foreach ($offered as $index => $language) {
            $languages[] = new MessageLanguage(
                $language->code,
                $index === $own ? $siteLocale : $this->locale($language->code),
                $this->name($language->code, $language->name),
                $language->direction,
            );
        }

        return [$languages[$main], ...array_slice($languages, 0, $main), ...array_slice($languages, $main + 1)];
    }

    /** The locale WordPress speaks this language with: an installed one when there is one. */
    private function locale(string $tag): string
    {
        $locales = ['en_US', ...get_available_languages()];
        $index   = $this->closest(array_map($this->tag(...), $locales), $tag);

        return $index === null ? str_replace('-', '_', $tag) : $locales[$index];
    }

    /**
     * Where this tag is, else the first one of the same language.
     *
     * @param list<string> $tags
     */
    private function closest(array $tags, string $wanted): ?int
    {
        $exact = array_search(strtolower($wanted), array_map(strtolower(...), $tags), true);
        if ($exact !== false) {
            return (int) $exact;
        }

        $same = array_search(VisitorMessage::language($wanted), array_map(VisitorMessage::language(...), $tags), true);

        return $same === false ? null : (int) $same;
    }

    /** Its name in the reader's language; without the intl extension, the name its source gave. */
    private function name(string $tag, string $fallback): string
    {
        $name = extension_loaded('intl') ? (string) Locale::getDisplayLanguage($tag, determine_locale()) : '';

        return $name === '' ? $fallback : $name;
    }

    private function tag(string $locale): string
    {
        return str_replace('_', '-', $locale);
    }
}
