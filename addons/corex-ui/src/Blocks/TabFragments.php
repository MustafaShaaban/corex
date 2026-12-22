<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

/**
 * The address fragments of the tabs printed in this request (spec 136, FR-033).
 *
 * A tab's fragment is the `id` of its panel, so a link to `#pricing` opens that tab. It is made from
 * the tab's label, or from the fragment an editor wrote, by one rule that keeps the letters of any
 * script: Unicode letters, marks and digits are kept, every other run of characters becomes one
 * hyphen, and the text is lower case where its script has case. An Arabic label gives an Arabic
 * fragment. The editor makes the same fragment (`tab/fragment.js`).
 *
 * A fragment already printed in this request gets a number added (`-2`, `-3`), so two tabs with the
 * same label, in one block or two, have different `id`s. The record sees only the tabs: an `id` that
 * another block prints (an anchor an editor set) is not in it, and uniqueness against those stays the
 * editor's, as WordPress has it for anchors. Bound once in the container, so one record serves a
 * request; content drawn twice in one request (a plug-in that renders it for a description first) gets
 * the numbers in its second drawing.
 */
final class TabFragments
{
    /** The fragment of a tab whose label and fragment hold no letter or digit. */
    public const FALLBACK = 'tab';

    /** @var array<string,true> every fragment printed so far, as a key */
    private array $printed = [];

    /**
     * The fragment a text gives: its letters, marks and digits, other runs as one hyphen, lower case.
     *
     * @param string $text a label or a fragment, inline markup and entities allowed
     * @return string the fragment, or '' when the text holds no letter or digit
     */
    public function fragmentOf(string $text): string
    {
        $plain = html_entity_decode(wp_strip_all_tags($text), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $hyphenated = preg_replace('/[^\p{L}\p{M}\p{N}]+/u', '-', mb_strtolower($plain, 'UTF-8'));

        return trim((string) $hyphenated, '-');
    }

    /**
     * Records a fragment as printed and returns it, with a number added when it was printed before.
     *
     * @param string $fragment a fragment, as {@see fragmentOf()} makes it
     * @return string the fragment to print, unique in this request
     */
    public function claim(string $fragment): string
    {
        $id = $fragment;

        for ($number = 2; isset($this->printed[$id]); $number++) {
            $id = $fragment . '-' . $number;
        }

        $this->printed[$id] = true;

        return $id;
    }
}
