<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

/**
 * Whose turn it is to be the picture a page loads first (spec 136, FR-053): the first hero of the page that has a
 * picture. It also tells WordPress the priority is taken, so no image after it claims one.
 *
 * One process can draw more than one page. What a plug-in draws before the page starts, or in the head of a theme
 * that prints its content after it, is not the page; and each entry of a REST answer is a page of its own.
 */
final class HeroPriority
{
    private bool $isTaken = false;

    public function register(): void
    {
        add_filter('template_include', [$this, 'onPageStart'], PHP_INT_MAX);
        add_action('wp_head', [$this, 'onPageStart'], PHP_INT_MAX);
        add_action('the_post', [$this, 'onPostSetup']);
    }

    /** Whether the hero that asks is the first of its page. Ask once for each hero, and only with a picture. */
    public function take(): bool
    {
        if ($this->isTaken) {
            return false;
        }

        $this->isTaken = true;
        wp_high_priority_element_flag(false);

        return true;
    }

    /**
     * @param mixed $passed what the hook hands on, returned as it came
     */
    public function onPageStart(mixed $passed = null): mixed
    {
        $this->isTaken = false;

        return $passed;
    }

    /**
     * @param mixed $passed what the hook hands on, returned as it came
     */
    public function onPostSetup(mixed $passed = null): mixed
    {
        if (wp_is_serving_rest_request()) {
            $this->isTaken = false;
        }

        return $passed;
    }
}
